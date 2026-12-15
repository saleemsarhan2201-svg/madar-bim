const { app, BrowserWindow, protocol, net, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const fs = require('node:fs');

const origin = 'madar://app';
protocol.registerSchemesAsPrivileged([{
  scheme: 'madar',
  privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true }
}]);

function assetsRoot() {
  return app.isPackaged ? path.join(process.resourcesPath, 'client') : path.join(__dirname, '..', 'client');
}

function assetPath(url) {
  const parsed = new URL(url);
  if (parsed.host !== 'app') return null;
  let pathname;
  try { pathname = decodeURIComponent(parsed.pathname); } catch { return null; }
  if (pathname.includes('\\') || pathname.includes('\0')) return null;
  const root = assetsRoot();
  const target = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
  if (!target.startsWith(root + path.sep) || !fs.existsSync(target) || !fs.statSync(target).isFile()) return null;
  return target;
}

function createWindow() {
  const win = new BrowserWindow({
    title: 'Madar BIM', width: 1440, height: 900, minWidth: 900, minHeight: 600,
    backgroundColor: '#f3f7f8', autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false }
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(origin + '/')) event.preventDefault();
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.loadURL(origin + '/index.html');
}

app.whenReady().then(() => {
  protocol.handle('madar', request => {
    const file = assetPath(request.url);
    return file ? net.fetch(pathToFileURL(file).toString()) : new Response('Not found', { status: 404 });
  });
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

module.exports = { assetPath };
