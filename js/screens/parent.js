// אזור הורים: גיבוי והעברת התקדמות בין מכשירים (ייצוא/ייבוא קוד)
import { el, topbarEl } from '../ui/components.js';
import { getCurriculum } from '../curriculum/index.js';
import { examConfig, examId, examRecord, strengthsAndWeaknesses } from '../engine/rewards.js';
import * as storage from '../storage.js';
import { sfx, testVoice } from '../audio.js';

// קידוד/פענוח תומך-עברית (UTF-8) לקוד נקי להעתקה
const encode = str => btoa(unescape(encodeURIComponent(str)));
const decode = code => decodeURIComponent(escape(atob(code.trim())));

export function parent(container, ctx) {
  document.body.dataset.theme = 'home';
  delete document.body.dataset.bg;
  const screen = el('div', 'screen');
  screen.appendChild(topbarEl('👨‍👩‍👧 אזור הורים', () => ctx.navigate('profileSelect')));

  const scroll = el('div', 'parent-scroll');

  // סיכום התקדמות + כניסה לדוח המפורט
  scroll.appendChild(el('div', 'section-title', '📊 דוח התקדמות — חוזקות וחולשות'));
  const summary = el('div', 'parent-summary');
  for (const id of storage.profileIds()) {
    const p = storage.getProfile(id);
    const cur = getCurriculum(p.curriculum);
    const total = cur.levels.length;
    const done = cur.levels.filter(l => (p.levels[l.id]?.stars || 0) > 0).length;
    let exams = '';
    const cfg = examConfig(p.curriculum);
    if (cfg) {
      const recs = cur.worlds.map(w => examRecord(p, examId(w.n))).filter(Boolean);
      const passed = recs.filter(r => r.best >= cfg.pass).length;
      const avg = recs.length ? Math.round(recs.reduce((s, r) => s + r.best, 0) / recs.length) : null;
      exams = ` · 📝 מבחנים: ${passed}/${cur.worlds.length} עברו${avg !== null ? ` (ממוצע ${avg})` : ''}`;
    }
    const sw = strengthsAndWeaknesses(p, p.curriculum, 2);
    const weak = sw.weaknesses.length ? ` · ⚠️ לתרגול: ${sw.weaknesses.map(x => x.level.title).join(', ')}` : '';
    const row = el('div', 'psum-row');
    row.innerHTML = `<div><b>${p.name}</b> (${cur.meta?.grade || ''}) — ⭐ ${p.totals.stars} · ${done}/${total} שלבים · ${p.totals.questions} שאלות${exams}${weak}</div>`;
    const btn = el('button', 'btn primary psum-btn', `📊 הדוח המפורט של ${p.name}`);
    btn.addEventListener('click', () => { sfx.tap(); ctx.navigate('parentReport', { profileId: id }); });
    row.appendChild(btn);
    summary.appendChild(row);
  }
  scroll.appendChild(summary);

  // ===== הקלטות לרכבת האותיות =====
  scroll.appendChild(el('div', 'section-title', '🎙️ הקול שלכם ברכבת האותיות'));
  const studioBtn = el('button', 'btn primary', '🎙️ להקליט או לקבל הקלטות');
  studioBtn.addEventListener('click', () => { sfx.tap(); ctx.navigate('voiceStudio'); });
  scroll.append(el('div', 'parent-hint', 'אלין יכולה ללמוד את האותיות בקול שלכם. מקליטים 11 משפטים קצרים.'), studioBtn);

  // ===== בדיקת קול עברי =====
  scroll.appendChild(el('div', 'section-title', '🔊 בדיקת קול'));
  scroll.appendChild(el('div', 'parent-hint',
    'חשוב במיוחד לאלין — היא שומעת את ההוראות. לחצו לבדיקה: אם לא שומעים עברית, צריך להתקין קול עברי במכשיר.'));
  const voiceBtn = el('button', 'btn primary', '🔊 בדוק קול עברי');
  const voiceMsg = el('div', 'parent-msg');
  voiceBtn.addEventListener('click', () => {
    const res = testVoice();
    if (!res.supported) {
      voiceMsg.textContent = '✗ הדפדפן הזה לא תומך בהקראה.';
      voiceMsg.className = 'parent-msg err';
    } else if (res.hebrew) {
      voiceMsg.textContent = '✓ נמצא קול עברי — אמורים לשמוע משפט עכשיו.';
      voiceMsg.className = 'parent-msg ok';
    } else {
      voiceMsg.innerHTML = '⚠️ לא נמצא קול עברי במכשיר. כך מתקינים בסמסונג:<br>'
        + 'הגדרות ← ניהול כללי ← טקסט לדיבור ← שירות הדיבור של Google ← '
        + 'התקנת נתוני קול ← עברית (להוריד). ואז לבחור עברית כשפה ולנסות שוב.';
      voiceMsg.className = 'parent-msg err';
    }
  });
  scroll.append(voiceBtn, voiceMsg);

  // ===== ייצוא =====
  scroll.appendChild(el('div', 'section-title', '📤 ייצוא — לגיבוי או להעברה'));
  scroll.appendChild(el('div', 'parent-hint',
    'לוחצים "צור קוד", מעתיקים אותו, ושולחים לעצמך במייל/הערה — כדי להדביק במכשיר אחר.'));
  const exportBtn = el('button', 'btn primary', 'צור קוד גיבוי');
  const codeBox = el('textarea', 'code-box');
  codeBox.readOnly = true;
  codeBox.style.display = 'none';
  codeBox.placeholder = 'הקוד יופיע כאן...';
  const copyBtn = el('button', 'btn', '📋 העתק קוד');
  copyBtn.style.display = 'none';
  exportBtn.addEventListener('click', () => {
    codeBox.value = encode(storage.exportData());
    codeBox.style.display = 'block';
    copyBtn.style.display = 'inline-block';
    sfx.tap();
  });
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(codeBox.value);
      copyBtn.textContent = '✓ הועתק!';
    } catch {
      // דפדפנים מסוימים חוסמים clipboard — בחירה ידנית
      codeBox.select();
      copyBtn.textContent = 'בחר והעתק ידנית';
    }
    setTimeout(() => { copyBtn.textContent = '📋 העתק קוד'; }, 2500);
  });
  scroll.append(exportBtn, codeBox, copyBtn);

  // ===== ייבוא =====
  scroll.appendChild(el('div', 'section-title', '📥 ייבוא — שחזור או קבלת התקדמות'));
  scroll.appendChild(el('div', 'parent-hint',
    '⚠️ מדביקים כאן קוד שיצרת במכשיר אחר. שימו לב: זה ידרוס את ההתקדמות הקיימת במכשיר הזה.'));
  const importBox = el('textarea', 'code-box');
  importBox.placeholder = 'הדביקו כאן את קוד הגיבוי...';
  const importBtn = el('button', 'btn primary', 'שחזר התקדמות');
  const msg = el('div', 'parent-msg');
  importBtn.addEventListener('click', () => {
    const raw = importBox.value.trim();
    if (!raw) { msg.textContent = 'אין קוד להדביק.'; msg.className = 'parent-msg err'; return; }
    if (!confirm('זה ידרוס את ההתקדמות הקיימת במכשיר הזה. להמשיך?')) return;
    try {
      storage.importData(decode(raw));
      sfx.fanfare();
      msg.textContent = '✓ ההתקדמות שוחזרה בהצלחה!';
      msg.className = 'parent-msg ok';
      setTimeout(() => ctx.navigate('profileSelect'), 1200);
    } catch {
      sfx.wrong();
      msg.textContent = '✗ הקוד לא תקין. ודאו שהעתקתם אותו במלואו.';
      msg.className = 'parent-msg err';
    }
  });
  scroll.append(importBox, importBtn, msg);

  screen.appendChild(scroll);
  container.appendChild(screen);
}
