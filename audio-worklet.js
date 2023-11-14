// AudioWorklet output for the page without shared memory: the page copies
// the mixer's samples here (coop.js build of audio.js) and this plays them,
// resampling when the hardware rate differs from the 48 kHz mixer.
class GmodOutput extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.step = options.processorOptions.rate / sampleRate;
    this.queue = [];
    this.chunk = null;
    this.at = 0;          // frame within this.chunk
    this.phase = 0;
    this.peak = 0;
    this.reported = 0;
    this.played = 0;
    this.port.onmessage = (event) => this.queue.push(event.data);
  }
  frame(offset) {
    let chunk = this.chunk, at = this.at + offset, i = 0;
    while (chunk && at * 2 >= chunk.length) { at -= chunk.length / 2; chunk = this.queue[i++]; }
    return chunk ? [chunk[at * 2], chunk[at * 2 + 1]] : null;
  }
  advance(frames) {
    this.at += frames;
    while (this.chunk && this.at * 2 >= this.chunk.length) { this.at -= this.chunk.length / 2; this.chunk = this.queue.shift() || null; }
    if (!this.chunk) { this.chunk = this.queue.shift() || null; }
  }
  process(inputs, outputs) {
    const [left, right] = outputs[0];
    if (!left || !right) return true;
    if (!this.chunk) this.chunk = this.queue.shift() || null;
    let peak = 0, played = 0;
    for (let i = 0; i < left.length; ++i) {
      const a = this.frame(0), b = this.frame(1);
      if (!a || !b) { left[i] = right[i] = 0; continue; }
      left[i] = a[0] * (1 - this.phase) + b[0] * this.phase;
      right[i] = a[1] * (1 - this.phase) + b[1] * this.phase;
      peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
      const take = Math.floor(this.phase + this.step);
      this.phase += this.step - take;
      this.advance(take);
      played += take;
    }
    this.played += played;
    this.peak = Math.max(this.peak, peak);
    if (++this.reported >= 32) {
      this.port.postMessage({ peak: this.peak, consumed: this.played });
      this.reported = this.peak = 0;
    }
    return true;
  }
}
registerProcessor("gmod-output", GmodOutput);
