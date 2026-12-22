// משותף לאי ולפארק: שעון זמן המשחק, מסך "נגמר הזמן", כפתורי זום והודעות
import { el } from '../ui/components.js';
import { ISLAND, recommendLevel } from '../engine/rewards.js';
import * as storage from '../storage.js';
import { speak, sfx } from '../audio.js';

const mmss = ms => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export function statusBar(profile) {
  const node = el('div', 'island-status');
  const blocks = el('span', 'is-blocks'), time = el('span', 'is-time');
  node.append(blocks, time);
  const refresh = () => {
    blocks.textContent = `🧱 ${profile.blocks}`;
    time.textContent = `⏳ ${mmss(profile.islandMs)}`;
    time.classList.toggle('low', profile.islandMs < 30000);
  };
  refresh();
  return { node, refresh };
}

export function zoomButtons(view) {
  const box = el('div', 'island-zoom');
  for (const [label, f] of [['＋', 0.8], ['－', 1.25]]) {
    const b = el('button', 'btn round', label);
    b.addEventListener('click', () => view.zoom(f));
    box.appendChild(b);
  }
  return box;
}

// טוען תצוגה תלת־ממדית; במכשיר שלא תומך מציג הודעה ומחזיר null
export async function loadView(screen, stage, create) {
  try {
    const view = await create(() => { stage.innerHTML = ''; });
    if (!screen.isConnected) return null; // יצאו לפני שהטעינה הסתיימה
    stage.islandView = view; // לבדיקות אוטומטיות
    return view;
  } catch (err) {
    console.warn('island', err);
    stage.innerHTML = '<div class="island-loading">המכשיר הזה לא מצליח להציג תלת־ממד 😕<br>אבני הבנייה שלך שמורות.</div>';
    return null;
  }
}

// שעון זמן המשחק: רץ רק כשהמסך גלוי. onOver נקרא פעם אחת כשהזמן נגמר
export function startIslandClock({ ctx, screen, stage, status, onOver }) {
  const pid = ctx.state.profileId, profile = storage.getProfile(pid);
  const timeUp = () => {
    storage.useIslandTime(pid, 0);
    onOver();
    const rec = recommendLevel(profile, profile.curriculum);
    const box = el('div', 'island-over pop-in');
    box.innerHTML = `<div class="io-title">🌅 הזמן באי נגמר</div>
      <div class="io-text">כל מה שבנית נשמר. סבב תרגול אחד פותח עוד ${ISLAND.msPerRound / 60000} דקות ומביא אבני בנייה!</div>`;
    const actions = el('div', 'actions');
    if (rec) {
      const go = el('button', 'btn primary', `🎯 ${rec.level.title}`);
      go.addEventListener('click', () => { sfx.tap(); ctx.navigate('exercise', { levelId: rec.level.id }); });
      actions.appendChild(go);
    }
    const list = el('button', 'btn', '📋 לרשימת השלבים');
    list.addEventListener('click', () => ctx.navigate('levels'));
    actions.appendChild(list);
    box.appendChild(actions);
    stage.appendChild(box);
    screen.classList.add('over');
    speak('הַזְּמַן בָּאִי נִגְמַר. סֶבֶב תִּרְגּוּל אֶחָד פּוֹתֵחַ עוֹד זְמַן!');
  };
  if (profile.islandMs <= 0) { timeUp(); return; }
  let last = performance.now(), sinceSave = 0;
  const timer = setInterval(() => {
    const now = performance.now(), dt = now - last;
    last = now;
    if (!screen.isConnected) { clearInterval(timer); return; }
    if (document.hidden) return;
    sinceSave += dt;
    const left = storage.useIslandTime(pid, Math.min(dt, 2000), sinceSave > 5000);
    if (sinceSave > 5000) sinceSave = 0;
    status.refresh();
    if (left <= 0) { clearInterval(timer); timeUp(); }
  }, 1000);
}
