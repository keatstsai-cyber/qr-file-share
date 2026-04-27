const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const QRCode = require('qrcode');
const logger = require('./logger');

const DEFAULT_PORT = 8000;
const DEFAULT_UPLOAD_LIMIT_MB = 100;
const DEFAULT_CLEANUP_EXPIRY_HOURS = 24;

const PROHIBITED_EXTENSIONS = new Set([
  '.exe',
  '.msi',
  '.bat',
  '.cmd',
  '.ps1',
  '.com',
  '.scr',
  '.vbs',
  '.js'
]);

const DEFAULT_ALLOWED_EXTENSIONS = [
  '.doc',
  '.docx',
  '.pdf',
  '.ppt',
  '.pptx',
  '.md',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.txt',
  '.csv',
  '.xls',
  '.xlsx',
  '.zip'
];

const DEFAULT_CONFIG = {
  port: DEFAULT_PORT,
  baseDownloadUrl: '',
  uploadLimitMB: DEFAULT_UPLOAD_LIMIT_MB,
  cloudflaredPath: '',
  allowedExtensions: [...DEFAULT_ALLOWED_EXTENSIONS],
  autoStartTunnel: false,
  keepLinksIndefinitely: true,
  allowDeleteImmediateInvalidation: true,
  cleanupExpiryHours: DEFAULT_CLEANUP_EXPIRY_HOURS,
  uploadsDir: '',
  filesDbPath: ''
};

let state;

function createRuntimeState({ appRoot, userDataRoot }) {
  const storageRoot = path.join(userDataRoot, 'runtime');
  const dataDir = path.join(storageRoot, 'data');
  const configPath = path.join(dataDir, 'config.json');
  const defaultUploadsDir = path.join(storageRoot, 'uploads');
  const defaultFilesDbPath = path.join(dataDir, 'files.json');
  const logsPath = path.join(dataDir, 'logs.json');

  return {
    appRoot,
    userDataRoot,
    storageRoot,
    dataDir,
    configPath,
    defaultUploadsDir,
    defaultFilesDbPath,
    logsPath,
    uploadsDir: defaultUploadsDir,
    filesDbPath: defaultFilesDbPath,
    config: { ...DEFAULT_CONFIG },
    files: [],
    server: null,
    app: null,
    port: DEFAULT_PORT
  };
}

function normalizeExtensionsList(value) {
  const values = Array.isArray(value)
    ? value
    : String(value || '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);

  const normalized = values
    .map((item) => item.startsWith('.') ? item.toLowerCase() : `.${item.toLowerCase()}`)
    .filter(Boolean);

  const unique = [...new Set(normalized)];
  const prohibited = unique.filter((ext) => PROHIBITED_EXTENSIONS.has(ext));
  if (prohibited.length > 0) {
    throw new Error(`以下高风险格式暂不允许启用：${prohibited.join(', ')}`);
  }

  return unique.length > 0 ? unique : [...DEFAULT_ALLOWED_EXTENSIONS];
}

function normalizeBoolean(value, fallback) {
  if (typeof value === 'boolean') {
    return value;
  }
  return fallback;
}

function normalizeInteger(value, fallback, { min, max }) {
  const next = Number(value);
  if (!Number.isFinite(next)) {
    return fallback;
  }

  const rounded = Math.floor(next);
  if (rounded < min || rounded > max) {
    return fallback;
  }

  return rounded;
}

function normalizeConfig(input = {}) {
  return {
    port: normalizeInteger(input.port, DEFAULT_PORT, { min: 1, max: 65535 }),
    baseDownloadUrl: typeof input.baseDownloadUrl === 'string' ? input.baseDownloadUrl.trim() : '',
    uploadLimitMB: normalizeInteger(input.uploadLimitMB, DEFAULT_UPLOAD_LIMIT_MB, { min: 1, max: 1024 }),
    cloudflaredPath: typeof input.cloudflaredPath === 'string' ? input.cloudflaredPath.trim() : '',
    allowedExtensions: normalizeExtensionsList(input.allowedExtensions),
    autoStartTunnel: normalizeBoolean(input.autoStartTunnel, false),
    keepLinksIndefinitely: normalizeBoolean(input.keepLinksIndefinitely, true),
    allowDeleteImmediateInvalidation: normalizeBoolean(input.allowDeleteImmediateInvalidation, true),
    cleanupExpiryHours: normalizeInteger(input.cleanupExpiryHours, DEFAULT_CLEANUP_EXPIRY_HOURS, { min: 1, max: 720 }),
    uploadsDir: typeof input.uploadsDir === 'string' ? input.uploadsDir.trim() : '',
    filesDbPath: typeof input.filesDbPath === 'string' ? input.filesDbPath.trim() : ''
  };
}

function applyConfiguredPaths(currentState) {
  currentState.uploadsDir = currentState.config.uploadsDir || currentState.defaultUploadsDir;
  currentState.filesDbPath = currentState.config.filesDbPath || currentState.defaultFilesDbPath;
}

async function ensureBaseRuntimeFiles(currentState) {
  await fsp.mkdir(currentState.dataDir, { recursive: true });

  if (!fs.existsSync(currentState.configPath)) {
    await fsp.writeFile(
      currentState.configPath,
      JSON.stringify(DEFAULT_CONFIG, null, 2),
      'utf8'
    );
  }
}

async function ensureStateTargets(currentState) {
  await fsp.mkdir(currentState.uploadsDir, { recursive: true });
  await fsp.mkdir(path.dirname(currentState.filesDbPath), { recursive: true });

  if (!fs.existsSync(currentState.filesDbPath)) {
    await fsp.writeFile(currentState.filesDbPath, '[]', 'utf8');
  }
}

async function loadRuntimeData(currentState) {
  const rawConfig = await fsp.readFile(currentState.configPath, 'utf8');
  const parsedConfig = JSON.parse(rawConfig);
  currentState.config = {
    ...DEFAULT_CONFIG,
    ...normalizeConfig(parsedConfig)
  };
  applyConfiguredPaths(currentState);
  await ensureStateTargets(currentState);

  const rawFiles = await fsp.readFile(currentState.filesDbPath, 'utf8');
  const parsedFiles = JSON.parse(rawFiles);
  currentState.files = Array.isArray(parsedFiles) ? parsedFiles : [];
}

async function saveFiles(currentState) {
  await fsp.writeFile(
    currentState.filesDbPath,
    JSON.stringify(currentState.files, null, 2),
    'utf8'
  );
}

async function saveConfig(currentState) {
  await fsp.writeFile(
    currentState.configPath,
    JSON.stringify(currentState.config, null, 2),
    'utf8'
  );
}

async function maybeMoveFile(sourcePath, targetPath) {
  if (sourcePath === targetPath || !fs.existsSync(sourcePath)) {
    return;
  }

  await fsp.mkdir(path.dirname(targetPath), { recursive: true });
  try {
    await fsp.rename(sourcePath, targetPath);
  } catch (error) {
    if (error.code === 'EXDEV') {
      await fsp.copyFile(sourcePath, targetPath);
      await fsp.unlink(sourcePath);
      return;
    }
    throw error;
  }
}

async function updateStorageTargets(currentState, { uploadsDir, filesDbPath }) {
  const nextUploadsDir = uploadsDir || currentState.defaultUploadsDir;
  const nextFilesDbPath = filesDbPath || currentState.defaultFilesDbPath;
  const previousUploadsDir = currentState.uploadsDir;
  const previousFilesDbPath = currentState.filesDbPath;

  if (path.resolve(previousUploadsDir) !== path.resolve(nextUploadsDir)) {
    await fsp.mkdir(nextUploadsDir, { recursive: true });
    for (const record of currentState.files) {
      const oldPath = path.join(previousUploadsDir, record.storedName);
      const newPath = path.join(nextUploadsDir, record.storedName);
      await maybeMoveFile(oldPath, newPath);
    }
    currentState.uploadsDir = nextUploadsDir;
  }

  if (path.resolve(previousFilesDbPath) !== path.resolve(nextFilesDbPath)) {
    await maybeMoveFile(previousFilesDbPath, nextFilesDbPath);
    currentState.filesDbPath = nextFilesDbPath;
  }

  await ensureStateTargets(currentState);
  await saveFiles(currentState);
}

function decodeMultipartFilename(name) {
  if (!name) {
    return 'file';
  }

  const value = String(name);
  if (!/^[\u0000-\u00ff]*$/.test(value)) {
    return value;
  }

  try {
    const decoded = Buffer.from(value, 'latin1').toString('utf8');
    if (!decoded || decoded.includes('\uFFFD')) {
      return value;
    }
    const decodedHasReadableChars = /[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/.test(decoded);
    return decodedHasReadableChars ? decoded : value;
  } catch {
    return value;
  }
}

function normalizeOriginalName(name) {
  return decodeMultipartFilename(name).normalize('NFC');
}

function sanitizeOriginalName(name) {
  const normalized = normalizeOriginalName(name);
  const base = path.basename(normalized);
  return base.replace(/[<>:"/\\|?*\u0000-\u001F]/g, '_').trim() || 'file';
}

function getLocalAddresses() {
  const interfaces = os.networkInterfaces();
  const addresses = [];

  for (const values of Object.values(interfaces)) {
    if (!values) {
      continue;
    }

    for (const value of values) {
      if (value.family === 'IPv4' && !value.internal) {
        addresses.push(value.address);
      }
    }
  }

  return [...new Set(addresses)];
}

function getPreferredLanAddress() {
  return getLocalAddresses()[0] || '127.0.0.1';
}

function normalizeBaseUrl(url, fallbackUrl) {
  const trimmed = (url || '').trim();
  if (!trimmed) {
    return fallbackUrl;
  }

  return trimmed.replace(/\/+$/, '');
}

function getDownloadBaseUrl(currentState) {
  const fallback = `http://${getPreferredLanAddress()}:${currentState.port}`;
  return normalizeBaseUrl(currentState.config.baseDownloadUrl, fallback);
}

function buildDownloadUrl(currentState, fileId) {
  return `${getDownloadBaseUrl(currentState)}/files/${fileId}`;
}

async function buildFileViewModel(currentState, record) {
  const downloadUrl = buildDownloadUrl(currentState, record.id);
  const qrDataUrl = await QRCode.toDataURL(downloadUrl, {
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 220
  });

  return {
    ...record,
    downloadUrl,
    qrDataUrl
  };
}

function getStorageSummary(currentState) {
  const root = path.parse(currentState.uploadsDir).root || currentState.uploadsDir;
  try {
    const stats = fs.statfsSync(root);
    const total = Number(stats.blocks) * Number(stats.bsize);
    const free = Number(stats.bavail) * Number(stats.bsize);
    return {
      totalBytes: total,
      freeBytes: free,
      usedBytes: Math.max(total - free, 0)
    };
  } catch {
    return {
      totalBytes: 0,
      freeBytes: 0,
      usedBytes: 0
    };
  }
}

function buildStatus(currentState) {
  const storage = getStorageSummary(currentState);
  return {
    status: 'running',
    port: currentState.port,
    localAddresses: getLocalAddresses(),
    defaultDownloadBaseUrl: `http://${getPreferredLanAddress()}:${currentState.port}`,
    activeDownloadBaseUrl: getDownloadBaseUrl(currentState),
    baseDownloadUrl: currentState.config.baseDownloadUrl,
    uploadLimitMB: currentState.config.uploadLimitMB,
    cloudflaredPath: currentState.config.cloudflaredPath,
    allowedExtensions: [...currentState.config.allowedExtensions],
    autoStartTunnel: currentState.config.autoStartTunnel,
    keepLinksIndefinitely: currentState.config.keepLinksIndefinitely,
    allowDeleteImmediateInvalidation: currentState.config.allowDeleteImmediateInvalidation,
    cleanupExpiryHours: currentState.config.cleanupExpiryHours,
    uploadsDirectory: currentState.uploadsDir,
    filesDbPath: currentState.filesDbPath,
    logPath: logger.getLogPath(),
    storage
  };
}

function createMulter(currentState) {
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, currentState.uploadsDir);
    },
    filename: (_req, file, cb) => {
      const safeName = sanitizeOriginalName(file.originalname);
      const ext = path.extname(safeName).toLowerCase();
      const id = crypto.randomBytes(12).toString('hex');
      cb(null, `${id}${ext}`);
    }
  });

  return multer({
    storage,
    limits: {
      fileSize: currentState.config.uploadLimitMB * 1024 * 1024
    },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(sanitizeOriginalName(file.originalname)).toLowerCase();
      if (!currentState.config.allowedExtensions.includes(ext)) {
        cb(new Error(`仅支持以下格式：${currentState.config.allowedExtensions.join(', ')}`));
        return;
      }

      cb(null, true);
    }
  });
}

function filterLogs(entries, { level, search, rangeHours }) {
  const now = Date.now();
  return entries.filter((entry) => {
    if (level && level !== 'ALL' && entry.level !== level) {
      return false;
    }

    if (rangeHours && Number.isFinite(rangeHours)) {
      const cutoff = now - rangeHours * 60 * 60 * 1000;
      if (new Date(entry.timestamp).getTime() < cutoff) {
        return false;
      }
    }

    if (search) {
      const haystack = `${entry.source} ${entry.message} ${JSON.stringify(entry.details || {})}`.toLowerCase();
      if (!haystack.includes(search.toLowerCase())) {
        return false;
      }
    }

    return true;
  });
}

async function buildLogsPayload(currentState, query = {}) {
  const allEntries = await logger.listLogs();
  const sortedEntries = allEntries
    .slice()
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  const level = typeof query.level === 'string' ? query.level.toUpperCase() : 'ALL';
  const search = typeof query.search === 'string' ? query.search.trim() : '';
  const rangeHours = Number(query.rangeHours || 1);

  const filtered = filterLogs(sortedEntries, {
    level,
    search,
    rangeHours: Number.isFinite(rangeHours) ? rangeHours : 1
  });

  const recentUploads = sortedEntries.filter((entry) => entry.source === 'Uploader').length;
  const recentErrors = sortedEntries.filter((entry) => entry.level === 'ERROR').length;

  return {
    summary: {
      localServiceStatus: 'Online',
      cloudflareStatus: 'Normal',
      recentUploads,
      recentErrors
    },
    filters: {
      level,
      search,
      rangeHours: Number.isFinite(rangeHours) ? rangeHours : 1
    },
    entries: filtered,
    selectedEntry: filtered[0] || null,
    pagination: {
      showing: filtered.length,
      total: sortedEntries.length
    }
  };
}

function createApp(currentState) {
  const app = express();
  const upload = createMulter(currentState);

  app.use(cors());
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json(buildStatus(currentState));
  });

  app.get('/api/status', (_req, res) => {
    res.json(buildStatus(currentState));
  });

  app.get('/api/files', async (_req, res, next) => {
    try {
      const files = await Promise.all(
        currentState.files
          .slice()
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
          .map((record) => buildFileViewModel(currentState, record))
      );
      res.json(files);
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/settings', (_req, res) => {
    res.json(buildStatus(currentState));
  });

  app.post('/api/config', async (req, res, next) => {
    try {
      const nextConfig = normalizeConfig({
        ...currentState.config,
        ...req.body
      });

      const previousStatus = buildStatus(currentState);
      currentState.config = nextConfig;
      currentState.port = nextConfig.port;
      applyConfiguredPaths(currentState);
      await updateStorageTargets(currentState, {
        uploadsDir: currentState.config.uploadsDir,
        filesDbPath: currentState.config.filesDbPath
      });
      await saveConfig(currentState);

      await logger.log({
        level: 'INFO',
        source: 'Settings',
        message: '配置已更新',
        details: {
          previous: {
            baseDownloadUrl: previousStatus.baseDownloadUrl,
            uploadLimitMB: previousStatus.uploadLimitMB,
            cloudflaredPath: previousStatus.cloudflaredPath
          },
          current: {
            baseDownloadUrl: currentState.config.baseDownloadUrl,
            uploadLimitMB: currentState.config.uploadLimitMB,
            cloudflaredPath: currentState.config.cloudflaredPath
          }
        }
      });

      res.json(buildStatus(currentState));
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/upload', upload.single('file'), async (req, res, next) => {
    try {
      if (!req.file) {
        res.status(400).json({ message: '请选择要上传的文件。' });
        return;
      }

      const safeOriginalName = sanitizeOriginalName(req.file.originalname);
      const ext = path.extname(safeOriginalName).toLowerCase();
      const id = path.basename(req.file.filename, ext);

      const record = {
        id,
        originalName: safeOriginalName,
        storedName: req.file.filename,
        mimeType: req.file.mimetype,
        size: req.file.size,
        ext,
        createdAt: new Date().toISOString()
      };

      currentState.files.push(record);
      await saveFiles(currentState);
      await logger.log({
        level: 'INFO',
        source: 'Uploader',
        message: `文件 "${safeOriginalName}" 上传成功`,
        details: {
          fileId: id,
          size: req.file.size,
          mimeType: req.file.mimetype
        }
      });

      res.status(201).json(await buildFileViewModel(currentState, record));
    } catch (error) {
      next(error);
    }
  });

  app.delete('/api/files/:id', async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!/^[a-f0-9]{24}$/i.test(id)) {
        res.status(400).json({ message: '无效的文件 ID。' });
        return;
      }

      const index = currentState.files.findIndex((record) => record.id === id);
      if (index === -1) {
        res.status(404).json({ message: '文件不存在或已删除。' });
        return;
      }

      const [record] = currentState.files.splice(index, 1);
      const fullPath = path.join(currentState.uploadsDir, record.storedName);
      const resolved = path.resolve(fullPath);
      const allowedRoot = path.resolve(currentState.uploadsDir);

      if (!resolved.startsWith(allowedRoot)) {
        res.status(400).json({ message: '删除路径校验失败。' });
        return;
      }

      if (fs.existsSync(resolved)) {
        await fsp.unlink(resolved);
      }

      await saveFiles(currentState);
      await logger.log({
        level: 'WARN',
        source: 'Storage',
        message: `文件 "${record.originalName}" 已删除`,
        details: {
          fileId: record.id,
          storedName: record.storedName
        }
      });
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  });

  app.get('/files/:id', async (req, res, next) => {
    try {
      const { id } = req.params;
      const record = currentState.files.find((item) => item.id === id);
      if (!record) {
        res.status(404).send('文件不存在或已删除。');
        return;
      }

      const fullPath = path.resolve(path.join(currentState.uploadsDir, record.storedName));
      const allowedRoot = path.resolve(currentState.uploadsDir);
      if (!fullPath.startsWith(allowedRoot) || !fs.existsSync(fullPath)) {
        res.status(404).send('文件不存在或无法访问。');
        return;
      }

      res.download(fullPath, record.originalName);
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/logs', async (req, res, next) => {
    try {
      res.json(await buildLogsPayload(currentState, req.query));
    } catch (error) {
      next(error);
    }
  });

  app.delete('/api/logs', async (_req, res, next) => {
    try {
      await logger.clearLogs();
      await logger.log({
        level: 'WARN',
        source: 'Logs',
        message: '运行日志已清空',
        details: null
      });
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  });

  app.use(async (error, _req, res, _next) => {
    const message = error.message || '服务器内部错误。';
    await logger.log({
      level: 'ERROR',
      source: 'Server',
      message,
      details: {
        stack: error.stack || ''
      }
    });
    const status = error instanceof multer.MulterError ? 400 : 500;
    res.status(status).json({ message });
  });

  return app;
}

async function startServer({ appRoot, userDataRoot }) {
  if (state?.server) {
    return {
      apiBase: `http://127.0.0.1:${state.port}`,
      port: state.port,
      status: buildStatus(state)
    };
  }

  state = createRuntimeState({ appRoot, userDataRoot });
  await ensureBaseRuntimeFiles(state);
  await loadRuntimeData(state);
  await logger.initLogger(state.logsPath);
  state.port = Number(state.config.port) || DEFAULT_PORT;
  state.app = createApp(state);

  await new Promise((resolve, reject) => {
    const server = state.app.listen(state.port, '0.0.0.0', () => {
      state.server = server;
      resolve();
    });

    server.on('error', reject);
  });

  await logger.log({
    level: 'INFO',
    source: 'Service',
    message: `本地服务已启动：${state.port}`,
    details: {
      apiBase: `http://127.0.0.1:${state.port}`
    }
  });

  return {
    apiBase: `http://127.0.0.1:${state.port}`,
    port: state.port,
    status: buildStatus(state)
  };
}

async function stopServer() {
  if (!state?.server) {
    return;
  }

  await new Promise((resolve, reject) => {
    state.server.close((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });

  await logger.log({
    level: 'INFO',
    source: 'Service',
    message: '本地服务已停止',
    details: null
  });

  state.server = null;
}

function getCurrentStatus() {
  if (!state) {
    return null;
  }

  return buildStatus(state);
}

module.exports = {
  startServer,
  stopServer,
  getCurrentStatus
};
