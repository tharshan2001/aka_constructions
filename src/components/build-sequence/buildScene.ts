import type * as ThreeTypes from "three";

export type CameraPreset = "iso" | "front" | "top" | "street";

export type BuildSceneApi = {
  update: (progress: number, now: number, autoOrbit: boolean) => void;
  resize: () => void;
  setWireframe: (enabled: boolean) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  dispose: () => void;
};

const CAMERA_PRESETS: Record<CameraPreset, { yaw: number; pitch: number; radius: number }> = {
  iso: { yaw: 0.72, pitch: 0.4, radius: 27 },
  front: { yaw: 0, pitch: 0.16, radius: 26 },
  top: { yaw: 0.55, pitch: 1.28, radius: 29 },
  street: { yaw: 0.62, pitch: 0.1, radius: 21 },
};

export function supportsWebGL() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      canvas.getContext("webgl") || canvas.getContext("experimental-webgl"),
    );
  } catch {
    return false;
  }
}

export function createBuildScene(
  host: HTMLDivElement,
  threeModule: typeof import("three"),
): BuildSceneApi {
  const THREE = threeModule;
  const managedMaterials: ThreeTypes.Material[] = [];

  const trackMat = <T extends ThreeTypes.Material>(material: T): T => {
    managedMaterials.push(material);
    return material;
  };

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070c17);
  scene.fog = new THREE.FogExp2(0x070c17, 0.018);

  const width = host.clientWidth || 800;
  const height = host.clientHeight || 440;
  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 160);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  host.replaceChildren(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xdbeafe, 0.72));
  const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.3);
  keyLight.position.set(18, 30, 18);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0xf58220, 0.55);
  rimLight.position.set(-22, 12, -16);
  scene.add(rimLight);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.95 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.06;
  scene.add(ground);

  const sitePad = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.12, 13.5),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88 }),
  );
  sitePad.position.y = 0;
  scene.add(sitePad);

  const grid = new THREE.GridHelper(44, 28, 0x243044, 0x131d2f);
  grid.position.y = 0.02;
  scene.add(grid);

  const fenceGroup = new THREE.Group();
  const postMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf58220, roughness: 0.45 }));
  const railGeoX = new THREE.BoxGeometry(15.6, 0.08, 0.08);
  const railGeoZ = new THREE.BoxGeometry(0.08, 0.08, 13.1);
  [6.55, -6.55].forEach((z) => {
    const rail = new THREE.Mesh(railGeoX, postMat);
    rail.position.set(0, 0.58, z);
    fenceGroup.add(rail);
  });
  [7.8, -7.8].forEach((x) => {
    const rail = new THREE.Mesh(railGeoZ, postMat);
    rail.position.set(x, 0.58, 0);
    fenceGroup.add(rail);
  });
  for (let x = -7.8; x <= 7.8; x += 2.6) {
    [6.55, -6.55].forEach((z) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.65, 0.1), postMat);
      post.position.set(x, 0.32, z);
      fenceGroup.add(post);
    });
  }
  scene.add(fenceGroup);

  const buildingGroup = new THREE.Group();
  scene.add(buildingGroup);

  const pitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(11.2, 1, 9.2),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 1 })),
  );
  pitMesh.position.y = -0.35;
  buildingGroup.add(pitMesh);

  const footingsGroup = new THREE.Group();
  const footingMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.72 }));
  for (let x = -4.2; x <= 4.2; x += 2.8) {
    for (let z = -3.2; z <= 3.2; z += 3.2) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.65, 1.45), footingMat);
      pad.position.set(x, 0.35, z);
      footingsGroup.add(pad);
    }
  }
  buildingGroup.add(footingsGroup);

  const columnsGroup = new THREE.Group();
  const colMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf58220,
      metalness: 0.45,
      roughness: 0.35,
    }),
  );
  for (let x = -4.2; x <= 4.2; x += 2.8) {
    for (let z = -3.2; z <= 3.2; z += 3.2) {
      const column = new THREE.Mesh(new THREE.BoxGeometry(0.42, 13, 0.42), colMat);
      column.position.set(x, 6.8, z);
      columnsGroup.add(column);
    }
  }
  buildingGroup.add(columnsGroup);

  const coreMesh = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 14, 3.4),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.78 })),
  );
  coreMesh.position.y = 7.2;
  buildingGroup.add(coreMesh);

  const slabsGroup = new THREE.Group();
  const slabMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.62 }));
  for (let index = 0; index < 6; index += 1) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(10, 0.42, 8), slabMat);
    slab.position.y = 2 + index * 2.15;
    slabsGroup.add(slab);
  }
  buildingGroup.add(slabsGroup);

  const facadeGroup = new THREE.Group();
  const glassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.46,
      roughness: 0.14,
      metalness: 0.68,
    }),
  );
  const glassShell = new THREE.Mesh(new THREE.BoxGeometry(9.8, 12.6, 7.8), glassMat);
  glassShell.position.y = 7.2;
  facadeGroup.add(glassShell);

  const finMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf58220, roughness: 0.38, metalness: 0.25 }),
  );
  for (let x = -4.6; x <= 4.6; x += 1.53) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 12.8, 8.08), finMat);
    fin.position.set(x, 7.2, 0);
    facadeGroup.add(fin);
  }
  buildingGroup.add(facadeGroup);

  const crownGroup = new THREE.Group();
  const crownMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 }));
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.9, 8.2), crownMat);
  parapet.position.y = 13.75;
  const accentTrim = new THREE.Mesh(new THREE.BoxGeometry(10.35, 0.18, 8.35), finMat);
  accentTrim.position.y = 14.22;
  crownGroup.add(parapet, accentTrim);
  buildingGroup.add(crownGroup);

  const mechGroup = new THREE.Group();
  const mechMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.5 }));
  const chillerA = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 2.2), mechMat);
  chillerA.position.set(-2.3, 14.9, -1.1);
  const chillerB = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.25, 2), mechMat);
  chillerB.position.set(2.4, 14.8, 1);
  mechGroup.add(chillerA, chillerB);
  buildingGroup.add(mechGroup);

  const craneGroup = new THREE.Group();
  craneGroup.position.set(6.4, 0, -4.6);
  const craneMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf58220, roughness: 0.4, metalness: 0.3 }),
  );
  const darkSteel = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }));
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.5, 2.1), darkSteel);
  base.position.y = 0.25;
  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.85, 21.5, 0.85), craneMat);
  mast.position.y = 10.9;
  craneGroup.add(base, mast);

  const craneJibGroup = new THREE.Group();
  craneJibGroup.position.y = 21.4;
  const jib = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.65, 0.65), craneMat);
  jib.position.set(-4.6, 0.3, 0);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 1.5), darkSteel);
  counter.position.set(2.3, 0.2, 0);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 6.5, 6), darkSteel);
  cable.position.set(-8.8, -3.1, 0);
  const hook = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.5, 0.65), craneMat);
  hook.position.set(-8.8, -6.4, 0);
  craneJibGroup.add(jib, counter, cable, hook);
  craneGroup.add(craneJibGroup);
  buildingGroup.add(craneGroup);

  let isDragging = false;
  let previous = { x: 0, y: 0 };
  let orbitYaw = CAMERA_PRESETS.iso.yaw;
  let orbitPitch = CAMERA_PRESETS.iso.pitch;
  let orbitRadius = CAMERA_PRESETS.iso.radius;
  let targetYaw = orbitYaw;
  let targetPitch = orbitPitch;
  let targetRadius = orbitRadius;

  const dom = renderer.domElement;
  const onPointerDown = (event: PointerEvent) => {
    isDragging = true;
    previous = { x: event.clientX, y: event.clientY };
  };
  const onPointerUp = () => {
    isDragging = false;
  };
  const onPointerMove = (event: PointerEvent) => {
    if (!isDragging) return;
    const dx = event.clientX - previous.x;
    const dy = event.clientY - previous.y;
    previous = { x: event.clientX, y: event.clientY };
    targetYaw += dx * 0.008;
    targetPitch = Math.max(0.08, Math.min(1.35, targetPitch + dy * 0.006));
  };
  const onWheel = (event: WheelEvent) => {
    event.preventDefault();
    targetRadius = Math.max(14, Math.min(44, targetRadius + event.deltaY * 0.02));
  };

  dom.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointermove", onPointerMove);
  dom.addEventListener("wheel", onWheel, { passive: false });

  const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

  const update = (progress: number, now: number, autoOrbit: boolean) => {
    const pExcav = clamp01(progress / 0.16);
    const pFoot = clamp01((progress - 0.15) / 0.18);
    const pFrame = clamp01((progress - 0.32) / 0.2);
    const pCore = clamp01((progress - 0.5) / 0.2);
    const pFacade = clamp01((progress - 0.68) / 0.18);
    const pCrown = clamp01((progress - 0.85) / 0.15);
    const craneRise =
      progress < 0.18
        ? clamp01(progress / 0.18)
        : progress > 0.9
          ? clamp01(1 - (progress - 0.9) / 0.1)
          : 1;

    pitMesh.visible = progress > 0.01;
    pitMesh.scale.set(1, Math.max(0.05, pExcav), 1);

    footingsGroup.visible = pFoot > 0.01;
    footingsGroup.scale.set(1, Math.max(0.05, pFoot), 1);

    columnsGroup.visible = pFrame > 0.01;
    columnsGroup.scale.set(1, Math.max(0.02, pFrame), 1);
    columnsGroup.position.y = (pFrame - 1) * 6.5;

    coreMesh.visible = pCore > 0.01;
    coreMesh.scale.set(1, Math.max(0.02, pCore), 1);
    coreMesh.position.y = 7.2 * Math.max(0.02, pCore);

    slabsGroup.children.forEach((slab: ThreeTypes.Object3D, index) => {
      const start = 0.52 + index * 0.03;
      const local = clamp01((progress - start) / 0.06);
      slab.visible = local > 0.01;
      slab.scale.set(local, 1, local);
    });

    facadeGroup.visible = pFacade > 0.01;
    facadeGroup.scale.set(1, Math.max(0.02, pFacade), 1);

    crownGroup.visible = pCrown > 0.01;
    crownGroup.scale.set(1, Math.max(0.05, pCrown), 1);

    mechGroup.visible = pCrown > 0.05;
    mechGroup.scale.setScalar(Math.max(0.05, pCrown));

    craneGroup.visible = craneRise > 0.02;
    craneGroup.scale.set(1, Math.max(0.02, craneRise), 1);
    craneJibGroup.rotation.y = Math.sin(now * 0.00055) * 0.45;

    if (autoOrbit && !isDragging) targetYaw += 0.0035;
    orbitYaw += (targetYaw - orbitYaw) * 0.08;
    orbitPitch += (targetPitch - orbitPitch) * 0.08;
    orbitRadius += (targetRadius - orbitRadius) * 0.08;

    camera.position.x = Math.cos(orbitYaw) * Math.cos(orbitPitch) * orbitRadius;
    camera.position.y = Math.sin(orbitPitch) * orbitRadius + 4.2;
    camera.position.z = Math.sin(orbitYaw) * Math.cos(orbitPitch) * orbitRadius;
    camera.lookAt(0, 6.2, 0);

    renderer.render(scene, camera);
  };

  const resize = () => {
    const w = host.clientWidth || 800;
    const h = host.clientHeight || 440;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };

  const setWireframe = (enabled: boolean) => {
    managedMaterials.forEach((material) => {
      const standard = material as ThreeTypes.MeshStandardMaterial;
      standard.wireframe = enabled;
      standard.needsUpdate = true;
    });
  };

  const setCameraPreset = (preset: CameraPreset) => {
    const next = CAMERA_PRESETS[preset];
    targetYaw = next.yaw;
    targetPitch = next.pitch;
    targetRadius = next.radius;
  };

  const dispose = () => {
    dom.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointermove", onPointerMove);
    dom.removeEventListener("wheel", onWheel);
    scene.traverse((object) => {
      const mesh = object as ThreeTypes.Mesh;
      mesh.geometry?.dispose?.();
      const material = mesh.material;
      if (Array.isArray(material)) material.forEach((item) => item.dispose());
      else material?.dispose?.();
    });
    renderer.dispose();
    dom.remove();
  };

  return { update, resize, setWireframe, setCameraPreset, dispose };
}
