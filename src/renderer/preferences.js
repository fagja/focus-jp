// DOM要素
const autoLaunchCheckbox = document.getElementById('auto-launch');
const useHostsFileCheckbox = document.getElementById('use-hosts-file');
const showNotificationsCheckbox = document.getElementById('show-notifications');
const licenseLink = document.getElementById('license-link');

// 設定の初期値
const defaultSettings = {
    autoLaunch: false,
    useHostsFile: true,
    showNotifications: true
};

// 設定の読み込み
function loadSettings() {
    const settings = window.focusAPI.getSettings() || defaultSettings;

    autoLaunchCheckbox.checked = settings.autoLaunch;
    useHostsFileCheckbox.checked = settings.useHostsFile;
    showNotificationsCheckbox.checked = settings.showNotifications;
}

// 設定の保存
function saveSettings() {
    const settings = {
        autoLaunch: autoLaunchCheckbox.checked,
        useHostsFile: useHostsFileCheckbox.checked,
        showNotifications: showNotificationsCheckbox.checked
    };

    window.focusAPI.saveSettings(settings);
}

// イベントリスナーの設定
autoLaunchCheckbox.addEventListener('change', saveSettings);
useHostsFileCheckbox.addEventListener('change', saveSettings);
showNotificationsCheckbox.addEventListener('change', saveSettings);

licenseLink.addEventListener('click', (e) => {
    e.preventDefault();
    window.focusAPI.openLicense();
});

// 初期設定の読み込み
loadSettings();
