const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { startServer, stopServer, getCurrentStatus } = require('./server');
const logger = require('./logger');

let mainWindow;
let serverInfo;

const tunnelState = {
  status: 'idle',
  executablePath: '',
  publicUrl: '',
  error: '',
  logs: [],
  pid: null
};

let tunnelProcess = null;
let tunnelStopRequested = false;

function pushTunnelLog(line) {
  if (!line) {
    return;
  }

  tunnelState.logs.push(line);
  if (tunnelState.logs.length > 80) {
    tunnelState.logs = tunnelState.logs.slice(-80);
  }
}

function serializeTunnelState() {
  return { ...tunnelState, logs: [...tunnelState.logs] };
}

function broadcastTunnelState() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }

  mainWindow.webContents.send('cloudflare:tunnel-state', serializeTunnelState());
}

function updateTunnelState(patch) {
  Object.assign(tunnelState, patch);
  broadcastTunnelState();
}

function extractPublicUrl(text) {
  const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
  return match ? match[0] : '';
}

function runWhereCloudflared() {
  return new Promise((resolve) => {
    const child = spawn('where.exe', ['cloudflared'], {
      windowsHide: true
    });

    let stdout = '';

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });

    child.on('error', () => resolve(''));
    child.on('close', () => {
      const first = stdout
        .split(/\r?\n/)
        .map((line) => line.trim())
        .find(Boolean);
      resolve(first || '');
    });
  });
}

async function resolveCloudflaredPath(preferredPath = '') {
  if (preferredPath && fs.existsSync(preferredPath)) {
    return fs.realpathSync(preferredPath);
  }

  if (tunnelState.executablePath && fs.existsSync(tunnelState.executablePath)) {
    return fs.realpathSync(tunnelState.executablePath);
  }

  const detected = await runWhereCloudflared();
  if (!detected || !fs.existsSync(detected)) {
    return '';
  }

  return fs.realpathSync(detected);
}

async function chooseCloudflaredExecutable() {
  const result = await dialog.showOpenDialog({
    title: '选择 cloudflared.exe',
    properties: ['openFile'],
    filters: [
      { name: 'Cloudflared', extensions: ['exe'] },
      { name: '所有文件', extensions: ['*'] }
    ]
  });

  if (result.canceled || result.filePaths.length === 0) {
    return '';
  }

  return result.filePaths[0];
}

async function chooseDirectory(defaultPath = '') {
  const result = await dialog.showOpenDialog({
    title: '选择目录',
    defaultPath: defaultPath || undefined,
    properties: ['openDirectory', 'createDirectory']
  });

  if (result.canceled || result.filePaths.length === 0) {
    return '';
  }

  return result.filePaths[0];
}

async function chooseDataFilePath(defaultPath = '') {
  const result = await dialog.showSaveDialog({
    title: '选择数据文件位置',
    defaultPath: defaultPath || 'files.json',
    filters: [{ name: 'JSON 文件', extensions: ['json'] }]
  });

  if (result.canceled || !result.filePath) {
    return '';
  }

  return result.filePath;
}

async function stopTunnel() {
  tunnelStopRequested = true;

  if (tunnelProcess) {
    tunnelProcess.kill();
    tunnelProcess = null;
  }

  await logger.log({
    level: 'INFO',
    source: 'Cloudflare',
    message: '公网隧道已停止',
    details: null
  });

  updateTunnelState({
    status: 'idle',
    publicUrl: '',
    error: '',
    pid: null
  });
}

async function startTunnel(options = {}) {
  if (!serverInfo?.apiBase) {
    throw new Error('本地服务尚未启动，无法创建隧道。');
  }

  if (tunnelProcess) {
    return serializeTunnelState();
  }

  const executablePath = await resolveCloudflaredPath(options.executablePath);
  if (!executablePath) {
    throw new Error('未找到 cloudflared。请先安装，或在软件中手动选择 cloudflared.exe。');
  }

  tunnelStopRequested = false;
  updateTunnelState({
    status: 'starting',
    executablePath,
    publicUrl: '',
    error: '',
    logs: [],
    pid: null
  });

  pushTunnelLog(`启动命令：${executablePath} tunnel --url ${serverInfo.apiBase}`);
  broadcastTunnelState();
  await logger.log({
    level: 'INFO',
    source: 'Cloudflare',
    message: '开始创建 Cloudflare Tunnel',
    details: {
      executablePath,
      apiBase: serverInfo.apiBase
    }
  });

  const child = spawn(
    executablePath,
    ['tunnel', '--url', serverInfo.apiBase, '--no-autoupdate'],
    {
      cwd: path.dirname(executablePath),
      windowsHide: true
    }
  );

  tunnelProcess = child;
  updateTunnelState({ pid: child.pid || null });

  const handleOutput = async (chunk) => {
    const text = chunk.toString();
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) {
        continue;
      }

      pushTunnelLog(line);
      const publicUrl = extractPublicUrl(line);
      if (publicUrl) {
        await logger.log({
          level: 'INFO',
          source: 'Cloudflare',
          message: '公网地址已生成',
          details: {
            publicUrl
          }
        });
        updateTunnelState({
          status: 'running',
          publicUrl,
          error: '',
          executablePath
        });
      } else {
        broadcastTunnelState();
      }
    }
  };

  child.stdout.on('data', (chunk) => {
    handleOutput(chunk).catch(() => {});
  });
  child.stderr.on('data', (chunk) => {
    handleOutput(chunk).catch(() => {});
  });

  child.on('error', async (error) => {
    tunnelProcess = null;
    await logger.log({
      level: 'ERROR',
      source: 'Cloudflare',
      message: error.message,
      details: null
    });
    updateTunnelState({
      status: 'error',
      error: error.message,
      pid: null
    });
  });

  child.on('close', async (code) => {
    tunnelProcess = null;
    if (tunnelStopRequested) {
      tunnelStopRequested = false;
      updateTunnelState({
        status: 'idle',
        publicUrl: '',
        error: '',
        pid: null
      });
      return;
    }

    const message = `cloudflared 已退出，退出码：${code ?? 'unknown'}`;
    await logger.log({
      level: 'ERROR',
      source: 'Cloudflare',
      message,
      details: null
    });
    updateTunnelState({
      status: 'error',
      error: message,
      pid: null
    });
  });

  return serializeTunnelState();
}

function registerIpc() {
  ipcMain.handle('cloudflare:status', async () => serializeTunnelState());
  ipcMain.handle('cloudflare:choose-executable', async () => {
    const executablePath = await chooseCloudflaredExecutable();
    if (executablePath) {
      updateTunnelState({ executablePath });
    }
    return serializeTunnelState();
  });
  ipcMain.handle('cloudflare:start', async (_event, options) => startTunnel(options));
  ipcMain.handle('cloudflare:stop', async () => {
    await stopTunnel();
    return serializeTunnelState();
  });
  ipcMain.handle('system:choose-directory', async (_event, defaultPath) => chooseDirectory(defaultPath));
  ipcMain.handle('system:choose-data-file', async (_event, defaultPath) => chooseDataFilePath(defaultPath));
  ipcMain.handle('system:open-path', async (_event, targetPath) => {
    if (!targetPath) {
      return { success: false, error: '路径为空' };
    }
    const result = await shell.openPath(targetPath);
    return result ? { success: false, error: result } : { success: true };
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 860,
    minWidth: 980,
    minHeight: 720,
    autoHideMenuBar: true,
    backgroundColor: '#f4f7fb',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

async function boot() {
  try {
    await app.whenReady();
    registerIpc();

    const userDataRoot = app.getPath('userData');
    serverInfo = await startServer({
      appRoot: __dirname,
      userDataRoot
    });

    process.env.QR_FILE_SHARE_API_BASE = serverInfo.apiBase;
    createWindow();

    if (serverInfo?.status?.autoStartTunnel) {
      startTunnel({
        executablePath: serverInfo.status.cloudflaredPath
      }).catch(() => {});
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  } catch (error) {
    dialog.showErrorBox(
      'Keats的文件分享站 启动失败',
      `${error.message}\n\n请检查端口是否被占用，或删除配置后重试。`
    );
    app.quit();
  }
}

app.on('window-all-closed', async () => {
  if (process.platform !== 'darwin') {
    await stopTunnel();
    await stopServer();
    app.quit();
  }
});

app.on('before-quit', async () => {
  await stopTunnel();
  await stopServer();
});

boot();
