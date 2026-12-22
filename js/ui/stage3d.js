// במה תלת־ממדית משותפת לאי האישי ולפארק: ים, שמש, עננים, מצלמה, מגע ולולאת ציור
import * as T from '../vendor/three.js';
import { bake } from './island-models.js';

const TAP_MOVE = 9; // פיקסלים — מעבר לזה זו גרירה ולא נגיעה
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const cylPart = (r1, r2, h, y, color, n) => [new T.CylinderGeometry(r1, r2, h, n), color, [0, y, 0]];
export const isleGeometry = (r, open) => bake(open ? [
  cylPart(r, r + 0.05, 0.22, -0.11, '#7ccf6b', 26),
  cylPart(r + 0.32, r + 0.45, 0.2, -0.3, '#f3dca4', 26),
  cylPart(r + 0.3, r * 0.6, 0.9, -0.85, '#b58a5e', 14),
] : [
  cylPart(r, r + 0.2, 0.3, -0.27, '#9fb6cc', 14),
  cylPart(r + 0.2, r * 0.6, 0.8, -0.8, '#7f97b0', 12),
]);

export const fogGeometry = () => bake([[new T.IcosahedronGeometry(0.75, 1), '#fff', [-0.6, 0, 0.2]], [new T.IcosahedronGeometry(0.95, 1), '#fff', [0.25, 0.1, -0.1]], [new T.IcosahedronGeometry(0.6, 1), '#fff', [0.95, -0.05, 0.3]]]);

// onTap() נקרא אחרי נגיעה קצרה; pick/groundPoint עונים לפי נקודת הנגיעה האחרונה
export function createStage(container, { onTap, onFrame, shadowR, dist }) {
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
  Object.assign(sun.shadow.camera, { left: -shadowR, right: shadowR, top: shadowR, bottom: -shadowR, near: 1, far: 45 });
  sun.shadow.normalBias = 0.04;
  scene.add(sun);

  const solid = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const addMesh = (geo, { cast = true, receive = true, parent = scene } = {}) => {
    const m = new T.Mesh(geo, solid);
    m.castShadow = cast; m.receiveShadow = receive;
    parent.add(m);
    return m;
  };

  // ===== ים, קצף ועננים =====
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
  const cloudGeo = fogGeometry();
  const cloudMat = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 });
  const clouds = [[-9, 8, -13], [8, 9.5, -16], [15, 8.5, 3], [-15, 9, 5]].map(([x, y, z]) => {
    const c = new T.Mesh(cloudGeo, cloudMat);
    c.position.set(x, y, z);
    c.scale.set(1.7, 0.9, 1.1);
    scene.add(c);
    return c;
  });

  // ===== מצלמה =====
  const cam = { yaw: 0, pitch: 0.6, dist, tx: 0, tz: 0, gx: 0, gz: 0, idle: true };
  function placeCamera() {
    const fit = Math.max(1, 0.95 / camera.aspect); // מסך צר — מתרחקים כדי שהאי ייכנס לרוחב
    const d = cam.dist * fit;
    camera.position.set(cam.tx + Math.sin(cam.yaw) * Math.cos(cam.pitch) * d, Math.sin(cam.pitch) * d, cam.tz + Math.cos(cam.yaw) * Math.cos(cam.pitch) * d);
    camera.lookAt(cam.tx, 0.2, cam.tz);
  }
  const zoom = f => { cam.dist = clamp(cam.dist * f, 6, 34); cam.idle = false; };
  const focus = at => { cam.gx = at.x; cam.gz = at.z; };

  // ===== מגע =====
  const ray = new T.Raycaster(), ndc = new T.Vector2(), hit = new T.Vector3();
  const ground = new T.Plane(new T.Vector3(0, 1, 0), 0);
  const pointers = new Map();
  let moved = 0, pinch = 0, multi = false;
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
    if (cancelled || pointers.size || multi || moved > TAP_MOVE) return;
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    cam.idle = false;
    onTap();
  };
  canvas.addEventListener('pointerup', e => release(e, false));
  canvas.addEventListener('pointercancel', e => release(e, true));
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.1 : 0.9); }, { passive: false });
  const pick = objects => ray.intersectObjects(objects, true)[0]?.object || null;
  const groundPoint = () => ray.ray.intersectPlane(ground, hit);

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

  let shadowUntil = performance.now() + 700;
  const dirtyShadows = () => { shadowUntil = performance.now() + 700; };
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
    clouds.forEach((c, i) => { c.position.x += dt * (0.25 + i * 0.05); if (c.position.x > 24) c.position.x = -24; });
    onFrame(now, t, dt);
    if (now < shadowUntil) renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);

  function dispose() {
    if (dead) return;
    dead = true;
    cancelAnimationFrame(raf);
    ro.disconnect();
    scene.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
    renderer.dispose();
    renderer.forceContextLoss(); // באנדרואיד יש מכסה קטנה של הקשרי WebGL
  }

  // מיקום נקודה על המסך (לבדיקות אוטומטיות)
  function toScreen(x, y, z) {
    const r = canvas.getBoundingClientRect();
    placeCamera(); camera.updateMatrixWorld();
    const v = new T.Vector3(x, y, z).project(camera);
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
  }

  return { scene, solid, addMesh, addFoam, dirtyShadows, cam, zoom, focus, pick, groundPoint, toScreen, dispose, info: renderer.info };
}
