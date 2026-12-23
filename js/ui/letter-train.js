// רכבת האותיות באי: מסילה סביב האי הראשי, קטר, וקרון לכל אות שהושלמה
import * as T from '../vendor/three.js';
import { bake, engineParts } from './island-models.js';

const R = 4.3, GAP = 0.72; // רדיוס המסילה, ומרחק בין קרונות

export function createLetterTrain(stage, letters) {
  const { scene, addMesh } = stage;
  // רצועת חצץ, אדנים ופסים
  const parts = [[new T.CylinderGeometry(4.62, 4.72, 0.3, 48), '#d8c49a', [0, -0.18, 0]]];
  for (let i = 0; i < 64; i++) { const a = i * Math.PI / 32; parts.push([new T.BoxGeometry(0.44, 0.03, 0.1), '#a8703c', [Math.cos(a) * R, -0.02, Math.sin(a) * R], [0, -a, 0]]); }
  for (const d of [-0.13, 0.13]) parts.push([new T.TorusGeometry(R + d, 0.022, 4, 72), '#8b8598', [0, 0.01, 0], [Math.PI / 2, 0, 0]]);
  addMesh(bake(parts), { cast: false });

  const label = l => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = l.color; g.font = '900 104px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(l.c, 64, 70);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return new T.MeshBasicMaterial({ map: t });
  };
  const wheels = [-0.18, 0.18].flatMap(x => [-0.17, 0.17].map(z => [new T.CylinderGeometry(0.085, 0.085, 0.04, 10), '#3a2a5d', [x, 0.09, z], [Math.PI / 2, 0, 0]]));

  // כל קרון פונה +x בכיוון הנסיעה, והצד החיצוני הוא +z
  const cars = [null, ...letters].map(l => {
    const group = new T.Group();
    if (!l) addMesh(bake(engineParts()), { parent: group, cast: false });
    else {
      addMesh(bake([[new T.BoxGeometry(0.58, 0.44, 0.32), l.color, [0, 0.36, 0]], [new T.BoxGeometry(0.2, 0.04, 0.06), '#8b8598', [0.36, 0.16, 0]], ...wheels]), { parent: group, cast: false });
      const mat = label(l), geo = new T.PlaneGeometry(0.4, 0.4);
      for (const side of [1, -1]) {
        const p = new T.Mesh(geo, mat);
        p.position.set(0, 0.37, side * 0.165);
        if (side < 0) p.rotation.y = Math.PI;
        group.add(p);
      }
    }
    scene.add(group);
    return group;
  });

  let head = Math.PI / 2 - 0.2;
  function tick(dt) {
    head -= dt * 0.09; // מלפנים נוסעים ימינה, כך שהאותיות נקראות מימין לשמאל
    cars.forEach((g, i) => {
      const a = head + i * GAP / R;
      g.position.set(Math.cos(a) * R, 0, Math.sin(a) * R);
      g.rotation.y = Math.PI / 2 - a;
    });
  }
  tick(0);
  return { tick };
}
