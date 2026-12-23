// הקלטות בקול של ההורים: נשמרות ב-IndexedDB על המכשיר, ומושמעות במקום הקול האוטומטי
import { CLIPS } from './data.js';
import { speak } from '../audio.js';
import { getSettings } from '../storage.js';

const KEYS = new Set(CLIPS.map(c => c.key));
const ttsOf = key => CLIPS.find(c => c.key === key)?.tts;
const clips = new Map(); // key -> Blob
let loading = null;

function db() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('mathVoice', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('clips');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function tx(mode, fn) {
  const d = await db();
  try {
    return await new Promise((res, rej) => {
      const t = d.transaction('clips', mode), out = fn(t.objectStore('clips'));
      t.oncomplete = () => res(out?.result);
      t.onerror = t.onabort = () => rej(t.error);
    });
  } finally { d.close(); }
}

// טוען את כל ההקלטות לזיכרון (פעם אחת). בלי IndexedDB פשוט נשארים עם הקול האוטומטי
export function loadClips() {
  loading ??= (async () => {
    try {
      const keys = await tx('readonly', s => s.getAllKeys()), blobs = await tx('readonly', s => s.getAll());
      keys.forEach((k, i) => { if (KEYS.has(k)) clips.set(k, blobs[i]); });
    } catch { /* אין הקלטות */ }
  })();
  return loading;
}
export const hasClip = key => clips.has(key);
export const clipCount = () => clips.size;
export async function saveClip(key, blob) {
  await tx('readwrite', s => s.put(blob, key));
  clips.set(key, blob);
}
export async function deleteClip(key) {
  await tx('readwrite', s => s.delete(key));
  clips.delete(key);
}

// ===== השמעה =====
let current = null, turn = 0;
export function stopVoice() {
  turn += 1;
  current?.pause();
  current = null;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

function playBlob(blob) {
  return new Promise(res => {
    const url = URL.createObjectURL(blob), a = new Audio(url);
    current = a;
    const done = () => { URL.revokeObjectURL(url); res(); };
    a.onended = a.onerror = a.onpause = done;
    a.play().catch(done);
  });
}
const playTts = text => { speak(text); return new Promise(res => setTimeout(res, 500 + text.replace(/[\u0591-\u05C7]/g, '').length * 85)); };

// say('name:א', { tts: 'טקסט חופשי' }, ...) — אחד אחרי השני; קריאה חדשה עוצרת את הקודמת
export async function say(...items) {
  stopVoice();
  if (!getSettings().tts) return;
  const mine = turn;
  await loadClips();
  for (const it of items) {
    if (mine !== turn) return;
    const blob = typeof it === 'string' ? clips.get(it) : null;
    if (blob) await playBlob(blob);
    else await playTts(typeof it === 'string' ? ttsOf(it) : it.tts);
  }
}

// ===== העברה בין מכשירים: קובץ טקסט אחד עם כל ההקלטות =====
const TAG = 'math-adventure-voice', MAX = 8e6;
const toDataUrl = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
export async function exportVoice() {
  const out = {};
  for (const [k, b] of clips) out[k] = await toDataUrl(b);
  return new File([JSON.stringify({ type: TAG, clips: out })], 'math-voice.txt', { type: 'text/plain' });
}
export async function importVoice(file) {
  if (file.size > MAX) throw new Error('קובץ גדול מדי');
  const data = JSON.parse(await file.text());
  if (data?.type !== TAG || typeof data.clips !== 'object') throw new Error('לא קובץ הקלטות');
  let n = 0;
  for (const [k, url] of Object.entries(data.clips)) {
    // רק מפתחות מוכרים, ורק נתוני אודיו מוטמעים
    const m = KEYS.has(k) && /^data:(audio\/[\w.+-]+(?:;[\w=."+-]+)*);base64,([A-Za-z0-9+/=]+)$/.exec(url);
    if (!m) continue;
    const bytes = Uint8Array.from(atob(m[2]), ch => ch.charCodeAt(0));
    await saveClip(k, new Blob([bytes], { type: m[1] }));
    n += 1;
  }
  if (!n) throw new Error('אין הקלטות בקובץ');
  return n;
}
