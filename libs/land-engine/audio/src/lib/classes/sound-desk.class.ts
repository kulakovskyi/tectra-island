import { SoundState } from '@land-engine/core';
import { ARPEGGIO_PATTERN, CHAPTER_CHORDS, MASTER_VOLUME, STEP_SECONDS } from '../data/chiptune.data';
import { noteFrequency } from '../functions/note.function';

export class SoundDesk {
  private context: AudioContext | null = null;
  private master!: GainNode;
  private musicGain!: GainNode;
  private engineGain!: GainNode;
  private engineOsc!: OscillatorNode;
  private engineFilter!: BiquadFilterNode;
  private rainGain!: GainNode;
  private chord = 0;
  private step = 0;
  private nextStep = 0;
  private enabled = true;
  private driving = false;
  private scheduler = 0;

  start(): void {
    if (this.context) {
      void this.context.resume();
      return;
    }
    const AudioCtor = window.AudioContext;
    if (!AudioCtor) return;
    const context = new AudioCtor();
    this.context = context;
    this.master = context.createGain();
    this.master.gain.value = this.enabled ? MASTER_VOLUME : 0;
    this.master.connect(context.destination);

    const echo = context.createDelay(1);
    echo.delayTime.value = STEP_SECONDS * 3;
    const feedback = context.createGain();
    feedback.gain.value = 0.28;
    const echoFilter = context.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.value = 1800;
    echo.connect(echoFilter).connect(feedback).connect(echo);
    echoFilter.connect(this.master);

    this.musicGain = context.createGain();
    this.musicGain.gain.value = 0.32;
    this.musicGain.connect(this.master);
    this.musicGain.connect(echo);

    this.engineFilter = context.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 600;
    this.engineGain = context.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc = context.createOscillator();
    this.engineOsc.type = 'square';
    this.engineOsc.connect(this.engineFilter).connect(this.engineGain).connect(this.master);
    this.engineOsc.start();

    const noise = context.createBufferSource();
    noise.buffer = this.noise(context, 2);
    noise.loop = true;
    const rainFilter = context.createBiquadFilter();
    rainFilter.type = 'highpass';
    rainFilter.frequency.value = 2400;
    this.rainGain = context.createGain();
    this.rainGain.gain.value = 0;
    noise.connect(rainFilter).connect(this.rainGain).connect(this.master);
    noise.start();

    this.nextStep = context.currentTime + 0.1;
    this.scheduler = window.setInterval(() => this.schedule(), 40);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.context) this.master.gain.setTargetAtTime(enabled ? MASTER_VOLUME : 0, this.context.currentTime, 0.1);
  }

  setChapter(index: number): void {
    this.chord = index % CHAPTER_CHORDS.length;
  }

  update(state: SoundState): void {
    if (!this.context) return;
    this.driving = state.driving;
    const now = this.context.currentTime;
    const rpm = 0.2 + Math.min(1, Math.abs(state.speed) / 60) * 0.8 + state.throttle * 0.1;
    this.engineOsc.frequency.setTargetAtTime(45 + rpm * 110, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(300 + rpm * 1400, now, 0.08);
    this.engineGain.gain.setTargetAtTime(state.driving ? 0.035 + state.throttle * 0.03 : 0, now, 0.2);
    this.musicGain.gain.setTargetAtTime(state.driving ? 0.18 : 0.32, now, 0.8);
    this.rainGain.gain.setTargetAtTime(state.rain * 0.06, now, 0.6);
  }

  horn(): void {
    this.blip([67, 71], 'square', 0.35, 0.06);
  }

  chime(): void {
    if (!this.context) return;
    const now = this.context.currentTime;
    [76, 83, 88].forEach((note, index) => this.tone(noteFrequency(note), 'square', now + index * 0.07, 0.22, 0.07));
  }

  impact(strength: number): void {
    if (!this.context) return;
    const now = this.context.currentTime;
    const source = this.context.createBufferSource();
    source.buffer = this.noise(this.context, 0.25);
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(Math.min(0.25, strength * 0.012), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    const crush = this.context.createBiquadFilter();
    crush.type = 'lowpass';
    crush.frequency.value = 900;
    source.connect(crush).connect(gain).connect(this.master);
    source.start(now);
  }

  crash(strength: number): void {
    if (!this.context) return;
    const now = this.context.currentTime;
    this.impact(strength * 3);
    const osc = this.context.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.25);
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(Math.min(0.12, strength * 0.012), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.32);
    if (strength > 5)
      [88, 91, 95].forEach((note, index) => this.tone(noteFrequency(note), 'square', now + 0.05 + index * 0.03, 0.05, 0.025));
  }

  thunder(): void {
    if (!this.context) return;
    const now = this.context.currentTime;
    const source = this.context.createBufferSource();
    source.buffer = this.noise(this.context, 2.5);
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 220;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.4, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.3);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(now);
  }

  dispose(): void {
    window.clearInterval(this.scheduler);
    void this.context?.close();
    this.context = null;
  }

  private schedule(): void {
    if (!this.context) return;
    while (this.nextStep < this.context.currentTime + 0.12) {
      const chord = CHAPTER_CHORDS[this.chord];
      const note = chord[ARPEGGIO_PATTERN[this.step % ARPEGGIO_PATTERN.length]] + 12;
      this.tone(noteFrequency(note), 'square', this.nextStep, STEP_SECONDS * 0.8, 0.05, this.musicGain);
      if (this.step % 4 === 0) this.tone(noteFrequency(chord[0] - 12), 'triangle', this.nextStep, STEP_SECONDS * 3.6, 0.14, this.musicGain);
      if (this.driving && this.step % 2 === 0) this.tick(this.nextStep);
      this.step++;
      this.nextStep += STEP_SECONDS;
    }
  }

  private tick(at: number): void {
    if (!this.context) return;
    const source = this.context.createBufferSource();
    source.buffer = this.noise(this.context, 0.05);
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0.05, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.04);
    const filter = this.context.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6000;
    source.connect(filter).connect(gain).connect(this.musicGain);
    source.start(at);
  }

  private blip(notes: number[], type: OscillatorType, length: number, volume: number): void {
    if (!this.context) return;
    const now = this.context.currentTime;
    for (const note of notes) this.tone(noteFrequency(note), type, now, length, volume);
  }

  private tone(
    frequency: number,
    type: OscillatorType,
    at: number,
    length: number,
    volume: number,
    destination: AudioNode = this.master,
  ): void {
    if (!this.context) return;
    const osc = this.context.createOscillator();
    osc.type = type;
    osc.frequency.value = frequency;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(volume, at);
    gain.gain.setValueAtTime(volume, at + length * 0.7);
    gain.gain.linearRampToValueAtTime(0, at + length);
    osc.connect(gain).connect(destination);
    osc.start(at);
    osc.stop(at + length + 0.02);
  }

  private noise(context: AudioContext, seconds: number): AudioBuffer {
    const buffer = context.createBuffer(1, Math.floor(context.sampleRate * seconds), context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }
}
