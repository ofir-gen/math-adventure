// כוכבים, פתיחת שלבים ועולמות, מבחנים, ומדדי שליטה (חוזקות/חולשות + תרגול מומלץ)
import { getCurriculum, worldLevels } from '../curriculum/index.js';
import * as storage from '../storage.js';
import { petLevel } from './islandCatalog.js';

// ===== כוכבים =====
// נספרות טעויות בניסיון ראשון בלבד; בלי טיימר.
// קוריקולומים "סלחניים" (גיל הגן) מסומנים ב-meta.lenient — אי אפשר "להיכשל".
export function calcStars(firstTryMistakes, curriculumId) {
  const lenient = getCurriculum(curriculumId)?.meta?.lenient;
  if (lenient) {
    if (firstTryMistakes <= 1) return 3;
    if (firstTryMistakes <= 3) return 2;
    return 1;
  }
  if (firstTryMistakes === 0) return 3;
  if (firstTryMistakes <= 2) return 2;
  if (firstTryMistakes <= 4) return 1;
  return 0; // "כמעט!" — אפשר מיד לנסות שוב
}

// ===== מבחנים =====
// examId: 'exam:<מספר עולם>' למבחן עולם, 'exam:final' למבחן המסכם
export const examConfig = curriculumId => getCurriculum(curriculumId)?.meta?.exam || null;
export const examId = worldN => `exam:${worldN}`;
export const FINAL_EXAM = 'exam:final';

export function examRecord(profile, id) {
  return profile.exams?.[id] || null;
}

// המבחן נפתח כשכל שלבי העולם הושלמו (כוכב אחד לפחות)
export function examUnlocked(profile, worldN, curriculumId) {
  return worldLevels(curriculumId, worldN).every(l => (profile.levels[l.id]?.stars || 0) > 0);
}

export function examPassed(profile, worldN, curriculumId) {
  const cfg = examConfig(curriculumId);
  if (!cfg) return true;
  return (examRecord(profile, examId(worldN))?.best || 0) >= cfg.pass;
}

// המבחן הגדול נפתח אחרי שעוברים את כל מבחני העולמות (בלי עולמות התוספת)
export function finalExamUnlocked(profile, curriculumId) {
  const cur = getCurriculum(curriculumId);
  return !!examConfig(curriculumId) && cur.worlds.filter(w => !w.extra).every(w => examPassed(profile, w.n, curriculumId));
}

// ציון → תיאור וסמל
export function scoreBand(score) {
  if (score >= 100) return { label: 'מושלם!', emoji: '🏆', cls: 'perfect' };
  if (score >= 90) return { label: 'מעולה!', emoji: '🌟', cls: 'great' };
  if (score >= 80) return { label: 'טוב מאוד!', emoji: '😃', cls: 'good' };
  if (score >= 70) return { label: 'טוב!', emoji: '🙂', cls: 'pass' };
  return { label: 'צריך עוד תרגול', emoji: '💪', cls: 'fail' };
}

// ===== פתיחת שלבים (לפי הקוריקולום של הפרופיל) =====
export function isLevelUnlocked(profile, level, curriculumId) {
  const levels = getCurriculum(curriculumId).levels;
  const idx = levels.findIndex(l => l.id === level.id);
  const prev = levels[idx - 1];
  // השלב הראשון בעולם נפתח כשהעולם נפתח; השאר — אחרי השלב הקודם
  if (!prev || prev.world !== level.world) return isWorldUnlocked(profile, level.world, curriculumId);
  return (profile.levels[prev.id]?.stars || 0) > 0;
}

// העולם שצריך לסיים כדי לפתוח את העולם הזה (ברירת מחדל: הקודם ברשימה)
export function requiredWorld(worldN, curriculumId) {
  const w = getCurriculum(curriculumId).worlds.find(x => x.n === worldN);
  return w?.requires ?? worldN - 1;
}

// עולם "גמור": כל השלבים הושלמו והמבחן (אם יש) עבר. פותח גם אזור חדש באי
export function isWorldComplete(profile, worldN, curriculumId) {
  return examUnlocked(profile, worldN, curriculumId) && examPassed(profile, worldN, curriculumId);
}

export function isWorldUnlocked(profile, worldN, curriculumId) {
  if (worldN === 1) return true;
  return isWorldComplete(profile, requiredWorld(worldN, curriculumId), curriculumId);
}

// ===== מדדי שליטה — הבסיס לדוח ולתרגול המומלץ =====
// מאחד תרגול ומבחנים: asked/right/ms כוללים, ודיוק (acc) 0..1
export function mastery(profile, levelId) {
  const s = profile.skills?.[levelId];
  if (!s) return { asked: 0, right: 0, wrong: 0, acc: null, avgMs: null, last: 0, practice: 0, exam: 0 };
  const asked = s.asked + s.examAsked;
  const right = s.right + s.examRight;
  const ms = s.ms + s.examMs;
  return {
    asked, right, wrong: asked - right,
    acc: asked ? right / asked : null,
    avgMs: asked ? ms / asked : null,
    last: s.last, practice: s.asked, exam: s.examAsked,
  };
}

// סטטוס מיומנות לדוח: new | developing | weak | ok | strong
export const STATUS = {
  new: { key: 'new', label: 'עוד לא נלמד', emoji: '⬜', cls: 'new' },
  developing: { key: 'developing', label: 'בתהליך', emoji: '🌱', cls: 'developing' },
  weak: { key: 'weak', label: 'לתרגול', emoji: '⚠️', cls: 'weak' },
  ok: { key: 'ok', label: 'בסדר', emoji: '👍', cls: 'ok' },
  strong: { key: 'strong', label: 'חוזק', emoji: '💪', cls: 'strong' },
};
export const MIN_ASKED = 6; // מתחת לזה אין מספיק נתונים להכריע

export function skillStatus(m) {
  if (!m.asked) return STATUS.new;
  if (m.asked < MIN_ASKED) return STATUS.developing;
  if (m.acc >= 0.9 && m.asked >= 12) return STATUS.strong;
  if (m.acc >= 0.9) return STATUS.ok;
  if (m.acc >= 0.75) return STATUS.ok;
  return STATUS.weak;
}

// דיוק "מוחלק" — מוריד את משקל דגימות בודדות: (right+2)/(asked+4)
const smoothAcc = m => (m.right + 2) / (m.asked + 4);

// תרגול מומלץ: השלב הפתוח החלש ביותר; אם אין חולשה — השלב הפתוח הבא שעוד לא הושלם ב-3 כוכבים;
// אחרת — השלב שתורגל לפני הזמן הרב ביותר (שימור)
export function recommendLevel(profile, curriculumId) {
  const cur = getCurriculum(curriculumId);
  const open = cur.levels.filter(l => isLevelUnlocked(profile, l, curriculumId));
  if (!open.length) return null;

  const withData = open.map(l => ({ l, m: mastery(profile, l.id) })).filter(x => x.m.asked >= MIN_ASKED);
  const weakest = withData.filter(x => smoothAcc(x.m) < 0.82).sort((a, b) => smoothAcc(a.m) - smoothAcc(b.m))[0];
  if (weakest) {
    return { level: weakest.l, reason: 'weak', text: `דיוק ${Math.round(weakest.m.acc * 100)}% — כאן כדאי להתחזק`, m: weakest.m };
  }

  const unmastered = open.find(l => (profile.levels[l.id]?.stars || 0) < 3);
  if (unmastered) {
    const started = (profile.levels[unmastered.id]?.attempts || 0) > 0;
    return { level: unmastered, reason: 'next', text: started ? 'עוד לא 3 כוכבים — בואי נשלים' : 'השלב הבא בדרך', m: mastery(profile, unmastered.id) };
  }

  const stale = open.map(l => ({ l, m: mastery(profile, l.id) })).sort((a, b) => a.m.last - b.m.last)[0];
  return { level: stale.l, reason: 'review', text: 'חזרה קטנה כדי לא לשכוח', m: stale.m };
}

// ===== סיכומים לדוח =====
export function worldSummary(profile, curriculumId, worldN) {
  const levels = worldLevels(curriculumId, worldN);
  let asked = 0, right = 0, ms = 0, stars = 0;
  for (const l of levels) {
    const m = mastery(profile, l.id);
    asked += m.asked; right += m.right; ms += (m.avgMs || 0) * m.asked;
    stars += profile.levels[l.id]?.stars || 0;
  }
  return { asked, right, acc: asked ? right / asked : null, avgMs: asked ? ms / asked : null, stars, maxStars: levels.length * 3, levels };
}

// חוזקות וחולשות מסודרות: top/bottom לפי דיוק, רק שלבים עם מספיק נתונים
export function strengthsAndWeaknesses(profile, curriculumId, count = 3) {
  const cur = getCurriculum(curriculumId);
  const rated = cur.levels.map(l => ({ level: l, m: mastery(profile, l.id) })).filter(x => x.m.asked >= MIN_ASKED);
  const byAcc = [...rated].sort((a, b) => a.m.acc - b.m.acc || b.m.asked - a.m.asked);
  const weaknesses = byAcc.filter(x => x.m.acc < 0.8).slice(0, count);
  const strengths = [...rated].sort((a, b) => b.m.acc - a.m.acc || b.m.asked - a.m.asked).filter(x => x.m.acc >= 0.85).slice(0, count);
  return { strengths, weaknesses, rated: rated.length };
}

// ===== החלת תוצאות סבב =====
// extra.weak = השלב היה "תרגול מומלץ" בגלל חולשה כשהסבב התחיל; extra.recommended = היה מומלץ מסיבה כלשהי
export function applyRound(profileId, levelId, stars, correctCount, bestStreakInRound, extra) {
  const today = new Date().toDateString();
  const playedToday = storage.getProfile(profileId).rounds
    .filter(r => r.levelId === levelId && new Date(r.date).toDateString() === today).length;
  const lvl = storage.recordRound(profileId, levelId, stars, correctCount, bestStreakInRound, extra);
  const reward = roundBlocks({ right: extra.total - extra.missed, stars, weak: extra.weak, playedToday });
  storage.addIslandReward(profileId, reward.blocks, ISLAND.msPerRound, ISLAND.maxMs);
  const pet = feedPet(profileId, petHearts({ ...extra, right: extra.total - extra.missed }));
  return { stars: lvl.stars, attempts: lvl.attempts, totalStars: storage.getProfile(profileId).totals.stars, ...reward, pet };
}

// ===== חיית המחמד: גדלה רק מהתרגול המומלץ =====
// נושא חלש = 3 לבבות, תרגול מומלץ אחר (כשאין חולשה) = 1, כל השאר = 0.
// נושא חלש עם פחות מחצי נכון = 1, כדי שלא ישתלם לנחש
export function petHearts({ weak, recommended, right, total }) {
  if (weak) return right >= total / 2 ? 3 : 1;
  return recommended ? 1 : 0;
}
export const heartsFor = reason => (reason === 'weak' ? 3 : 1);

function feedPet(profileId, hearts) {
  const before = storage.getProfile(profileId).pet;
  if (!before) return null;
  const from = petLevel(before.hearts);
  storage.addPetHearts(profileId, hearts);
  return { hearts, from, level: petLevel(storage.getProfile(profileId).pet.hearts) };
}

// ===== אבני בנייה וזמן באי =====
export const ISLAND = {
  msPerRound: 3 * 60000,  // כל סבב תרגול פותח 3 דקות באי
  msPerExam: 5 * 60000,
  maxMs: 10 * 60000,      // אי אפשר לצבור יותר מ-10 דקות
};

// אבן לכל תשובה נכונה בניסיון ראשון, +3 על שלושה כוכבים, +5 על תרגול נושא חלש.
// מהסבב השלישי באותו שלב באותו יום — חצי, כדי שלא ישתלם לחזור רק על הקל
export function roundBlocks({ right, stars, weak, playedToday }) {
  const full = right + (stars === 3 ? 3 : 0) + (weak ? 5 : 0);
  const repeated = playedToday >= 2;
  return { blocks: repeated ? Math.ceil(full / 2) : full, weakBonus: !!weak, repeated };
}

// ===== החלת תוצאות מבחן =====
export function applyExam(profileId, id, { correct, total, ms }, curriculumId) {
  const cfg = examConfig(curriculumId);
  const score = Math.round((correct / total) * 100);
  const passed = score >= cfg.pass;
  const firstPass = passed && (examRecord(storage.getProfile(profileId), id)?.best || 0) < cfg.pass;
  const rec = storage.recordExam(profileId, id, { score, correct, total, ms });
  const blocks = correct + (firstPass ? 20 : 0);
  storage.addIslandReward(profileId, blocks, ISLAND.msPerExam, ISLAND.maxMs);
  return { score, passed, firstPass, blocks, best: rec.best, attempts: rec.attempts, isBest: score >= rec.best };
}
