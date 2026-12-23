// הקלטות בקול של ההורים: נשמרות ב-IndexedDB על המכשיר, ומושמעות במקום הקול האוטומטי
import { CLIPS, planFor } from './phrases.js';
import { ttsSpeak, setRecordedVoice, audioContext } from '../audio.js';
import { getSettings } from '../storage.js';

const KEYS = new Set(CLIPS.map(c => c.key));
const ttsOf = key => CLIPS.find(c => c.key === key)?.tts;
const clips = new Map();   // key -> Blob
const decoded = new Map(); // key -> { buffer, from, length, gain } אחרי חיתוך שקט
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
  decoded.delete(key);
}
export async function deleteClip(key) {
  await tx('readwrite', s => s.delete(key));
  clips.delete(key);
  decoded.delete(key);
}

// ===== השמעה =====
let current = null, turn = 0; // current = { stop } של מה שמתנגן עכשיו
const stopClip = () => { turn += 1; current?.stop(); current = null; };
export function stopVoice() {
  stopClip();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

// חיתוך השקט בתחילה ובסוף ואיזון עוצמה — כדי שהקלטות קצרות יתחברו למשפט רציף
export function trimRange(data, rate) {
  let peak = 0;
  for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
  const win = Math.max(1, Math.round(rate * 0.01)), limit = Math.max(0.008, peak * 0.07);
  let first = -1, last = 0;
  for (let i = 0; i < data.length; i += win) {
    let sum = 0;
    const end = Math.min(data.length, i + win);
    for (let k = i; k < end; k++) sum += data[k] * data[k];
    if (Math.sqrt(sum / (end - i)) > limit) { if (first < 0) first = i; last = end; }
  }
  if (first < 0) return { from: 0, length: data.length / rate, gain: 1 }; // שקט — משמיעים כמו שהוא
  const from = Math.max(0, first - rate * 0.05), to = Math.min(data.length, last + rate * 0.09);
  return { from: from / rate, length: (to - from) / rate, gain: Math.min(4, Math.max(0.5, 0.7 / peak)) };
}
async function decode(ctx, key) {
  if (!decoded.has(key)) {
    const buffer = await ctx.decodeAudioData(await clips.get(key).arrayBuffer());
    decoded.set(key, { buffer, ...trimRange(buffer.getChannelData(0), buffer.sampleRate) });
  }
  return decoded.get(key);
}

// גיבוי בלי WebAudio
function playElement(blob) {
  return new Promise(res => {
    const url = URL.createObjectURL(blob), a = new Audio(url);
    const done = () => { URL.revokeObjectURL(url); res(); };
    current = { stop: () => a.pause() };
    a.onended = a.onerror = a.onpause = done;
    a.play().catch(done);
  });
}
async function playKeys(keys, mine) {
  const ctx = audioContext();
  if (ctx) {
    try {
      await ctx.resume();
      const parts = [];
      for (const k of keys) parts.push(await decode(ctx, k));
      if (mine !== turn) return;
      await new Promise(res => {
        let at = ctx.currentTime + 0.02;
        const nodes = parts.map(p => {
          const src = ctx.createBufferSource(), g = ctx.createGain();
          src.buffer = p.buffer;
          g.gain.value = p.gain;
          src.connect(g).connect(ctx.destination);
          src.start(at, p.from, p.length);
          at += p.length + 0.04;
          return src;
        });
        nodes.at(-1).onended = res;
        current = { stop: () => { nodes.forEach(n => { try { n.stop(); } catch { /* כבר נגמר */ } }); res(); } };
      });
      return;
    } catch { /* קובץ שלא ניתן לפענוח — מנסים נגן רגיל */ }
  }
  for (const k of keys) { if (mine !== turn) return; await playElement(clips.get(k)); }
}

const ttsAndWait = text => { ttsSpeak(text); return new Promise(res => setTimeout(res, 500 + text.replace(/[\u0591-\u05C7]/g, '').length * 85)); };

// say('name:א', { tts: 'טקסט חופשי' }, ...) — אחד אחרי השני; קריאה חדשה עוצרת את הקודמת
export async function say(...items) {
  stopVoice();
  if (!getSettings().tts) return;
  const mine = turn;
  await loadClips();
  for (const it of items) {
    if (mine !== turn) return;
    const text = typeof it === 'string' ? ttsOf(it) : it.tts;
    const keys = typeof it === 'string' && clips.has(it) ? [it] : planFor(text, hasClip);
    if (keys) await playKeys(keys, mine);
    else await ttsAndWait(text);
  }
}

// מחבר את ההקלטות לכל speak() במשחק: משפט שכל חלקיו הוקלטו מושמע מההקלטות
export function installVoice() {
  loadClips();
  setRecordedVoice(text => {
    const keys = clips.size ? planFor(text, hasClip) : null;
    stopClip();
    if (!keys) return false;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    playKeys(keys, turn);
    return true;
  });
}

// ===== העברה בין מכשירים: קובץ טקסט אחד עם כל ההקלטות =====
const TAG = 'math-adventure-voice', MAX = 40e6;
const toDataUrl = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
export async function exportVoice() {
  const out = {};
  for (const [k, b] of clips) out[k] = await toDataUrl(b);
  return new File([JSON.stringify({ type: TAG, clips: out })], 'math-voice.txt', { type: 'text/plain' });
}
export async function importVoice(file) {
  if (file.size > MAX) throw new Error('קובץ גדול מדי');
  const data = JSON.parse(await file.text());
  if (data?.type !== TAG || !data.clips || typeof data.clips !== 'object') throw new Error('לא קובץ הקלטות');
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
