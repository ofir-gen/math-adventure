// התצוגה התלת־ממדית של האי: סצנה, מצלמה, מגע ואנימציות. לא יודעת כלום על כוכבים או אבני בנייה
import * as T from '../vendor/three.js';
import { bake, itemGeometry, landmarkGeometry, bladesGeometry, ANIMALS } from './island-models.js';

const RING_R = 9.7;          // מרחק האיונים מהמרכז
const MAIN_CELLS_R = 3.45;   // רדיוס התאים באי הראשי
const TAP_MOVE = 9;          // פיקסלים — מעבר לזה זו גרירה ולא נגיעה

const cylPart = (r1, r2, h, y, color, n) => [new T.CylinderGeometry(r1, r2, h, n), color, [0, y, 0]];
const isleGeometry = (r, open) => bake(open ? [
  cylPart(r, r + 0.05, 0.22, -0.11, '#7ccf6b', 26),
  cylPart(r + 0.32, r + 0.45, 0.2, -0.3, '#f3dca4', 26),
  cylPart(r + 0.3, r * 0.6, 0.9, -0.85, '#b58a5e', 14),
] : [
  cylPart(r, r + 0.2, 0.3, -0.27, '#9fb6cc', 14),
  cylPart(r + 0.2, r * 0.6, 0.8, -0.8, '#7f97b0', 12),
]);

// zones: [{ n, landmark, icon, open }] לפי סדר העולמות
export function createIslandView(container, { zones, items, onCell, onItem, onLocked, onEmpty }) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false; // הצללים מתעדכנים רק כשמשהו נבנה או זז
  const canvas = renderer.domElement;
  canvas.className = 'island-canvas';
  container.appendChild(canvas);

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(42, 1, 0.5, 120);
  scene.add(new T.HemisphereLight('#ffffff', '#9fd08a', 2.1));
  const sun = new T.DirectionalLight('#fff2d0', 2.3);
  sun.position.set(9, 16, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -13.5, right: 13.5, top: 13.5, bottom: -13.5, near: 1, far: 45 });
  sun.shadow.normalBias = 0.04;
  scene.add(sun);

  const solid = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const addMesh = (geo, { cast = true, receive = true, parent = scene } = {}) => {
    const m = new T.Mesh(geo, solid);
    m.castShadow = cast; m.receiveShadow = receive;
    parent.add(m);
    return m;
  };

  // ===== ים =====
  const water = new T.Mesh(new T.CircleGeometry(70, 48), new T.MeshLambertMaterial({ color: '#46b3e6' }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.46;
  scene.add(water);
  const foamMat = new T.MeshBasicMaterial({ color: '#e4f7ff', transparent: true, opacity: 0.55 });
  const foams = [];
  const addFoam = (x, z, r) => {
    const f = new T.Mesh(new T.CircleGeometry(r, 32), foamMat);
    f.rotation.x = -Math.PI / 2;
    f.position.set(x, -0.44, z);
    scene.add(f); foams.push(f);
  };

  // ===== איים ותאי בנייה =====
  const cells = new Map();  // key -> { x, z, isle }
  const isles = [{ n: 0, x: 0, z: 0, r: 4.05, open: true }];
  addMesh(isleGeometry(4.05, true), { cast: false });
  addFoam(0, 0, 4.85);
  for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) {
    if (Math.hypot(x, z) <= MAIN_CELLS_R) cells.set(`m:${x},${z}`, { x, z, isle: isles[0] });
  }

  const textures = [];
  const labelSprite = icon => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '78px sans-serif'; g.globalAlpha = 0.9; g.fillText(icon, 64, 58);
    g.font = '46px sans-serif'; g.globalAlpha = 1; g.fillText('🔒', 92, 98);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    textures.push(t);
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthWrite: false, depthTest: false }));
    s.scale.set(1.7, 1.7, 1);
    return s;
  };

  const fogGeo = bake([[new T.IcosahedronGeometry(0.75, 1), '#fff', [-0.6, 0, 0.2]], [new T.IcosahedronGeometry(0.95, 1), '#fff', [0.25, 0.1, -0.1]], [new T.IcosahedronGeometry(0.6, 1), '#fff', [0.95, -0.05, 0.3]]]);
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

  // עננים
  const clouds = [[-9, 8, -13], [8, 9.5, -16], [15, 8.5, 3], [-15, 9, 5]].map(([x, y, z]) => {
    const c = new T.Mesh(fogGeo, new T.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 }));
    c.position.set(x, y, z);
    c.scale.set(1.7, 0.9, 1.1);
    scene.add(c);
    return c;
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
  let shadowUntil = 0;
  const dirtyShadows = () => { shadowUntil = performance.now() + 700; };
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

  // ===== מצלמה =====
  const cam = { yaw: 0, pitch: 0.6, dist: 20, tx: 0, tz: 0, gx: 0, gz: 0, idle: true };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function placeCamera() {
    const fit = Math.max(1, 0.95 / camera.aspect); // מסך צר — מתרחקים כדי שהאי ייכנס לרוחב
    const d = cam.dist * fit;
    camera.position.set(cam.tx + Math.sin(cam.yaw) * Math.cos(cam.pitch) * d, Math.sin(cam.pitch) * d, cam.tz + Math.cos(cam.yaw) * Math.cos(cam.pitch) * d);
    camera.lookAt(cam.tx, 0.2, cam.tz);
  }
  const zoom = f => { cam.dist = clamp(cam.dist * f, 6, 34); cam.idle = false; };
  const focus = isle => { cam.gx = isle.x; cam.gz = isle.z; };

  // ===== מגע =====
  const ray = new T.Raycaster(), ndc = new T.Vector2(), hit = new T.Vector3();
  const ground = new T.Plane(new T.Vector3(0, 1, 0), 0);
  const pointers = new Map();
  let moved = 0, pinch = 0, multi = false;
  const aim = e => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
  };
  const pinchDist = () => { const [a, b] = [...pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  canvas.addEventListener('pointerdown', e => {
    try { canvas.setPointerCapture(e.pointerId); } catch { /* מצביע שכבר שוחרר */ }
    if (!pointers.size) { moved = 0; multi = false; }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) { multi = true; pinch = pinchDist(); }
  });
  canvas.addEventListener('pointermove', e => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    if (pointers.size === 2) {
      const d = pinchDist();
      if (pinch > 0 && d > 0) zoom(pinch / d);
      pinch = d;
    } else if (pointers.size === 1 && moved > TAP_MOVE) {
      cam.idle = false;
      cam.yaw -= dx * 0.008;
      cam.pitch = clamp(cam.pitch + dy * 0.006, 0.28, 1.35);
    }
  });
  const release = (e, cancelled) => {
    if (!pointers.delete(e.pointerId)) return;
    if (!cancelled && !pointers.size && !multi && moved <= TAP_MOVE) tap(e);
  };
  canvas.addEventListener('pointerup', e => release(e, false));
  canvas.addEventListener('pointercancel', e => release(e, true));
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.1 : 0.9); }, { passive: false });

  function tap(e) {
    aim(e);
    cam.idle = false;
    if (!placing) {
      const meshes = [...placed.values()].flatMap(p => (p.blades ? [p.mesh, p.blades] : [p.mesh]));
      const first = ray.intersectObjects(meshes, false)[0];
      if (first) {
        const key = first.object.userData.cell;
        placed.get(key).hop = performance.now();
        onItem(key);
        return;
      }
    }
    if (!ray.ray.intersectPlane(ground, hit)) return;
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

  // ===== לולאת ציור — כ-30 פריימים בשנייה, ומתנקה לבד כשיוצאים מהמסך =====
  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  let last = 0, raf = 0, dead = false;
  function frame(now) {
    if (dead) return;
    if (!canvas.isConnected) { dispose(); return; }
    raf = requestAnimationFrame(frame);
    if (now - last < 30) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const t = now / 1000;
    if (cam.idle) cam.yaw += dt * 0.08;
    cam.tx += (cam.gx - cam.tx) * Math.min(1, dt * 5);
    cam.tz += (cam.gz - cam.tz) * Math.min(1, dt * 5);
    placeCamera();
    foams.forEach((f, i) => { const s = 1 + Math.sin(t * 1.3 + i) * 0.018; f.scale.set(s, s, 1); });
    fogs.forEach((f, i) => { f.position.y = 0.55 + Math.sin(t * 0.8 + i) * 0.08; });
    clouds.forEach((c, i) => { c.position.x += dt * (0.25 + i * 0.05); if (c.position.x > 24) c.position.x = -24; });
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
    if (now < shadowUntil || shadowUntil === 0) { renderer.shadowMap.needsUpdate = true; if (!shadowUntil) shadowUntil = 1; }
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);

  function dispose() {
    if (dead) return;
    dead = true;
    cancelAnimationFrame(raf);
    ro.disconnect();
    scene.traverse(o => { o.geometry?.dispose(); if (o.material) o.material.dispose(); });
    textures.forEach(t => t.dispose());
    renderer.dispose();
    renderer.forceContextLoss(); // באנדרואיד יש מכסה קטנה של הקשרי WebGL
  }

  // מיקום תא על המסך (לבדיקות אוטומטיות)
  function cellScreen(key) {
    const c = cells.get(key), r = canvas.getBoundingClientRect();
    placeCamera(); camera.updateMatrixWorld();
    const v = new T.Vector3(c.x, 0, c.z).project(camera);
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
  }

  return { setItem, removeItem, rotateItem, setPlacing, select, zoom, focusWorld: n => focus(isles.find(i => i.n === n)), hasFree: () => placed.size < cells.size, cellKeys: () => [...cells.keys()], cellScreen, cam, dispose, info: renderer.info };
}
