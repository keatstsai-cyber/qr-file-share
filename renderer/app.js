const apiBase = window.desktopApp?.apiBase || 'http://127.0.0.1:8000';

const state = {
  files: [],
  tunnel: null,
  settingsStatus: null,
  logs: {
    entries: [],
    selectedEntry: null,
    level: 'ALL',
    rangeHours: 1,
    search: ''
  }
};

const elements = {
  navButtons: Array.from(document.querySelectorAll('.sidebar-link')),
  pageViews: Array.from(document.querySelectorAll('.page-view')),
  statusDot: document.getElementById('statusDot'),
  statusText: document.getElementById('statusText'),
  statusMeta: document.getElementById('statusMeta'),
  serviceStartTime: document.getElementById('serviceStartTime'),
  tunnelBadge: document.getElementById('tunnelBadge'),
  tunnelHint: document.getElementById('tunnelHint'),
  publicUrlInput: document.getElementById('publicUrlInput'),
  tunnelLogOutput: document.getElementById('tunnelLogOutput'),
  startTunnelButton: document.getElementById('startTunnelButton'),
  stopTunnelButton: document.getElementById('stopTunnelButton'),
  baseUrlInput: document.getElementById('baseUrlInput'),
  uploadLimitInput: document.getElementById('uploadLimitInput'),
  cloudflaredPathInput: document.getElementById('cloudflaredPathInput'),
  pickCloudflaredButton: document.getElementById('pickCloudflaredButton'),
  saveConfigButton: document.getElementById('saveConfigButton'),
  localServiceUrl: document.getElementById('localServiceUrl'),
  copyServiceUrlButton: document.getElementById('copyServiceUrlButton'),
  dropZone: document.getElementById('dropZone'),
  fileInput: document.getElementById('fileInput'),
  pickFileButton: document.getElementById('pickFileButton'),
  messageBar: document.getElementById('messageBar'),
  refreshFilesButton: document.getElementById('refreshFilesButton'),
  fileList: document.getElementById('fileList'),
  fileCount: document.getElementById('fileCount'),
  filesTotalSize: document.getElementById('filesTotalSize'),
  fileCardTemplate: document.getElementById('fileCardTemplate'),
  qrModal: document.getElementById('qrModal'),
  qrModalImage: document.getElementById('qrModalImage'),
  qrModalFileName: document.getElementById('qrModalFileName'),
  qrModalFileType: document.getElementById('qrModalFileType'),
  qrModalFileTypeIcon: document.getElementById('qrModalFileTypeIcon'),
  qrModalLink: document.getElementById('qrModalLink'),
  copyLinkButton: document.getElementById('copyLinkButton'),
  saveQrButton: document.getElementById('saveQrButton'),
  closeQrModalButton: document.getElementById('closeQrModalButton'),
  closeQrModalSecondaryButton: document.getElementById('closeQrModalSecondaryButton'),
  deleteModal: document.getElementById('deleteModal'),
  deleteModalMessage: document.getElementById('deleteModalMessage'),
  closeDeleteModalButton: document.getElementById('closeDeleteModalButton'),
  confirmDeleteButton: document.getElementById('confirmDeleteButton'),
  cancelDeleteButton: document.getElementById('cancelDeleteButton'),
  settingsBaseUrlInput: document.getElementById('settingsBaseUrlInput'),
  settingsPortInput: document.getElementById('settingsPortInput'),
  settingsUploadLimitInput: document.getElementById('settingsUploadLimitInput'),
  settingsAllowedTypesInput: document.getElementById('settingsAllowedTypesInput'),
  settingsCloudflaredPathInput: document.getElementById('settingsCloudflaredPathInput'),
  settingsPickCloudflaredButton: document.getElementById('settingsPickCloudflaredButton'),
  settingsAutoStartToggle: document.getElementById('settingsAutoStartToggle'),
  settingsTunnelStatus: document.getElementById('settingsTunnelStatus'),
  settingsPublicUrl: document.getElementById('settingsPublicUrl'),
  settingsTestTunnelButton: document.getElementById('settingsTestTunnelButton'),
  settingsKeepLinksToggle: document.getElementById('settingsKeepLinksToggle'),
  settingsDeleteInvalidationToggle: document.getElementById('settingsDeleteInvalidationToggle'),
  settingsCleanupExpirySelect: document.getElementById('settingsCleanupExpirySelect'),
  settingsUploadsDirInput: document.getElementById('settingsUploadsDirInput'),
  settingsOpenUploadsDirButton: document.getElementById('settingsOpenUploadsDirButton'),
  settingsPickUploadsDirButton: document.getElementById('settingsPickUploadsDirButton'),
  settingsFilesDbPathInput: document.getElementById('settingsFilesDbPathInput'),
  settingsPickFilesDbPathButton: document.getElementById('settingsPickFilesDbPathButton'),
  settingsStorageFill: document.getElementById('settingsStorageFill'),
  settingsStorageMeta: document.getElementById('settingsStorageMeta'),
  settingsLastSavedText: document.getElementById('settingsLastSavedText'),
  settingsResetButton: document.getElementById('settingsResetButton'),
  settingsSaveButton: document.getElementById('settingsSaveButton'),
  logsSearchInput: document.getElementById('logsSearchInput'),
  logsServiceDot: document.getElementById('logsServiceDot'),
  logsServiceStatusText: document.getElementById('logsServiceStatusText'),
  logsTunnelDot: document.getElementById('logsTunnelDot'),
  logsTunnelStatusText: document.getElementById('logsTunnelStatusText'),
  logsRecentUploads: document.getElementById('logsRecentUploads'),
  logsRecentErrors: document.getElementById('logsRecentErrors'),
  logsLevelButtons: Array.from(document.querySelectorAll('[data-log-level]')),
  logsRangeSelect: document.getElementById('logsRangeSelect'),
  logsExportButton: document.getElementById('logsExportButton'),
  logsClearButton: document.getElementById('logsClearButton'),
  logsTableBody: document.getElementById('logsTableBody'),
  logsPaginationText: document.getElementById('logsPaginationText'),
  logDetailId: document.getElementById('logDetailId'),
  logDetailTimestamp: document.getElementById('logDetailTimestamp'),
  logDetailMessage: document.getElementById('logDetailMessage'),
  logDetailSource: document.getElementById('logDetailSource'),
  logsTraceSourceButton: document.getElementById('logsTraceSourceButton'),
  logsCopyDetailButton: document.getElementById('logsCopyDetailButton')
};

const clientStartTime = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit'
}).format(new Date());

const defaultSettingsDraft = {
  baseDownloadUrl: '',
  port: 8000,
  uploadLimitMB: 100,
  allowedExtensions: '.doc,.docx,.pdf,.ppt,.pptx,.md,.png,.jpg,.jpeg,.webp,.txt,.csv,.xls,.xlsx,.zip',
  cloudflaredPath: '',
  autoStartTunnel: false,
  keepLinksIndefinitely: true,
  allowDeleteImmediateInvalidation: true,
  cleanupExpiryHours: 24,
  uploadsDirectory: '',
  filesDbPath: ''
};

const fileVisualMap = {
  doc: { icon: 'description', className: 'type-word', label: 'DOC' },
  docx: { icon: 'description', className: 'type-word', label: 'DOCX' },
  pdf: { icon: 'picture_as_pdf', className: 'type-pdf', label: 'PDF' },
  ppt: { icon: 'present_to_all', className: 'type-ppt', label: 'PPT' },
  pptx: { icon: 'present_to_all', className: 'type-ppt', label: 'PPTX' },
  md: { icon: 'article', className: 'type-md', label: 'MD' },
  png: { icon: 'image', className: 'type-image', label: 'PNG' },
  jpg: { icon: 'image', className: 'type-image', label: 'JPG' },
  jpeg: { icon: 'image', className: 'type-image', label: 'JPEG' },
  webp: { icon: 'image', className: 'type-image', label: 'WEBP' },
  txt: { icon: 'article', className: 'type-md', label: 'TXT' },
  csv: { icon: 'table_chart', className: 'type-word', label: 'CSV' },
  xls: { icon: 'table_chart', className: 'type-word', label: 'XLS' },
  xlsx: { icon: 'table_chart', className: 'type-word', label: 'XLSX' },
  zip: { icon: 'folder_zip', className: 'type-ppt', label: 'ZIP' }
};

let activeQrFile = null;
let pendingDeleteFile = null;

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 B';
  }

  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** exponent;
  return `${value.toFixed(value >= 10 || exponent === 0 ? 0 : 1)} ${units[exponent]}`;
}

function formatRelativeTime(value) {
  const target = new Date(value).getTime();
  const now = Date.now();
  const diffMinutes = Math.round((now - target) / 60000);

  if (diffMinutes < 1) {
    return '刚刚';
  }
  if (diffMinutes < 60) {
    return `${diffMinutes} 分钟前`;
  }

  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours} 小时前`;
  }

  const diffDays = Math.round(diffHours / 24);
  if (diffDays === 1) {
    return '昨天';
  }
  if (diffDays < 7) {
    return `${diffDays} 天前`;
  }

  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date(value));
}

function formatTimestamp(value) {
  if (!value) {
    return '-';
  }

  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  }).format(new Date(value));
}

function setMessage(message, type = '') {
  elements.messageBar.textContent = message;
  elements.messageBar.className = `message-bar ${type}`.trim();
}

async function request(path, options = {}) {
  const response = await fetch(`${apiBase}${path}`, {
    headers: {
      ...(options.headers || {})
    },
    ...options
  });

  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || '请求失败');
  }

  return data;
}

function getFileVisual(file) {
  const ext = String(file.ext || '').replace('.', '').toLowerCase();
  return fileVisualMap[ext] || { icon: 'draft', className: 'type-md', label: ext.toUpperCase().slice(0, 4) || 'FILE' };
}

function setToggleState(element, isActive) {
  element.classList.toggle('active', Boolean(isActive));
  element.setAttribute('aria-pressed', isActive ? 'true' : 'false');
}

function applyConfigInputs(status) {
  elements.baseUrlInput.value = status.baseDownloadUrl || '';
  elements.uploadLimitInput.value = status.uploadLimitMB;
  elements.cloudflaredPathInput.value = status.cloudflaredPath || '';
  elements.fileInput.accept = (status.allowedExtensions || []).join(',');
}

function applySettingsDraft(status) {
  state.settingsStatus = status;

  elements.settingsBaseUrlInput.value = status.baseDownloadUrl || '';
  elements.settingsPortInput.value = String(status.port || 8000);
  elements.settingsUploadLimitInput.value = String(status.uploadLimitMB || 100);
  elements.settingsAllowedTypesInput.value = (status.allowedExtensions || []).map((ext) => ext.replace(/^\./, '')).join(', ');
  elements.settingsCloudflaredPathInput.value = status.cloudflaredPath || '';
  elements.settingsUploadsDirInput.value = status.uploadsDirectory || '';
  elements.settingsFilesDbPathInput.value = status.filesDbPath || '';
  elements.settingsCleanupExpirySelect.value = String(status.cleanupExpiryHours || 24);
  setToggleState(elements.settingsAutoStartToggle, Boolean(status.autoStartTunnel));
  setToggleState(elements.settingsKeepLinksToggle, Boolean(status.keepLinksIndefinitely));
  setToggleState(elements.settingsDeleteInvalidationToggle, Boolean(status.allowDeleteImmediateInvalidation));

  const storage = status.storage || {};
  const total = Number(storage.totalBytes || 0);
  const free = Number(storage.freeBytes || 0);
  const used = Number(storage.usedBytes || 0);
  const ratio = total > 0 ? Math.min(Math.max((used / total) * 100, 0), 100) : 0;
  elements.settingsStorageFill.style.width = `${ratio}%`;
  elements.settingsStorageMeta.textContent = `${formatBytes(free)} / ${formatBytes(total)}`;
}

async function loadSettings() {
  const status = await request('/api/settings');
  applySettingsDraft(status);
}

async function loadStatus() {
  try {
    const status = await request('/api/status');
    elements.statusDot.className = 'status-dot online';
    elements.statusText.textContent = '本地服务运行中';
    elements.statusMeta.textContent = `服务地址：${apiBase}`;
    elements.serviceStartTime.textContent = `启动时间：${clientStartTime}`;
    elements.localServiceUrl.textContent = apiBase;
    applyConfigInputs(status);
    applySettingsDraft(status);
  } catch (error) {
    elements.statusDot.className = 'status-dot error';
    elements.statusText.textContent = '本地服务不可用';
    elements.statusMeta.textContent = `服务地址：${error.message}`;
    elements.serviceStartTime.textContent = '启动时间：';
    setMessage(`无法连接本地服务：${error.message}`, 'error');
  }
}

function renderTunnelState(tunnel) {
  state.tunnel = tunnel;

  const badgeText = {
    idle: '未启动',
    starting: '启动中',
    running: '已连接',
    error: '异常'
  };

  elements.tunnelBadge.textContent = badgeText[tunnel.status] || tunnel.status;
  elements.tunnelBadge.className = `pill ${tunnel.status === 'error' ? 'danger' : tunnel.status}`;
  elements.publicUrlInput.value = tunnel.publicUrl || '';
  elements.tunnelLogOutput.textContent = (tunnel.logs || []).join('\n') || '等待日志输出…';
  elements.cloudflaredPathInput.value = tunnel.executablePath || elements.cloudflaredPathInput.value;
  elements.settingsCloudflaredPathInput.value = tunnel.executablePath || elements.settingsCloudflaredPathInput.value;
  elements.settingsTunnelStatus.textContent = tunnel.status.toUpperCase();
  elements.settingsPublicUrl.textContent = tunnel.publicUrl || '未连接';

  const isRunning = tunnel.status === 'running';
  elements.logsTunnelStatusText.textContent = isRunning ? 'Normal' : tunnel.status === 'error' ? 'Error' : 'Idle';
  elements.logsTunnelDot.className = `summary-dot ${isRunning ? 'online' : ''}`.trim();

  if (tunnel.status === 'running' && tunnel.publicUrl) {
    elements.tunnelHint.textContent = '公网地址已生成，后续二维码会自动使用这个地址。';
  } else if (tunnel.status === 'starting') {
    elements.tunnelHint.textContent = '正在等待 Cloudflare 返回公网地址，请稍候几秒。';
  } else if (tunnel.status === 'error') {
    elements.tunnelHint.textContent = tunnel.error || 'cloudflared 启动失败，请检查路径和日志。';
  } else {
    elements.tunnelHint.textContent = '点击“一键启动 Cloudflare”后，会自动创建 Quick Tunnel。';
  }
}

async function loadTunnelState() {
  const tunnel = await window.desktopApp.getTunnelStatus();
  renderTunnelState(tunnel);
}

function closeQrModal() {
  elements.qrModal.classList.add('hidden');
  elements.qrModal.setAttribute('aria-hidden', 'true');
  activeQrFile = null;
}

function openDeleteModal(file) {
  pendingDeleteFile = file;
  elements.deleteModalMessage.innerHTML = `确认删除文件<span class="quoted-file">“${file.originalName}”</span>吗？`;
  elements.deleteModal.classList.remove('hidden');
  elements.deleteModal.setAttribute('aria-hidden', 'false');
}

function closeDeleteModal() {
  elements.deleteModal.classList.add('hidden');
  elements.deleteModal.setAttribute('aria-hidden', 'true');
  pendingDeleteFile = null;
}

function openQrModal(file) {
  const visual = getFileVisual(file);
  activeQrFile = file;
  elements.qrModalImage.src = file.qrDataUrl;
  elements.qrModalFileName.textContent = file.originalName;
  elements.qrModalFileType.textContent = visual.label;
  elements.qrModalFileTypeIcon.textContent = visual.icon;
  elements.qrModalFileTypeIcon.className = `material-symbols-outlined modal-file-icon ${visual.className}`;
  elements.qrModalLink.value = file.downloadUrl;
  elements.qrModal.classList.remove('hidden');
  elements.qrModal.setAttribute('aria-hidden', 'false');
}

async function copyDownloadLink() {
  if (!activeQrFile) {
    return;
  }

  await navigator.clipboard.writeText(activeQrFile.downloadUrl);
  setMessage(`已复制下载链接：${activeQrFile.originalName}`, 'success');
}

function saveQrCode() {
  if (!activeQrFile) {
    return;
  }

  const safeBaseName = activeQrFile.originalName
    .replace(/\.[^.]+$/, '')
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '_');

  const link = document.createElement('a');
  link.href = activeQrFile.qrDataUrl;
  link.download = `${safeBaseName || 'file'}-二维码.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function renderFiles() {
  elements.fileList.innerHTML = '';

  const totalSize = state.files.reduce((sum, file) => sum + (Number(file.size) || 0), 0);
  elements.fileCount.textContent = `共 ${state.files.length} 个文件`;
  elements.filesTotalSize.textContent = `总大小：${formatBytes(totalSize)}`;

  if (state.files.length === 0) {
    const emptyState = document.createElement('div');
    emptyState.className = 'empty-state';
    emptyState.textContent = '还没有上传文件。上传成功后，这里会显示文件列表和分享入口。';
    elements.fileList.appendChild(emptyState);
    return;
  }

  for (const file of state.files) {
    const fragment = elements.fileCardTemplate.content.cloneNode(true);
    const visual = getFileVisual(file);

    const typeIcon = fragment.querySelector('.file-type-icon');
    typeIcon.textContent = visual.icon;
    typeIcon.classList.add(visual.className);

    fragment.querySelector('.file-name').textContent = file.originalName;
    fragment.querySelector('.file-time-cell').textContent = formatRelativeTime(file.createdAt);
    fragment.querySelector('.file-size-cell').textContent = formatBytes(file.size);
    fragment.querySelector('.link-input').value = file.downloadUrl;

    fragment.querySelector('.qr-button').addEventListener('click', () => {
      openQrModal(file);
    });

    fragment.querySelector('.delete-button').addEventListener('click', () => {
      openDeleteModal(file);
    });

    elements.fileList.appendChild(fragment);
  }
}

async function loadFiles() {
  try {
    state.files = await request('/api/files');
    renderFiles();
  } catch (error) {
    setMessage(`加载文件列表失败：${error.message}`, 'error');
  }
}

function getSettingsPayload() {
  return {
    baseDownloadUrl: elements.settingsBaseUrlInput.value.trim(),
    port: Number(elements.settingsPortInput.value || 8000),
    uploadLimitMB: Number(elements.settingsUploadLimitInput.value || 100),
    allowedExtensions: elements.settingsAllowedTypesInput.value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
    cloudflaredPath: elements.settingsCloudflaredPathInput.value.trim(),
    autoStartTunnel: elements.settingsAutoStartToggle.classList.contains('active'),
    keepLinksIndefinitely: elements.settingsKeepLinksToggle.classList.contains('active'),
    allowDeleteImmediateInvalidation: elements.settingsDeleteInvalidationToggle.classList.contains('active'),
    cleanupExpiryHours: Number(elements.settingsCleanupExpirySelect.value || 24),
    uploadsDir: elements.settingsUploadsDirInput.value.trim(),
    filesDbPath: elements.settingsFilesDbPathInput.value.trim()
  };
}

async function saveConfig(customPayload = {}) {
  try {
    const payload = {
      ...getSettingsPayload(),
      ...customPayload
    };

    const status = await request('/api/config', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    applyConfigInputs(status);
    applySettingsDraft(status);
    elements.settingsLastSavedText.textContent = `最后保存时间：${formatTimestamp(new Date().toISOString())}`;
    setMessage('设置已保存。', 'success');
    await loadFiles();
    await loadLogs();
  } catch (error) {
    setMessage(`保存配置失败：${error.message}`, 'error');
  }
}

async function pickCloudflaredExecutable() {
  try {
    const tunnel = await window.desktopApp.chooseCloudflaredExecutable();
    renderTunnelState(tunnel);
    if (tunnel.executablePath) {
      elements.cloudflaredPathInput.value = tunnel.executablePath;
      elements.settingsCloudflaredPathInput.value = tunnel.executablePath;
    }
  } catch (error) {
    setMessage(`选择 cloudflared 失败：${error.message}`, 'error');
  }
}

async function pickUploadsDirectory() {
  try {
    const selected = await window.desktopApp.chooseDirectory(elements.settingsUploadsDirInput.value.trim());
    if (selected) {
      elements.settingsUploadsDirInput.value = selected;
    }
  } catch (error) {
    setMessage(`选择上传目录失败：${error.message}`, 'error');
  }
}

async function pickFilesDbPath() {
  try {
    const selected = await window.desktopApp.chooseDataFilePath(elements.settingsFilesDbPathInput.value.trim());
    if (selected) {
      elements.settingsFilesDbPathInput.value = selected;
    }
  } catch (error) {
    setMessage(`选择数据文件失败：${error.message}`, 'error');
  }
}

async function openUploadsDirectory() {
  const result = await window.desktopApp.openPath(elements.settingsUploadsDirInput.value.trim());
  if (!result.success) {
    setMessage(`打开目录失败：${result.error}`, 'error');
  }
}

async function startTunnel() {
  try {
    setMessage('正在启动 Cloudflare Tunnel…');
    const tunnel = await window.desktopApp.startTunnel({
      executablePath: elements.settingsCloudflaredPathInput.value.trim()
    });
    renderTunnelState(tunnel);
    setMessage('Cloudflare Tunnel 启动请求已发送，请等待公网地址出现。', 'success');
  } catch (error) {
    setMessage(`启动 Cloudflare Tunnel 失败：${error.message}`, 'error');
  }
}

async function stopTunnel() {
  try {
    const tunnel = await window.desktopApp.stopTunnel();
    renderTunnelState(tunnel);
    setMessage('公网分享已停止。', 'success');
  } catch (error) {
    setMessage(`停止 Cloudflare Tunnel 失败：${error.message}`, 'error');
  }
}

async function syncBaseUrlFromTunnel(tunnel) {
  if (tunnel.status !== 'running' || !tunnel.publicUrl) {
    return;
  }
  if (elements.baseUrlInput.value.trim() === tunnel.publicUrl) {
    return;
  }

  elements.baseUrlInput.value = tunnel.publicUrl;
  elements.settingsBaseUrlInput.value = tunnel.publicUrl;
  await saveConfig({ baseDownloadUrl: tunnel.publicUrl });
}

async function uploadFile(file) {
  const formData = new FormData();
  formData.append('file', file);
  setMessage(`正在上传：${file.name}`);

  try {
    const response = await fetch(`${apiBase}/api/upload`, {
      method: 'POST',
      body: formData
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.message || '上传失败');
    }

    setMessage(`上传成功：${file.name}`, 'success');
    await loadFiles();
    await loadLogs();
  } catch (error) {
    setMessage(`上传失败：${error.message}`, 'error');
  } finally {
    elements.fileInput.value = '';
  }
}

function openFilePicker() {
  elements.fileInput.click();
}

function buildLogRow(entry) {
  const row = document.createElement('div');
  row.className = 'log-entry-row';
  if (entry.level === 'ERROR') {
    row.classList.add('error-row');
  }
  if (state.logs.selectedEntry?.id === entry.id) {
    row.classList.add('active-row');
  }

  row.innerHTML = `
    <span>${formatTimestamp(entry.timestamp)}</span>
    <span class="level-pill ${entry.level.toLowerCase()}">${entry.level}</span>
    <span>${entry.source}</span>
    <span>${entry.message}</span>
  `;

  row.addEventListener('click', () => {
    state.logs.selectedEntry = entry;
    renderLogs();
  });

  return row;
}

function renderLogDetail(entry) {
  if (!entry) {
    elements.logDetailId.textContent = '-';
    elements.logDetailTimestamp.textContent = '-';
    elements.logDetailSource.textContent = '-';
    elements.logDetailMessage.textContent = '{}';
    return;
  }

  elements.logDetailId.textContent = entry.id;
  elements.logDetailTimestamp.textContent = formatTimestamp(entry.timestamp);
  elements.logDetailSource.textContent = entry.source;
  elements.logDetailMessage.textContent = JSON.stringify(
    entry.details || { message: entry.message },
    null,
    2
  );
}

function renderLogs(payload = null) {
  if (payload) {
    state.logs.entries = payload.entries || [];
    state.logs.selectedEntry = payload.selectedEntry || payload.entries?.[0] || null;
    elements.logsRecentUploads.textContent = String(payload.summary?.recentUploads ?? 0);
    elements.logsRecentErrors.textContent = String(payload.summary?.recentErrors ?? 0);
  elements.logsServiceStatusText.textContent = payload.summary?.localServiceStatus || 'Online';
  if (!state.tunnel) {
    elements.logsTunnelStatusText.textContent = payload.summary?.cloudflareStatus || 'Normal';
  }
    elements.logsPaginationText.textContent = `显示 1 - ${payload.pagination?.showing || 0} / 共 ${payload.pagination?.total || 0} 条`;
  }

  elements.logsTableBody.innerHTML = '';
  if (state.logs.entries.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = '当前筛选条件下没有日志记录。';
    elements.logsTableBody.appendChild(empty);
  } else {
    state.logs.entries.forEach((entry) => {
      elements.logsTableBody.appendChild(buildLogRow(entry));
    });
  }

  renderLogDetail(state.logs.selectedEntry);
}

async function loadLogs() {
  try {
    const params = new URLSearchParams({
      level: state.logs.level,
      rangeHours: String(state.logs.rangeHours)
    });
    if (state.logs.search.trim()) {
      params.set('search', state.logs.search.trim());
    }

    const payload = await request(`/api/logs?${params.toString()}`);
    renderLogs(payload);
  } catch (error) {
    setMessage(`加载日志失败：${error.message}`, 'error');
  }
}

async function clearLogs() {
  try {
    await request('/api/logs', { method: 'DELETE' });
    await loadLogs();
    setMessage('运行日志已清空。', 'success');
  } catch (error) {
    setMessage(`清空日志失败：${error.message}`, 'error');
  }
}

function exportLogs() {
  const blob = new Blob([JSON.stringify(state.logs.entries, null, 2)], {
    type: 'application/json'
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `keats-logs-${Date.now()}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function copyLogDetail() {
  if (!state.logs.selectedEntry) {
    return;
  }

  navigator.clipboard.writeText(JSON.stringify(state.logs.selectedEntry, null, 2));
  setMessage('日志详情已复制。', 'success');
}

function traceLogSource() {
  if (!state.logs.selectedEntry) {
    return;
  }

  elements.logsSearchInput.value = state.logs.selectedEntry.source;
  state.logs.search = state.logs.selectedEntry.source;
  loadLogs();
}

function toggleSettingsControl(element) {
  element.classList.toggle('active');
}

function resetSettingsDraft() {
  applySettingsDraft({
    ...defaultSettingsDraft,
    uploadsDirectory: state.settingsStatus?.uploadsDirectory || '',
    filesDbPath: state.settingsStatus?.filesDbPath || '',
    storage: state.settingsStatus?.storage || { totalBytes: 0, freeBytes: 0, usedBytes: 0 }
  });
}

function wireUploadEvents() {
  elements.pickFileButton.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    openFilePicker();
  });

  elements.dropZone.addEventListener('click', (event) => {
    if (event.target.closest('button')) {
      return;
    }
    openFilePicker();
  });

  elements.dropZone.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openFilePicker();
    }
  });

  elements.fileInput.addEventListener('change', async (event) => {
    const [file] = event.target.files;
    if (file) {
      await uploadFile(file);
    }
  });

  const activate = (event) => {
    event.preventDefault();
    elements.dropZone.classList.add('dragging');
  };

  const deactivate = (event) => {
    event.preventDefault();
    elements.dropZone.classList.remove('dragging');
  };

  ['dragenter', 'dragover'].forEach((eventName) => {
    elements.dropZone.addEventListener(eventName, activate);
  });

  ['dragleave', 'dragend'].forEach((eventName) => {
    elements.dropZone.addEventListener(eventName, deactivate);
  });

  elements.dropZone.addEventListener('drop', async (event) => {
    deactivate(event);
    const [file] = event.dataTransfer.files;
    if (file) {
      await uploadFile(file);
    }
  });
}

function wireModalEvents() {
  elements.copyLinkButton.addEventListener('click', copyDownloadLink);
  elements.saveQrButton.addEventListener('click', saveQrCode);
  elements.closeQrModalButton.addEventListener('click', closeQrModal);
  elements.closeQrModalSecondaryButton.addEventListener('click', closeQrModal);

  elements.qrModal.addEventListener('click', (event) => {
    if (event.target === elements.qrModal) {
      closeQrModal();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (!elements.qrModal.classList.contains('hidden')) {
        closeQrModal();
      }
      if (!elements.deleteModal.classList.contains('hidden')) {
        closeDeleteModal();
      }
    }
  });

  elements.closeDeleteModalButton.addEventListener('click', closeDeleteModal);
  elements.cancelDeleteButton.addEventListener('click', closeDeleteModal);
  elements.deleteModal.addEventListener('click', (event) => {
    if (event.target === elements.deleteModal) {
      closeDeleteModal();
    }
  });
  elements.confirmDeleteButton.addEventListener('click', async () => {
    if (!pendingDeleteFile) {
      return;
    }

    const file = pendingDeleteFile;
    try {
      await request(`/api/files/${file.id}`, { method: 'DELETE' });
      closeDeleteModal();
      setMessage(`已删除：${file.originalName}`, 'success');
      await loadFiles();
      await loadLogs();
    } catch (error) {
      setMessage(error.message, 'error');
    }
  });
}

function wireActions() {
  elements.navButtons.forEach((button) => {
    button.addEventListener('click', async () => {
      const targetView = button.dataset.view;
      elements.navButtons.forEach((item) => {
        item.classList.toggle('active', item === button);
      });
      elements.pageViews.forEach((panel) => {
        panel.classList.toggle('active', panel.dataset.viewPanel === targetView);
      });

      if (targetView === 'settings') {
        await loadSettings();
      }
      if (targetView === 'logs') {
        await loadLogs();
      }
    });
  });

  elements.startTunnelButton.addEventListener('click', startTunnel);
  elements.stopTunnelButton.addEventListener('click', stopTunnel);
  elements.pickCloudflaredButton.addEventListener('click', pickCloudflaredExecutable);
  elements.saveConfigButton.addEventListener('click', () => saveConfig({
    baseDownloadUrl: elements.baseUrlInput.value.trim(),
    uploadLimitMB: Number(elements.uploadLimitInput.value || 100),
    cloudflaredPath: elements.cloudflaredPathInput.value.trim()
  }));

  elements.copyServiceUrlButton.addEventListener('click', async () => {
    await navigator.clipboard.writeText(apiBase);
    setMessage('已复制本地服务地址。', 'success');
  });

  elements.refreshFilesButton.addEventListener('click', async () => {
    await loadFiles();
    setMessage('文件列表已刷新。', 'success');
  });

  elements.settingsPickCloudflaredButton.addEventListener('click', pickCloudflaredExecutable);
  elements.settingsPickUploadsDirButton.addEventListener('click', pickUploadsDirectory);
  elements.settingsPickFilesDbPathButton.addEventListener('click', pickFilesDbPath);
  elements.settingsOpenUploadsDirButton.addEventListener('click', openUploadsDirectory);
  elements.settingsAutoStartToggle.addEventListener('click', () => toggleSettingsControl(elements.settingsAutoStartToggle));
  elements.settingsKeepLinksToggle.addEventListener('click', () => toggleSettingsControl(elements.settingsKeepLinksToggle));
  elements.settingsDeleteInvalidationToggle.addEventListener('click', () => toggleSettingsControl(elements.settingsDeleteInvalidationToggle));
  elements.settingsSaveButton.addEventListener('click', () => saveConfig());
  elements.settingsResetButton.addEventListener('click', resetSettingsDraft);
  elements.settingsTestTunnelButton.addEventListener('click', startTunnel);

  elements.logsLevelButtons.forEach((button) => {
    button.addEventListener('click', async () => {
      elements.logsLevelButtons.forEach((item) => item.classList.toggle('active', item === button));
      state.logs.level = button.dataset.logLevel;
      await loadLogs();
    });
  });

  elements.logsRangeSelect.addEventListener('change', async () => {
    state.logs.rangeHours = Number(elements.logsRangeSelect.value || 1);
    await loadLogs();
  });

  elements.logsSearchInput.addEventListener('input', async () => {
    state.logs.search = elements.logsSearchInput.value;
    await loadLogs();
  });

  elements.logsExportButton.addEventListener('click', exportLogs);
  elements.logsClearButton.addEventListener('click', clearLogs);
  elements.logsCopyDetailButton.addEventListener('click', copyLogDetail);
  elements.logsTraceSourceButton.addEventListener('click', traceLogSource);
}

async function init() {
  wireUploadEvents();
  wireModalEvents();
  wireActions();

  window.desktopApp.onTunnelState(async (tunnel) => {
    renderTunnelState(tunnel);
    await syncBaseUrlFromTunnel(tunnel);
    await loadFiles();
    await loadLogs();
  });

  await loadStatus();
  await loadFiles();
  await loadTunnelState();
  await loadLogs();
}

init();
