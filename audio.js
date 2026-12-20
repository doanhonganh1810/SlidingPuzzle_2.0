(() => {
  'use strict';

  const STORAGE_KEY = 'sliding-puzzle-sound-v1';
  const toggle = document.querySelector('#soundToggle');
  const icon = document.querySelector('#soundIcon');
  const label = document.querySelector('#soundLabel');
  let context = null;
  let enabled = true;
  const activeTones = new Set();

  // Lưu lựa chọn âm thanh trên thiết bị nếu trình duyệt cho phép.
  try {
    enabled = localStorage.getItem(STORAGE_KEY) !== 'off';
  } catch {
    // Vẫn dùng được âm thanh khi không thể truy cập bộ nhớ cục bộ.
  }

  function updateToggle() {
    toggle.setAttribute('aria-pressed', String(enabled));
    toggle.setAttribute('aria-label', enabled ? 'Tắt âm thanh' : 'Bật âm thanh');
    toggle.title = enabled ? 'Tắt âm thanh' : 'Bật âm thanh';
    icon.textContent = enabled ? '🔊' : '🔇';
    label.textContent = 'Âm thanh';
  }

  // Tạo tiếng gõ ngắn bằng Web Audio để trò chơi hoạt động ngoại tuyến.
  function tone(frequency, endFrequency, duration, delay, volume, wave = 'sine') {
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    activeTones.add(oscillator);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.01);
    oscillator.onended = () => {
      activeTones.delete(oscillator);
      oscillator.disconnect();
      gain.disconnect();
    };
  }

  function play(kind = 'tap') {
    if (!enabled) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      if (!context) context = new AudioContextClass();
      const emit = () => {
        if (!enabled || context.state !== 'running') return;
        if (kind === 'win') {
          tone(523, 523, 0.16, 0, 0.055);
          tone(659, 659, 0.16, 0.12, 0.055);
          tone(784, 784, 0.25, 0.24, 0.055);
        } else if (kind === 'slide') {
          tone(360, 190, 0.085, 0, 0.065, 'triangle');
          tone(580, 340, 0.045, 0, 0.025);
        } else {
          tone(520, 390, 0.055, 0, 0.04);
        }
      };
      if (context.state === 'suspended') context.resume().then(emit).catch(() => {});
      else emit();
    } catch {
      // Lỗi thiết bị âm thanh không làm gián đoạn ván chơi.
    }
  }

  toggle.addEventListener('click', () => {
    enabled = !enabled;
    if (!enabled && context) {
      activeTones.forEach((oscillator) => {
        try { oscillator.stop(); } catch {}
      });
    }
    updateToggle();
    try {
      localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off');
    } catch {}
    if (enabled) play();
  });

  // Các nút giao diện dùng tiếng nhấn; ô cờ có âm riêng khi trượt.
  document.addEventListener('click', (event) => {
    const button = event.target.closest('button, a');
    if (button && !button.disabled && button !== toggle && !button.classList.contains('tile')) play();
  }, true);
  document.querySelector('#boardSize').addEventListener('change', () => play());

  window.PuzzleAudio = { play };
  updateToggle();
})();
