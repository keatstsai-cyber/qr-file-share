const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const crypto = require('crypto');

let logsPath = '';
let writeChain = Promise.resolve();

function normalizeLevel(level) {
  const value = String(level || 'INFO').toUpperCase();
  if (value === 'WARN' || value === 'ERROR' || value === 'INFO') {
    return value;
  }
  return 'INFO';
}

function createLogEntry({ level = 'INFO', source = 'App', message = '', details = null }) {
  return {
    id: `LOG-${crypto.randomBytes(5).toString('hex').toUpperCase()}`,
    timestamp: new Date().toISOString(),
    level: normalizeLevel(level),
    source: String(source || 'App'),
    message: String(message || ''),
    details
  };
}

async function ensureLogFile() {
  if (!logsPath) {
    return;
  }

  await fsp.mkdir(path.dirname(logsPath), { recursive: true });
  if (!fs.existsSync(logsPath)) {
    await fsp.writeFile(logsPath, '[]', 'utf8');
  }
}

async function readEntries() {
  if (!logsPath) {
    return [];
  }

  await ensureLogFile();
  const raw = await fsp.readFile(logsPath, 'utf8');
  const parsed = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed : [];
}

async function writeEntries(entries) {
  if (!logsPath) {
    return;
  }

  await ensureLogFile();
  await fsp.writeFile(logsPath, JSON.stringify(entries, null, 2), 'utf8');
}

function queueWrite(task) {
  writeChain = writeChain.then(task, task);
  return writeChain;
}

async function initLogger(nextPath) {
  logsPath = nextPath;
  await ensureLogFile();
}

async function log(entryLike) {
  if (!logsPath) {
    return null;
  }

  const entry = createLogEntry(entryLike);
  await queueWrite(async () => {
    const entries = await readEntries();
    entries.push(entry);
    const trimmed = entries.slice(-1500);
    await writeEntries(trimmed);
  });

  return entry;
}

async function listLogs() {
  return readEntries();
}

async function clearLogs() {
  await queueWrite(async () => {
    await writeEntries([]);
  });
}

function getLogPath() {
  return logsPath;
}

module.exports = {
  initLogger,
  log,
  listLogs,
  clearLogs,
  getLogPath
};
