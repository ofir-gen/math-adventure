// הפארק המשותף: נויה ואלין תורמות אבני בנייה לאותו פארק שעשועים, מתקן אחרי מתקן
import { el, topbarEl } from '../ui/components.js';
import { RIDES, TEAM_BONUS, petLevel } from '../engine/islandCatalog.js';
import { confetti } from '../ui/confetti.js';
import * as storage from '../storage.js';
import { speak, sfx } from '../audio.js';
import { statusBar, zoomButtons, loadView, startIslandClock } from './island-common.js';

const COLORS = { noya: '#8e5fd6', alin: '#f5854a' };

export async function park(container, ctx) {
  const pid = ctx.state.profileId;
  const profile = storage.getProfile(pid);
  const ids = storage.profileIds();
  const state = storage.getPark();
  document.body.dataset.theme = 'island3d';

  const screen = el('div', 'screen island-screen');
  const status = statusBar(profile);
  screen.appendChild(topbarEl('הפארק המשותף', () => { storage.useIslandTime(pid, 0); ctx.navigate('island'); }, status.node));
  const stage = el('div', 'island-stage', '<div class="island-loading">🎡 הפארק נפתח...</div>');
  const hint = el('div', 'island-hint');
  const card = el('div', 'park-card');
  screen.append(stage, card);
  container.appendChild(screen);
  let view = null, over = false;
  const setHint = text => { hint.textContent = text; hint.classList.toggle('show', !!text); };

  // ===== כרטיס התרומה =====
  function render() {
    status.refresh();
    const ride = RIDES[state.built];
    card.innerHTML = '';
    if (!ride) {
      card.appendChild(el('div', 'pc-title', `🎆 הפארק הושלם! ${ids.map(id => `${storage.getProfile(id).name}: ${state.total[id] || 0} 🧱`).join(' · ')}`));
      return;
    }
    const sum = ids.reduce((s, id) => s + (state.now[id] || 0), 0), missing = ride.cost - sum;
    card.appendChild(el('div', 'pc-title', `${ride.icon} בונות ביחד: ${ride.name} <small>${sum}/${ride.cost} 🧱 · מתקן ${state.built + 1} מתוך ${RIDES.length}</small>`));
    card.appendChild(el('div', 'pc-bar', ids.map(id => `<div style="width:${(state.now[id] || 0) / ride.cost * 100}%;background:${COLORS[id]}"></div>`).join('')));
    card.appendChild(el('div', 'pc-legend', ids.map(id => `<span><i style="background:${COLORS[id]}"></i>${storage.getProfile(id).name} ${state.now[id] || 0}</span>`).join('')
      + `<span>🤝 אם שתיכן תורמות: +${TEAM_BONUS} 🧱 לכל אחת</span>`));
    const row = el('div', 'pc-actions');
    for (const n of [...new Set([5, 10, Math.min(missing, profile.blocks)])].filter(x => x > 0 && x <= missing).sort((a, b) => a - b)) {
      const b = el('button', 'btn primary', `לתרום ${n} 🧱`);
      b.disabled = over || !view || n > profile.blocks;
      b.addEventListener('click', () => give(n, ride));
      row.appendChild(b);
    }
    if (!row.children.length) row.appendChild(el('span', 'pc-empty', 'אין לך עכשיו אבני בנייה. סבב תרגול אחד מביא עוד!'));
    card.appendChild(row);
  }

  function give(n, ride) {
    const res = storage.contributeToPark(pid, n, ride.cost, TEAM_BONUS);
    if (!res.given) return;
    if (!res.done) { sfx.correct(); setHint(`תודה ${profile.name}! +${res.given} 🧱`); render(); return; }
    view.setBuilt(state.built, true);
    if (ride.id !== 'parktrain') view.focusRide(ride.id);
    sfx.fanfare();
    confetti();
    setHint(`${ride.icon} ${ride.name}: מוכן!${res.team ? ` בונוס צוות: +${TEAM_BONUS} 🧱 לכל אחת` : ''}`);
    speak('אֵיזֶה יֹפִי! הַמִּתְקָן מוּכָן!');
    render();
  }

  render();
  view = await loadView(screen, stage, async clear => {
    const { createParkView } = await import('../ui/park-view.js');
    if (!screen.isConnected) return null;
    clear();
    return createParkView(stage, {
      rides: RIDES.map(r => r.id), built: state.built,
      pets: ids.map(id => storage.getProfile(id).pet).filter(Boolean).map(p => ({ kind: p.kind, level: petLevel(p.hearts) })),
      onRide: (id, ready) => {
        if (over) return;
        const ride = RIDES.find(r => r.id === id);
        if (ready) sfx.pop(); else sfx.tap();
        setHint(ready ? `${ride.icon} ${ride.name}: יוצאים לסיבוב מהיר!` : `${ride.icon} כאן ייבנה: ${ride.name}`);
      },
    });
  });
  if (!view) return;
  stage.append(hint, zoomButtons(view));
  if (!state.built) setHint('הפארק של שתיכן. תורמות אבנים ביחד ובונות מתקן אחרי מתקן');
  startIslandClock({ ctx, screen, stage, status, onOver: () => { over = true; } });
  render();
}
