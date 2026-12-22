// רק החלקים של three.js שהאי משתמש בהם. בנייה מחדש (דורש npm i three esbuild בתיקייה זמנית):
//   npx esbuild tools/three-entry.js --bundle --minify --format=esm --legal-comments=eof --outfile=js/vendor/three.js
export {
  Scene, PerspectiveCamera, WebGLRenderer, Group, Mesh, InstancedMesh, Sprite,
  BufferGeometry, BufferAttribute, BoxGeometry, CylinderGeometry, ConeGeometry, SphereGeometry,
  IcosahedronGeometry, OctahedronGeometry, TorusGeometry, CircleGeometry, PlaneGeometry,
  MeshLambertMaterial, MeshBasicMaterial, SpriteMaterial, CanvasTexture, SRGBColorSpace,
  DirectionalLight, HemisphereLight, Raycaster, Vector2, Vector3, Plane, Matrix4, Euler, Quaternion, Color,
} from 'three';
