// האי שלי: עולם תלת־ממדי שבונים מאבני הבנייה שמרוויחים בתרגול. הזמן באי מוגבל ומתמלא אחרי כל סבב
import { el, topbarEl } from '../ui/components.js';
import { ISLAND, isWorldComplete, examConfig, recommendLevel } from '../engine/rewards.js';
import { ISLAND_ITEMS, LANDMARKS, itemById } from '../engine/islandCatalog.js';
import { getCurriculum } from '../curriculum/index.js';
import * as storage from '../storage.js';
import { speak, sfx } from '../audio.js';

const mmss = ms => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export async function island(container, ctx) {
  const pid = ctx.state.profileId;
  const profile = storage.getProfile(pid);
  const curId = profile.curriculum;
  const cur = getCurriculum(curId);
  document.body.dataset.theme = 'island3d';

  const screen = el('div', 'screen island-screen');
  const status = el('div', 'island-status');
  const blocksEl = el('span', 'is-blocks'), timeEl = el('span', 'is-time');
  status.append(blocksEl, timeEl);
  screen.appendChild(topbarEl(`האי של ${profile.name}`, leave, status));
  const stage = el('div', 'island-stage', '<div class="island-loading">🏝️ האי מתעורר...</div>');
  const hint = el('div', 'island-hint');
  const panel = el('div', 'island-panel');
  const zoomBox = el('div', 'island-zoom');
  const shelf = el('div', 'island-shelf');
  screen.append(stage, shelf);
  container.appendChild(screen);

  let view = null;
  let mode = null;      // null | { place: id } | { move: cell }
  let selected = null;
  let over = false;

  // ===== תצוגת מצב =====
  function refresh() {
    blocksEl.textContent = `🧱 ${profile.blocks}`;
    timeEl.textContent = `⏳ ${mmss(profile.islandMs)}`;
    timeEl.classList.toggle('low', profile.islandMs < 30000);
    for (const card of shelf.children) {
      const item = itemById(card.dataset.id);
      const locked = profile.totals.stars < item.stars;
      const missing = item.cost - profile.blocks;
      card.className = `shelf-item ${locked ? 'locked' : missing > 0 ? 'poor' : ''} ${mode?.place === item.id ? 'active' : ''}`;
      card.querySelector('.si-cost').textContent = locked ? `🔒 ⭐ ${item.stars}` : `🧱 ${item.cost}`;
    }
  }
  const setHint = text => { hint.textContent = text; hint.classList.toggle('show', !!text); };

  function setMode(next) {
    mode = next;
    view?.setPlacing(!!next);
    if (next) closePanel();
    setHint(next?.place ? `איפה לשים ${itemById(next.place).name}? געי בעיגול מואר` : next?.move ? 'לאן להזיז? געי בעיגול מואר' : '');
    refresh();
  }

  // ===== מדף הפריטים =====
  for (const item of ISLAND_ITEMS) {
    const card = el('button', 'shelf-item', `<span class="si-icon">${item.icon}</span><span class="si-name">${item.name}</span><span class="si-cost"></span>`);
    card.dataset.id = item.id;
    card.addEventListener('click', () => {
      if (over || !view) return;
      if (mode?.place === item.id) { sfx.tap(); setMode(null); return; }
      if (profile.totals.stars < item.stars) {
        sfx.wrong();
        setMode(null);
        setHint(`${item.name}: נפתח עם ${item.stars} כוכבים. יש לך ${profile.totals.stars}`);
        speak(`צָרִיךְ ${item.stars} כּוֹכָבִים כְּדֵי לִפְתֹּחַ`);
        return;
      }
      if (profile.blocks < item.cost) {
        sfx.wrong();
        setMode(null);
        setHint(`חסרות עוד ${item.cost - profile.blocks} אבני בנייה. סבב תרגול אחד עוזר!`);
        speak('חֲסֵרוֹת אַבְנֵי בְּנִיָּה. סֶבֶב תִּרְגּוּל אֶחָד עוֹזֵר');
        return;
      }
      sfx.tap();
      setMode({ place: item.id });
    });
    shelf.appendChild(card);
  }

  // ===== פריט שנבחר: לסובב, להזיז, להחזיר =====
  function closePanel() {
    selected = null;
    panel.classList.remove('show');
    view?.select(null);
  }
  function openPanel(cell) {
    const placedItem = profile.island.items[cell];
    const item = itemById(placedItem.id);
    selected = cell;
    view.select(cell);
    setHint('');
    panel.innerHTML = `<b>${item.icon} ${item.name}</b>`;
    const btn = (label, fn) => { const b = el('button', 'btn', label); b.addEventListener('click', fn); panel.appendChild(b); };
    btn('🔄 לסובב', () => { sfx.tap(); view.rotateItem(cell, storage.rotateIslandItem(pid, cell)); });
    btn('✋ להזיז', () => { sfx.tap(); setMode({ move: cell }); });
    btn(`↩️ להחזיר · 🧱 ${item.cost}`, () => {
      storage.removeIslandItem(pid, cell, item.cost);
      view.removeItem(cell);
      sfx.pop();
      closePanel();
      refresh();
    });
    panel.classList.add('show');
  }

  function onCell(cell) {
    if (over || !mode) return;
    if (mode.move) {
      const from = mode.move, it = profile.island.items[from];
      if (storage.moveIslandItem(pid, from, cell)) {
        view.removeItem(from);
        view.setItem(cell, it.id, it.rot, true);
        sfx.pop();
      }
      setMode(null);
      return;
    }
    const item = itemById(mode.place);
    if (!storage.placeIslandItem(pid, cell, item.id, item.cost)) return;
    view.setItem(cell, item.id, 0, true);
    sfx.correct();
    // ממשיכים לשים עוד מאותו פריט כל עוד יש אבנים ומקום (שביל, גדר, עצים)
    setMode(profile.blocks >= item.cost && view.hasFree() ? { place: item.id } : null);
  }

  // ===== יציאה וסוף הזמן =====
  function leave() {
    storage.useIslandTime(pid, 0);
    ctx.navigate('levels');
  }
  function timeUp() {
    if (over) return;
    over = true;
    setMode(null);
    closePanel();
    storage.useIslandTime(pid, 0);
    const rec = recommendLevel(profile, curId);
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
    list.addEventListener('click', leave);
    actions.appendChild(list);
    box.appendChild(actions);
    stage.appendChild(box);
    screen.classList.add('over');
    speak('הַזְּמַן בָּאִי נִגְמַר. סֶבֶב תִּרְגּוּל אֶחָד פּוֹתֵחַ עוֹד זְמַן!');
  }

  // ===== טעינת התצוגה (הספרייה התלת־ממדית נטענת רק כאן) =====
  refresh();
  const zones = cur.worlds.map((w, i) => ({ n: w.n, landmark: LANDMARKS[curId][i], icon: w.icon, open: isWorldComplete(profile, w.n, curId) }));
  try {
    const { createIslandView } = await import('../ui/island-view.js');
    if (!screen.isConnected) return; // יצאו לפני שהטעינה הסתיימה
    stage.innerHTML = '';
    view = createIslandView(stage, {
      zones, items: profile.island.items, onCell,
      onItem: cell => { if (!over) { sfx.pop(); openPanel(cell); } },
      onEmpty: () => { closePanel(); if (!mode) setHint(''); },
      onLocked: n => {
        const w = cur.worlds.find(x => x.n === n);
        sfx.wrong();
        closePanel();
        setHint(`${w.icon} האזור הזה נפתח כש${examConfig(curId) ? 'עוברים את המבחן של' : 'מסיימים את'} ${w.name}`);
      },
    });
  } catch (err) {
    console.warn('island', err);
    stage.innerHTML = '<div class="island-loading">המכשיר הזה לא מצליח להציג תלת־ממד 😕<br>אבני הבנייה שלך שמורות.</div>';
    return; // בלי תצוגה לא מחייבים זמן
  }
  for (const [label, f] of [['＋', 0.8], ['－', 1.25]]) {
    const b = el('button', 'btn round', label);
    b.addEventListener('click', () => view.zoom(f));
    zoomBox.appendChild(b);
  }
  stage.append(hint, panel, zoomBox);
  stage.islandView = view; // לבדיקות אוטומטיות
  if (!Object.keys(profile.island.items).length) {
    setHint('ברוכה הבאה לאי שלך! בחרי משהו מלמטה וגעי באי כדי לבנות');
  }

  // ===== שעון: רץ רק כשהמסך גלוי =====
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
    timeEl.textContent = `⏳ ${mmss(left)}`;
    timeEl.classList.toggle('low', left < 30000);
    if (left <= 0) { clearInterval(timer); timeUp(); }
  }, 1000);
}
