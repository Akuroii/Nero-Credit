import { isMuted } from '../lib/mute';
import { useEffect } from 'react';

/**
 * Bubble-pop sound for Aqua's social bubbles — and nothing else.
 *
 * Web Audio, no library. The ~4 KB file is fetched shortly after load
 * (just bytes — no AudioContext exists yet, so there is no autoplay
 * warning), and the AudioContext is created + the buffer decoded on the
 * first real user gesture (pointerup / keydown). After that a pop is a
 * fresh BufferSource started in the same handler as the visual, so it is
 * effectively latency-free and overlapping pops never cut each other off.
 *
 * Nothing here can play on load, hover, orbit movement, regrowth or an
 * Aqua click: the only caller is a bubble's activation handler.
 */
const SRC = '/audio/bubble-pop.mp3';
const GAIN = 0.6;
const RATE_JITTER = 0.06; // ±6% so five pops in a row don't sound identical
const MIN_GAP_MS = 60; // guards one interaction from ever playing twice

type AudioCtor = typeof AudioContext;

let ctx: AudioContext | null = null;
let buffer: AudioBuffer | null = null;
let bytes: Promise<ArrayBuffer | null> | null = null;
let decoding: Promise<void> | null = null;
let lastPlay = -Infinity;

function prefetch(): Promise<ArrayBuffer | null> {
  bytes ??= fetch(SRC)
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .catch(() => null);
  return bytes;
}

/** Creates/resumes the context and starts decoding. Call from a user gesture only. */
function unlock() {
  if (!ctx) {
    const Ctor: AudioCtor | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
    if (!Ctor) return;
    try {
      ctx = new Ctor();
    } catch {
      return;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  if (!decoding) {
    const c = ctx;
    decoding = prefetch()
      .then((ab) => (ab ? c.decodeAudioData(ab) : null))
      .then((b) => {
        buffer = b;
      })
      .catch(() => undefined); // a missing/undecodable file means silence, never an error
  }
}

export function playBubblePop() {
  if (isMuted()) return;
  const now = performance.now();
  if (now - lastPlay < MIN_GAP_MS) return;
  lastPlay = now;
  unlock();

  const start = () => {
    if (!ctx || !buffer) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = 1 + (Math.random() * 2 - 1) * RATE_JITTER;
    const gain = ctx.createGain();
    gain.gain.value = GAIN;
    src.connect(gain).connect(ctx.destination);
    src.onended = () => {
      src.disconnect();
      gain.disconnect();
    };
    src.start();
  };
  if (buffer) start();
  else void decoding?.then(start); // only the very first pop can land here
}

/** Warms the sound up (bytes at idle, decode on first gesture) and returns the trigger. */
export function useBubblePopSound() {
  useEffect(() => {
    const t = window.setTimeout(() => void prefetch(), 1500);
    const gesture = () => unlock();
    const opts: AddEventListenerOptions = { capture: true, passive: true, once: true };
    document.addEventListener('pointerup', gesture, opts);
    document.addEventListener('keydown', gesture, opts);
    return () => {
      clearTimeout(t);
      document.removeEventListener('pointerup', gesture, opts);
      document.removeEventListener('keydown', gesture, opts);
    };
  }, []);
  return playBubblePop;
}
