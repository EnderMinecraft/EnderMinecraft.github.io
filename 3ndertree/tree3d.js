import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";

// =============================================================================
// CUSTOM TREE MODEL CONFIG
// Drop your custom .glb/.gltf tree file at this path (relative to index.html).
// If the file is missing or fails to load, the procedural Rainbow/Forest tree
// stays active automatically.
// =============================================================================
const CUSTOM_TREE_MODEL_URL = "./assets/tree-3d/custom-tree.glb";

const RAINBOW_STOPS = [
  new THREE.Color(0x9a7ec8), // bottom lavender-violet
  new THREE.Color(0x618cc0), // cobalt-blue
  new THREE.Color(0x72b4c9), // sky cyan
  new THREE.Color(0x88c076), // emerald/spring green
  new THREE.Color(0xe6c85c), // warm gold
  new THREE.Color(0xe38a46), // tangerine orange
  new THREE.Color(0xd95d54), // coral red top
];

const FOREST_STOPS = [
  new THREE.Color(0x164c33),
  new THREE.Color(0x1d5f3f),
  new THREE.Color(0x236f4a),
  new THREE.Color(0x2a7d52),
  new THREE.Color(0x328c5c),
  new THREE.Color(0x3d9a66),
  new THREE.Color(0x4ba972),
];

const TREE_BASE_Y = 0.62;
const TREE_APEX_Y = 4.66;
const TREE_HEIGHT = TREE_APEX_Y - TREE_BASE_Y;
const TREE_BASE_RADIUS = 1.92;

const TIER_DEFS = Array.from({ length: 7 }, (_, i) => {
  const t = i / 6;
  const yBottom = TREE_BASE_Y + t * (TREE_HEIGHT - 0.85);
  const height = 1.12 - t * 0.24;
  const radius = TREE_BASE_RADIUS * Math.pow(1 - t * 0.78, 0.96);
  return {
    i,
    t,
    radius,
    height,
    yCenter: yBottom + height * 0.5,
    yBottom,
    yTop: yBottom + height,
  };
});

function proceduralRadiusAt(y) {
  let maxR = 0.08;
  for (const tier of TIER_DEFS) {
    if (y >= tier.yBottom && y <= tier.yTop) {
      const localFrac = (y - tier.yBottom) / tier.height;
      const r = tier.radius * (1 - localFrac);
      if (r > maxR) maxR = r;
    }
  }
  return maxR;
}

function sampleGradient(stops, t) {
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * (stops.length - 1);
  const idx = Math.floor(scaled);
  const frac = scaled - idx;
  if (idx >= stops.length - 1) return stops[stops.length - 1].clone();
  return stops[idx].clone().lerp(stops[idx + 1], frac);
}

function createGlowTexture(inner = "rgba(255, 238, 180, 1)", outer = "rgba(255, 200, 100, 0)") {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, inner.replace("1)", "0.65)"));
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNeedleClusterTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 128, 128);

  for (let i = 0; i < 48; i += 1) {
    const angle = (Math.PI * 2 * i) / 48 + (Math.random() - 0.5) * 0.14;
    const len = 30 + Math.random() * 29;
    const x2 = 64 + Math.cos(angle) * len;
    const y2 = 64 + Math.sin(angle) * len;
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.46 + Math.random() * 0.5})`;
    ctx.lineWidth = 3.2 + Math.random() * 3.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(64 + Math.cos(angle) * 5, 64 + Math.sin(angle) * 5);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  const center = ctx.createRadialGradient(64, 64, 4, 64, 64, 48);
  center.addColorStop(0, "rgba(255,255,255,0.95)");
  center.addColorStop(0.55, "rgba(255,255,255,0.58)");
  center.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = center;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTree3D({ canvas, onProject, reducedMotion = false }) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;

  const scene = new THREE.Scene();

  const FOV = 36;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  camera.position.set(0, 2.5, 8.8);
  camera.lookAt(0, 2.15, 0);

  // Warm hearth lighting
  scene.add(new THREE.HemisphereLight(0xfff1d6, 0x1a3028, 1.35));

  const keyLight = new THREE.DirectionalLight(0xffe1b5, 1.85);
  keyLight.position.set(4.5, 6.5, 4.5);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x9ec8f0, 0.85);
  rimLight.position.set(-5.5, 4.0, -3.5);
  scene.add(rimLight);

  const warmPoint = new THREE.PointLight(0xffb866, 2.0, 12);
  warmPoint.position.set(2.8, 1.4, 2.4);
  scene.add(warmPoint);

  const root = new THREE.Group();
  scene.add(root);

  // Procedural tree group (hidden automatically if custom-tree.glb loads)
  const proceduralGroup = new THREE.Group();
  root.add(proceduralGroup);

  // Custom GLB tree container
  const customTreeGroup = new THREE.Group();
  root.add(customTreeGroup);
  let activeCustomModel = null;
  let customApexY = TREE_APEX_Y;
  let cachedLetters = [];

  // Soft floor contact shadow
  const shadowTex = createGlowTexture("rgba(5, 12, 10, 0.52)", "rgba(5, 12, 10, 0)");
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(5.4, 5.4),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.01;
  root.add(shadowPlane);

  // Trunk
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.34, 1.15, 14),
    new THREE.MeshStandardMaterial({ color: 0x5c3621, roughness: 0.92, metalness: 0.02 })
  );
  trunk.position.y = 0.56;
  proceduralGroup.add(trunk);

  // Sculpted inner foliage cones
  const coreTiers = [];
  for (const tier of TIER_DEFS) {
    const geo = new THREE.ConeGeometry(tier.radius * 0.9, tier.height, 32, 1, true);
    const pos = geo.attributes.position;
    for (let v = 0; v < pos.count; v += 1) {
      const vx = pos.getX(v);
      const vy = pos.getY(v);
      const vz = pos.getZ(v);
      const r = Math.hypot(vx, vz);
      if (r > 0.04) {
        const ang = Math.atan2(vz, vx);
        const ripple = 1 + Math.sin(ang * 10 + tier.i * 1.4) * 0.045;
        pos.setXYZ(v, vx * ripple, vy + Math.sin(ang * 8) * 0.02, vz * ripple);
      }
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      color: sampleGradient(RAINBOW_STOPS, tier.t),
      roughness: 0.88,
      metalness: 0.03,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = tier.yCenter;
    proceduralGroup.add(mesh);
    coreTiers.push({ mesh, t: tier.t });
  }

  // Dense feathery needle clusters
  const needleTex = createNeedleClusterTexture();
  const clusterCount = 560;
  const clusterGeo = new THREE.PlaneGeometry(0.64, 0.64);
  const clusterMat = new THREE.MeshStandardMaterial({
    map: needleTex,
    alphaTest: 0.16,
    transparent: true,
    roughness: 0.82,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const clusters = new THREE.InstancedMesh(clusterGeo, clusterMat, clusterCount);
  const clusterMeta = [];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < clusterCount; i += 1) {
    const isRimBoost = i < 120;
    let y;
    let r;
    if (isRimBoost) {
      const tier = TIER_DEFS[i % TIER_DEFS.length];
      y = tier.yBottom + Math.random() * 0.16;
      r = tier.radius * (0.86 + Math.random() * 0.12);
    } else {
      const u = Math.random();
      const frac = Math.pow(u, 1.32);
      y = TREE_BASE_Y + frac * (TREE_HEIGHT - 0.18);
      r = proceduralRadiusAt(y) * (0.86 + Math.random() * 0.14);
    }
    const t = (y - TREE_BASE_Y) / TREE_HEIGHT;
    const angle = i * 2.3999632 + (Math.random() - 0.5) * 0.3;

    dummy.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    dummy.lookAt(Math.cos(angle) * (r + 2), y + 0.25, Math.sin(angle) * (r + 2));
    dummy.rotateZ(Math.random() * Math.PI * 2);
    const scale = (0.72 + Math.random() * 0.5) * (1.06 - t * 0.46);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    clusters.setMatrixAt(i, dummy.matrix);

    const shade = 0.84 + Math.random() * 0.24;
    clusterMeta.push({ t, shade });
  }
  clusters.instanceMatrix.needsUpdate = true;
  proceduralGroup.add(clusters);

  function applyColorStops(stops) {
    coreTiers.forEach(({ mesh, t }) => {
      mesh.material.color.copy(sampleGradient(stops, t));
    });
    for (let i = 0; i < clusterCount; i += 1) {
      const { t, shade } = clusterMeta[i];
      clusters.setColorAt(i, sampleGradient(stops, t).multiplyScalar(shade));
    }
    if (clusters.instanceColor) clusters.instanceColor.needsUpdate = true;
  }

  function applyStyle(styleId, imageUrl = "") {
    if (styleId === "forest") {
      applyColorStops(FOREST_STOPS);
      return;
    }
    if (styleId === "rainbow") {
      applyColorStops(RAINBOW_STOPS);
      return;
    }
    if (!imageUrl) {
      applyColorStops(RAINBOW_STOPS);
      return;
    }
    // Sample 7 vertical color bands directly from any custom .webp dropped in assets/trees/
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const w = 64;
        const h = 64;
        const off = document.createElement("canvas");
        off.width = w;
        off.height = h;
        const ctx = off.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;
        const bands = 7;
        const stops = [];
        for (let b = 0; b < bands; b += 1) {
          // b=0 bottom of tree (skip trunk), b=6 near apex
          const yStart = Math.floor(h * (0.86 - (b + 1) * (0.74 / bands)));
          const yEnd = Math.floor(h * (0.86 - b * (0.74 / bands)));
          let r = 0, g = 0, bl = 0, count = 0;
          for (let y = Math.max(0, yStart); y < Math.min(h, yEnd); y += 1) {
            for (let x = 0; x < w; x += 1) {
              const idx = (y * w + x) * 4;
              if (data[idx + 3] > 180) {
                r += data[idx];
                g += data[idx + 1];
                bl += data[idx + 2];
                count += 1;
              }
            }
          }
          if (count > 0) {
            stops.push(new THREE.Color(r / count / 255, g / count / 255, bl / count / 255));
          } else {
            stops.push(RAINBOW_STOPS[b].clone());
          }
        }
        applyColorStops(stops);
      } catch {
        applyColorStops(RAINBOW_STOPS);
      }
    };
    img.onerror = () => applyColorStops(RAINBOW_STOPS);
    img.src = imageUrl;
  }

  applyStyle("rainbow");

  // Golden spiral ribbon
  const ribbonPoints = [];
  const turns = 4.1;
  const segs = 130;
  for (let i = 0; i <= segs; i += 1) {
    const frac = i / segs;
    const y = TREE_BASE_Y + 0.16 + frac * (TREE_HEIGHT - 0.42);
    const angle = frac * turns * Math.PI * 2;
    const r = proceduralRadiusAt(y) + 0.04;
    ribbonPoints.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
  }
  const ribbonCurve = new THREE.CatmullRomCurve3(ribbonPoints);
  const ribbon = new THREE.Mesh(
    new THREE.TubeGeometry(ribbonCurve, 150, 0.018, 6, false),
    new THREE.MeshBasicMaterial({ color: 0xffe49e, transparent: true, opacity: 0.72 })
  );
  proceduralGroup.add(ribbon);

  // Twinkling fairy light sprites
  const glowTex = createGlowTexture("rgba(255, 240, 190, 1)", "rgba(255, 200, 90, 0)");
  const lightCount = 84;
  const lightSprites = [];
  for (let i = 0; i < lightCount; i += 1) {
    let p;
    if (i < 54) {
      p = ribbonCurve.getPoint(i / 53);
      p.x += (Math.random() - 0.5) * 0.07;
      p.y += (Math.random() - 0.5) * 0.06;
      p.z += (Math.random() - 0.5) * 0.07;
    } else {
      const y = TREE_BASE_Y + 0.2 + Math.pow(Math.random(), 1.3) * (TREE_HEIGHT - 0.45);
      const r = proceduralRadiusAt(y) + 0.03;
      const a = Math.random() * Math.PI * 2;
      p = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    }
    const mat = new THREE.SpriteMaterial({
      map: glowTex,
      color: i % 3 === 0 ? 0xffd27a : 0xfff5d4,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(p);
    const baseScale = i < 54 ? 0.16 : 0.19;
    sprite.scale.set(baseScale, baseScale, 1);
    proceduralGroup.add(sprite);
    lightSprites.push({ sprite, baseScale, phase: Math.random() * Math.PI * 2 });
  }

  // GLTF + local Draco loader (used for both toy train props and optional custom tree GLB)
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath("./assets/tree-3d/draco/");

  const gltfLoader = new GLTFLoader();
  gltfLoader.setDRACOLoader(dracoLoader);

  // Load toy train props
  const trainGroup = new THREE.Group();
  root.add(trainGroup);

  gltfLoader.load(
    "./assets/tree-3d/props/base-train.glb",
    (gltf) => {
      const model = gltf.scene;
      model.scale.setScalar(1.36);
      model.position.y = 0.02;
      root.add(model);
    },
    undefined,
    () => {}
  );

  let trainCars = null;
  gltfLoader.load(
    "./assets/tree-3d/props/base-train-cars.glb",
    (gltf) => {
      trainCars = gltf.scene;
      trainCars.scale.setScalar(1.36);
      trainCars.position.y = 0.02;
      trainGroup.add(trainCars);
    },
    undefined,
    () => {}
  );

  // Raycaster helper so ornaments stick accurately to ANY custom GLB tree surface
  const raycaster = new THREE.Raycaster();
  function customSurfaceRadiusAt(y, angle) {
    if (!activeCustomModel) return proceduralRadiusAt(y);
    const dir = new THREE.Vector3(-Math.cos(angle), 0, -Math.sin(angle));
    const origin = new THREE.Vector3(Math.cos(angle) * 6, y, Math.sin(angle) * 6);
    raycaster.set(origin, dir);
    const hits = raycaster.intersectObject(activeCustomModel, true);
    if (hits.length > 0) {
      const p = hits[0].point;
      return Math.hypot(p.x, p.z);
    }
    return proceduralRadiusAt(y);
  }

  let ornamentAnchors = [];
  function setOrnaments(letters) {
    cachedLetters = letters;
    ornamentAnchors = letters.map((letter, i) => {
      const n = letters.length;
      if (n === 1) {
        const y = 2.55;
        const r = customSurfaceRadiusAt(y, Math.PI / 2) + 0.05;
        return { id: letter.id, local: new THREE.Vector3(0, y, r) };
      }
      const frac = i / Math.max(1, n - 1);
      const y = TREE_BASE_Y + 0.58 + (1 - frac) * (customApexY - TREE_BASE_Y - 1.38);
      const angle = i * 2.3999632;
      const r = customSurfaceRadiusAt(y, angle) + 0.04;
      return {
        id: letter.id,
        local: new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r),
      };
    });
  }

  function applyCustomModel(sceneObj) {
    if (activeCustomModel) {
      customTreeGroup.remove(activeCustomModel);
      activeCustomModel = null;
    }

    // Auto-center X/Z, sit base on floor (y = 0), and scale height to match TREE_APEX_Y
    const box = new THREE.Box3().setFromObject(sceneObj);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const targetHeight = TREE_APEX_Y;
    const scale = size.y > 0.001 ? targetHeight / size.y : 1;

    sceneObj.scale.multiplyScalar(scale);
    sceneObj.position.set(
      -center.x * scale,
      -box.min.y * scale,
      -center.z * scale
    );
    sceneObj.updateMatrixWorld(true);

    const fittedBox = new THREE.Box3().setFromObject(sceneObj);
    customApexY = fittedBox.max.y;
    topperLocal.set(0, customApexY + 0.06, 0);

    customTreeGroup.add(sceneObj);
    activeCustomModel = sceneObj;
    proceduralGroup.visible = false;

    // Re-project ornaments directly onto the custom model's real surface
    if (cachedLetters.length > 0) {
      setOrnaments(cachedLetters);
    }
  }

  function clearCustomModel() {
    if (activeCustomModel) {
      customTreeGroup.remove(activeCustomModel);
      activeCustomModel = null;
    }
    customApexY = TREE_APEX_Y;
    topperLocal.set(0, TREE_APEX_Y + 0.06, 0);
    proceduralGroup.visible = true;
    if (cachedLetters.length > 0) {
      setOrnaments(cachedLetters);
    }
  }

  function loadCustomTreeUrl(url) {
    return new Promise((resolve, reject) => {
      gltfLoader.load(
        url,
        (gltf) => {
          applyCustomModel(gltf.scene);
          resolve(gltf.scene);
        },
        undefined,
        (err) => reject(err)
      );
    });
  }

  // Silently attempt to load ./assets/tree-3d/custom-tree.glb if present
  fetch(CUSTOM_TREE_MODEL_URL, { method: "HEAD" })
    .then((res) => {
      if (res.ok) return loadCustomTreeUrl(CUSTOM_TREE_MODEL_URL);
      return null;
    })
    .catch(() => {
      // Keep procedural tree silently when custom-tree.glb is absent
    });

  // Orbit / rotation state
  let yaw = 0.18;
  let targetYaw = 0.18;
  let pitch = 0.02;
  let targetPitch = 0.02;
  let zoomZ = 8.8;
  let targetZoomZ = 8.8;
  let autoSpin = !reducedMotion;
  let isDragging = false;
  let lastX = 0;
  let lastY = 0;
  let paused = false;

  canvas.addEventListener("pointerdown", (e) => {
    isDragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add("is-dragging");
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!isDragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    targetYaw += dx * 0.0085;
    targetPitch = Math.max(-0.22, Math.min(0.42, targetPitch + dy * 0.0045));
  });

  function endDrag() {
    isDragging = false;
    canvas.classList.remove("is-dragging");
  }

  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("pointerleave", endDrag);

  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      targetZoomZ = Math.max(5.8, Math.min(11.6, targetZoomZ + e.deltaY * 0.0045));
    },
    { passive: false }
  );

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  const topperLocal = new THREE.Vector3(0, TREE_APEX_Y + 0.06, 0);
  const worldPos = new THREE.Vector3();
  const ndc = new THREE.Vector3();
  const centerAtY = new THREE.Vector3();
  const fovTan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));

  function projectPoint(localVec, rect) {
    worldPos.copy(localVec).applyMatrix4(root.matrixWorld);
    ndc.copy(worldPos).project(camera);
    const x = rect.left + (ndc.x * 0.5 + 0.5) * rect.width;
    const y = rect.top + (-ndc.y * 0.5 + 0.5) * rect.height;

    const dist = Math.max(0.5, camera.position.distanceTo(worldPos));
    const pxPerUnit = (rect.height * 0.5) / fovTan / dist;

    centerAtY.set(0, worldPos.y, 0);
    const centerDist = camera.position.distanceTo(centerAtY);
    const localR = Math.hypot(localVec.x, localVec.z);
    const facing = localR > 0.05 ? (centerDist - dist) / localR : 1;

    return { x, y, dist, pxPerUnit, facing: Math.max(-1, Math.min(1, facing)) };
  }

  let rafId = 0;
  let lastTime = performance.now();

  function animate(now) {
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (autoSpin && !isDragging && !paused) {
      targetYaw += dt * 0.24;
    }

    yaw += (targetYaw - yaw) * Math.min(1, dt * 7);
    pitch += (targetPitch - pitch) * Math.min(1, dt * 7);
    zoomZ += (targetZoomZ - zoomZ) * Math.min(1, dt * 7);

    root.rotation.y = yaw;
    camera.position.set(0, 2.35 + pitch * 2.8, zoomZ);
    camera.lookAt(0, 2.15, 0);

    if (trainCars && !reducedMotion && !paused) {
      trainGroup.rotation.y -= dt * 0.42;
    }

    if (!reducedMotion && proceduralGroup.visible) {
      const t = now * 0.0024;
      for (const l of lightSprites) {
        const pulse = 0.52 + 0.48 * Math.sin(t + l.phase);
        l.sprite.material.opacity = 0.32 + pulse * 0.68;
        const s = l.baseScale * (0.78 + pulse * 0.42);
        l.sprite.scale.set(s, s, 1);
      }
    }

    root.updateMatrixWorld();
    renderer.render(scene, camera);

    if (onProject) {
      const rect = canvas.getBoundingClientRect();
      const topper = projectPoint(topperLocal, rect);
      const ornaments = ornamentAnchors.map((a) => ({
        id: a.id,
        ...projectPoint(a.local, rect),
      }));
      onProject({ topper, ornaments, rect });
    }
  }

  rafId = requestAnimationFrame(animate);

  return {
    setOrnaments,
    setStyle: applyStyle,
    loadCustomTreeUrl,
    clearCustomModel,
    setAutoSpin(next) {
      autoSpin = Boolean(next);
    },
    getAutoSpin() {
      return autoSpin;
    },
    setPaused(next) {
      paused = Boolean(next);
    },
    dispose() {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      dracoLoader.dispose();
      renderer.dispose();
    },
  };
}
