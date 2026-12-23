// אחסון התקדמות — blob יחיד ב-localStorage, כתיבה מיידית בכל שינוי
// נשמר: כוכבים לשלב, ציוני מבחנים, ומעקב מיומנויות (כל תשובה נרשמת) לדוח החוזקות והחולשות
const KEY = 'mathAdventure.v1';

function defaults() {
  return {
    version: 1,
    profiles: {
      noya: emptyProfile('נויה', 'נוֹיָה', 'noya'),
      alin: emptyProfile('אלין', 'אַלִין', 'alin'),
    },
    settings: { sound: true, tts: true },
    // הפארק המשותף: built = כמה מתקנים הושלמו, now = מי תרמה כמה למתקן הנוכחי, total = סך הכול
    park: { built: 0, now: {}, total: {} },
  };
}

function emptyProfile(name, ttsName, curriculum) {
  return {
    name,
    ttsName, // השם מנוקד — להקראה נכונה
    curriculum,
    levels: {},   // levelId -> { stars, attempts }
    exams: {},    // examId -> { best, last, attempts, history: [{ score, correct, total, ms, date }] }
    // levelId -> { asked, right, wrong, ms, examAsked, examRight, examMs, last }
    // asked/right = שאלות תרגול (נכון בניסיון ראשון), exam* = שאלות במבחנים. ms = זמן מצטבר עד התשובה הראשונה
    skills: {},
    rounds: [],   // סבבים אחרונים: { levelId, stars, missed, total, ms, date } (עד 300)
    totals: { stars: 0, correct: 0, bestStreak: 0, questions: 0, ms: 0 },
    lastPlayed: 0,
    blocks: 12,        // 🧱 אבני בנייה לאי — מרוויחים בתרגול, מוציאים באי
    islandMs: 180000,  // כמה זמן משחק באי נשאר (מתמלא אחרי כל סבב)
    island: { items: {} }, // cellKey -> { id, rot }
    pet: null,         // { kind, name, hearts }
    letters: { done: {}, stats: {}, name: false }, // רכבת האותיות: done[אות] = משחקים שהושלמו, stats[אות] = { asked, right }
  };
}

const EMPTY_TOTALS = { stars: 0, correct: 0, bestStreak: 0, questions: 0, ms: 0 };
// שדות מגרסאות קודמות (חנות, דמות, מדבקות) — מנוקים בטעינה
const LEGACY_FIELDS = ['character', 'stickers', 'coins', 'owned', 'equipped', 'room', 'care', 'lastGift', 'lastCareBonus'];

let data = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults();
    const parsed = JSON.parse(raw);
    // מיזוג עם ברירות מחדל — שדות חדשים לא ישברו שמירות ישנות
    const base = defaults();
    for (const id of Object.keys(base.profiles)) {
      const p = { ...base.profiles[id], ...(parsed.profiles?.[id] || {}) };
      p.totals = { ...EMPTY_TOTALS, ...(parsed.profiles?.[id]?.totals || {}) };
      p.ttsName = p.ttsName || p.name;
      for (const k of ['levels', 'exams', 'skills']) if (typeof p[k] !== 'object' || !p[k]) p[k] = {};
      if (!Array.isArray(p.rounds)) p.rounds = [];
      // שמירה מלפני האי: מתנת פתיחה לפי הכוכבים שכבר נצברו
      if (parsed.profiles?.[id] && !Number.isFinite(parsed.profiles[id].blocks)) {
        p.blocks = Math.max(12, Math.min(120, p.totals.stars * 2));
      }
      if (!Number.isFinite(p.islandMs)) p.islandMs = 180000;
      if (typeof p.island?.items !== 'object' || !p.island.items) p.island = { items: {} };
      if (typeof p.pet !== 'object' || !p.pet?.kind || !Number.isFinite(p.pet.hearts)) p.pet = null;
      p.letters = { done: { ...p.letters?.done }, stats: { ...p.letters?.stats }, name: !!p.letters?.name };
      for (const k of LEGACY_FIELDS) delete p[k];
      base.profiles[id] = p;
    }
    base.settings = { ...base.settings, ...(parsed.settings || {}) };
    if (Number.isFinite(parsed.park?.built)) {
      base.park = { built: parsed.park.built, now: { ...parsed.park.now }, total: { ...parsed.park.total } };
    }
    return base;
  } catch {
    return defaults();
  }
}

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch { /* אחסון מלא/חסום — המשחק ממשיך בזיכרון */ }
}

export function getSettings() {
  return data.settings;
}

export function getProfile(id) {
  return data.profiles[id];
}

export function profileIds() {
  return Object.keys(data.profiles);
}

// רישום תשובה יחידה (הניסיון הראשון בשאלה) — הבסיס לדוח החוזקות והחולשות
export function recordAnswer(profileId, levelId, { correct, ms, exam = false }) {
  const p = data.profiles[profileId];
  const s = p.skills[levelId] || { asked: 0, right: 0, wrong: 0, ms: 0, examAsked: 0, examRight: 0, examMs: 0, last: 0 };
  const t = Math.max(0, Math.min(ms || 0, 120000)); // חסימת זמנים חריגים (הטאבלט נשאר פתוח)
  if (exam) {
    s.examAsked += 1;
    if (correct) s.examRight += 1;
    s.examMs += t;
  } else {
    s.asked += 1;
    if (correct) s.right += 1; else s.wrong += 1;
    s.ms += t;
  }
  s.last = Date.now();
  p.skills[levelId] = s;
  p.totals.questions += 1;
  p.totals.ms += t;
  p.lastPlayed = s.last;
  save();
  return s;
}

// רישום סבב תרגול שהושלם; מחזיר את מצב הרמה המעודכן
export function recordRound(profileId, levelId, stars, correctCount, bestStreakInRound, extra = {}) {
  const p = data.profiles[profileId];
  const lvl = p.levels[levelId] || { stars: 0, attempts: 0 };
  lvl.attempts += 1;
  lvl.stars = Math.max(lvl.stars, stars);
  lvl.lastStars = stars;
  p.levels[levelId] = lvl;
  p.totals.correct += correctCount;
  p.totals.bestStreak = Math.max(p.totals.bestStreak, bestStreakInRound);
  p.totals.stars = Object.values(p.levels).reduce((s, l) => s + l.stars, 0);
  p.rounds.push({ levelId, stars, missed: extra.missed ?? 0, total: extra.total ?? 0, ms: extra.ms ?? 0, date: Date.now() });
  if (p.rounds.length > 300) p.rounds.splice(0, p.rounds.length - 300);
  p.lastPlayed = Date.now();
  save();
  return lvl;
}

// רישום מבחן שהושלם; שומר את הציון הטוב ביותר וההיסטוריה האחרונה
export function recordExam(profileId, examId, { score, correct, total, ms }) {
  const p = data.profiles[profileId];
  const rec = p.exams[examId] || { best: 0, attempts: 0, history: [] };
  rec.attempts += 1;
  rec.best = Math.max(rec.best, score);
  rec.last = score;
  rec.history.push({ score, correct, total, ms, date: Date.now() });
  if (rec.history.length > 10) rec.history.shift();
  p.exams[examId] = rec;
  p.lastPlayed = Date.now();
  save();
  return rec;
}

// ===== האי: אבני בנייה, זמן ופריטים =====
export function addIslandReward(profileId, blocks, ms, maxMs) {
  const p = data.profiles[profileId];
  p.blocks += blocks;
  p.islandMs = Math.max(p.islandMs, Math.min(maxMs, p.islandMs + ms));
  save();
}

// persist=false: עדכון בזיכרון בלבד (השעון רץ כל שנייה, הכתיבה כל כמה שניות)
export function useIslandTime(profileId, ms, persist = true) {
  const p = data.profiles[profileId];
  p.islandMs = Math.max(0, p.islandMs - ms);
  if (persist) save();
  return p.islandMs;
}

export function placeIslandItem(profileId, cell, id, cost) {
  const p = data.profiles[profileId];
  if (p.blocks < cost || p.island.items[cell]) return false;
  p.blocks -= cost;
  p.island.items[cell] = { id, rot: 0 };
  save();
  return true;
}

export function moveIslandItem(profileId, from, to) {
  const items = data.profiles[profileId].island.items;
  if (!items[from] || items[to]) return false;
  items[to] = items[from];
  delete items[from];
  save();
  return true;
}

export function rotateIslandItem(profileId, cell) {
  const it = data.profiles[profileId].island.items[cell];
  if (!it) return 0;
  it.rot = ((it.rot || 0) + 1) % 4;
  save();
  return it.rot;
}

// החזרת פריט — כל אבני הבנייה חוזרות
export function removeIslandItem(profileId, cell, refund) {
  const p = data.profiles[profileId];
  if (!p.island.items[cell]) return false;
  delete p.island.items[cell];
  p.blocks += refund;
  save();
  return true;
}

// ===== חיית המחמד =====
export function choosePet(profileId, kind) {
  data.profiles[profileId].pet = { kind, name: '', hearts: 0 };
  save();
}
export function namePet(profileId, name) {
  const pet = data.profiles[profileId].pet;
  if (pet) { pet.name = String(name).trim().slice(0, 12); save(); }
}
export function addPetHearts(profileId, hearts) {
  const pet = data.profiles[profileId].pet;
  if (pet) { pet.hearts += hearts; save(); }
}

// ===== רכבת האותיות =====
export function getLetters(profileId) {
  return data.profiles[profileId].letters;
}
// מחזיר first = פעם ראשונה למשחק הזה, letterDone = האות הושלמה עכשיו
export function completeLetterGame(profileId, c, game, gamesCount) {
  const { done } = data.profiles[profileId].letters;
  const list = done[c] || (done[c] = []);
  const first = !list.includes(game);
  if (first) list.push(game);
  save();
  return { first, letterDone: first && list.length === gamesCount };
}
export function completeName(profileId) {
  const l = data.profiles[profileId].letters, first = !l.name;
  l.name = true;
  save();
  return { first, letterDone: false };
}
export function recordLetter(profileId, c, right) {
  const p = data.profiles[profileId], s = p.letters.stats[c] || (p.letters.stats[c] = { asked: 0, right: 0 });
  s.asked += 1;
  if (right) s.right += 1;
  p.lastPlayed = Date.now();
  save();
}

// ===== הפארק המשותף =====
export function getPark() {
  return data.park;
}

// תרומה למתקן הנוכחי: לא יותר ממה שיש ולא יותר ממה שחסר. מחזיר { given, done, team }
export function contributeToPark(profileId, amount, cost, teamBonus) {
  const p = data.profiles[profileId], park = data.park;
  const sum = () => Object.values(park.now).reduce((a, b) => a + b, 0);
  const given = Math.max(0, Math.min(amount, p.blocks, cost - sum()));
  if (!given) return { given: 0, done: false, team: false };
  p.blocks -= given;
  park.now[profileId] = (park.now[profileId] || 0) + given;
  park.total[profileId] = (park.total[profileId] || 0) + given;
  const done = sum() >= cost;
  const team = done && profileIds().every(id => park.now[id] > 0);
  if (done) {
    park.built += 1;
    park.now = {};
    if (team) for (const id of profileIds()) data.profiles[id].blocks += teamBonus;
  }
  save();
  return { given, done, team };
}

export function exportData() {
  return JSON.stringify(data);
}

export function importData(json) {
  const parsed = JSON.parse(json); // נכשל = זורק, המתקשר מטפל
  if (!parsed || parsed.version !== 1 || !parsed.profiles) throw new Error('פורמט לא מוכר');
  data = parsed;
  save();
  data = load(); // נרמול דרך מיזוג ברירות המחדל
}
