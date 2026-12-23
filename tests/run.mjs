// הרצת בדיקות הגנרטור מהטרמינל:  node tests/run.mjs [דגימות לשלב]
import { levels as noyaLevels, worlds as noyaWorlds, meta as noyaMeta } from '../js/curriculum/noya.js';
import { levels as alinLevels } from '../js/curriculum/alin.js';
import { readdirSync, readFileSync } from 'node:fs';
import { LETTERS, OTHER_WORDS } from '../js/letters/data.js';
import { makeQuestion, numWord } from '../js/engine/generator.js';
import { CLIPS, planFor } from '../js/voice/phrases.js';
import { checkLevel, checkExam } from './checks.js';

const N = Number(process.argv[2]) || 1000;
let failures = 0;

function report(id, title, errors) {
  if (errors.length === 0) {
    console.log(`✓ ${id} — ${title}`);
  } else {
    failures++;
    console.log(`✗ ${id} — ${title}\n    ${errors.slice(0, 5).join('\n    ')}`);
  }
}

console.log(`בדיקות גנרטור — ${N} דגימות לשלב\n`);
console.log('== נויה (כיתה ג׳) ==');
for (const level of noyaLevels) report(level.id, level.title, checkLevel(level, N));

console.log('\n== מבחנים ==');
for (const w of noyaWorlds) {
  const wl = noyaLevels.filter(l => l.world === w.n);
  report(`exam:${w.n}`, `מבחן ${w.name}`, checkExam(wl, noyaMeta.exam.questions));
}
const coreWorlds = new Set(noyaWorlds.filter(w => !w.extra).map(w => w.n));
report('exam:final', 'המבחן הגדול', checkExam(noyaLevels.filter(l => coreWorlds.has(l.world)), noyaMeta.exam.finalQuestions));

console.log('\n== אלין ==');
for (const level of alinLevels) report(level.id, level.title, checkLevel(level, N));

// ===== הקלטות: כל מה שהמשחק אומר צריך להיות מכוסה ברשימת ההקלטה =====
console.log('\n== הקלטות ==');
const every = () => true;
const uncovered = levels => {
  const miss = new Set();
  for (const l of levels) for (let i = 0; i < N; i++) { const t = makeQuestion(l).tts; if (!planFor(t, every)) miss.add(`${l.id}: ${t}`); }
  return [...miss];
};
report('voice:alin', 'כל השאלות של אלין', uncovered(alinLevels));
// אצל נויה סיפורים ומספרים מעל 100 נשארים בקול האוטומטי; אלה השלבים שחייבים להיות מכוסים
const full = new Set(['g01', 'g03', 'g04', 'g06', 'g13', 'g14', 'g15', 'g16', 'g17', 'g19', 'g20', 'g21', 'g22', 'g23', 'g24', 'g31', 'g32', 'g33', 'g34', 'g35', 'g36',
  'g37', 'g38', 'g39', 'g40', 'g41', 'g42', 'g43', 'g44', 'g45', 'g46', 'g47', 'g49', 'g50', 'g51', 'g52', 'g53', 'g54', 'g61', 'g63', 'g64', 'g65', 'g66', 'g67', 'g71']);
report('voice:noya', `${full.size} שלבים של נויה`, uncovered(noyaLevels.filter(l => full.has(l.id))));
// טקסטים קבועים במסכים: speak('...') ו-{ tts: '...' } בקוד
const screensDir = new URL('../js/screens/', import.meta.url);
const literals = readdirSync(screensDir).flatMap(f => [...readFileSync(new URL(f, screensDir), 'utf8').matchAll(/(?:speak\(|tts: )(?:[a-zA-Z.]+ \? )?'([^']*[\u0591-\u05C7][^']*)'/g)].map(m => `${f}: ${m[1]}`));
report('voice:screens', `${literals.length} הודעות קבועות במסכים`, literals.filter(x => !planFor(x.slice(x.indexOf(': ') + 2), every)));
// טקסטים שמורכבים בקוד: ציונים, כוכבים, הסבר טעות ב"געי בדיוק", ומילות האותיות
const built = [
  ...['נוֹיָה', 'אַלִין'].flatMap(n => [...['כּוֹכָב אֶחָד', 'שְׁנֵי כוֹכָבִים', 'שְׁלוֹשָׁה כוֹכָבִים'].map(x => `כָּל הַכָּבוֹד ${n}! קִבַּלְתְּ ${x}!`), `כִּמְעַט ${n}! בּוֹאִי נְנַסֶּה עוֹד פַּעַם`]),
  ...Array.from({ length: 101 }, (_, i) => i).flatMap(i => [`כָּל הַכָּבוֹד נוֹיָה! קִבַּלְתְּ ${i} וְעָבַרְתְּ אֶת הַמִּבְחָן!`, `קִבַּלְתְּ ${i}. עוֹד קְצָת תִּרְגּוּל וְתַעַבְרִי בְּקַלּוּת!`]),
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap(i => [numWord(i), `בָּחַרְתְּ ${numWord(i)}, צָרִיךְ ${numWord(5)}. גְּעִי בְּעוֹד`, `בָּחַרְתְּ ${numWord(i)}, צָרִיךְ ${numWord(2)}. גְּעִי שׁוּב בְּמָה שֶׁמְּיֻתָּר`]),
  `עוֹד לֹא בָּחַרְתְּ, צָרִיךְ ${numWord(4)}. גְּעִי בְּעוֹד`,
  ...LETTERS.flatMap(l => l.words.map(w => `${l.name}, כְּמוֹ ${w.w}`)), ...OTHER_WORDS.map(w => w.w),
];
report('voice:built', `${built.length} הודעות מורכבות`, built.filter(t => !planFor(t, every)));
const keys = CLIPS.map(c => c.key);
report('voice:keys', `${keys.length} משפטים להקלטה, בלי כפילויות`, keys.filter((k, i) => keys.indexOf(k) !== i));

console.log(failures ? `\n${failures} שלבים נכשלו` : '\nכל הבדיקות עברו ✓');
process.exit(failures ? 1 : 0);
