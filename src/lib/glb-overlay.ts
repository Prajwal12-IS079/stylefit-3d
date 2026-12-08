// Renders a 3D garment (GLB or built-in sample tee) over the camera, posed by MediaPipe landmarks.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

type LP = { x: number; y: number; z: number; visibility?: number };

export type Garment3D = {
  update: (lm: LP[] | null, w: number, h: number) => boolean;
  dispose: () => void;
};

function normalise(obj: THREE.Object3D): THREE.Group {
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  obj.position.sub(center);
  const g = new THREE.Group();
  g.add(obj);
  g.scale.setScalar(1 / (size.x || 1)); // width = 1 unit
  const wrap = new THREE.Group();
  wrap.add(g);
  return wrap;
}

export function sampleTee(color = "#b5443a"): THREE.Object3D {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.85 });
  const tee = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.33, 1.1, 32, 1, true), mat);
  body.scale.z = 0.55;
  mat.side = THREE.DoubleSide;
  tee.add(body);
  for (const s of [-1, 1]) {
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.42, 20, 1, true), mat);
    sleeve.position.set(s * 0.44, 0.38, 0);
    sleeve.rotation.z = s * 1.0;
    tee.add(sleeve);
  }
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 8, 24), mat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.55;
  collar.scale.y = 0.55;
  tee.add(collar);
  return tee;
}

export async function loadGlb(file: File): Promise<THREE.Object3D> {
  const url = URL.createObjectURL(file);
  try {
    const gltf = await new GLTFLoader().loadAsync(url);
    return gltf.scene;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function createGarment3D(canvas: HTMLCanvasElement, model: THREE.Object3D): Garment3D {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.add(new THREE.AmbientLight(0xffffff, 1.2));
  const dir = new THREE.DirectionalLight(0xffffff, 1.6);
  dir.position.set(0.3, 1, 2);
  scene.add(dir);
  const cam = new THREE.OrthographicCamera(0, 1, 0, -1, -5000, 5000);
  cam.position.z = 1000;
  const root = normalise(model);
  scene.add(root);
  let sw = 0, sh = 0;

  return {
    update(lm, w, h) {
      if (w !== sw || h !== sh) {
        sw = w; sh = h;
        renderer.setSize(w, h, false);
        cam.right = w; cam.bottom = -h; cam.updateProjectionMatrix();
      }
      const ls = lm?.[11], rs = lm?.[12], lh = lm?.[23], rh = lm?.[24];
      const ok = !!ls && !!rs && (ls.visibility ?? 1) > 0.5 && (rs.visibility ?? 1) > 0.5;
      root.visible = ok;
      if (ok && ls && rs) {
        const dx = ls.x - rs.x, dy = ls.y - rs.y;
        const shoulder = Math.hypot(dx, dy, ls.z - rs.z);
        const hipsOk = !!lh && !!rh && (lh.visibility ?? 1) > 0.5 && (rh.visibility ?? 1) > 0.5;
        const sy = (ls.y + rs.y) / 2, sx = (ls.x + rs.x) / 2;
        const hy = hipsOk && lh && rh ? (lh.y + rh.y) / 2 : sy + shoulder * 1.3;
        const hx = hipsOk && lh && rh ? (lh.x + rh.x) / 2 : sx;
        root.position.set((sx + hx) / 2, -((sy + hy) / 2 + shoulder * 0.05), 0);
        root.scale.setScalar(shoulder * 1.55);
        root.rotation.set(0, Math.atan2(ls.z - rs.z, dx), -Math.atan2(dy, dx));
      }
      renderer.render(scene, cam);
      return ok;
    },
    dispose() {
      scene.clear();
      renderer.dispose();
    },
  };
}
