export class AudioSystem {
  constructor() {
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.3;
      this.masterGain.connect(this.ctx.destination);
      this._ambientNode = null;
      this._ambientType = null;
    } catch (e) {
      this.ctx = null;
    }
  }

  _note(freq, duration, type = 'sine', vol = 0.15) {
    if (!this.ctx) return;
    const osc  = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  playCollect()  { this._note(880, 0.12, 'sine',   0.2); }
  playInteract() { this._note(440, 0.15, 'triangle',0.15); }
  playError()    { this._note(220, 0.2,  'sawtooth',0.1); }
  playStory()    {
    [523, 659, 784, 1047].forEach((f, i) =>
      setTimeout(() => this._note(f, 0.3, 'sine', 0.18), i * 120)
    );
  }
  playEnding() {
    [262, 330, 392, 523, 659].forEach((f, i) =>
      setTimeout(() => this._note(f, 0.5, 'sine', 0.2), i * 180)
    );
  }

  setAmbient(type) {
    if (!this.ctx || type === this._ambientType) return;
    this._ambientType = type;
    if (this._ambientNode) { this._ambientNode.stop(); this._ambientNode = null; }

    const freqs = {
      sea:       [110, 220],
      underwater:[55,  82],
      tropical:  [220, 330],
      volcanic:  [90,  135],
      arctic:    [165, 247],
    };
    const pair = freqs[type] || freqs.sea;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.3;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop   = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = pair[0] + pair[1];
    src.connect(filter);
    filter.connect(this.masterGain);
    src.start();
    this._ambientNode = src;
  }
}
