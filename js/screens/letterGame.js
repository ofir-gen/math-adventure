// ארבעת משחקי האות (היכרות, כתיבה, בלונים, מה מתחיל ב...) ובניית השם
import { el } from '../ui/components.js';
import { LETTERS, GAMES, OTHER_LETTERS, OTHER_WORDS, NAME_PUZZLE, letterByC, plainWord } from '../letters/data.js';
import { say, stopVoice } from '../letters/voice.js';
import { ISLAND } from '../engine/rewards.js';
import { confetti } from '../ui/confetti.js';
import * as storage from '../storage.js';
import { sfx } from '../audio.js';

const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const SVG = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs) => { const n = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };

export function letterGame(container, ctx, { c, game, replay }) {
  const pid = ctx.state.profileId;
  const letter = c && letterByC(c);
  document.body.dataset.theme = 'letters';
  const screen = el('div', 'screen lg-screen');
  const bar = el('div', 'topbar');
  const quit = el('button', 'btn round', '✕');
  quit.addEventListener('click', () => { stopVoice(); ctx.navigate('letters', { open: replay ? c : undefined }); });
  const steps = el('div', 'lg-steps', letter ? GAMES.map(g => `<span class="${g.id === game ? 'now' : ''}">${g.icon}</span>`).join('') : '🎁');
  const again = el('button', 'tts-btn', '🔊');
  bar.append(quit, steps, again);
  const area = el('div', 'lg-area');
  screen.append(bar, area);
  container.appendChild(screen);
  const alive = () => screen.isConnected;
  const instruct = (...items) => { again.onclick = () => say(...items); say(...items); };

  ({ meet, trace, hunt, starts, name: buildName })[game]();

  // ===== סיום משחק: פרס לאי, ואז המשחק הבא / הקרון מצטרף לרכבת =====
  function finish() {
    if (!alive()) return;
    const res = letter ? storage.completeLetterGame(pid, c, game, GAMES.length) : storage.completeName(pid);
    const blocks = res.letterDone ? 13 : res.first ? (letter ? 3 : 20) : 1;
    storage.addIslandReward(pid, blocks, res.letterDone || (!letter && res.first) ? ISLAND.msPerRound : 60000, ISLAND.maxMs);
    sfx.fanfare();
    confetti();
    again.hidden = true;
    area.innerHTML = '';
    const box = el('div', 'lg-done pop-in');
    if (res.letterDone) {
      const cars = LETTERS.filter(l => storage.getLetters(pid).done[l.c]?.length === GAMES.length);
      box.innerHTML = `<div class="lg-ride"><span class="lt-engine">🚂</span>${cars.map(l => `<span class="lg-car ${l.c === c ? 'new' : ''}" style="background:${l.color}">${l.c}</span>`).join('')}</div>`;
      say('train', 'praise');
    } else if (!letter) {
      box.innerHTML = `<div class="lg-name">${NAME_PUZZLE.letters.map((x, i) => `<span style="animation-delay:${i * 0.15}s;color:${LETTERS[i].color}">${x}</span>`).join('')}</div><div class="lg-crown">👑</div>`;
      say({ tts: NAME_PUZZLE.tts }, 'praise');
    } else {
      box.innerHTML = `<div class="lt-big" style="color:${letter.color}">${c}</div><div class="lg-crown">⭐</div>`;
      say('praise');
    }
    box.appendChild(el('div', 'reward-pop', `<span class="remoji">🧱</span> +${blocks}`));
    const row = el('div', 'actions');
    const nextGame = letter && !replay && GAMES.find(g => !storage.getLetters(pid).done[c].includes(g.id));
    const next = el('button', 'btn primary lg-next', nextGame ? `${nextGame.icon} ▶` : '🚂 ▶');
    next.setAttribute('aria-label', 'להמשיך');
    next.addEventListener('click', () => {
      stopVoice();
      sfx.tap();
      if (nextGame) ctx.navigate('letterGame', { c, game: nextGame.id });
      else ctx.navigate('letters', { open: replay ? c : undefined });
    });
    row.appendChild(next);
    if (res.letterDone || !letter) {
      const isle = el('button', 'btn island-btn', '🏝️');
      isle.setAttribute('aria-label', 'לאי שלי');
      isle.addEventListener('click', () => { stopVoice(); ctx.navigate('island'); });
      row.appendChild(isle);
    }
    box.appendChild(row);
    area.appendChild(box);
  }

  // ===== 1. היכרות: האות הגדולה ושלוש מילים. ממשיכים אחרי שנגעו בכולן =====
  function meet() {
    const big = el('button', 'lg-hero pop-in', c);
    big.style.color = letter.color;
    big.addEventListener('click', () => { sfx.pop(); big.classList.remove('hop'); void big.offsetWidth; big.classList.add('hop'); say(`name:${c}`); });
    const row = el('div', 'lg-cards');
    const seen = new Set();
    const total = letter.words.length + (letter.final ? 1 : 0);
    const next = el('button', 'btn primary lg-next', '▶');
    next.setAttribute('aria-label', 'להמשיך');
    next.hidden = true;
    next.addEventListener('click', finish);
    const visit = (card, i, ...voice) => {
      sfx.pop();
      card.classList.add('seen');
      say(...voice);
      seen.add(i);
      if (seen.size === total) next.hidden = false;
    };
    letter.words.forEach((w, i) => {
      const p = plainWord(w.w);
      const card = el('button', 'lg-card', `<span class="lg-emoji">${w.e}</span><span class="lg-word"><b style="color:${letter.color}">${p[0]}</b>${p.slice(1)}</span>`);
      card.addEventListener('click', () => (i === 0 ? visit(card, i, `word:${c}`) : visit(card, i, { tts: `${letter.name}, כְּמוֹ ${w.w}` })));
      row.appendChild(card);
    });
    if (letter.final) {
      const card = el('button', 'lg-card', `<span class="lg-emoji" style="color:${letter.color}">${letter.final}</span><span class="lg-word">${NAME_PUZZLE.letters.slice(0, -1).join('')}<b style="color:${letter.color}">${letter.final}</b></span>`);
      card.addEventListener('click', () => visit(card, 'final', { tts: `בְּסוֹף מִילָּה הִיא נִרְאֵית כָּךְ. כְּמוֹ בַּשֵּׁם ${NAME_PUZZLE.tts}` }));
      row.appendChild(card);
    }
    area.append(big, row, next);
    instruct({ tts: 'זֹאת הָאוֹת' }, `name:${c}`, { tts: 'גְּעִי בַּתְּמוּנוֹת' });
  }

  // ===== 2. כתיבה באצבע: הולכים אחרי הנקודה לאורך כל קו, פעמיים =====
  function trace() {
    const ROUNDS = 2, STEP = 2, NEAR = 15, AHEAD = 8;
    // דגימה צפופה של הקווים
    const strokes = letter.strokes.map(pts => {
      const out = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1], [bx, by] = pts[i], n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / STEP));
        for (let k = 1; k <= n; k++) out.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n]);
      }
      return out;
    });
    const str = pts => pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ');
    const line = (pts, color, width) => svgEl('polyline', { points: str(pts), fill: 'none', stroke: color, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    const svg = svgEl('svg', { viewBox: '0 0 100 100', class: 'lg-trace pop-in' });
    const count = el('div', 'lg-rounds');
    area.append(svg, count);
    let round = 0, s = 0, idx = 0, drawing = false, ink, dot, hint, last = 0, hintAt = 0;

    function startRound() {
      s = 0; idx = 0;
      svg.innerHTML = `<defs><linearGradient id="rain" gradientUnits="userSpaceOnUse" x1="10" y1="10" x2="90" y2="90">${['#ff5d73', '#ff9f45', '#ffd84d', '#4fd18b', '#4fb3ff', '#a97bff'].map((k, i) => `<stop offset="${i * 20}%" stop-color="${k}"/>`).join('')}</linearGradient></defs>`;
      strokes.forEach(p => svg.appendChild(line(p, '#e4daf5', 15)));
      strokes.forEach(p => { const d = line(p, '#a58fce', 1.2); d.setAttribute('stroke-dasharray', '0.1 4'); svg.appendChild(d); });
      count.innerHTML = Array.from({ length: ROUNDS }, (_, i) => `<span class="${i < round ? 'on' : ''}">⭐</span>`).join('');
      startStroke();
    }
    function startStroke() {
      idx = 0;
      ink = svg.appendChild(line([strokes[s][0]], 'url(#rain)', 13));
      hint?.remove();
      dot?.remove();
      hint = svg.appendChild(svgEl('circle', { r: 4, fill: '#fff', stroke: '#8e5fd6', 'stroke-width': 1, opacity: 0.85 }));
      dot = svg.appendChild(svgEl('circle', { r: 7.5, class: 'lg-dot' }));
      place();
    }
    const place = () => {
      const [x, y] = strokes[s][idx];
      dot.setAttribute('cx', x); dot.setAttribute('cy', y);
      ink.setAttribute('points', str(strokes[s].slice(0, idx + 1)));
    };
    function move(e) {
      if (!drawing || !alive() || round >= ROUNDS) return;
      const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 100, y = (e.clientY - r.top) / r.height * 100;
      const pts = strokes[s];
      // מתקדמים רק קדימה, ורק כמה צעדים בכל פעם — אי אפשר לדלג על חלק מהקו
      for (let guard = 0; guard < 20; guard++) {
        let best = idx, bd = Infinity;
        for (let k = idx; k <= Math.min(idx + AHEAD, pts.length - 1); k++) {
          const d = Math.hypot(pts[k][0] - x, pts[k][1] - y);
          if (d <= bd) { bd = d; best = k; }
        }
        if (bd > NEAR || best === idx) break;
        idx = best;
      }
      place();
      if (idx < pts.length - 1) return;
      sfx.pop();
      s += 1;
      if (s < strokes.length) { startStroke(); drawing = false; return; }
      drawing = false;
      round += 1;
      dot.remove(); hint.remove();
      count.children[round - 1].classList.add('on');
      sfx.correct();
      say(`name:${c}`);
      setTimeout(() => { if (alive()) { if (round < ROUNDS) startRound(); else finish(); } }, 1300);
    }
    svg.addEventListener('pointerdown', e => { try { svg.setPointerCapture(e.pointerId); } catch { /* מצביע ששוחרר */ } drawing = true; move(e); });
    svg.addEventListener('pointermove', move);
    for (const ev of ['pointerup', 'pointercancel']) svg.addEventListener(ev, () => { drawing = false; });
    startRound();
    // כשהאצבע לא על המסך — כדור קטן מדגים את הכיוון
    requestAnimationFrame(function demo(t) {
      if (!alive()) return;
      requestAnimationFrame(demo);
      const dt = Math.min(100, t - last); last = t;
      if (round >= ROUNDS || s >= strokes.length) return;
      hint.style.display = drawing ? 'none' : '';
      const left = strokes[s].length - 1 - idx;
      hintAt = (hintAt + dt * 0.022) % (left + 12);
      const [x, y] = strokes[s][idx + Math.min(left, Math.floor(hintAt))];
      hint.setAttribute('cx', x); hint.setAttribute('cy', y);
    });
    instruct({ tts: 'שִׂימִי אֶצְבַּע עַל הָעִגּוּל, וְצַיְּרִי אֶת הָאוֹת' }, `name:${c}`);
  }

  // ===== 3. ציד בלונים: מפוצצים רק את האות הנכונה =====
  function hunt() {
    const GOAL = 6, COLORS = ['#ff7a8a', '#ffb347', '#ffe066', '#7ee0a1', '#74c5ff', '#b89cff'];
    const sky = el('div', 'lg-sky');
    const score = el('div', 'lg-rounds', Array.from({ length: GOAL }, () => '<span>🎈</span>').join(''));
    const goal = el('div', 'lg-target', c);
    goal.style.color = letter.color;
    area.append(goal, sky, score);
    let hits = 0, lane = 0, sinceTarget = 0;
    const others = [...OTHER_LETTERS, ...LETTERS.filter(l => l.c !== c && storage.getLetters(pid).done[l.c]).map(l => l.c)];
    function spawn() {
      if (!alive() || hits >= GOAL) return;
      sinceTarget += 1;
      const isTarget = sinceTarget >= 3 || Math.random() < 0.45; // לכל היותר שני מסיחים ברצף
      if (isTarget) sinceTarget = 0;
      const ch = isTarget ? c : pick(others);
      const b = el('button', 'lg-balloon', `<span>${ch}</span>`);
      b.dataset.c = ch;
      lane = (lane + 1 + Math.floor(Math.random() * 3)) % 5;
      b.style.left = `${3 + lane * 19.5}%`;
      b.style.setProperty('--b', pick(COLORS));
      b.addEventListener('animationend', e => { if (e.animationName === 'balloonUp') b.remove(); });
      b.addEventListener('pointerdown', () => {
        if (b.classList.contains('pop') || hits >= GOAL) return;
        if (ch === c) {
          b.classList.add('pop');
          setTimeout(() => b.remove(), 260);
          score.children[hits].classList.add('on');
          hits += 1;
          sfx.pop();
          storage.recordLetter(pid, c, true);
          if (hits === GOAL) { clearInterval(timer); say(`name:${c}`); setTimeout(finish, 1100); } else if (hits % 2) say(`name:${c}`);
        } else {
          sfx.wrong();
          storage.recordLetter(pid, c, false);
          b.classList.remove('no'); void b.offsetWidth; b.classList.add('no');
        }
      });
      sky.appendChild(b);
    }
    spawn(); setTimeout(spawn, 500);
    const timer = setInterval(() => { if (alive()) spawn(); else clearInterval(timer); }, 1150);
    instruct({ tts: 'פּוֹצְצִי אֶת הַבַּלּוֹנִים עִם הָאוֹת' }, `name:${c}`);
  }

  // ===== 4. מה מתחיל באות: שלושה סיבובים, שלוש תמונות =====
  function starts() {
    const targets = shuffle(letter.words);
    let r = 0;
    function round() {
      area.innerHTML = '';
      const w = targets[r];
      const pool = [...OTHER_WORDS, ...LETTERS.filter(l => l.c !== c).flatMap(l => l.words)];
      const opts = shuffle([w, ...shuffle(pool).slice(0, 2)]);
      let tried = false, locked = false;
      const goal = el('div', 'lg-target', c);
      goal.style.color = letter.color;
      const row = el('div', 'lg-cards');
      for (const o of opts) {
        const card = el('button', 'lg-card', `<span class="lg-emoji">${o.e}</span>`);
        card.dataset.w = plainWord(o.w);
        card.addEventListener('click', () => {
          if (locked) return;
          const right = o === w;
          if (!tried) { storage.recordLetter(pid, c, right); tried = true; }
          if (!right) { sfx.wrong(); card.classList.add('dim'); say({ tts: o.w }, 'retry'); return; }
          locked = true;
          sfx.correct();
          card.classList.add('seen');
          say(...(w === letter.words[0] ? [`word:${c}`] : [{ tts: `${letter.name}, כְּמוֹ ${w.w}` }]));
          setTimeout(() => { if (!alive()) return; r += 1; if (r < targets.length) round(); else finish(); }, 1900);
        });
        row.appendChild(card);
      }
      const dots = el('div', 'lg-rounds', targets.map((_, i) => `<span class="${i < r ? 'on' : ''}">⭐</span>`).join(''));
      area.append(goal, row, dots);
      instruct({ tts: 'מָה מַתְחִיל בָּאוֹת' }, `name:${c}`);
    }
    round();
  }

  // ===== התחנה האחרונה: בונים את השם =====
  function buildName() {
    const want = NAME_PUZZLE.letters;
    const slots = el('div', 'lg-slots', want.map(() => '<span></span>').join(''));
    const tiles = el('div', 'lg-cards');
    let at = 0;
    let order = shuffle(want.map((_, i) => i));
    if (order.every((v, i) => v === i)) order = order.reverse(); // שלא יופיע כבר מסודר
    for (const i of order) {
      const t = el('button', 'lg-tile', want[i]);
      t.style.color = LETTERS[i].color;
      t.addEventListener('click', () => {
        if (t.disabled) return;
        if (want[i] !== want[at]) { sfx.wrong(); t.classList.remove('hop'); void t.offsetWidth; t.classList.add('hop'); say('retry'); return; }
        t.disabled = true;
        const slot = slots.children[at];
        slot.textContent = want[i];
        slot.style.color = LETTERS[i].color;
        sfx.pop();
        at += 1;
        say(`name:${LETTERS[i].c}`);
        if (at === want.length) setTimeout(finish, 1500);
      });
      tiles.appendChild(t);
    }
    area.append(el('div', 'lg-model', want.join('')), slots, tiles);
    instruct({ tts: 'בּוֹאִי נִבְנֶה אֶת הַשֵּׁם שֶׁלָּךְ.' }, { tts: NAME_PUZZLE.tts });
  }
}
