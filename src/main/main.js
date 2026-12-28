const { app, BrowserWindow, Tray, Menu, ipcMain, nativeTheme, shell, Notification } = require('electron');
const path = require('path');
const Store = require('electron-store');
const fs = require('fs').promises;
const sudo = require('sudo-prompt');

// 起動を高速化するための設定
app.commandLine.appendSwitch('disable-http-cache');
app.commandLine.appendSwitch('disable-gpu');
app.commandLine.appendSwitch('disable-software-rasterizer');
app.commandLine.appendSwitch('no-sandbox');
app.commandLine.appendSwitch('disable-gpu-compositing');
app.disableHardwareAcceleration();

// 開発モードでの警告を制御
if (!app.isPackaged) {
  process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = 'true';
}

// メモリ使用量を最適化
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=128');

// シングルインスタンスロック
if (!app.requestSingleInstanceLock()) {
  app.quit();
  return;
}

// 設定の初期化
Store.initRenderer();
const store = new Store({
  defaults: {
    settings: {
      autoLaunch: false,
      useHostsFile: true,
      showNotifications: true
    }
  }
});

let tray = null;
let mainWindow = null;
let preferencesWindow = null;

// ブロック対象のドメイン
const blockDomains = {
  sns: [
    'twitter.com',
    'x.com',
    'instagram.com',
    'facebook.com',
    'tiktok.com'
  ],
  video: [
    'youtube.com',
    'youtu.be',
    'nicovideo.jp',
    'nico.ms',
    'tver.jp',
    'netflix.com',
    'amazon.com/Prime-Video',
    'abema.tv'
  ]
};

const HOSTS_PATH = '/etc/hosts';
const HOSTS_MARKER = '# Focus JP Block';

function createWindow() {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
    return;
  }

  mainWindow = new BrowserWindow({
    width: 300,
    height: 450,
    show: false,
    frame: false,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    backgroundColor: '#ffffff',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      backgroundThrottling: false,
      devTools: process.env.NODE_ENV === 'development',
      preload: path.join(__dirname, '../preload.js')
    }
  });

  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  if (process.env.NODE_ENV === 'development') {
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  }
}

function createPreferencesWindow() {
  if (preferencesWindow) {
    preferencesWindow.focus();
    return;
  }

  preferencesWindow = new BrowserWindow({
    width: 600,
    height: 400,
    show: false,
    maximizable: false,
    minimizable: false,
    backgroundColor: '#ffffff',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      backgroundThrottling: false,
      devTools: process.env.NODE_ENV === 'development',
      preload: path.join(__dirname, '../preload.js')
    }
  });

  preferencesWindow.loadFile(path.join(__dirname, '../renderer/preferences.html'));

  preferencesWindow.once('ready-to-show', () => {
    preferencesWindow.show();
  });

  preferencesWindow.on('closed', () => {
    preferencesWindow = null;
  });
}

function updateTrayIcon() {
  if (!tray) return;
  const iconPath = nativeTheme.shouldUseDarkColors
    ? path.join(__dirname, '../assets/icon-dark.png')
    : path.join(__dirname, '../assets/icon.png');
  tray.setImage(iconPath);
}

function createTray() {
  const iconPath = nativeTheme.shouldUseDarkColors
    ? path.join(__dirname, '../assets/icon-dark.png')
    : path.join(__dirname, '../assets/icon.png');

  tray = new Tray(iconPath);
  tray.setToolTip('Focus JP - クリックでフォーカスメニューを開く');

  const contextMenu = Menu.buildFromTemplate([
    { label: 'フォーカス開始', click: () => mainWindow.show() },
    { type: 'separator' },
    { label: '設定', click: () => createPreferencesWindow() },
    { type: 'separator' },
    { label: '終了', click: () => app.quit() }
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('click', (event, bounds) => {
    const { x, y } = bounds;
    const { height, width } = mainWindow.getBounds();
    mainWindow.setPosition(x - width / 2, y);
    mainWindow.isVisible() ? mainWindow.hide() : mainWindow.show();
  });

  nativeTheme.on('updated', updateTrayIcon);
}

let updateHostsPromise = Promise.resolve();
let currentBlockedDomains = new Set();
let sudoPrompted = false;

async function updateHostsFile(domains, shouldBlock) {
  try {
    // 現在のブロック状態と新しい状態が同じ場合は更新をスキップ
    const newDomains = new Set(domains);
    if (shouldBlock && domainsEqual(currentBlockedDomains, newDomains)) {
      return;
    }

    const currentHosts = await fs.readFile(HOSTS_PATH, 'utf8');
    const hostsLines = currentHosts.split('\n').filter(line => !line.includes(HOSTS_MARKER));

    if (shouldBlock && domains.length > 0) {
      const blockLines = domains.flatMap(domain => [
        `0.0.0.0 ${domain} ${HOSTS_MARKER}`,
        `0.0.0.0 www.${domain} ${HOSTS_MARKER}`,
        `0.0.0.0 m.${domain} ${HOSTS_MARKER}`,
        `::0 ${domain} ${HOSTS_MARKER}`,
        `::0 www.${domain} ${HOSTS_MARKER}`,
        `::0 m.${domain} ${HOSTS_MARKER}`
      ]);
      hostsLines.push('', ...blockLines);
    }

    const newHosts = hostsLines.join('\n');

    // sudoが一度拒否された場合は、次回以降のブロックをスキップ
    if (sudoPrompted) {
      console.log('管理者権限が拒否されたため、サイトブロックを無効化しました');
      return;
    }

    await new Promise((resolve, reject) => {
      sudo.exec(`echo '${newHosts}' > ${HOSTS_PATH}`, {
        name: 'Focus JP'
      }, (error) => {
        if (error) {
          sudoPrompted = true;
          console.log('管理者権限が拒否されたため、サイトブロックを無効化しました');
          reject(new Error('管理者権限が必要です。サイトブロック機能を無効化しました。'));
        } else {
          resolve();
        }
      });
    });

    currentBlockedDomains = shouldBlock ? newDomains : new Set();
  } catch (error) {
    console.error('hostsファイルの更新中にエラーが発生しました:', error);
    // エラーを上位に伝播させない
    if (error.message === 'User did not grant permission.' ||
        error.message.includes('管理者権限が必要です')) {
      // 設定を自動的に無効化
      const settings = store.get('settings');
      settings.useHostsFile = false;
      store.set('settings', settings);
    }
  }
}

function domainsEqual(set1, set2) {
  if (set1.size !== set2.size) return false;
  for (const item of set1) {
    if (!set2.has(item)) return false;
  }
  return true;
}

// アプリケーションの初期化
Promise.all([
  app.whenReady(),
  import('electron-store').then(({ default: Store }) => Store.initRenderer())
]).then(() => {
  const settings = store.get('settings');
  app.setLoginItemSettings({ openAtLogin: settings.autoLaunch });

  // 通知の許可を確認
  if (Notification.isSupported()) {
    if (!app.isPackaged) {
      // 開発モードでは常に通知を許可
      app.setAppUserModelId(process.execPath);
    }
  }

  createWindow();
  createTray();
}).catch(console.error);

// アプリケーションのライフサイクル
app.on('window-all-closed', (e) => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (!mainWindow) {
    createWindow();
  }
});

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

// IPC通信
ipcMain.on('get-settings', (event) => {
  event.returnValue = store.get('settings');
});

ipcMain.on('start-focus', async (event, { duration, blockOptions }) => {
  try {
    const settings = store.get('settings');
    if (!settings.useHostsFile) {
      event.reply('focus-started');
      return;
    }

    const domains = [
      ...(blockOptions.sns ? blockDomains.sns : []),
      ...(blockOptions.video ? blockDomains.video : [])
    ];

    updateHostsPromise = updateHostsPromise
      .then(() => updateHostsFile(domains, true))
      .then(() => {
        event.reply('focus-started');
        setTimeout(() => {
          updateHostsPromise = updateHostsPromise
            .then(() => updateHostsFile([], false))
            .then(() => {
              if (settings.showNotifications) {
                new Notification({
                  title: 'Focus JP',
                  body: '集中モードが終了しました。お疲れさまでした！'
                }).show();
              }
              event.reply('focus-completed');
            })
            .catch(error => {
              console.error('Error completing focus session:', error);
              event.reply('focus-error', error.message);
            });
        }, duration * 60 * 1000);
      });
  } catch (error) {
    console.error('Error starting focus session:', error);
    event.reply('focus-error', error.message);
  }
});

ipcMain.on('stop-focus', async (event) => {
  try {
    const settings = store.get('settings');
    if (!settings.useHostsFile) {
      event.reply('focus-stopped');
      return;
    }

    updateHostsPromise = updateHostsPromise
      .then(() => updateHostsFile([], false))
      .then(() => event.reply('focus-stopped'));
  } catch (error) {
    console.error('Error stopping focus session:', error);
    event.reply('focus-error', error.message);
  }
});

ipcMain.on('open-settings', () => {
  createPreferencesWindow();
});

ipcMain.on('save-settings', (event, settings) => {
  store.set('settings', settings);
});

ipcMain.on('settings-updated', (event, settings) => {
  store.set('settings', settings);
  app.setLoginItemSettings({
    openAtLogin: settings.autoLaunch
  });
});

ipcMain.on('open-license', () => {
  shell.openExternal('https://opensource.org/licenses/MIT');
});
