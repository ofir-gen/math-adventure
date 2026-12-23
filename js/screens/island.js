// האי שלי: עולם תלת־ממדי שבונים מאבני הבנייה שמרוויחים בתרגול. הזמן באי מוגבל ומתמלא אחרי כל סבב
import { el, topbarEl } from '../ui/components.js';
import { isWorldComplete, examConfig, recommendLevel, heartsFor } from '../engine/rewards.js';
import { ISLAND_ITEMS, LANDMARKS, PETS, PET_LEVELS, itemById, petLevel, petName } from '../engine/islandCatalog.js';
import { LETTERS, GAMES } from '../letters/data.js';
import { getCurriculum } from '../curriculum/index.js';
import * as storage from '../storage.js';
import { speak, sfx } from '../audio.js';
import { statusBar, zoomButtons, loadView, startIslandClock } from './island-common.js';

export async function island(container, ctx) {
  const pid = ctx.state.profileId;
  const profile = storage.getProfile(pid);
  const curId = profile.curriculum;
  const cur = getCurriculum(curId);
  document.body.dataset.theme = 'island3d';

  const screen = el('div', 'screen island-screen');
  const status = statusBar(profile);
  screen.appendChild(topbarEl(`האי של ${profile.name}`, leave, status.node));
  const stage = el('div', 'island-stage', '<div class="island-loading">🏝️ האי מתעורר...</div>');
  const hint = el('div', 'island-hint');
  const panel = el('div', 'island-panel');
  const side = el('div', 'island-side');
  const shelf = el('div', 'island-shelf');
  screen.append(stage, shelf);
  container.appendChild(screen);

  let view = null;
  let mode = null;      // null | { place: id } | { move: cell }
  let selected = null;
  let over = false;

  // ===== תצוגת מצב =====
  function refresh() {
    status.refresh();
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

  // ===== חיית המחמד =====
  function openPetPanel() {
    const pet = profile.pet;
    if (!pet) { openEggPicker(); return; }
    selected = null;
    view.select(null);
    setHint('');
    const lvl = petLevel(pet.hearts), next = PET_LEVELS[lvl + 1];
    const rec = recommendLevel(profile, curId);
    panel.innerHTML = `<div class="pet-info"><b class="pet-name"></b><small>${lvl ? `שלב ${lvl} מתוך ${PET_LEVELS.length - 1}` : 'עוד לא בקעה'} · ❤️ ${pet.hearts}${next ? ` מתוך ${next.hearts}` : ''}</small>
      <div class="pet-bar"><div style="width:${next ? Math.round((pet.hearts - PET_LEVELS[lvl].hearts) / (next.hearts - PET_LEVELS[lvl].hearts) * 100) : 100}%"></div></div></div>`;
    panel.querySelector('.pet-name').textContent = petName(pet); // טקסט של הילדה — לא HTML
    if (rec && next) {
      const go = el('button', 'btn primary', `🎯 +${heartsFor(rec.reason)} ❤️ · ${rec.level.title}`);
      go.addEventListener('click', () => { sfx.tap(); ctx.navigate('exercise', { levelId: rec.level.id }); });
      panel.appendChild(go);
    }
    if (lvl > 0) {
      const rename = el('button', 'btn', '✏️ שם');
      rename.addEventListener('click', openNameForm);
      panel.appendChild(rename);
    }
    panel.classList.add('show');
  }

  function openNameForm() {
    panel.innerHTML = '';
    const form = el('form', 'pet-form');
    const input = el('input');
    input.maxLength = 12;
    input.placeholder = 'איך קוראים לי?';
    input.value = profile.pet.name;
    const ok = el('button', 'btn primary', '✓');
    form.append(input, ok);
    form.addEventListener('submit', e => {
      e.preventDefault();
      storage.namePet(pid, input.value);
      sfx.correct();
      view.hopPet();
      openPetPanel();
    });
    panel.appendChild(form);
    panel.classList.add('show');
    input.focus();
  }

  function openEggPicker() {
    const box = el('div', 'egg-picker pop-in', `<div class="io-title">בחרי ביצה 🥚</div>
      <div class="io-text">מי מסתתר בפנים? היא תבקע ותגדל כשמתרגלים את "התרגול המומלץ"</div>`);
    const row = el('div', 'egg-row');
    for (const p of PETS) {
      const b = el('button', 'egg-btn', `<svg viewBox="0 0 60 76" width="84" height="106"><path d="M30 3 C47 3 57 32 57 47 C57 64 45 73 30 73 C15 73 3 64 3 47 C3 32 13 3 30 3Z" fill="#fff6e2" stroke="${p.color}" stroke-width="3"/><circle cx="20" cy="30" r="6" fill="${p.color}"/><circle cx="40" cy="25" r="4.5" fill="${p.color}"/><circle cx="37" cy="48" r="7.5" fill="${p.color}"/><circle cx="17" cy="54" r="5" fill="${p.color}"/></svg>`);
      b.setAttribute('aria-label', 'ביצה');
      b.addEventListener('click', () => {
        storage.choosePet(pid, p.kind);
        view.setPet({ kind: p.kind, level: 0 });
        box.remove();
        sfx.fanfare();
        speak('אֵיזוֹ בֵּיצָה יָפָה! תַּרְגְּלִי אֶת הַתִּרְגּוּל הַמֻּמְלָץ כְּדֵי שֶׁתִּבְקַע');
        petBtn.textContent = '❤️ החיה שלי';
        openPetPanel();
      });
      row.appendChild(b);
    }
    const later = el('button', 'btn', 'אחר כך');
    later.addEventListener('click', () => box.remove());
    box.append(row, later);
    stage.appendChild(box);
  }

  // ===== יציאה =====
  function leave() {
    storage.useIslandTime(pid, 0);
    ctx.navigate('levels');
  }

  // ===== טעינת התצוגה (הספרייה התלת־ממדית נטענת רק כאן) =====
  refresh();
  const zones = cur.worlds.map((w, i) => ({ n: w.n, landmark: LANDMARKS[curId][i], icon: w.icon, open: isWorldComplete(profile, w.n, curId) }));
  view = await loadView(screen, stage, async clear => {
    const { createIslandView } = await import('../ui/island-view.js');
    if (!screen.isConnected) return null;
    clear();
    return createIslandView(stage, {
      zones, items: profile.island.items, onCell,
      train: LETTERS.filter(l => profile.letters.done[l.c]?.length === GAMES.length),
      pet: profile.pet && { kind: profile.pet.kind, level: petLevel(profile.pet.hearts) },
      onPet: () => { if (!over) { sfx.pop(); openPetPanel(); } },
      onItem: cell => { if (!over) { sfx.pop(); openPanel(cell); } },
      onEmpty: () => { closePanel(); if (!mode) setHint(''); },
      onLocked: n => {
        const w = cur.worlds.find(x => x.n === n);
        sfx.wrong();
        closePanel();
        setHint(`${w.icon} האזור הזה נפתח כש${examConfig(curId) ? 'עוברים את המבחן של' : 'מסיימים את'} ${w.name}`);
      },
    });
  });
  if (!view) return; // בלי תצוגה לא מחייבים זמן

  const parkBtn = el('button', 'btn', '🎡 לפארק המשותף');
  parkBtn.addEventListener('click', () => { sfx.tap(); storage.useIslandTime(pid, 0); ctx.navigate('park'); });
  const petBtn = el('button', 'btn', profile.pet ? '❤️ החיה שלי' : '🥚 לבחור ביצה');
  petBtn.addEventListener('click', () => { sfx.tap(); if (mode) setMode(null); openPetPanel(); });
  side.append(parkBtn, petBtn);
  stage.append(hint, panel, zoomButtons(view), side);
  startIslandClock({ ctx, screen, stage, status, onOver: () => { over = true; stage.querySelector('.egg-picker')?.remove(); setMode(null); closePanel(); } });
  if (over) return;
  if (!profile.pet) openEggPicker();
  else if (!Object.keys(profile.island.items).length) setHint('בחרי משהו מלמטה וגעי באי כדי לבנות');
}
