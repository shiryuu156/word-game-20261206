// SPELL MARKET — tiny synthesized sounds (WebAudio, no audio files).
// A coin arpeggio on a sale, a click on a buy, a dull thud on a mistake.
let ctx = null;

function audio() {
  if (!ctx) {
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq, when, dur, type, vol) {
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, ac.currentTime + when);
  gain.gain.exponentialRampToValueAtTime(vol, ac.currentTime + when + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + when + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(ac.currentTime + when);
  osc.stop(ac.currentTime + when + dur + 0.05);
}

export function playSound(name, muted) {
  if (muted) return;
  try {
    if (name === 'buy') tone(660, 0, 0.08, 'triangle', 0.12);
    else if (name === 'type') tone(520, 0, 0.05, 'sine', 0.07);
    else if (name === 'sell') { tone(523, 0, 0.1, 'triangle', 0.14); tone(659, 0.08, 0.1, 'triangle', 0.14); tone(784, 0.16, 0.16, 'triangle', 0.16); }
    else if (name === 'bonus') { tone(784, 0, 0.1, 'triangle', 0.14); tone(988, 0.09, 0.14, 'triangle', 0.16); }
    else if (name === 'bad') tone(160, 0, 0.16, 'sawtooth', 0.08);
    else if (name === 'day') { tone(392, 0, 0.1, 'sine', 0.1); tone(523, 0.1, 0.14, 'sine', 0.1); }
    else if (name === 'win') { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.18, 'triangle', 0.15)); }
    else if (name === 'hint') { tone(880, 0, 0.09, 'sine', 0.1); tone(1175, 0.08, 0.14, 'sine', 0.1); }
    else if (name === 'rent') { tone(110, 0, 0.22, 'sawtooth', 0.09); tone(82, 0.05, 0.22, 'sawtooth', 0.07); }
    else if (name === 'event') { [392, 523, 659].forEach((f, i) => tone(f, i * 0.07, 0.12, 'triangle', 0.12)); }
    else if (name === 'toss') { tone(300, 0, 0.07, 'sine', 0.09); tone(210, 0.06, 0.09, 'sine', 0.07); }
  } catch {
    // Sound is garnish: a browser without audio still plays fine.
  }
}
