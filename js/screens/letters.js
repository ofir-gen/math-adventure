// רכבת האותיות: כל אות היא קרון. לומדים אות אחרי אות, ובסוף בונים את השם
import { el, topbarEl } from '../ui/components.js';
import { LETTERS, GAMES, NAME_PUZZLE } from '../letters/data.js';
import { say, stopVoice } from '../letters/voice.js';
import * as storage from '../storage.js';
import { sfx } from '../audio.js';

export function letters(container, ctx, { open } = {}) {
  document.body.dataset.theme = 'letters';
  const pid = ctx.state.profileId;
  const prog = storage.getLetters(pid);
  const doneGames = c => prog.done[c] || [];
  const isDone = l => doneGames(l.c).length === GAMES.length;
  const nextIdx = LETTERS.findIndex(l => !isDone(l)); // -1 = כל האותיות הושלמו
  const go = (c, game, replay = false) => { stopVoice(); ctx.navigate('letterGame', { c, game, replay }); };

  const screen = el('div', 'screen letters-screen');
  screen.appendChild(topbarEl('🚂 רכבת האותיות', () => { stopVoice(); ctx.navigate('levels'); }));
  const main = el('div', 'lt-main');
  const train = el('div', 'lt-train');
  train.appendChild(el('div', 'lt-engine', '🚂'));
  LETTERS.forEach((l, i) => {
    const locked = nextIdx >= 0 && i > nextIdx;
    const car = el('button', `lt-car ${isDone(l) ? 'done' : locked ? 'locked' : 'now'}`);
    car.style.setProperty('--car', l.color);
    car.innerHTML = `<span class="lt-letter">${l.c}</span><span class="lt-dots">${GAMES.map(g => `<i class="${doneGames(l.c).includes(g.id) ? 'on' : ''}"></i>`).join('')}</span>`;
    car.addEventListener('click', () => {
      if (locked) { sfx.wrong(); say({ tts: 'קֹדֶם מְסַיְּמִים אֶת הַקָּרוֹן הַקּוֹדֵם' }); return; }
      sfx.tap();
      if (isDone(l)) showGames(l); else playNext(l);
    });
    train.appendChild(car);
  });
  // התחנה האחרונה: בונים את השם
  const allDone = nextIdx < 0;
  const station = el('button', `lt-car station ${allDone ? (prog.name ? 'done' : 'now') : 'locked'}`, `<span class="lt-letter">${prog.name ? '👑' : '🎁'}</span><span class="lt-dots">השם שלי</span>`);
  station.addEventListener('click', () => {
    if (!allDone) { sfx.wrong(); say({ tts: 'כְּשֶׁכָּל הַקְּרוֹנוֹת יִתְמַלְּאוּ, נִבְנֶה אֶת הַשֵּׁם שֶׁלָּךְ' }); return; }
    sfx.tap();
    go(null, 'name');
  });
  train.appendChild(station);

  const panel = el('div', 'lt-panel');
  main.append(train, panel);
  screen.appendChild(main);
  container.appendChild(screen);

  const playNext = l => go(l.c, GAMES.find(g => !doneGames(l.c).includes(g.id)).id);

  function showGames(l) {
    panel.innerHTML = '';
    panel.appendChild(el('div', 'lt-big', l.c)).style.color = l.color;
    const row = el('div', 'lt-games');
    for (const g of GAMES) {
      const b = el('button', 'lt-game', g.icon);
      b.setAttribute('aria-label', g.tts);
      b.addEventListener('click', () => { sfx.tap(); go(l.c, g.id, true); });
      row.appendChild(b);
    }
    panel.appendChild(row);
    say(`name:${l.c}`);
  }
  function showContinue() {
    const l = LETTERS[nextIdx];
    panel.innerHTML = '';
    const b = el('button', 'lt-continue', l ? `<span class="lt-big">${l.c}</span><span>▶</span>` : prog.name ? `<span class="lt-big">${NAME_PUZZLE.letters.join('')}</span><span>👑</span>` : '<span class="lt-big">🎁</span><span>▶</span>');
    b.addEventListener('click', () => { sfx.tap(); if (l) playNext(l); else go(null, 'name'); });
    panel.appendChild(b);
  }

  const reopened = LETTERS.find(l => l.c === open && isDone(l));
  if (reopened) showGames(reopened); else {
    showContinue();
    say({ tts: allDone ? (prog.name ? 'הָרַכֶּבֶת שֶׁלָּךְ מְלֵאָה! בַּחֲרִי אוֹת לְשַׂחֵק' : 'כָּל הַקְּרוֹנוֹת מְלֵאִים! בּוֹאִי נִבְנֶה אֶת הַשֵּׁם שֶׁלָּךְ') : 'בּוֹאִי נִפְגֹּשׁ אוֹת! לַחֲצִי עַל הַכַּפְתּוֹר הַגָּדוֹל' });
  }
}
