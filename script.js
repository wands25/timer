const stopwatchTab = document.getElementById("stopwatch-tab");
const countdownTab = document.getElementById("countdown-tab");
const modeLabel = document.getElementById("mode-label");
const minutesInput = document.getElementById("minutes");
const secondsInput = document.getElementById("seconds");
const timeForm = document.getElementById("time-form");
const display = document.getElementById("display");
const statusText = document.getElementById("status");
const hintText = document.getElementById("hint");
const startButton = document.getElementById("start-button");
const pauseButton = document.getElementById("pause-button");
const lapButton = document.getElementById("lap-button");
const resetButton = document.getElementById("reset-button");
const laps = document.getElementById("laps");

// モードごとの状態を保持する変数
let mode = "";
let timerId = null;
let startTimestamp = 0;
let elapsedMs = 0;
let remainingSeconds = 0;
let endTimestamp = 0;
let lapCount = 0;
let audioContext = null;

function pad(value) {
  // 1桁の数値を 2 桁表示にする
  return String(value).padStart(2, "0");
}

function clampInputs() {
  // 入力値が範囲外にならないよう補正する
  const minutes = Math.max(0, Math.min(999, Number(minutesInput.value) || 0));
  const seconds = Math.max(0, Math.min(59, Number(secondsInput.value) || 0));

  minutesInput.value = String(minutes);
  secondsInput.value = String(seconds);
}

function getInputSeconds() {
  // 入力欄の分・秒を合計秒数に変換する
  clampInputs();
  return Number(minutesInput.value) * 60 + Number(secondsInput.value);
}

function formatStopwatch(ms) {
  // ミリ秒を mm:ss.xx 形式に整形する
  const totalCentiseconds = Math.floor(ms / 10);
  const centiseconds = totalCentiseconds % 100;
  const totalSeconds = Math.floor(totalCentiseconds / 100);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60);
  return `${pad(minutes)}:${pad(seconds)}.${pad(centiseconds)}`;
}

function formatCountdown(totalSeconds) {
  // 秒数を mm:ss 形式に整形する
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${pad(minutes)}:${pad(seconds)}`;
}

function syncDisplay() {
  // 現在モードに応じて時間表示を更新する
  display.textContent =
    mode === "stopwatch" ? formatStopwatch(elapsedMs) : formatCountdown(remainingSeconds);
}

function stopTimer() {
  // 動作中のタイマーを停止する
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
  }
}

function clearLaps() {
  // ラップ一覧を初期化する
  laps.innerHTML = "";
  lapCount = 0;
}

function addLap() {
  // 現在の経過時間をラップとして追加する
  lapCount += 1;
  const item = document.createElement("li");
  const label = document.createElement("span");
  const value = document.createElement("span");

  label.textContent = `Lap ${lapCount}`;
  value.textContent = formatStopwatch(elapsedMs);

  item.append(label, value);
  laps.prepend(item);
}

function playAlarm() {
  // 終了時に短い通知音を数回鳴らす
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    return;
  }

  if (!audioContext) {
    audioContext = new AudioContextClass();
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }

  const now = audioContext.currentTime;
  const offsets = [0, 0.22, 0.44];

  offsets.forEach((offset, index) => {
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.type = "sine";
    oscillator.frequency.value = index % 2 === 0 ? 880 : 660;

    gainNode.gain.setValueAtTime(0.0001, now + offset);
    gainNode.gain.exponentialRampToValueAtTime(0.18, now + offset + 0.02);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.18);

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    oscillator.start(now + offset);
    oscillator.stop(now + offset + 0.2);
  });
}

function finishCountdown() {
  // カウントダウン終了時の表示更新と通知を行う
  stopTimer();
  remainingSeconds = 0;
  display.classList.add("done");
  statusText.textContent = "時間になりました";
  syncDisplay();
  playAlarm();
  updateControls();
}

function tickStopwatch() {
  // 経過時間を更新する
  elapsedMs = Date.now() - startTimestamp;
  syncDisplay();
}

function tickCountdown() {
  // 残り時間を更新する
  const nextSeconds = Math.max(0, Math.ceil((endTimestamp - Date.now()) / 1000));
  remainingSeconds = nextSeconds;
  syncDisplay();

  if (remainingSeconds === 0) {
    finishCountdown();
  }
}

function updateControls() {
  // 現在の状態に応じてボタンの有効・無効を切り替える
  const isRunning = timerId !== null;

  if (mode === "stopwatch") {
    startButton.disabled = isRunning;
    pauseButton.disabled = !isRunning;
    lapButton.disabled = !isRunning;
    resetButton.disabled = isRunning ? false : elapsedMs === 0 && lapCount === 0;
    return;
  }

  const hasTime = remainingSeconds > 0;
  startButton.disabled = !hasTime || isRunning;
  pauseButton.disabled = !isRunning;
  lapButton.disabled = true;
  resetButton.disabled = !hasTime && !isRunning;
}

function resetStopwatch() {
  // ストップウォッチを初期状態に戻す
  stopTimer();
  elapsedMs = 0;
  display.classList.remove("done");
  clearLaps();
  syncDisplay();
  statusText.textContent = "経過時間";
  updateControls();
}

function resetCountdown() {
  // 入力値をもとにカウントダウンを初期状態へ戻す
  stopTimer();
  display.classList.remove("done");
  remainingSeconds = getInputSeconds();
  syncDisplay();
  statusText.textContent = remainingSeconds > 0 ? "残り時間" : "時間を入力してください";
  updateControls();
}

function setMode(nextMode) {
  // 表示モードを切り替える
  if (mode === nextMode) {
    return;
  }

  stopTimer();
  mode = nextMode;
  display.classList.remove("done");

  const isStopwatch = mode === "stopwatch";
  stopwatchTab.classList.toggle("active", isStopwatch);
  countdownTab.classList.toggle("active", !isStopwatch);
  stopwatchTab.setAttribute("aria-selected", String(isStopwatch));
  countdownTab.setAttribute("aria-selected", String(!isStopwatch));

  timeForm.classList.toggle("is-hidden", isStopwatch);
  laps.classList.toggle("is-hidden", !isStopwatch);

  modeLabel.textContent = isStopwatch ? "ストップウォッチ" : "カウントダウン";
  hintText.textContent = isStopwatch
    ? "スペースキー: スタート/一時停止、R: リセット、L: ラップ"
    : "スペースキー: スタート/一時停止、R: リセット";

  if (isStopwatch) {
    resetStopwatch();
  } else {
    clearLaps();
    elapsedMs = 0;
    resetCountdown();
  }
}

startButton.addEventListener("click", () => {
  // 現在モードに応じて計測を開始する
  display.classList.remove("done");

  if (mode === "stopwatch") {
    startTimestamp = Date.now() - elapsedMs;
    timerId = window.setInterval(tickStopwatch, 10);
    statusText.textContent = "計測中";
    updateControls();
    return;
  }

  if (remainingSeconds <= 0) {
    resetCountdown();
    return;
  }

  endTimestamp = Date.now() + remainingSeconds * 1000;
  timerId = window.setInterval(tickCountdown, 250);
  statusText.textContent = "残り時間";
  updateControls();
});

pauseButton.addEventListener("click", () => {
  // 現在モードに応じて一時停止する
  stopTimer();
  statusText.textContent =
    mode === "stopwatch"
      ? elapsedMs > 0
        ? "一時停止中"
        : "経過時間"
      : remainingSeconds > 0
        ? "一時停止中"
        : "時間を入力してください";
  updateControls();
});

lapButton.addEventListener("click", () => {
  // ストップウォッチ時だけラップを追加する
  if (mode === "stopwatch" && timerId !== null) {
    addLap();
  }
});

resetButton.addEventListener("click", () => {
  // 現在モードに応じてリセットする
  if (mode === "stopwatch") {
    resetStopwatch();
    return;
  }

  resetCountdown();
});

stopwatchTab.addEventListener("click", () => {
  // ストップウォッチモードに切り替える
  setMode("stopwatch");
});

countdownTab.addEventListener("click", () => {
  // カウントダウンモードに切り替える
  setMode("countdown");
});

minutesInput.addEventListener("input", () => {
  // 分の入力変更時に表示を再計算する
  if (mode === "countdown") {
    resetCountdown();
  }
});

secondsInput.addEventListener("input", () => {
  // 秒の入力変更時に表示を再計算する
  if (mode === "countdown") {
    resetCountdown();
  }
});

document.addEventListener("keydown", (event) => {
  // キーボード操作に対応する
  if (event.target instanceof HTMLInputElement) {
    return;
  }

  if (event.code === "Space") {
    event.preventDefault();

    if (timerId !== null) {
      pauseButton.click();
    } else {
      startButton.click();
    }
  }

  if (event.key === "r" || event.key === "R") {
    resetButton.click();
  }

  if (mode === "stopwatch" && (event.key === "l" || event.key === "L")) {
    lapButton.click();
  }
});

// 初回表示をストップウォッチモードで整える
setMode("stopwatch");
