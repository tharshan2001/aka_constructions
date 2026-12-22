/**
 * The site's 3D building model, shown on its own (no ground, fence or crane) and driven by a 0..1 progress
 * value. It is loaded on demand with a dynamic import so three.js never ships in the main bundle.
 *
 * Build order: raft and pile caps, steel columns, concrete core, six floor slabs, glazed facade with orange
 * fins, then the roof crown and rooftop plant.
 */
import {
  AmbientLight,
  BoxGeometry,
  Color,
  DirectionalLight,
  Group,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
  type BufferGeometry,
  type Material,
} from "three";

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export type BuildModel = {
  /** The element to put in the page. */
  dom: HTMLCanvasElement;
  resize: (width: number, height: number) => void;
  /** Pixels at the top and bottom of the frame that are covered by the header, readout and text. */
  setInsets: (top: number, bottom: number) => void;
  render: (progress: number) => void;
  dispose: () => void;
};

/** Returns null when WebGL is not available, so the caller can keep its 2D drawing. */
export function createBuildModel(
  width: number,
  height: number,
  accentRgb: string,
): BuildModel | null {
  const probe = document.createElement("canvas");
  if (!(probe.getContext("webgl2") || probe.getContext("webgl"))) return null;

  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0); // transparent: the section's own background shows through

  const accent = new Color(`rgb(${accentRgb})`);
  const scene = new Scene();
  const camera = new PerspectiveCamera(40, width / height, 0.1, 200);

  scene.add(new AmbientLight(0xdbeafe, 0.9));
  const key = new DirectionalLight(0xfff7ed, 2.2);
  key.position.set(18, 30, 18);
  scene.add(key);
  const rim = new DirectionalLight(accent, 1.2);
  rim.position.set(-22, 12, -16);
  scene.add(rim);

  const geometries: BufferGeometry[] = [];
  const materials: Material[] = [];
  const box = (w: number, h: number, d: number, material: Material) => {
    const g = new BoxGeometry(w, h, d);
    geometries.push(g);
    return new Mesh(g, material);
  };
  const mat = (color: number | Color, extra: Record<string, unknown> = {}) => {
    const m = new MeshStandardMaterial({ color, roughness: 0.6, ...extra });
    materials.push(m);
    return m;
  };

  const building = new Group();
  scene.add(building);

  // Raft slab the structure sits on
  const raft = box(11.2, 0.4, 9.2, mat(0x334155, { roughness: 0.9 }));
  raft.position.y = 0.05;
  building.add(raft);

  // Pile caps
  const footings = new Group();
  const footingMat = mat(0x64748b, { roughness: 0.72 });
  for (let x = -4.2; x <= 4.2; x += 2.8) {
    for (let z = -3.2; z <= 3.2; z += 3.2) {
      const pad = box(1.45, 0.65, 1.45, footingMat);
      pad.position.set(x, 0.5, z);
      footings.add(pad);
    }
  }
  building.add(footings);

  // Steel columns
  const columns = new Group();
  const columnMat = mat(accent, { metalness: 0.45, roughness: 0.35 });
  for (let x = -4.2; x <= 4.2; x += 2.8) {
    for (let z = -3.2; z <= 3.2; z += 3.2) {
      const col = box(0.42, 13, 0.42, columnMat);
      col.position.set(x, 6.8, z);
      columns.add(col);
    }
  }
  building.add(columns);

  // Concrete core
  const core = box(3.4, 14, 3.4, mat(0x475569, { roughness: 0.78 }));
  building.add(core);

  // Six floor slabs
  const slabs = new Group();
  const slabMat = mat(0x94a3b8, { roughness: 0.62 });
  for (let i = 0; i < 6; i++) {
    const slab = box(10, 0.42, 8, slabMat);
    slab.position.y = 2 + i * 2.15;
    slabs.add(slab);
  }
  building.add(slabs);

  // Glazed curtain wall and signature fins
  const facade = new Group();
  const glass = box(
    9.8,
    12.6,
    7.8,
    mat(0x38bdf8, {
      transparent: true,
      opacity: 0.4,
      roughness: 0.14,
      metalness: 0.68,
      depthWrite: false,
    }),
  );
  glass.position.y = 7.2;
  facade.add(glass);
  const finMat = mat(accent, { roughness: 0.38, metalness: 0.25 });
  for (let x = -4.6; x <= 4.6; x += 1.53) {
    const fin = box(0.18, 12.8, 8.08, finMat);
    fin.position.set(x, 7.2, 0);
    facade.add(fin);
  }
  building.add(facade);

  // Roof crown and plant
  const crown = new Group();
  const parapet = box(10.2, 0.9, 8.2, mat(0x1e293b, { roughness: 0.5 }));
  parapet.position.y = 13.75;
  const trim = box(10.35, 0.18, 8.35, finMat);
  trim.position.y = 14.22;
  crown.add(parapet, trim);
  building.add(crown);

  const plant = new Group();
  const plantMat = mat(0xcbd5e1, { roughness: 0.5 });
  const chillerA = box(2.6, 1.4, 2.2, plantMat);
  chillerA.position.set(-2.3, 14.9, -1.1);
  const chillerB = box(2.4, 1.25, 2, plantMat);
  chillerB.position.set(2.4, 14.8, 1);
  plant.add(chillerA, chillerB);
  building.add(plant);

  let insetTop = 0;
  let insetBottom = 0;
  let w = width;
  let h = height;
  renderer.setSize(w, h);

  const resize = (nw: number, nh: number) => {
    w = Math.max(1, nw);
    h = Math.max(1, nh);
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };

  const render = (t: number) => {
    const pRaft = clamp01(t / 0.12);
    const pFoot = clamp01((t - 0.1) / 0.2);
    const pFrame = clamp01((t - 0.3) / 0.22);
    const pCore = clamp01((t - 0.5) / 0.2);
    const pFacade = clamp01((t - 0.64) / 0.16);
    const pCrown = clamp01((t - 0.8) / 0.13);

    raft.scale.set(1, Math.max(0.05, pRaft), 1);
    footings.visible = pFoot > 0.01;
    footings.scale.set(1, Math.max(0.05, pFoot), 1);
    columns.visible = pFrame > 0.01;
    columns.scale.set(1, Math.max(0.02, pFrame), 1);
    columns.position.y = 0.3 * (1 - Math.max(0.02, pFrame)); // keeps the feet on the pile caps while growing
    core.visible = pCore > 0.01;
    core.scale.set(1, Math.max(0.02, pCore), 1);
    core.position.y = 0.2 + 7 * Math.max(0.02, pCore);
    slabs.children.forEach((slab, i) => {
      const local = clamp01((t - (0.52 + i * 0.03)) / 0.06);
      slab.visible = local > 0.01;
      slab.scale.set(local, 1, local);
    });
    facade.visible = pFacade > 0.01;
    facade.scale.set(1, Math.max(0.02, pFacade), 1);
    crown.visible = pCrown > 0.01;
    crown.scale.set(1, Math.max(0.05, pCrown), 1);
    plant.visible = pCrown > 0.05;
    plant.scale.setScalar(Math.max(0.05, pCrown));

    // The camera slowly orbits as the page scrolls.
    const portrait = h > w;
    const yaw = 0.2 + t * 1.15;
    const pitch = 0.34 - Math.sin(t * Math.PI) * 0.06;
    // On a tall screen, fit the tower into the free band between the readout and the headline.
    const band = Math.max(160, h - insetTop - insetBottom);
    const radius = portrait
      ? Math.min(140, Math.max(40, (23.3 * h * 1.05) / band))
      : 52;
    camera.position.set(
      Math.cos(yaw) * Math.cos(pitch) * radius,
      Math.sin(pitch) * radius + 4.2,
      Math.sin(yaw) * Math.cos(pitch) * radius,
    );
    camera.lookAt(0, 7.4, 0);
    // Keep the model clear of the headline: right of centre on wide screens, above it on a phone.
    if (portrait)
      camera.setViewOffset(w, h, 0, h / 2 - (insetTop + band / 2), w, h);
    else camera.setViewOffset(w, h, -w * 0.2, 0, w, h);
    renderer.render(scene, camera);
  };

  resize(width, height);

  return {
    dom: renderer.domElement,
    resize,
    setInsets: (top: number, bottom: number) => {
      insetTop = top;
      insetBottom = bottom;
    },
    render,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
