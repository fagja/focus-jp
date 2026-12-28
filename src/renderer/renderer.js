// DOM要素
const statusElement = document.getElementById('status');
const timerElement = document.getElementById('timer');
const startButton = document.getElementById('start-btn');
const stopButton = document.getElementById('stop-btn');
const settingsButton = document.getElementById('settings-btn');
const customTimeSection = document.querySelector('.custom-time-section');
const customTimeInput = document.getElementById('custom-time');

// 通知の権限を要求
if (Notification.permission === 'default') {
    Notification.requestPermission();
}

// プリセットボタン
const presetButtons = document.querySelectorAll('.preset-btn');
let selectedDuration = 25; // デフォルト25分

// タイマー関連
let timerInterval;
let remainingTime;

// プリセットボタンのイベントリスナー
presetButtons.forEach(button => {
    button.addEventListener('click', () => {
        if (button.classList.contains('custom')) {
            customTimeSection.classList.remove('hidden');
            selectedDuration = parseInt(customTimeInput.value);
        } else {
            customTimeSection.classList.add('hidden');
            selectedDuration = parseInt(button.dataset.duration);
            updateTimerDisplay(selectedDuration * 60);
        }
    });
});

// カスタム時間の入力ハンドラー
customTimeInput.addEventListener('change', () => {
    selectedDuration = parseInt(customTimeInput.value);
    updateTimerDisplay(selectedDuration * 60);
});

// フォーカス開始ボタン
startButton.addEventListener('click', () => {
    const blockOptions = {
        sns: document.querySelector('input[name="block-sns"]').checked,
        video: document.querySelector('input[name="block-video"]').checked
    };

    startFocusSession(selectedDuration, blockOptions);
});

// フォーカス終了ボタン
stopButton.addEventListener('click', () => {
    stopFocusSession();
});

// 設定ボタン
settingsButton.addEventListener('click', () => {
    window.focusAPI.openSettings();
});

// フォーカスセッション開始
function startFocusSession(duration, blockOptions) {
    remainingTime = duration * 60;
    updateTimerDisplay(remainingTime);

    startButton.style.display = 'none';
    stopButton.style.display = 'block';
    statusElement.textContent = 'フォーカス中';

    window.focusAPI.startFocus(duration, blockOptions);

    timerInterval = setInterval(() => {
        remainingTime--;
        updateTimerDisplay(remainingTime);

        if (remainingTime <= 0) {
            stopFocusSession();
        }
    }, 1000);
}

// フォーカスセッション終了
function stopFocusSession() {
    clearInterval(timerInterval);
    startButton.style.display = 'block';
    stopButton.style.display = 'none';
    statusElement.textContent = '未開始';
    updateTimerDisplay(selectedDuration * 60);

    window.focusAPI.stopFocus();
}

// タイマー表示の更新
function updateTimerDisplay(seconds) {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    timerElement.textContent = `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
}

// IPC通信のイベントリスナー
window.focusAPI.onFocusStarted(() => {
    console.log('Focus session started');
});

window.focusAPI.onFocusStopped(() => {
    console.log('Focus session stopped');
});

window.focusAPI.onFocusCompleted(() => {
    console.log('Focus session completed');
});

window.focusAPI.onFocusError((error) => {
    console.error('Focus session error:', error);
    alert(`エラーが発生しました: ${error}`);
});
