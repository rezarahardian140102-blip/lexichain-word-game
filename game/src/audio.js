export function createAudio() {
  let context = null;
  function tone(frequency, duration, type = 'sine', volume = 0.045) {
    try {
      context ??= new window.AudioContext();
      if (context.state === 'suspended') context.resume();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const start = context.currentTime;
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + duration);
    } catch {
      // Audio can be unavailable or disabled; gameplay never depends on it.
    }
  }
  return {
    select() { tone(460, 0.045, 'triangle', 0.025); },
    success() { tone(610, 0.1, 'triangle'); window.setTimeout(() => tone(790, 0.13, 'triangle', 0.035), 65); },
    error() { tone(185, 0.12, 'sine', 0.035); },
    level() { tone(520, 0.18, 'triangle'); window.setTimeout(() => tone(720, 0.2, 'triangle'), 90); },
  };
}
