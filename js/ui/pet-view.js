// חיית המחמד על הבמה: ביצה שמתנדנדת, או חיה שמטיילת בין נקודות פנויות
import * as T from '../vendor/three.js';
import { petGeometry } from './island-models.js';

const SIZE = [1.05, 0.85, 1.05, 1.25, 1.45]; // לפי שלב הגדילה

// spots() מחזירה את הנקודות הפנויות כרגע: [{ x, z }]
export function createPet(stage, { kind, level, spots, home, seed = Math.random() * 9 }) {
  const mesh = stage.addMesh(petGeometry(kind, level), { cast: false });
  mesh.scale.setScalar(SIZE[level]);
  // צל עגול פשוט — החיה זזה, והצללים של הבמה סטטיים
  const shade = new T.Mesh(new T.CircleGeometry(0.24, 16), new T.MeshBasicMaterial({ color: '#1f4a1c', transparent: true, opacity: 0.28, depthWrite: false }));
  shade.rotation.x = -Math.PI / 2;
  shade.scale.setScalar(SIZE[level]);
  stage.scene.add(shade);

  const near = (from, list) => list.reduce((b, s) => (!b || Math.hypot(s.x - from.x, s.z - from.z) < Math.hypot(b.x - from.x, b.z - from.z) ? s : b), null);
  const isAt = (s, p) => Math.hypot(s.x - p.x, s.z - p.z) < 0.2;
  let at = near(home, spots()) || home, to = null, rest = 1.5, hopAt = 0;
  mesh.position.set(at.x, 0, at.z);

  function tick(now, t, dt) {
    let y = 0;
    const free = spots();
    if (!to) {
      // בנו לה על הראש? זזה למקום הפנוי הקרוב
      if (free.length && !free.some(s => isAt(s, at))) to = near(at, free);
      else if (level > 0 && (rest -= dt) <= 0) {
        const next = free.filter(s => !isAt(s, at) && Math.hypot(s.x - at.x, s.z - at.z) < 1.25);
        to = next[Math.floor(Math.random() * next.length)] || null;
        rest = 1.5 + Math.random() * 3.5;
      }
    }
    if (to) {
      const dx = to.x - mesh.position.x, dz = to.z - mesh.position.z, d = Math.hypot(dx, dz), step = dt * 0.75;
      if (d <= step) { mesh.position.x = to.x; mesh.position.z = to.z; at = to; to = null; } else {
        mesh.position.x += dx / d * step;
        mesh.position.z += dz / d * step;
        let turn = Math.atan2(dx, dz) - mesh.rotation.y;
        turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        mesh.rotation.y += turn * Math.min(1, dt * 7);
        y = Math.abs(Math.sin(t * 8)) * 0.07;
      }
    }
    if (hopAt) {
      const k = (now - hopAt) / 900;
      if (k >= 1) hopAt = 0; else y = Math.abs(Math.sin(k * Math.PI * 2)) * 0.45 * (1 - k * 0.5);
    }
    if (level === 0) {
      const c = (t + seed) % 4; // נדנוד קטן כל כמה שניות — משהו זז שם בפנים
      mesh.rotation.z = c < 0.9 || hopAt ? Math.sin(t * 22) * 0.12 : 0;
      y *= 0.4;
    } else mesh.scale.y = SIZE[level] * (1 + Math.sin(t * 2.6 + seed) * 0.018);
    mesh.position.y = y;
    shade.position.set(mesh.position.x, 0.025, mesh.position.z);
  }

  return { mesh, tick, hop: () => { hopAt = performance.now(); }, remove: () => stage.scene.remove(mesh, shade) };
}
