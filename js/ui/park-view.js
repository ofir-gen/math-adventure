// הפארק המשותף: שמונה מתקנים שנבנים לפי הסדר, וחיות המחמד של שתי הבנות מטיילות ביניהם
import * as T from '../vendor/three.js';
import { rideGeometry, coasterPoint } from './island-models.js';
import { createStage, isleGeometry } from './stage3d.js';
import { createPet } from './pet-view.js';

const PARK_R = 7.4, SLOT_R = 4.35;

// rides: מזהי המתקנים לפי סדר הבנייה; built: כמה כבר נבנו; pets: [{ kind, level }]
export function createParkView(container, { rides, built, pets, onRide }) {
  const stage = createStage(container, { onTap: tap, onFrame, shadowR: 10, dist: 21 });
  const { scene, addMesh, addFoam, dirtyShadows, focus, cam } = stage;
  addMesh(isleGeometry(PARK_R, true), { cast: false });
  addFoam(0, 0, PARK_R + 0.85);

  // רכבת מסביב, זיקוקים במרכז, וכל השאר במעגל — הראשונים מאחור, מול המצלמה
  const slots = {};
  const ring = rides.filter(id => id !== 'parktrain' && id !== 'fireworks');
  ring.forEach((id, i) => {
    const step = i % 2 ? (i + 1) / 2 : -i / 2, a = -Math.PI / 2 + step * Math.PI * 2 / ring.length;
    slots[id] = { x: Math.cos(a) * SLOT_R, z: Math.sin(a) * SLOT_R, ry: Math.atan2(-Math.cos(a), -Math.sin(a)) * 0.55 };
  });
  slots.parktrain = { x: 0, z: 0, ry: 0 };
  slots.fireworks = { x: 0, z: 0, ry: 0 };

  const padMat = new T.MeshLambertMaterial({ color: '#e9dcb8' });
  for (const id of [...ring, 'fireworks']) {
    const pad = new T.Mesh(new T.CircleGeometry(id === 'fireworks' ? 1.6 : 1.7, 26), padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(slots[id].x, 0.015, slots[id].z);
    pad.receiveShadow = true;
    scene.add(pad);
  }

  // ===== מתקנים =====
  const live = new Map(); // id -> { group, moving, born, boost }
  let ghost = null;
  const ghostMat = new T.MeshLambertMaterial({ color: '#7cc4f5', transparent: true, opacity: 0.4, flatShading: true });

  function makeGroup(id, asGhost) {
    const { fixed, moving, pivot } = rideGeometry(id);
    const group = new T.Group(), s = slots[id];
    group.position.set(s.x, 0, s.z);
    group.rotation.y = s.ry;
    const parts = [addMesh(fixed, { parent: group })];
    let mover = null;
    if (moving) {
      mover = addMesh(moving, { parent: group, cast: asGhost ? false : id !== 'parktrain' });
      mover.position.set(...pivot);
      parts.push(mover);
    }
    if (asGhost) parts.forEach(m => { m.material = ghostMat; m.castShadow = false; });
    parts.forEach(m => { m.userData.ride = id; });
    scene.add(group);
    return { group, moving: mover };
  }

  function addRide(id, pop) {
    live.set(id, { ...makeGroup(id, false), born: pop ? performance.now() : 0, boost: 0 });
    dirtyShadows();
  }
  // המתקן שבבנייה: דמות כחולה שקופה שמראה מה עומד להיות כאן
  function setBuilt(n, pop = false) {
    if (ghost) { scene.remove(ghost.group); ghost = null; }
    rides.slice(0, n).forEach((id, i) => { if (!live.has(id)) addRide(id, pop && i === n - 1); });
    if (rides[n]) ghost = makeGroup(rides[n], true);
  }
  setBuilt(built);

  // ===== זיקוקים =====
  const sparks = ['#ff5d73', '#ffd84d', '#6fd3ff', '#c58bff'].map((color, k) => {
    const m = new T.InstancedMesh(new T.IcosahedronGeometry(0.07, 0), new T.MeshBasicMaterial({ color }), 26);
    m.frustumCulled = false;
    m.visible = false;
    scene.add(m);
    return { m, start: k * 0.65, dirs: Array.from({ length: 26 }, (_, i) => { const y = 1 - (i + 0.5) * 2 / 26, r = Math.sqrt(1 - y * y), a = i * 2.4; return [Math.cos(a) * r, y, Math.sin(a) * r]; }), at: [0, 0, 0], cycle: -1 };
  });
  const mat = new T.Matrix4(), scl = new T.Matrix4();
  function tickFireworks(t, on) {
    for (const s of sparks) {
      s.m.visible = on;
      if (!on) continue;
      const phase = (t + s.start) / 2.6, k = phase % 1, cycle = Math.floor(phase);
      if (cycle !== s.cycle) { s.cycle = cycle; s.at = [(Math.random() - 0.5) * 5, 5 + Math.random() * 1.8, (Math.random() - 0.5) * 5]; }
      const r = 1.7 * (1 - Math.pow(1 - k, 3)), size = Math.max(0.001, 1 - k);
      s.dirs.forEach(([x, y, z], i) => {
        mat.makeTranslation(s.at[0] + x * r, s.at[1] + y * r - k * k * 0.9, s.at[2] + z * r).multiply(scl.makeScale(size, size, size));
        s.m.setMatrixAt(i, mat);
      });
      s.m.instanceMatrix.needsUpdate = true;
    }
  }

  // ===== מטיילות: שבילים במעגל בין המרכז למתקנים =====
  const walk = Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8; return { x: Math.cos(a) * 2.2, z: Math.sin(a) * 2.2 }; });
  const petViews = pets.map((p, i) => createPet(stage, { ...p, spots: () => walk, home: { x: i ? -1.6 : 1.6, z: 1.6 }, seed: i * 3 }));

  function tap() {
    for (const p of petViews) if (stage.pick([p.mesh])) { p.hop(); return; }
    const hit = stage.pick([...[...live.values()].map(l => l.group), ...(ghost ? [ghost.group] : [])]);
    const id = hit?.userData.ride;
    if (id) {
      const l = live.get(id);
      if (l) l.boost = performance.now() + 5000;
      if (id !== 'parktrain') focus(slots[id]);
      onRide(id, !!l);
    } else focus({ x: 0, z: 0 });
  }

  const spin = {}; // זווית מצטברת לכל מתקן, כדי שההאצה תהיה חלקה
  function onFrame(now, t, dt) {
    petViews.forEach(p => p.tick(now, t, dt));
    ghostMat.opacity = 0.34 + Math.sin(t * 2.4) * 0.1;
    for (const [id, l] of live) {
      let s = 1;
      if (l.born) {
        const k = (now - l.born) / 900;
        if (k >= 1) l.born = 0; else s = Math.max(0.01, 1 - Math.pow(1 - k, 3) + Math.sin(k * Math.PI) * 0.15);
      }
      l.group.scale.setScalar(s);
      const a = spin[id] = (spin[id] || 0) + dt * (now < l.boost ? 3 : 1), m = l.moving;
      if (id === 'carousel') m.rotation.y = a * 0.7;
      else if (id === 'icecream') m.rotation.y = a * 0.8;
      else if (id === 'pool') { m.rotation.y = a * 0.35; m.position.y = 0.2 + Math.sin(a * 2) * 0.03; }
      else if (id === 'ship') m.rotation.z = Math.sin(a * 1.5) * 0.75;
      else if (id === 'ferris') m.rotation.z = a * 0.4;
      else if (id === 'parktrain') m.rotation.y = -a * 0.3;
      else if (id === 'coaster') {
        const p = (a * 0.13) % 1, q = coasterPoint(p), n = coasterPoint(p + 0.02);
        m.position.set(...q);
        m.rotation.order = 'YXZ';
        m.rotation.set(-Math.atan2(n[1] - q[1], Math.hypot(n[0] - q[0], n[2] - q[2])), Math.atan2(n[0] - q[0], n[2] - q[2]), 0);
      }
    }
    tickFireworks(t, live.has('fireworks'));
  }

  return {
    setBuilt, zoom: stage.zoom, focusRide: id => focus(slots[id]), cam, dispose: stage.dispose, info: stage.info,
    rideScreen: id => stage.toScreen(slots[id].x, 0.4, slots[id].z),
  };
}
