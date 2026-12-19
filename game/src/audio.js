// Synthesised sound, no audio files: a WebAudio engine hum whose pitch and
// volume follow the throttle, a chime when mail is delivered, a soft chord
// for a good landing and a low thud for a crash. Created lazily on the first
// user gesture, so the page never needs audio permission up front.
export function createAudio() {
  let context = null;
  let engineOsc = null;
  let engineGain = null;
  let engineFilter = null;

  function ensure() {
    if (context) return true;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return false;
      context = new AudioContextClass();
      engineOsc = context.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      engineFilter = context.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 320;
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineFilter).connect(engineGain).connect(context.destination);
      engineOsc.start();
      return true;
    } catch {
      return false;
    }
  }

  function unlock() {
    if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
  }

  /** Keep the hum in step with the throttle; silent on the ground at idle. */
  function setEngine(throttle, speed) {
    if (!context || !engineOsc || !engineGain) return;
    const now = context.currentTime;
    engineOsc.frequency.setTargetAtTime(52 + throttle * 95 + speed * 0.25, now, 0.08);
    engineFilter.frequency.setTargetAtTime(280 + throttle * 700, now, 0.08);
    const level = throttle > 0.02 ? 0.02 + throttle * 0.045 : 0;
    engineGain.gain.setTargetAtTime(level, now, 0.1);
  }

  function blip(frequency, duration, type, level, when = 0) {
    if (!ensure()) return;
    const start = context.currentTime + when;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(context.destination);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  function ringChime() {
    blip(660, 0.35, 'sine', 0.16);
    blip(880, 0.4, 'sine', 0.16, 0.09);
    blip(1320, 0.5, 'sine', 0.12, 0.18);
  }

  function landChord() {
    blip(392, 0.5, 'triangle', 0.14);
    blip(523, 0.6, 'triangle', 0.14, 0.1);
    blip(659, 0.7, 'triangle', 0.12, 0.2);
  }

  function crashThud() {
    if (!ensure()) return;
    const start = context.currentTime;
    const length = Math.floor(context.sampleRate * 0.5);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 240;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.5, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.5);
    source.buffer = buffer;
    source.connect(filter).connect(gain).connect(context.destination);
    source.start(start);
    blip(70, 0.5, 'sine', 0.3);
  }

  return { unlock, setEngine, ringChime, landChord, crashThud };
}
