const KEY = 'nero-muted';

let muted = false;
try {
  muted = localStorage.getItem(KEY) === '1';
} catch {
  // storage blocked: start with sound on
}

export const isMuted = () => muted;

export function setMuted(value: boolean) {
  muted = value;
  try {
    localStorage.setItem(KEY, value ? '1' : '0');
  } catch {
    // the choice then lasts for this page view only
  }
}
