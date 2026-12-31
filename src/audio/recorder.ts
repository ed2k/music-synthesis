import { midiToNoteToken } from './scoreEditor';
import type { DrumVoice } from './types';

export interface RecordedNoteEvent {
  timeSec: number;
  instrument: string; // 'steel' | 'glass' | 'flute' | 'vocal' | 'drums' ...
  midi?: number;
  drumVoice?: DrumVoice;
  vowel?: string;
  velocity: number;
}

export interface RecordedTake {
  id: string;
  name: string;
  createdAt: number;
  durationSec: number;
  bpm: number;
  audioBlob: Blob | null;
  audioUrl: string | null;
  mimeExt: string;
  peaks: number[];
  events: RecordedNoteEvent[];
  scoreText: string;
}

function quantizeStepCount(events: RecordedNoteEvent[], bpm: number, durationSec: number): { bars: number; stepsPerBar: number } {
  const barDurSec = (60 / Math.max(40, bpm)) * 4;
  const maxEventT = events.reduce((m, e) => Math.max(m, e.timeSec), 0);
  const effectiveSec = Math.max(maxEventT + 0.1, Math.min(durationSec, maxEventT + barDurSec * 0.5));
  const bars = Math.max(1, Math.min(16, Math.ceil(effectiveSec / barDurSec)));
  return { bars, stepsPerBar: 8 };
}

/**
 * Converts a live recorded sequence of played note & drum events into clean,
 * readable Resonance Text Score notation ready for the Sheet Music & Bar Grid.
 */
export function eventsToScoreText(
  events: RecordedNoteEvent[],
  bpm: number,
  title: string,
  durationSec: number
): string {
  const lines: string[] = [
    `Title: ${title}`,
    `Tempo: ${Math.round(bpm)}`,
    `Key: C major`,
    `Time: 4/4`,
    `Space: hall 30%`,
    `Dynamics: mf`,
    '',
  ];

  if (!events.length) {
    lines.push('[Take | steel]');
    lines.push('| . . . . . . . . |');
    return lines.join('\n');
  }

  const barDurSec = (60 / Math.max(40, bpm)) * 4;
  const { bars, stepsPerBar } = quantizeStepCount(events, bpm, durationSec);
  const stepDurSec = barDurSec / stepsPerBar;

  // Split melodic voices by instrument and drum lanes separately
  const melodicGroups = new Map<string, RecordedNoteEvent[]>();
  const drumGroups = new Map<DrumVoice, RecordedNoteEvent[]>();

  events.forEach((ev) => {
    if (ev.drumVoice) {
      const list = drumGroups.get(ev.drumVoice) ?? [];
      list.push(ev);
      drumGroups.set(ev.drumVoice, list);
    } else if (ev.midi !== undefined) {
      const key = ev.instrument || 'steel';
      const list = melodicGroups.get(key) ?? [];
      list.push(ev);
      melodicGroups.set(key, list);
    }
  });

  // Render melodic tracks
  melodicGroups.forEach((groupEvents, inst) => {
    const grid: string[][] = Array.from({ length: bars }, () =>
      Array.from({ length: stepsPerBar }, () => '.')
    );
    const polyGrid: number[][][] = Array.from({ length: bars }, () =>
      Array.from({ length: stepsPerBar }, () => [])
    );
    const vowelGrid: Array<Array<string | undefined>> = Array.from({ length: bars }, () =>
      Array.from({ length: stepsPerBar }, () => undefined)
    );
    const velGrid: number[][] = Array.from({ length: bars }, () =>
      Array.from({ length: stepsPerBar }, () => 0.72)
    );

    groupEvents.forEach((ev) => {
      if (ev.midi === undefined) return;
      const idx = Math.max(0, Math.round(ev.timeSec / stepDurSec));
      const b = Math.floor(idx / stepsPerBar);
      const s = idx % stepsPerBar;
      if (b >= bars) return;
      if (!polyGrid[b][s].includes(ev.midi)) {
        polyGrid[b][s].push(ev.midi);
        polyGrid[b][s].sort((a, z) => a - z);
      }
      if (ev.vowel) vowelGrid[b][s] = ev.vowel;
      velGrid[b][s] = Math.max(velGrid[b][s], ev.velocity);
    });

    for (let b = 0; b < bars; b++) {
      for (let s = 0; s < stepsPerBar; s++) {
        const notes = polyGrid[b][s];
        if (!notes.length) continue;
        const accent = velGrid[b][s] >= 0.92 ? '!' : velGrid[b][s] <= 0.44 ? '?' : '';
        const vSuffix = inst === 'vocal' && vowelGrid[b][s] ? `"${vowelGrid[b][s]}"` : '';
        if (notes.length === 1) {
          grid[b][s] = `${midiToNoteToken(notes[0], false)}${accent}${vSuffix}`;
        } else {
          const voiced = notes.slice(0, 4).map((m) => midiToNoteToken(m, false)).join(',');
          grid[b][s] = `[${voiced}]${accent}${vSuffix}`;
        }
      }
    }

    const label = inst.charAt(0).toUpperCase() + inst.slice(1);
    const spec = inst === 'vocal' ? 'vocal a o u e' : inst;
    lines.push(`[${label} | ${spec}]`);
    for (let b = 0; b < bars; b += 2) {
      const chunk = grid.slice(b, b + 2).map((row) => `| ${row.join(' ')} `).join('') + '|';
      lines.push(chunk);
    }
    lines.push('');
  });

  // Render drum lanes if any drum hits were recorded
  if (drumGroups.size > 0) {
    lines.push('[Drums]');
    const order: DrumVoice[] = ['kick', 'snare', 'hihat', 'tom', 'rim', 'cymbal'];
    const labelMap: Record<DrumVoice, string> = {
      kick: 'Kick:  ',
      snare: 'Snare: ',
      hihat: 'Hat:   ',
      tom: 'Tom:   ',
      rim: 'Rim:   ',
      cymbal: 'Cymbal:',
    };

    order.forEach((voice) => {
      const list = drumGroups.get(voice);
      if (!list || !list.length) return;
      const grid: string[][] = Array.from({ length: bars }, () =>
        Array.from({ length: stepsPerBar }, () => '.')
      );
      list.forEach((ev) => {
        const idx = Math.max(0, Math.round(ev.timeSec / stepDurSec));
        const b = Math.floor(idx / stepsPerBar);
        const s = idx % stepsPerBar;
        if (b >= bars) return;
        grid[b][s] = ev.velocity >= 0.9 ? 'X' : ev.velocity <= 0.45 ? 'o' : 'x';
      });
      const rowStr = grid.map((r) => `| ${r.join(' ')} `).join('') + '|';
      lines.push(`${labelMap[voice]} ${rowStr}`);
    });
    lines.push('');
  }

  return lines.join('\n').trim();
}

export class StudioRecorder {
  private mediaRecorder: MediaRecorder | null = null;
  private destNode: MediaStreamAudioDestinationNode | null = null;
  private chunks: Blob[] = [];
  private events: RecordedNoteEvent[] = [];
  private peaks: number[] = [];
  private startTimeWall = 0;
  private recording = false;
  private bpm = 108;
  private mimeType = 'audio/webm';
  private mimeExt = 'webm';
  private meterTimer = 0;

  isRecording(): boolean {
    return this.recording;
  }

  getElapsedSec(): number {
    if (!this.recording) return 0;
    return Math.max(0, (performance.now() - this.startTimeWall) / 1000);
  }

  getEventCount(): number {
    return this.events.length;
  }

  recordEvent(event: Omit<RecordedNoteEvent, 'timeSec'>): void {
    if (!this.recording) return;
    this.events.push({
      ...event,
      timeSec: (performance.now() - this.startTimeWall) / 1000,
    });
  }

  start(
    ctx: AudioContext,
    sourceNode: AudioNode,
    analyser: AnalyserNode | null,
    bpm: number
  ): void {
    if (this.recording) return;
    this.recording = true;
    this.bpm = bpm;
    this.events = [];
    this.peaks = [];
    this.chunks = [];
    this.startTimeWall = performance.now();

    // Sample live amplitude peaks for waveform thumbnail
    const buf = new Uint8Array(256);
    this.meterTimer = window.setInterval(() => {
      if (!analyser) return;
      analyser.getByteTimeDomainData(buf);
      let max = 0;
      for (let i = 0; i < buf.length; i++) {
        const v = Math.abs(buf[i] - 128) / 128;
        if (v > max) max = v;
      }
      this.peaks.push(Math.min(1, max * 1.45));
    }, 90);

    // Attach MediaStreamAudioDestinationNode to capture real master audio output
    try {
      if (typeof MediaRecorder !== 'undefined' && typeof ctx.createMediaStreamDestination === 'function') {
        this.destNode = ctx.createMediaStreamDestination();
        sourceNode.connect(this.destNode);

        const candidates = [
          { type: 'audio/webm;codecs=opus', ext: 'webm' },
          { type: 'audio/webm', ext: 'webm' },
          { type: 'audio/ogg;codecs=opus', ext: 'ogg' },
          { type: 'audio/mp4', ext: 'm4a' },
        ];
        const chosen = candidates.find((c) => MediaRecorder.isTypeSupported(c.type));
        this.mimeType = chosen?.type ?? '';
        this.mimeExt = chosen?.ext ?? 'webm';

        this.mediaRecorder = this.mimeType
          ? new MediaRecorder(this.destNode.stream, { mimeType: this.mimeType })
          : new MediaRecorder(this.destNode.stream);

        this.mediaRecorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) this.chunks.push(e.data);
        };
        this.mediaRecorder.start(100);
      }
    } catch {
      this.mediaRecorder = null;
      this.destNode = null;
    }
  }

  async stop(takeNumber: number, sourceNode?: AudioNode): Promise<RecordedTake> {
    const durationSec = Math.max(0.2, (performance.now() - this.startTimeWall) / 1000);
    this.recording = false;
    window.clearInterval(this.meterTimer);

    const capturedEvents = [...this.events];
    const capturedPeaks = this.peaks.length ? [...this.peaks] : [0.05];
    const name = `Take ${takeNumber}`;

    let audioBlob: Blob | null = null;
    let audioUrl: string | null = null;

    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      const mr = this.mediaRecorder;
      await new Promise<void>((resolve) => {
        mr.onstop = () => resolve();
        mr.stop();
      });
      if (this.chunks.length > 0) {
        audioBlob = new Blob(this.chunks, { type: this.mimeType || 'audio/webm' });
        audioUrl = URL.createObjectURL(audioBlob);
      }
    }

    if (this.destNode && sourceNode) {
      try {
        sourceNode.disconnect(this.destNode);
      } catch {
        // Ignore if already disconnected
      }
    }

    this.mediaRecorder = null;
    this.destNode = null;
    this.chunks = [];

    const scoreText = eventsToScoreText(capturedEvents, this.bpm, name, durationSec);

    return {
      id: `take-${Date.now()}`,
      name,
      createdAt: Date.now(),
      durationSec,
      bpm: this.bpm,
      audioBlob,
      audioUrl,
      mimeExt: this.mimeExt,
      peaks: capturedPeaks,
      events: capturedEvents,
      scoreText,
    };
  }
}

export const studioRecorder = new StudioRecorder();
