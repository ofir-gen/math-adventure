// אולפן ההקלטות (אזור הורים): קבוצות משפטים, הקלטה ברצף, והעברה למכשיר אחר כקובץ
import { el, topbarEl } from '../ui/components.js';
import { GROUPS, CLIPS } from '../voice/phrases.js';
import { loadClips, hasClip, clipCount, saveClip, deleteClip, say, stopVoice, exportVoice, importVoice } from '../voice/voice.js';
import { sfx } from '../audio.js';

const MAX_MS = 10000;
const MIME = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'];

export async function voiceStudio(container, ctx) {
  document.body.dataset.theme = 'home';
  const screen = el('div', 'screen');
  let seq = null; // הקלטה ברצף: { close, onSaved, refresh }
  screen.appendChild(topbarEl('🎙️ הקול שלכם', () => { if (seq) { seq.close(); return; } stop(true); stopVoice(); ctx.navigate('parent'); }));
  const scroll = el('div', 'parent-scroll');
  screen.appendChild(scroll);
  container.appendChild(screen);
  await loadClips();
  if (!screen.isConnected) return;

  const status = el('div', 'vs-status'), msg = el('div', 'parent-msg');
  scroll.append(el('div', 'parent-hint', 'פותחים קבוצה ולוחצים "להקליט ברצף": המשפט מופיע גדול, מקליטים וממשיכים לבא. עדיף להקליט בחדר שקט ובאותו מרחק מהטלפון. את השקט בתחילת ההקלטה ובסופה המשחק חותך לבד. משפט שחסר לו חלק מושמע כולו בקול האוטומטי.'), status, msg);

  // ===== ההקלטה עצמה =====
  let rec = null, stream = null; // rec = { recorder, key, timer }; בלי recorder = המיקרופון עוד נפתח
  const live = key => rec?.key === key && !!rec.recorder;
  const rows = new Map(), heads = [];

  function refresh() {
    status.textContent = `הוקלטו ${clipCount()} מתוך ${CLIPS.length}`;
    for (const h of heads) h();
    for (const [key, r] of rows) {
      const on = live(key);
      r.row.classList.toggle('recording', on);
      r.row.classList.toggle('has', hasClip(key));
      r.rec.textContent = on ? '⏹️' : rec?.key === key ? '⏳' : '⏺️';
      r.play.disabled = !hasClip(key) || !!rec;
      r.del.disabled = !hasClip(key) || !!rec;
      r.rec.disabled = !!rec && !on;
    }
    send.disabled = !clipCount() || !!rec;
    seq?.refresh();
  }
  const fail = text => { msg.textContent = text; msg.className = 'parent-msg err'; seq?.error(text); };
  const ok = text => { msg.textContent = text; msg.className = 'parent-msg ok'; };

  async function start(key) {
    stopVoice();
    msg.textContent = '';
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { fail('הדפדפן הזה לא תומך בהקלטה. נסו ב-Chrome.'); return; }
    rec = { key };
    refresh();
    try {
      stream ??= await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch {
      rec = null;
      refresh();
      fail('אין גישה למיקרופון. אשרו אותה בהגדרות האתר בדפדפן ונסו שוב.');
      return;
    }
    if (!screen.isConnected || rec?.cancelled) { rec = null; stop(true); refresh(); return; } // יצאו בזמן שהמיקרופון נפתח
    const mimeType = MIME.find(m => MediaRecorder.isTypeSupported(m));
    const recorder = new MediaRecorder(stream, { ...(mimeType && { mimeType }), audioBitsPerSecond: 48000 });
    const parts = [], began = Date.now();
    recorder.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
    recorder.onstop = async () => {
      const { cancelled } = rec;
      clearTimeout(rec.timer);
      rec = null;
      if (!cancelled) {
        if (Date.now() - began < 400 || !parts.length) fail('ההקלטה קצרה מדי. נסו שוב.');
        else {
          try {
            await saveClip(key, new Blob(parts, { type: recorder.mimeType || 'audio/webm' }));
            say(key);
            seq?.onSaved();
          } catch { fail('לא הצלחנו לשמור את ההקלטה במכשיר.'); }
        }
      }
      refresh();
    };
    // המסך מסמן "מקליט" רק כשההקלטה באמת התחילה, כדי שתחילת המשפט לא תיחתך
    recorder.onstart = () => {
      if (!rec) return;
      rec.recorder = recorder;
      if (rec.cancelled) { stop(true); return; }
      rec.timer = setTimeout(() => stop(), MAX_MS);
      refresh();
    };
    recorder.start();
  }
  // cancel=true: זורקים את ההקלטה הנוכחית ומשחררים את המיקרופון
  function stop(cancel = false) {
    if (rec) rec.cancelled = cancel;
    if (rec?.recorder?.state === 'recording') rec.recorder.stop();
    if (cancel) { stream?.getTracks().forEach(t => t.stop()); stream = null; }
  }

  // ===== הקלטה ברצף: משפט אחד גדול בכל פעם =====
  function openSequence(group) {
    let i = group.clips.findIndex(c => !hasClip(c.key));
    if (i < 0) i = 0;
    const box = el('div', 'vs-seq');
    const head = el('div', 'vs-seq-head'), text = el('div', 'vs-seq-text'), note = el('div', 'vs-seq-note', group.note || '');
    const err = el('div', 'parent-msg err');
    const big = el('button', 'vs-seq-rec', '⏺️');
    const btn = (label, fn) => { const b = el('button', 'btn', label); b.addEventListener('click', fn); return b; };
    const clip = () => group.clips[i];
    const go = d => { stopVoice(); err.textContent = ''; i = Math.min(group.clips.length - 1, Math.max(0, i + d)); refresh(); };
    const back = btn('הקודם', () => go(-1)), play = btn('▶️ לשמוע', () => say(clip().key));
    const next = btn('הבא', () => { if (i === group.clips.length - 1) seq.close(); else go(1); });
    big.addEventListener('click', () => { err.textContent = ''; if (rec) stop(); else start(clip().key); });
    const row = el('div', 'actions');
    row.append(back, play, next);
    box.append(head, note, text, big, err, row);
    seq = {
      close: () => { stopVoice(); if (rec) stop(true); seq = null; box.remove(); scroll.hidden = false; refresh(); },
      onSaved: () => next.classList.add('primary'),
      error: t => { err.textContent = t; },
      refresh: () => {
        const on = live(clip().key), opening = !!rec && !on, has = hasClip(clip().key);
        head.textContent = `${group.title} · ${i + 1} מתוך ${group.clips.length}`;
        text.textContent = clip().say;
        big.textContent = on ? '⏹️' : opening ? '⏳' : '⏺️';
        big.disabled = opening;
        big.setAttribute('aria-label', on ? 'לעצור' : 'להקליט');
        box.classList.toggle('recording', on);
        box.classList.toggle('has', has && !on);
        play.disabled = !has || !!rec;
        back.disabled = i === 0 || !!rec;
        next.disabled = !!rec;
        next.classList.toggle('primary', has);
        next.textContent = i === group.clips.length - 1 ? 'סיום ✓' : has ? 'הבא ◀' : 'לדלג ◀';
      },
    };
    scroll.hidden = true;
    screen.appendChild(box);
    refresh();
  }

  // ===== הקבוצות =====
  for (const group of GROUPS) {
    const card = el('details', 'vs-group');
    const sum = el('summary', '', `<span class="vs-title">${group.title}</span><span class="vs-count"></span>`);
    card.append(sum);
    if (group.note) card.appendChild(el('div', 'vs-note', group.note));
    const all = el('button', 'btn primary', '🎙️ להקליט ברצף');
    all.addEventListener('click', () => { sfx.tap(); openSequence(group); });
    card.appendChild(all);
    heads.push(() => {
      const n = group.clips.filter(c => hasClip(c.key)).length;
      sum.lastChild.textContent = n === group.clips.length ? '✓ הכול' : `${n}/${group.clips.length}`;
      card.classList.toggle('full', n === group.clips.length);
    });
    for (const c of group.clips) {
      const row = el('div', 'vs-row');
      row.appendChild(el('span', 'vs-text', c.say));
      const btn = (label, name, fn) => { const b = el('button', 'btn round', label); b.setAttribute('aria-label', name); b.addEventListener('click', fn); row.appendChild(b); return b; };
      rows.set(c.key, {
        row,
        rec: btn('⏺️', 'הקלטה', () => (rec ? stop() : start(c.key))),
        play: btn('▶️', 'השמעה', () => say(c.key)),
        del: btn('🗑️', 'מחיקה', async () => { stopVoice(); await deleteClip(c.key); refresh(); }),
      });
      card.appendChild(row);
    }
    scroll.appendChild(card);
  }

  // ===== העברה למכשיר אחר =====
  scroll.append(el('div', 'section-title', '📲 העברה למכשיר אחר'), el('div', 'parent-hint',
    'ההקלטות נשמרות רק במכשיר שבו הוקלטו. כדי לא להקליט פעמיים: שולחים את הקובץ, ובמכשיר השני פותחים את המסך הזה ובוחרים "לקבל הקלטות". מה שכבר הוקלט שם ולא נמצא בקובץ נשאר.'));
  const send = el('button', 'btn primary', '📤 לשלוח את ההקלטות');
  send.addEventListener('click', async () => {
    const file = await exportVoice();
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = el('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    ok('הקובץ math-voice.txt נשמר בהורדות. שלחו אותו למכשיר השני.');
    msg.scrollIntoView({ block: 'center' });
  });
  const input = el('input');
  input.type = 'file';
  input.hidden = true;
  input.addEventListener('change', async () => {
    if (!input.files[0]) return;
    try { const n = await importVoice(input.files[0]); sfx.correct(); ok(`✓ התקבלו ${n} הקלטות`); } catch { fail('זה לא קובץ הקלטות תקין.'); }
    input.value = '';
    refresh();
    msg.scrollIntoView({ block: 'center' });
  });
  const receive = el('button', 'btn', '📥 לקבל הקלטות');
  receive.addEventListener('click', () => input.click());
  scroll.append(send, receive, input);
  refresh();
}
