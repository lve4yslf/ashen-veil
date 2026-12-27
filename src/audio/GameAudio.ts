export type GameSfx = 'slash' | 'critical' | 'hit' | 'dodge' | 'telegraph' | 'chest' | 'upgrade' | 'levelUp';

/** Procedural lightweight SFX. Audio is created only after a user gesture and needs no downloaded files. */
export class GameAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private enabled = true;

  setEnabled(enabled: boolean): void { this.enabled = enabled; }

  async unlock(): Promise<void> {
    if (!this.enabled) return;
    const AudioContextConstructor = window.AudioContext;
    if (!AudioContextConstructor) return;
    try {
      this.context ??= new AudioContextConstructor();
      if (!this.master) {
        this.master = this.context.createGain();
        this.master.gain.value = 0.2;
        this.master.connect(this.context.destination);
      }
      if (this.context.state === 'suspended') await this.context.resume();
    } catch { /* Browsers may block audio until another explicit gesture. */ }
  }

  play(effect: GameSfx): void {
    if (!this.enabled || !this.context || !this.master || this.context.state !== 'running') return;
    const now = this.context.currentTime;
    const tone = (frequency: number, endFrequency: number, duration: number, gainValue: number, type: OscillatorType = 'triangle', delay = 0): void => {
      const oscillator = this.context!.createOscillator();
      const gain = this.context!.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(Math.max(1, frequency), now + delay);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), now + delay + duration);
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.exponentialRampToValueAtTime(gainValue, now + delay + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);
      oscillator.connect(gain); gain.connect(this.master!);
      oscillator.start(now + delay); oscillator.stop(now + delay + duration + 0.02);
    };
    const noise = (duration: number, gainValue: number, delay = 0): void => {
      const length = Math.max(1, Math.floor(this.context!.sampleRate * duration));
      const buffer = this.context!.createBuffer(1, length, this.context!.sampleRate);
      const data = buffer.getChannelData(0);
      for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length);
      const source = this.context!.createBufferSource();
      const gain = this.context!.createGain();
      source.buffer = buffer;
      gain.gain.setValueAtTime(gainValue, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);
      source.connect(gain); gain.connect(this.master!);
      source.start(now + delay); source.stop(now + delay + duration + 0.02);
    };

    switch (effect) {
      case 'slash': noise(0.09, 0.13); tone(460, 180, 0.13, 0.08, 'sawtooth'); break;
      case 'critical': noise(0.16, 0.2); tone(280, 760, 0.18, 0.12, 'triangle'); tone(540, 210, 0.21, 0.08, 'sine', 0.04); break;
      case 'hit': noise(0.11, 0.16); tone(125, 65, 0.12, 0.07, 'square'); break;
      case 'dodge': tone(520, 230, 0.16, 0.09, 'sine'); noise(0.09, 0.06); break;
      case 'telegraph': tone(360, 610, 0.22, 0.075, 'sine'); tone(610, 430, 0.14, 0.035, 'sine', 0.18); break;
      case 'chest': tone(360, 520, 0.22, 0.07, 'triangle'); tone(520, 790, 0.3, 0.06, 'sine', 0.12); break;
      case 'upgrade': tone(290, 440, 0.2, 0.08, 'triangle'); tone(440, 720, 0.28, 0.07, 'sine', 0.12); break;
      case 'levelUp': tone(330, 440, 0.14, 0.085, 'triangle'); tone(440, 554.37, 0.16, 0.085, 'triangle', 0.1); tone(659.25, 880, 0.32, 0.095, 'sine', 0.2); break;
    }
  }

  destroy(): void {
    const context = this.context;
    this.context = null;
    this.master = null;
    if (context && context.state !== 'closed') void context.close();
  }
}
