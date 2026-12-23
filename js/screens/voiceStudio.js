// אולפן ההקלטות (אזור הורים): מקליטים את משפטי האותיות, ושולחים אותם למכשיר אחר כקובץ
import { el, topbarEl } from '../ui/components.js';
import { CLIPS } from '../letters/data.js';
import { loadClips, hasClip, clipCount, saveClip, deleteClip, say, stopVoice, exportVoice, importVoice } from '../letters/voice.js';
import { sfx } from '../audio.js';

const MAX_MS = 6000;
const MIME = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'];

export async function voiceStudio(container, ctx) {
  document.body.dataset.theme = 'home';
  const screen = el('div', 'screen');
  screen.appendChild(topbarEl('🎙️ הקול שלכם', () => { stop(true); stopVoice(); ctx.navigate('parent'); }));
  const scroll = el('div', 'parent-scroll');
  screen.appendChild(scroll);
  container.appendChild(screen);
  await loadClips();
  if (!screen.isConnected) return;

  const status = el('div', 'vs-status'), msg = el('div', 'parent-msg');
  scroll.append(el('div', 'parent-hint', 'אלין תשמע את הקול שלכם ברכבת האותיות. לוחצים על ⏺️, אומרים את המשפט, ולוחצים שוב לסיום. מה שלא הוקלט יושמע בקול האוטומטי.'), status, msg);

  let rec = null, stream = null; // rec = { recorder, key, timer }
  const rows = new Map();

  function refresh() {
    status.textContent = `הוקלטו ${clipCount()} מתוך ${CLIPS.length}`;
    for (const [key, r] of rows) {
      const on = rec?.key === key;
      r.row.classList.toggle('recording', on);
      r.row.classList.toggle('has', hasClip(key));
      r.rec.textContent = on ? '⏹️' : '⏺️';
      r.play.disabled = !hasClip(key) || !!rec;
      r.del.disabled = !hasClip(key) || !!rec;
      r.rec.disabled = !!rec && !on;
    }
    send.disabled = !clipCount() || !!rec;
  }
  const fail = text => { msg.textContent = text; msg.className = 'parent-msg err'; };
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
    if (!screen.isConnected) { stop(true); return; }
    const mimeType = MIME.find(m => MediaRecorder.isTypeSupported(m));
    const recorder = new MediaRecorder(stream, { ...(mimeType && { mimeType }), audioBitsPerSecond: 48000 });
    const parts = [], began = Date.now();
    recorder.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
    recorder.onstop = async () => {
      const { cancelled } = rec;
      clearTimeout(rec.timer);
      rec = null;
      if (cancelled) return;
      if (Date.now() - began < 500 || !parts.length) fail('ההקלטה קצרה מדי. נסו שוב.');
      else {
        try {
          await saveClip(key, new Blob(parts, { type: recorder.mimeType || 'audio/webm' }));
          say(key);
        } catch { fail('לא הצלחנו לשמור את ההקלטה במכשיר.'); }
      }
      refresh();
    };
    rec.recorder = recorder;
    rec.timer = setTimeout(() => stop(), MAX_MS);
    recorder.start();
  }
  function stop(leaving = false) {
    if (rec) rec.cancelled = leaving;
    if (rec?.recorder?.state === 'recording') rec.recorder.stop();
    if (leaving) { stream?.getTracks().forEach(t => t.stop()); stream = null; }
  }

  for (const c of CLIPS) {
    const row = el('div', 'vs-row', `<span class="vs-text">${c.say}</span>`);
    const btn = (label, name, fn) => { const b = el('button', 'btn round', label); b.setAttribute('aria-label', name); b.addEventListener('click', fn); row.appendChild(b); return b; };
    rows.set(c.key, {
      row,
      rec: btn('⏺️', 'הקלטה', () => (rec ? stop() : start(c.key))),
      play: btn('▶️', 'השמעה', () => say(c.key)),
      del: btn('🗑️', 'מחיקה', async () => { stopVoice(); await deleteClip(c.key); refresh(); }),
    });
    scroll.appendChild(row);
  }

  // ===== העברה למכשיר אחר =====
  scroll.append(el('div', 'section-title', '📲 העברה למכשיר של אלין'), el('div', 'parent-hint',
    'ההקלטות נשמרות רק במכשיר שבו הוקלטו. הקלטתם בטלפון שלכם? שלחו את הקובץ, ובמכשיר של אלין פתחו את המסך הזה ובחרו "לקבל הקלטות".'));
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
    ok('הקובץ math-voice.txt נשמר בהורדות. שלחו אותו למכשיר של אלין.');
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
