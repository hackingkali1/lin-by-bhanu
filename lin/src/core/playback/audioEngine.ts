import { EQ_BAND_FREQUENCIES_HZ } from '../model/constants';
import type {
  AudioEnergy,
  AudioQuality,
  EqualizerProfile,
  SkipSegment,
  Track,
} from '../model/types';
import { loadAudioBlob } from '../data/db';

function writeAscii(view: DataView, offset: number, str: string): void {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

/**
 * Generates a playable 16-bit PCM WAV Blob deterministically from a track's videoId
 * for demo_* tracks and offline synthesis when no local/downloaded file exists.
 */
export function synthesizeTrackWavBlob(track: Track): Blob {
  const sampleRate = 22050;
  const durationSec = Math.min(45, Math.max(20, Math.round((track.durationMs || 180_000) / 4000)));
  const numSamples = sampleRate * durationSec;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let hash = 2166136261;
  for (let i = 0; i < track.videoId.length; i++) {
    hash ^= track.videoId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const scaleRoots = [130.81, 146.83, 155.56, 174.61, 196.0, 207.65, 220.0, 246.94];
  const rootHz = scaleRoots[Math.abs(hash) % scaleRoots.length];
  const chordRatios = [1, 1.1892, 1.4983, 1.7818, 2.0];
  const arpSteps = [1, 1.4983, 1.7818, 2.0, 1.7818, 1.4983];
  const bpm = 92 + (Math.abs(hash >> 4) % 36);
  const beatSec = 60 / bpm;

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const barPhase = (t / (beatSec * 4)) % 1;
    const arpIdx = Math.floor((t / (beatSec / 2)) % arpSteps.length);
    const arpPhase = (t % (beatSec / 2)) / (beatSec / 2);

    let pad = 0;
    for (let c = 0; c < chordRatios.length; c++) {
      const detune = 1 + (c - 2) * 0.0022;
      pad += Math.sin(2 * Math.PI * rootHz * chordRatios[c] * detune * t);
    }
    pad = (pad / chordRatios.length) * 0.24;

    const bassEnv = Math.exp(-((t % beatSec) / beatSec) * 4.2);
    const bass = Math.sin(2 * Math.PI * (rootHz * 0.5) * t) * 0.22 * bassEnv;
    const arpEnv = Math.exp(-arpPhase * 6.5);
    const arp = Math.sin(2 * Math.PI * (rootHz * arpSteps[arpIdx]) * t) * 0.1 * arpEnv;

    const edgeFade =
      t < 0.08 ? t / 0.08 : t > durationSec - 0.12 ? (durationSec - t) / 0.12 : 1;
    const swell = 0.85 + 0.15 * Math.sin(barPhase * Math.PI);
    const sample = Math.max(-0.95, Math.min(0.95, (pad + bass + arp) * swell * edgeFade));
    view.setInt16(44 + i * 2, Math.round(sample * 32767), true);
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

interface YtPlayerInstance {
  loadVideoById: (videoId: string) => void;
  cueVideoById: (videoId: string) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (volume: number) => void;
  unMute: () => void;
  setPlaybackRate: (rate: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        elementId: string,
        options: {
          height?: string | number;
          width?: string | number;
          videoId?: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: () => void;
            onStateChange?: (event: { data: number }) => void;
            onError?: (event: { data: number }) => void;
          };
        }
      ) => YtPlayerInstance;
      PlayerState?: {
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
        BUFFERING: number;
        CUED: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

export interface AudioEngineCallbacks {
  onTimeUpdate: (positionMs: number, durationMs: number) => void;
  onEnded: () => void;
  onPlayStateChange: (isPlaying: boolean) => void;
  onBufferingChange: (isBuffering: boolean) => void;
  onStreamError?: (track: Track, reason: string) => void;
}

/**
 * Dual-transport browser audio engine:
 * - `'html'`: HTMLAudioElement + Web Audio 10-band EQ BiquadFilter chain + AnalyserNode FFT
 *   (used for local imports, offline downloaded tracks, and demo synthesis)
 * - `'yt'`: Official YouTube IFrame Player API (`YT.Player`) for full-length un-truncated
 *   streaming of YouTube Music tracks without YouTube's >1MB PO-Token block.
 */
class LinAudioEngine {
  private audio: HTMLAudioElement;
  private ctx: AudioContext | null = null;
  private preampNode: GainNode | null = null;
  private masterGainNode: GainNode | null = null;
  private eqFilters: BiquadFilterNode[] = [];
  private analyser: AnalyserNode | null = null;
  private freqBins: Uint8Array<ArrayBuffer> | null = null;
  private currentBlobUrl: string | null = null;
  private currentTrack: Track | null = null;
  private callbacks: AudioEngineCallbacks | null = null;
  private skipSegments: SkipSegment[] = [];
  private lastSkippedStartMs = -1;
  private energyRef: { current: AudioEnergy } = { current: { bass: 0, total: 0 } };
  private rafId = 0;
  private fadeMultiplier = 1;
  private microFadeEnabled = true;

  // Dual backend coordination
  private backend: 'html' | 'yt' = 'html';
  private ytPlayer: YtPlayerInstance | null = null;
  private ytReady = false;
  private ytInitStarted = false;
  private ytPlaying = false;
  private ytPollId = 0;
  private pendingYtCommand: {
    videoId: string;
    autoPlay: boolean;
    speed: number;
    quality: AudioQuality;
  } | null = null;
  private resolvedAltVideoIds = new Map<string, string>();
  private pendingAltCandidates: string[] = [];
  private fetchedAltForTrackId: string | null = null;
  private activeYtVideoId: string | null = null;
  private currentSpeed = 1;
  private currentQuality: AudioQuality = 'HIGH';

  constructor() {
    this.audio = new Audio();
    this.audio.preload = 'auto';
    this.audio.crossOrigin = 'anonymous';
    this.audio.loop = false;

    this.audio.addEventListener('error', () => {
      if (this.backend !== 'html' || !this.currentTrack) return;
      if (this.audio.error?.code === MediaError.MEDIA_ERR_ABORTED) return;
      const src = this.audio.src || '';
      if (src.includes('/api/stream')) {
        this.callbacks?.onBufferingChange(false);
        this.callbacks?.onPlayStateChange(false);
        this.callbacks?.onStreamError?.(
          this.currentTrack,
          'stream unavailable for this track'
        );
      }
    });

    this.audio.addEventListener('loadedmetadata', () => {
      if (this.backend !== 'html' || !this.currentTrack) return;
      if (Number.isFinite(this.audio.duration) && this.audio.duration > 0) {
        const durMs = Math.round(this.audio.duration * 1000);
        this.callbacks?.onTimeUpdate(Math.round(this.audio.currentTime * 1000), durMs);
      }
    });

    this.audio.addEventListener('timeupdate', () => {
      if (this.backend !== 'html' || !this.currentTrack) return;
      const posMs = Math.round(this.audio.currentTime * 1000);
      const durMs =
        Number.isFinite(this.audio.duration) && this.audio.duration > 0
          ? Math.round(this.audio.duration * 1000)
          : this.currentTrack.durationMs;

      this.handleSkipSegments(posMs);
      this.callbacks?.onTimeUpdate(posMs, durMs);
    });

    this.audio.addEventListener('ended', () => {
      if (this.backend !== 'html') return;
      this.callbacks?.onPlayStateChange(false);
      this.callbacks?.onEnded();
    });

    this.audio.addEventListener('play', () => {
      if (this.backend !== 'html') return;
      this.callbacks?.onPlayStateChange(true);
      this.startEnergyLoop();
    });

    this.audio.addEventListener('pause', () => {
      if (this.backend !== 'html') return;
      this.callbacks?.onPlayStateChange(false);
    });

    this.audio.addEventListener('waiting', () => {
      if (this.backend !== 'html') return;
      this.callbacks?.onBufferingChange(true);
    });

    this.audio.addEventListener('canplay', () => {
      if (this.backend !== 'html') return;
      this.callbacks?.onBufferingChange(false);
    });
  }

  public warmup(): void {
    this.ensureYtPlayer();
  }

  public setCallbacks(cb: AudioEngineCallbacks): void {
    this.callbacks = cb;
  }

  public getEnergyRef(): { current: AudioEnergy } {
    return this.energyRef;
  }

  private handleSkipSegments(posMs: number): void {
    for (const seg of this.skipSegments) {
      if (posMs >= seg.startMs && posMs < seg.endMs - 250 && seg.startMs !== this.lastSkippedStartMs) {
        this.lastSkippedStartMs = seg.startMs;
        this.seekTo(seg.endMs);
        break;
      }
    }
  }

  private ensureYtPlayer(): void {
    if (typeof window === 'undefined' || this.ytInitStarted) return;
    this.ytInitStarted = true;

    let host = document.getElementById('lin-yt-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'lin-yt-host';
      // Keep tiny real layout box (not display:none) so Chromium allows continuous audio playback
      host.style.cssText =
        'position:fixed;bottom:0;right:0;width:200px;height:112px;opacity:0.002;pointer-events:none;z-index:-1;overflow:hidden;';
      document.body.appendChild(host);
    }

    const createInstance = () => {
      if (!window.YT?.Player || this.ytPlayer) return;
      this.ytPlayer = new window.YT.Player('lin-yt-host', {
        width: 200,
        height: 112,
        playerVars: {
          autoplay: 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          iv_load_policy: 3,
          modestbranding: 1,
          playsinline: 1,
          rel: 0,
          origin: window.location.origin,
        },
        events: {
          onReady: () => {
            this.ytReady = true;
            if (this.pendingYtCommand) {
              const p = this.pendingYtCommand;
              this.pendingYtCommand = null;
              if (
                this.backend === 'yt' &&
                this.currentTrack &&
                (this.currentTrack.videoId === p.videoId ||
                  this.resolvedAltVideoIds.get(this.currentTrack.videoId) === p.videoId)
              ) {
                this.dispatchYtLoad(p.videoId, p.autoPlay, p.speed);
              }
            }
          },
          onStateChange: (ev) => {
            if (this.backend !== 'yt') return;
            const st = ev.data;
            if (st === 1) {
              // PLAYING — lock in whichever videoId succeeded (original or fallback candidate)
              if (this.currentTrack && this.activeYtVideoId) {
                if (this.activeYtVideoId !== this.currentTrack.videoId) {
                  this.resolvedAltVideoIds.set(this.currentTrack.videoId, this.activeYtVideoId);
                }
              }
              this.pendingAltCandidates = [];
              this.ytPlaying = true;
              this.callbacks?.onBufferingChange(false);
              this.callbacks?.onPlayStateChange(true);
              this.startYtPoll();
              this.startEnergyLoop();
            } else if (st === 2) {
              // PAUSED
              this.ytPlaying = false;
              this.callbacks?.onPlayStateChange(false);
              this.stopYtPoll();
            } else if (st === 3) {
              // BUFFERING
              this.callbacks?.onBufferingChange(true);
            } else if (st === 0) {
              // ENDED
              this.ytPlaying = false;
              this.stopYtPoll();
              this.callbacks?.onPlayStateChange(false);
              this.callbacks?.onEnded();
            } else if (st === 5) {
              // CUED
              this.callbacks?.onBufferingChange(false);
            }
          },
          onError: (ev) => {
            if (this.backend !== 'yt' || !this.currentTrack) return;
            const errTrack = this.currentTrack;
            const code = ev.data;
            // Fallback for rare videos where uploader disabled third-party embedding (101 / 150)
            if (code === 101 || code === 150 || code === 100) {
              void this.tryShortStreamOrFail(errTrack, this.currentQuality);
            } else {
              this.callbacks?.onBufferingChange(false);
              this.callbacks?.onPlayStateChange(false);
              this.callbacks?.onStreamError?.(
                errTrack,
                'playback blocked for this track — try another version'
              );
            }
          },
        },
      });
    };

    if (window.YT?.Player) {
      createInstance();
      return;
    }

    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      createInstance();
    };

    if (!document.getElementById('lin-yt-iframe-api')) {
      const s = document.createElement('script');
      s.id = 'lin-yt-iframe-api';
      s.src = 'https://www.youtube.com/iframe_api';
      s.async = true;
      document.head.appendChild(s);
    }
  }

  private async tryShortStreamOrFail(track: Track, _quality: AudioQuality): Promise<void> {
    // 1. If we already have queued alternate YouTube candidates from /api/stream, cascade cleanly!
    if (this.pendingAltCandidates.length > 0 && this.currentTrack?.videoId === track.videoId) {
      const nextVid = this.pendingAltCandidates.shift()!;
      this.dispatchYtLoad(nextVid, true, this.currentSpeed);
      return;
    }

    // 2. Otherwise query server for ranked alternate candidates once per track load
    if (this.fetchedAltForTrackId !== track.videoId) {
      this.fetchedAltForTrackId = track.videoId;
      try {
        const artist = track.artists.map((a) => a.name).join(' ');
        const altRes = await fetch(
          `/api/stream?findEmbeddable=1&videoId=${encodeURIComponent(track.videoId)}&title=${encodeURIComponent(track.title)}&artist=${encodeURIComponent(artist)}`
        );
        if (altRes.ok) {
          const alt = (await altRes.json()) as {
            found?: boolean;
            videoId?: string;
            candidates?: Array<{ videoId: string }>;
          };
          const list = (alt.candidates?.map((c) => c.videoId) || (alt.videoId ? [alt.videoId] : []))
            .filter((vid) => vid && vid !== track.videoId && vid !== this.activeYtVideoId);
          if (
            list.length > 0 &&
            this.backend === 'yt' &&
            this.currentTrack?.videoId === track.videoId
          ) {
            const first = list.shift()!;
            this.pendingAltCandidates = list;
            this.dispatchYtLoad(first, true, this.currentSpeed);
            return;
          }
        }
      } catch {
        // Ignore lookup error and try short <1MB stream below
      }
    }

    try {
      const metaRes = await fetch(
        `/api/stream?videoId=${encodeURIComponent(track.videoId)}&quality=LOW&meta=1`
      );
      if (metaRes.ok) {
        const meta = (await metaRes.json()) as { totalBytes?: number };
        if (meta.totalBytes && meta.totalBytes <= 1_040_000) {
          this.backend = 'html';
          this.audio.src = `/api/stream?videoId=${encodeURIComponent(track.videoId)}&quality=LOW`;
          this.applyPlaybackRate(this.currentSpeed, 1);
          this.ensureAudioGraph();
          await this.audio.play();
          return;
        }
      }
    } catch {
      // Ignore fallback error
    }
    this.callbacks?.onBufferingChange(false);
    this.callbacks?.onPlayStateChange(false);
    this.callbacks?.onStreamError?.(
      track,
      `embed disabled by uploader — no alternate official audio found`
    );
  }

  private dispatchYtLoad(videoId: string, autoPlay: boolean, speed: number): void {
    if (!this.ytPlayer) return;
    this.activeYtVideoId = videoId;
    try {
      this.ytPlayer.unMute();
      this.ytPlayer.setVolume(Math.round(this.fadeMultiplier * 100));
      if (autoPlay) {
        this.ytPlayer.loadVideoById(videoId);
        this.ytPlayer.playVideo();
      } else {
        this.ytPlayer.cueVideoById(videoId);
      }
      const allowedRate = Math.min(2, Math.max(0.25, speed || 1));
      this.ytPlayer.setPlaybackRate(allowedRate);
    } catch {
      this.callbacks?.onBufferingChange(false);
    }
  }

  private startYtPoll(): void {
    this.stopYtPoll();
    this.ytPollId = window.setInterval(() => {
      if (this.backend !== 'yt' || !this.ytPlayer || !this.currentTrack) return;
      try {
        const curSec = this.ytPlayer.getCurrentTime?.() ?? 0;
        const durSec = this.ytPlayer.getDuration?.() ?? 0;
        const posMs = Math.max(0, Math.round(curSec * 1000));
        const durMs = durSec > 0 ? Math.round(durSec * 1000) : this.currentTrack.durationMs;
        this.handleSkipSegments(posMs);
        this.callbacks?.onTimeUpdate(posMs, durMs);
      } catch {
        // Ignore transient YT getters before load completes
      }
    }, 250);
  }

  private stopYtPoll(): void {
    if (this.ytPollId) {
      clearInterval(this.ytPollId);
      this.ytPollId = 0;
    }
  }

  private ensureAudioGraph(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const source = ctx.createMediaElementSource(this.audio);
    const preamp = ctx.createGain();
    const masterGain = ctx.createGain();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.72;

    const filters = EQ_BAND_FREQUENCIES_HZ.map((freq, idx) => {
      const filter = ctx.createBiquadFilter();
      filter.type =
        idx === 0
          ? 'lowshelf'
          : idx === EQ_BAND_FREQUENCIES_HZ.length - 1
            ? 'highshelf'
            : 'peaking';
      filter.frequency.value = freq;
      filter.Q.value = 1.4;
      filter.gain.value = 0;
      return filter;
    });

    source.connect(preamp);
    let prev: AudioNode = preamp;
    for (const f of filters) {
      prev.connect(f);
      prev = f;
    }
    prev.connect(masterGain);
    masterGain.connect(analyser);
    analyser.connect(ctx.destination);

    this.ctx = ctx;
    this.preampNode = preamp;
    this.masterGainNode = masterGain;
    this.eqFilters = filters;
    this.analyser = analyser;
    this.freqBins = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
  }

  private startEnergyLoop(): void {
    cancelAnimationFrame(this.rafId);
    const tick = (nowMs: number) => {
      const activePlaying =
        this.backend === 'html' ? !this.audio.paused : this.ytPlaying;
      if (!activePlaying) {
        this.energyRef.current = { bass: 0, total: 0 };
        return;
      }

      if (this.backend === 'html' && this.analyser && this.freqBins) {
        this.analyser.getByteFrequencyData(this.freqBins);
        let bassSum = 0;
        let totalSum = 0;
        const bassBins = Math.min(8, this.freqBins.length);
        for (let i = 0; i < this.freqBins.length; i++) {
          const val = this.freqBins[i] / 255;
          totalSum += val;
          if (i < bassBins) bassSum += val;
        }
        this.energyRef.current = {
          bass: Math.min(1, (bassSum / Math.max(1, bassBins)) * 1.4),
          total: Math.min(1, (totalSum / Math.max(1, this.freqBins.length)) * 1.8),
        };
      } else {
        // Organic gentle pulse for cross-origin YT playback where PCM is isolated
        const t = nowMs / 1000;
        const pulse = 0.28 + 0.14 * Math.sin(t * 3.1) + 0.08 * Math.sin(t * 7.3);
        this.energyRef.current = {
          bass: Math.max(0.12, Math.min(0.75, pulse)),
          total: Math.max(0.15, Math.min(0.7, pulse * 0.92)),
        };
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public async loadAndPlay(
    track: Track,
    options: {
      autoPlay?: boolean;
      speed?: number;
      pitch?: number;
      quality?: AudioQuality;
      skipSegments?: SkipSegment[];
    } = {}
  ): Promise<void> {
    this.currentTrack = track;
    this.skipSegments = options.skipSegments ?? [];
    this.lastSkippedStartMs = -1;
    this.currentSpeed = options.speed ?? 1;
    this.currentQuality = options.quality ?? 'HIGH';
    this.callbacks?.onBufferingChange(true);

    if (this.currentBlobUrl) {
      URL.revokeObjectURL(this.currentBlobUrl);
      this.currentBlobUrl = null;
    }

    let srcUrl = track.localBlobUrl || null;
    if (!srcUrl) {
      const storedBlob = await loadAudioBlob(track.videoId);
      if (storedBlob) {
        this.currentBlobUrl = URL.createObjectURL(storedBlob);
        srcUrl = this.currentBlobUrl;
      }
    }

    const isDemoOrLocal =
      track.videoId.startsWith('demo_') || track.videoId.startsWith('local_');

    if (!srcUrl && !isDemoOrLocal) {
      // Switch cleanly to full-length Official YouTube IFrame Player
      this.backend = 'yt';
      this.ytPlaying = false;
      this.pendingAltCandidates = [];
      this.fetchedAltForTrackId = null;
      this.stopYtPoll();
      this.audio.pause();
      this.audio.removeAttribute('src');
      this.updateMediaSession(track);

      this.ensureYtPlayer();
      const autoPlay = options.autoPlay !== false;
      const playVid = this.resolvedAltVideoIds.get(track.videoId) || track.videoId;
      if (this.ytPlayer && this.ytReady) {
        this.dispatchYtLoad(playVid, autoPlay, this.currentSpeed);
      } else {
        this.pendingYtCommand = {
          videoId: playVid,
          autoPlay,
          speed: this.currentSpeed,
          quality: this.currentQuality,
        };
      }
      if (!autoPlay) {
        this.callbacks?.onBufferingChange(false);
      }
      return;
    }

    // HTML5 Audio path (local file, downloaded cache, or demo synth)
    this.backend = 'html';
    this.ytPlaying = false;
    this.stopYtPoll();
    this.pendingYtCommand = null;
    try {
      this.ytPlayer?.pauseVideo();
    } catch {
      // Ignore
    }

    if (!srcUrl) {
      const wav = synthesizeTrackWavBlob(track);
      this.currentBlobUrl = URL.createObjectURL(wav);
      srcUrl = this.currentBlobUrl;
    }

    this.audio.src = srcUrl;
    this.applyPlaybackRate(options.speed ?? 1, options.pitch ?? 1);
    this.updateMediaSession(track);
    this.callbacks?.onBufferingChange(false);

    if (options.autoPlay !== false) {
      this.ensureAudioGraph();
      try {
        await this.audio.play();
      } catch {
        this.callbacks?.onPlayStateChange(false);
      }
    }
  }

  public async play(): Promise<void> {
    if (this.backend === 'yt') {
      try {
        this.ytPlayer?.unMute();
        this.ytPlayer?.playVideo();
      } catch {
        this.callbacks?.onPlayStateChange(false);
      }
      return;
    }

    this.ensureAudioGraph();
    if (this.masterGainNode && this.ctx && this.microFadeEnabled) {
      const now = this.ctx.currentTime;
      this.masterGainNode.gain.setValueAtTime(0.05, now);
      this.masterGainNode.gain.linearRampToValueAtTime(this.fadeMultiplier, now + 0.14);
    }
    try {
      await this.audio.play();
    } catch {
      this.callbacks?.onPlayStateChange(false);
    }
  }

  public pause(): void {
    if (this.backend === 'yt') {
      try {
        this.ytPlayer?.pauseVideo();
      } catch {
        // Ignore
      }
      this.ytPlaying = false;
      this.stopYtPoll();
      this.callbacks?.onPlayStateChange(false);
      return;
    }

    if (this.masterGainNode && this.ctx && this.microFadeEnabled && !this.audio.paused) {
      const now = this.ctx.currentTime;
      this.masterGainNode.gain.setValueAtTime(this.fadeMultiplier, now);
      this.masterGainNode.gain.linearRampToValueAtTime(0.01, now + 0.11);
      setTimeout(() => {
        this.audio.pause();
        if (this.masterGainNode && this.ctx) {
          this.masterGainNode.gain.setValueAtTime(this.fadeMultiplier, this.ctx.currentTime);
        }
      }, 115);
    } else {
      this.audio.pause();
    }
  }

  public seekTo(positionMs: number): void {
    if (!Number.isFinite(positionMs)) return;
    const targetSec = Math.max(0, positionMs / 1000);
    if (this.backend === 'yt') {
      try {
        this.ytPlayer?.seekTo(targetSec, true);
      } catch {
        // Ignore
      }
      return;
    }

    if (Number.isFinite(this.audio.duration) && this.audio.duration > 0) {
      this.audio.currentTime = Math.min(this.audio.duration - 0.05, targetSec);
    } else {
      this.audio.currentTime = targetSec;
    }
  }

  public applyEqualizer(enabled: boolean, profile: EqualizerProfile, normalizeVolume: boolean): void {
    if (!this.preampNode || !this.ctx || this.eqFilters.length === 0) return;
    const now = this.ctx.currentTime;
    const normOffsetDb = normalizeVolume ? -1.0 : 0.0;
    const preampDb = (enabled ? profile.preampDb : 0) + normOffsetDb;
    const linearPreamp = Math.pow(10, preampDb / 20);
    this.preampNode.gain.setTargetAtTime(linearPreamp, now, 0.02);

    this.eqFilters.forEach((filter, idx) => {
      const gain = enabled ? (profile.bandGainsDb[idx] ?? 0) : 0;
      filter.gain.setTargetAtTime(gain, now, 0.02);
    });
  }

  public applyPlaybackRate(speed: number, pitch: number): void {
    this.currentSpeed = speed || 1.0;
    const clampedSpeed = Math.max(0.5, Math.min(2.0, speed || 1.0));
    const clampedPitch = Math.max(0.5, Math.min(2.0, pitch || 1.0));

    if (this.backend === 'yt' && this.ytPlayer && this.ytReady) {
      try {
        this.ytPlayer.setPlaybackRate(Math.max(0.25, Math.min(2.0, clampedSpeed)));
      } catch {
        // Ignore
      }
    }

    this.audio.preservesPitch = Math.abs(clampedPitch - 1.0) < 0.02;
    this.audio.playbackRate = Math.max(0.5, Math.min(2.5, clampedSpeed * clampedPitch));
  }

  public setSleepFadeMultiplier(mult: number): void {
    this.fadeMultiplier = Math.max(0.05, Math.min(1, mult));
    if (this.backend === 'yt' && this.ytPlayer && this.ytReady) {
      try {
        this.ytPlayer.setVolume(Math.round(this.fadeMultiplier * 100));
      } catch {
        // Ignore
      }
    }
    if (this.masterGainNode && this.ctx) {
      this.masterGainNode.gain.setTargetAtTime(this.fadeMultiplier, this.ctx.currentTime, 0.05);
    } else {
      this.audio.volume = this.fadeMultiplier;
    }
  }

  public setMicroFadeEnabled(enabled: boolean): void {
    this.microFadeEnabled = enabled;
  }

  public setSkipSegments(segments: SkipSegment[]): void {
    this.skipSegments = segments;
  }

  public bindMediaSessionActions(handlers: {
    onPlay: () => void;
    onPause: () => void;
    onNext: () => void;
    onPrevious: () => void;
    onSeek: (ms: number) => void;
  }): void {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.setActionHandler('play', handlers.onPlay);
    navigator.mediaSession.setActionHandler('pause', handlers.onPause);
    navigator.mediaSession.setActionHandler('nexttrack', handlers.onNext);
    navigator.mediaSession.setActionHandler('previoustrack', handlers.onPrevious);
    navigator.mediaSession.setActionHandler('seekto', (details) => {
      if (details.seekTime !== undefined) handlers.onSeek(details.seekTime * 1000);
    });
  }

  private updateMediaSession(track: Track): void {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artists.map((a) => a.name).join(', '),
      album: track.album?.title || 'LIN',
      artwork: track.thumbnailUrl
        ? [{ src: track.thumbnailUrl, sizes: '400x400', type: 'image/jpeg' }]
        : [],
    });
  }
}

export const audioEngine = new LinAudioEngine();
