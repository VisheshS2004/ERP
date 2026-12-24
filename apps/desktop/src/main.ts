import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'path';
import fs from 'fs';
import http from 'http';
import { fork, ChildProcess } from 'child_process';

let mainWindow: BrowserWindow | null = null;
let serverProcess: ChildProcess | null = null;
let webServer: http.Server | null = null;

const SERVER_PORT = 5001;
const WEB_PORT = 3000;

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

function isServerRunning(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${port}/api/health`, (res) => {
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(1500, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function waitForServer(port: number, timeoutMs = 20000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isServerRunning(port)) return;
    await new Promise((r) => setTimeout(r, 300));
  }
}

function startStaticWebServer(webRoot: string): Promise<void> {
  return new Promise((resolve, reject) => {
    webServer = http.createServer((req, res) => {
      const rawUrl = (req.url || '/').split('?')[0];
      const safePath = path.normalize(decodeURIComponent(rawUrl)).replace(/^(\.\.[/\\])+/, '');
      const relative = safePath.replace(/^[/\\]+/, '');

      const candidates = relative
        ? [
          path.join(webRoot, relative),
          path.join(webRoot, `${relative}.html`),
          path.join(webRoot, relative, 'index.html'),
        ]
        : [path.join(webRoot, 'index.html')];

      let filePath = candidates.find((p) => fs.existsSync(p) && fs.statSync(p).isFile());
      if (!filePath) {
        filePath = path.join(webRoot, 'index.html');
      }

      if (!fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });

    webServer.on('error', reject);
    webServer.listen(WEB_PORT, '127.0.0.1', () => {
      console.log(`[Desktop] Serving bundled web portal on http://localhost:${WEB_PORT}`);
      resolve();
    });
  });
}

function startBackendServer() {
  const serverDir = app.isPackaged
    ? path.join(process.resourcesPath, 'server')
    : path.resolve(__dirname, '../../server');
  const serverPath = path.join(serverDir, 'dist', 'server.js');
  const dbDir = app.isPackaged
    ? path.join(app.getPath('userData'), 'db_data')
    : path.join(serverDir, 'db_data');

  console.log('[Desktop] Starting embedded Express server from:', serverPath);

  serverProcess = fork(serverPath, [], {
    cwd: serverDir,
    env: {
      ...process.env,
      PORT: SERVER_PORT.toString(),
      NODE_ENV: 'production',
      ERP_DB_DIR: dbDir,
    },
    stdio: 'inherit',
  });

  serverProcess.on('error', (err) => {
    console.error('[Desktop] Server process error:', err);
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 850,
    minWidth: 1024,
    minHeight: 700,
    title: 'Enterprise ERP Suite',
    backgroundColor: '#f8fafc',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    show: false,
  });

  // Toggle DevTools with F12 or Ctrl+Shift+I
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.key === 'F12' || (input.control && input.shift && input.key.toLowerCase() === 'i')) {
      mainWindow?.webContents.toggleDevTools();
      event.preventDefault();
    }
  });

  // Open full window once ready
  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  // Load Next.js web portal with retry
  const loadPortal = () => {
    mainWindow?.loadURL(`http://localhost:${WEB_PORT}`).catch(() => {
      setTimeout(loadPortal, 1500);
    });
  };
  loadPortal();

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// IPC handler for printing
ipcMain.handle('print-receipt', async () => {
  if (!mainWindow) return false;
  mainWindow.webContents.print({
    silent: false,
    printBackground: true,
  });
  return true;
});

ipcMain.handle('get-app-version', () => {
  return app.getVersion();
});

app.whenReady().then(async () => {
  const serverRunning = await isServerRunning(SERVER_PORT);
  if (!serverRunning) {
    startBackendServer();
    await waitForServer(SERVER_PORT);
  }

  if (app.isPackaged) {
    const webRoot = path.join(process.resourcesPath, 'web');
    await startStaticWebServer(webRoot);
  }

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (webServer) {
    webServer.close();
    webServer = null;
  }
  if (serverProcess) {
    serverProcess.kill();
    serverProcess = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
