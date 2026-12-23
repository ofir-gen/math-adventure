// האי האישי: תאי בנייה, אזורי העולמות, פריטים וחיית המחמד. לא יודע כלום על כוכבים או אבני בנייה
import * as T from '../vendor/three.js';
import { bake, itemGeometry, landmarkGeometry, bladesGeometry, ANIMALS } from './island-models.js';
import { createStage, isleGeometry, fogGeometry } from './stage3d.js';
import { createPet } from './pet-view.js';
import { createLetterTrain } from './letter-train.js';

const RING_R = 9.7;          // מרחק האיונים מהמרכז
const MAIN_CELLS_R = 3.45;   // רדיוס התאים באי הראשי

// zones: [{ n, landmark, icon, open }] לפי סדר העולמות
export function createIslandView(container, { zones, items, pet: petInfo, train: cars = [], onCell, onItem, onPet, onLocked, onEmpty }) {
  const stage = createStage(container, { onTap: tap, onFrame, shadowR: 13.5, dist: 20 });
  const { scene, solid, addMesh, addFoam, dirtyShadows, focus, cam } = stage;

  // ===== איים ותאי בנייה =====
  const cells = new Map();  // key -> { x, z, isle }
  const isles = [{ n: 0, x: 0, z: 0, r: 4.05, open: true }];
  addMesh(isleGeometry(4.05, true), { cast: false });
  addFoam(0, 0, 4.85);
  const train = cars.length ? createLetterTrain(stage, cars) : null;
  for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) {
    if (Math.hypot(x, z) <= MAIN_CELLS_R) cells.set(`m:${x},${z}`, { x, z, isle: isles[0] });
  }

  const labelSprite = icon => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '78px sans-serif'; g.globalAlpha = 0.9; g.fillText(icon, 64, 58);
    g.font = '46px sans-serif'; g.globalAlpha = 1; g.fillText('🔒', 92, 98);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthWrite: false, depthTest: false }));
    s.scale.set(1.7, 1.7, 1);
    return s;
  };

  const fogGeo = fogGeometry();
  const fogMat = new T.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.6 });
  const fogs = [];

  zones.forEach((zone, i) => {
    // הראשון מאחורי האי (מול המצלמה בפתיחה), והבאים לסירוגין מימין ומשמאל — כך האזורים הפתוחים נראים מיד
    const slot = i % 2 ? (i + 1) / 2 : -i / 2;
    const a = -Math.PI / 2 + (slot / zones.length) * Math.PI * 2;
    const x = Math.cos(a) * RING_R, z = Math.sin(a) * RING_R;
    const isle = { n: zone.n, x, z, r: 1.95, open: zone.open };
    isles.push(isle);
    const base = addMesh(isleGeometry(1.95, zone.open), { cast: false });
    base.position.set(x, 0, z);
    addFoam(x, z, 2.65);
    if (zone.open) {
      const lm = addMesh(landmarkGeometry(zone.landmark));
      lm.position.set(x, 0, z);
      lm.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a)); // הפנים אל מרכז האי
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        if (dx || dz) cells.set(`w${zone.n}:${dx},${dz}`, { x: x + dx * 1.12, z: z + dz * 1.12, isle });
      }
      // גשר קרשים מהאי הראשי
      const planks = [];
      const from = 4.1, to = RING_R - 2.0, count = 10;
      for (let k = 0; k < count; k++) {
        const t = k / (count - 1), d = from + (to - from) * t;
        planks.push([new T.BoxGeometry(0.29, 0.07, 0.72), k % 2 ? '#b5793f' : '#c98c50', [d, Math.sin(t * Math.PI) * 0.24 - 0.04, 0]]);
      }
      addMesh(bake(planks)).rotation.y = -a;
    } else {
      const fog = new T.Mesh(fogGeo, fogMat);
      fog.position.set(x, 0.55, z);
      const label = labelSprite(zone.icon);
      label.position.set(x, 1.15, z);
      scene.add(fog, label);
      fogs.push(fog);
    }
  });

  // ===== פריטים =====
  const placed = new Map(); // key -> { group, id, born, phase }
  function setItem(key, id, rot = 0, pop = false) {
    removeItem(key);
    const cell = cells.get(key);
    if (!cell) return;
    const group = new T.Group();
    const mesh = addMesh(itemGeometry(id), { parent: group });
    mesh.userData.cell = key;
    let blades = null;
    if (id === 'windmill') {
      blades = addMesh(bladesGeometry(), { parent: group, cast: false });
      blades.position.set(0, 0.86, 0.35);
      blades.userData.cell = key;
    }
    group.position.set(cell.x, 0, cell.z);
    group.rotation.y = rot * Math.PI / 2;
    scene.add(group);
    placed.set(key, { group, mesh, blades, id, born: pop ? performance.now() : 0, phase: Math.random() * 9, hop: 0 });
    dirtyShadows();
  }
  function removeItem(key) {
    const p = placed.get(key);
    if (!p) return;
    scene.remove(p.group);
    placed.delete(key);
    dirtyShadows();
  }
  function rotateItem(key, rot) {
    const p = placed.get(key);
    if (p) { p.group.rotation.y = rot * Math.PI / 2; p.hop = performance.now(); dirtyShadows(); }
  }
  for (const [key, it] of Object.entries(items)) setItem(key, it.id, it.rot);

  // ===== סימון תאים פנויים ופריט נבחר =====
  const cellGeo = new T.CircleGeometry(0.43, 20);
  cellGeo.rotateX(-Math.PI / 2);
  const cellMat = new T.MeshBasicMaterial({ color: '#fff7c2', transparent: true, opacity: 0.6, depthWrite: false });
  let markers = null, placing = false;
  function setPlacing(on) {
    placing = on;
    if (markers) { scene.remove(markers); markers.dispose(); markers = null; }
    if (!on) return;
    const free = [...cells].filter(([k]) => !placed.has(k));
    markers = new T.InstancedMesh(cellGeo, cellMat, Math.max(1, free.length));
    markers.count = free.length;
    const m = new T.Matrix4();
    free.forEach(([, c], i) => markers.setMatrixAt(i, m.makeTranslation(c.x, 0.03, c.z)));
    scene.add(markers);
  }
  const selRing = new T.Mesh(new T.TorusGeometry(0.5, 0.045, 8, 28), new T.MeshBasicMaterial({ color: '#ffc83d' }));
  selRing.rotation.x = Math.PI / 2;
  selRing.visible = false;
  scene.add(selRing);
  function select(key) {
    const c = key && cells.get(key);
    selRing.visible = !!c;
    if (c) selRing.position.set(c.x, 0.06, c.z);
  }

  // ===== מגע =====
  function tap() {
    if (!placing) {
      if (pet && stage.pick([pet.mesh])) { pet.hop(); onPet(); return; }
      const meshes = [...placed.values()].flatMap(p => (p.blades ? [p.mesh, p.blades] : [p.mesh]));
      const first = stage.pick(meshes);
      if (first) {
        const key = first.userData.cell;
        placed.get(key).hop = performance.now();
        onItem(key);
        return;
      }
    }
    const hit = stage.groundPoint();
    if (!hit) return;
    if (placing) {
      let best = null, bd = 0.62;
      for (const [k, c] of cells) {
        const d = Math.hypot(c.x - hit.x, c.z - hit.z);
        if (d < bd && !placed.has(k)) { best = k; bd = d; }
      }
      if (best) { onCell(best); return; }
    }
    const isle = isles.find(s => Math.hypot(s.x - hit.x, s.z - hit.z) < s.r + 0.4);
    if (!isle) { onEmpty(); return; }
    if (!isle.open) onLocked(isle.n);
    else { focus(isle); onEmpty(); }
  }

  // ===== חיית המחמד — מטיילת בין התאים הפנויים באי הראשי =====
  let pet = null;
  function setPet(info) {
    pet?.remove();
    const spots = () => [...cells].filter(([k]) => k.startsWith('m:') && !placed.has(k)).map(([, c]) => c);
    pet = info ? createPet(stage, { ...info, spots, home: { x: 0, z: 2 } }) : null;
  }
  setPet(petInfo);

  function onFrame(now, t, dt) {
    pet?.tick(now, t, dt);
    train?.tick(dt);
    fogs.forEach((f, i) => { f.position.y = 0.55 + Math.sin(t * 0.8 + i) * 0.08; });
    cellMat.opacity = 0.5 + Math.sin(t * 4) * 0.18;
    for (const p of placed.values()) {
      let s = 1;
      if (p.born) {
        const k = (now - p.born) / 450;
        if (k >= 1) p.born = 0;
        else s = Math.max(0.01, 1 - Math.pow(1 - k, 3) + Math.sin(k * Math.PI) * 0.22);
      }
      p.group.scale.setScalar(s);
      let y = 0;
      if (p.hop) {
        const k = (now - p.hop) / 420;
        if (k >= 1) p.hop = 0;
        else y = Math.sin(k * Math.PI) * 0.35;
      } else if (ANIMALS.has(p.id)) {
        const cyc = (t + p.phase) % 5; // קפיצונת קטנה כל כמה שניות
        if (cyc < 0.8) y = Math.abs(Math.sin(cyc / 0.4 * Math.PI)) * 0.14;
      } else if (p.id === 'balloon') y = 0.18 + Math.sin(t * 1.1 + p.phase) * 0.14;
      p.group.position.y = y;
      if (p.blades) p.blades.rotation.z = -t * 1.4;
    }
  }

  return {
    setItem, removeItem, rotateItem, setPlacing, select, setPet, hopPet: () => pet?.hop(),
    zoom: stage.zoom, focusWorld: n => focus(isles.find(i => i.n === n)),
    hasFree: () => placed.size < cells.size, cellKeys: () => [...cells.keys()],
    cellScreen: key => stage.toScreen(cells.get(key).x, 0, cells.get(key).z),
    petScreen: () => { const p = pet.mesh.position; return stage.toScreen(p.x, 0.3, p.z); },
    cam, dispose: stage.dispose, info: stage.info,
  };
}
