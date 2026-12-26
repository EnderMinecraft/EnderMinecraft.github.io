import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";

// =============================================================================
// CUSTOM TREE MODEL CONFIG
// Drop your custom .glb/.gltf tree file at this path (relative to index.html).
// If the file is missing or fails to load, the procedural particle tree stays
// active automatically.
// =============================================================================
const CUSTOM_TREE_MODEL_URL = "./assets/tree-3d/custom-tree.glb";

const TREE_BASE_Y = 0.54;
const TREE_APEX_Y = 4.62;
const TREE_HEIGHT = TREE_APEX_Y - TREE_BASE_Y;
const TREE_BASE_RADIUS = 1.98;

const IS_MOBILE = typeof window !== "undefined" && (
  /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || "") ||
  (window.matchMedia && window.matchMedia("(pointer: coarse)").matches)
);
const FOLIAGE_COUNT = IS_MOBILE ? 24000 : 48000;
const FOLIAGE_MAX_COUNT = IS_MOBILE ? 45000 : 100000;
const TRUNK_COUNT = IS_MOBILE ? 2200 : 4800;
const GARLAND_COUNT = IS_MOBILE ? 1200 : 2200;
const SPARKLE_COUNT = IS_MOBILE ? 120 : 260;

// Deterministic PRNG so every silhouette stays balanced and crisp on load
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hex(c) {
  return new THREE.Color(c);
}

function hexRaw(c) {
  return new THREE.Color().setHex(c, THREE.LinearSRGBColorSpace);
}

// Seven distinct fir tiers from the sapphire reference screenshot
// t = lower edge height / TREE_HEIGHT from canopy bottom
// R = branch-tip radius / TREE_HEIGHT
const FIR_TIERS = [
  { t: 0.02, R: 0.43, branches: 18, heightFrac: 0.24 },
  { t: 0.20, R: 0.34, branches: 16, heightFrac: 0.23 },
  { t: 0.37, R: 0.28, branches: 15, heightFrac: 0.22 },
  { t: 0.54, R: 0.20, branches: 14, heightFrac: 0.19 },
  { t: 0.67, R: 0.14, branches: 13, heightFrac: 0.17 },
  { t: 0.81, R: 0.08, branches: 11, heightFrac: 0.13 },
  { t: 0.90, R: 0.055, branches: 10, heightFrac: 0.10 },
];

const FIR_PALETTE = {
  deep: hexRaw(0x00112e),
  shadow: hexRaw(0x1a4a80),
  midDark: hexRaw(0x2f65a7),
  main: hexRaw(0x3a72b9),
  light: hexRaw(0x477fc8),
  highlight: hexRaw(0x548bd6),
  tips: hexRaw(0x669be6),
};

function sampleGradient(stops, t) {
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * (stops.length - 1);
  const idx = Math.floor(scaled);
  const frac = scaled - idx;
  if (idx >= stops.length - 1) return stops[stops.length - 1].clone();
  return stops[idx].clone().lerp(stops[idx + 1], frac);
}

// Curated silhouette & palette presets matching the stippled particle aesthetic
const STYLE_PRESETS = {
  rainbow: {
    mode: "evergreen",
    tiers: 7,
    stops: [
      hex(0x9f92e6), // bottom soft violet
      hex(0x7fb4eb), // sky blue
      hex(0x9fe0a6), // pastel mint green
      hex(0xf2e388), // butter yellow
      hex(0xf0b27a), // warm apricot/orange
      hex(0xe57e83), // coral pink/rose top
    ],
    shadowTint: hex(0x2d1e48),
    sparkleColor: 0xffe8b0,
    garlandColor: 0xffd584,
  },
  forest: {
    mode: "evergreen",
    tiers: 7,
    stops: [
      hex(0x1f5a3f),
      hex(0x29724e),
      hex(0x368c5e),
      hex(0x47a66f),
      hex(0x63be82),
      hex(0x88d49c),
    ],
    shadowTint: hex(0x0c2619),
    sparkleColor: 0xfff0b8,
    garlandColor: 0xffd680,
  },
  mint: {
    mode: "evergreen",
    tiers: 6,
    stops: [
      hex(0x4da89b),
      hex(0x6ec7b5),
      hex(0x96e0cf),
      hex(0xbfeee2),
      hex(0xdcf7f0),
    ],
    shadowTint: hex(0x1a4942),
    sparkleColor: 0xf4fff9,
    garlandColor: 0xffe6a8,
  },
  ice: {
    mode: "evergreen",
    tiers: 6,
    stops: [
      hex(0x5f8ec9),
      hex(0x82b4e6),
      hex(0xaed3f5),
      hex(0xd2e8fc),
      hex(0xf0f8ff),
    ],
    shadowTint: hex(0x1e355c),
    sparkleColor: 0xe6f4ff,
    garlandColor: 0xfff1cf,
  },
  aurora: {
    mode: "helix",
    turns: 5.6,
    stops: [
      hex(0x9b82f0), // soft lavender-violet
      hex(0x6ea0f5), // sky periwinkle
      hex(0x4ed9e8), // glowing cyan-aqua
      hex(0x69edb8), // seafoam mint
      hex(0x5ad4e6), // bright aqua
      hex(0xa88ef5), // pastel violet
    ],
    shadowTint: hex(0x212363),
    sparkleColor: 0xe8ffff,
    garlandColor: 0xe6fbff,
  },
  sakura: {
    mode: "fluffy",
    tiers: 6,
    stops: [
      hex(0xe8a8c3),
      hex(0xf2bdd3),
      hex(0xf8cfe0),
      hex(0xfce0eb),
      hex(0xffeaf2),
    ],
    shadowTint: hex(0x702849),
    sparkleColor: 0xfff2f8,
    garlandColor: 0xffe1b0,
  },
  lavender: {
    mode: "fluffy",
    tiers: 6,
    stops: [
      hex(0x9c82d6),
      hex(0xb8a1e8),
      hex(0xcfbcf2),
      hex(0xe2d6fa),
      hex(0xf2ecff),
    ],
    shadowTint: hex(0x3a2463),
    sparkleColor: 0xf7f0ff,
    garlandColor: 0xffe4b8,
  },
  shortcake: {
    mode: "candy",
    turns: 3.4,
    stripeColors: [hex(0xfff7f4), hex(0xf27d95), hex(0xffcad4)],
    shadowTint: hex(0x6e2538),
    sparkleColor: 0xfff5e6,
    garlandColor: 0xffd999,
  },
  candy: {
    mode: "candy",
    turns: 3.6,
    stripeColors: [hex(0xfffafa), hex(0xe84863), hex(0xf7a4b4)],
    shadowTint: hex(0x5c1927),
    sparkleColor: 0xffffff,
    garlandColor: 0xffd990,
  },
  gold: {
    mode: "evergreen",
    tiers: 7,
    stops: [
      hex(0xbd8a35),
      hex(0xd6a74b),
      hex(0xeac56e),
      hex(0xf5dc95),
      hex(0xfff0c2),
    ],
    shadowTint: hex(0x4f320d),
    sparkleColor: 0xfff6cf,
    garlandColor: 0xffe9a6,
  },
  midnight: {
    mode: "evergreen",
    tiers: 7,
    stops: [
      hex(0x1f2d5c),
      hex(0x2c4282),
      hex(0x4160a8),
      hex(0x6384cc),
      hex(0x94b2eb),
    ],
    shadowTint: hex(0x0b122b),
    sparkleColor: 0xe6efff,
    garlandColor: 0xffde94,
  },
  nordic: {
    mode: "helix",
    turns: 5.6,
    stops: [
      hex(0xa088ed), // soft lavender
      hex(0x78a8f2), // glacial blue
      hex(0x56d8e3), // icy cyan
      hex(0x7cebc3), // aurora mint
      hex(0x66cde0), // nordic aqua
      hex(0x9d90eb), // frost violet
    ],
    shadowTint: hex(0x1e255c),
    sparkleColor: 0xf0fcff,
    garlandColor: 0xe8f9ff,
  },
  retro: {
    mode: "evergreen",
    tiers: 7,
    stops: [
      hex(0x2e6d68),
      hex(0x4f917f),
      hex(0x9cc089),
      hex(0xe8bd70),
      hex(0xd96e5d),
    ],
    shadowTint: hex(0x18302e),
    sparkleColor: 0xfff0c2,
    garlandColor: 0xffd47a,
  },
  rose: {
    mode: "fluffy",
    tiers: 6,
    stops: [
      hex(0xb84863),
      hex(0xd66b83),
      hex(0xe894a6),
      hex(0xf5bec9),
      hex(0xfce0e6),
    ],
    shadowTint: hex(0x4d1725),
    sparkleColor: 0xfff0f3,
    garlandColor: 0xffe2b0,
  },
  snow: {
    mode: "cloud",
    tiers: 5,
    stops: [
      hex(0xe6dfd8),
      hex(0xf2ede8),
      hex(0xfaf7f4),
      hex(0xffffff),
    ],
    shadowTint: hex(0x8c7b70),
    sparkleColor: 0xfff8ea,
    garlandColor: 0xffdc96,
  },
  sapphire: {
    mode: "fir",
    particleCount: 100000,
    stops: [
      FIR_PALETTE.deep,
      FIR_PALETTE.shadow,
      FIR_PALETTE.midDark,
      FIR_PALETTE.main,
      FIR_PALETTE.light,
      FIR_PALETTE.highlight,
      FIR_PALETTE.tips,
    ],
    shadowTint: FIR_PALETTE.deep,
    sparkleColor: 0xffffff,
    garlandColor: 0xffdf99,
  },
  velvet: {
    mode: "evergreen",
    tiers: 7,
    stops: [
      hex(0x5c1a30),
      hex(0x822843),
      hex(0xa83e5a),
      hex(0xc9637a),
      hex(0xe698a7),
    ],
    shadowTint: hex(0x290813),
    sparkleColor: 0xffe8c2,
    garlandColor: 0xffd27a,
  },
};

// Shared soft glow texture for twinkling sprites
function createGlowTexture(inner = "rgba(255, 240, 195, 1)", outer = "rgba(255, 200, 95, 0)") {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, inner);
  g.addColorStop(0.28, inner.replace(/[\d.]+\)$/, "0.75)"));
  g.addColorStop(0.65, inner.replace(/[\d.]+\)$/, "0.22)"));
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 4-point star sparkle texture for crisp twinkling highlights on the canopy
function createSparkleTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 28);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,244,210,0.8)");
  g.addColorStop(1, "rgba(255,220,140,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);

  // Subtle cross-flare arms
  ctx.save();
  ctx.translate(32, 32);
  for (let i = 0; i < 2; i += 1) {
    ctx.rotate(Math.PI / 2);
    const arm = ctx.createLinearGradient(-30, 0, 30, 0);
    arm.addColorStop(0, "rgba(255,255,255,0)");
    arm.addColorStop(0.42, "rgba(255,250,235,0.6)");
    arm.addColorStop(0.5, "rgba(255,255,255,1)");
    arm.addColorStop(0.58, "rgba(255,250,235,0.6)");
    arm.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = arm;
    ctx.fillRect(-30, -1.6, 60, 3.2);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Compute outer surface radius at height y for ornament anchoring & garland
function silhouetteRadiusAt(y, mode = "evergreen") {
  const t = Math.max(0, Math.min(1, (y - TREE_BASE_Y) / TREE_HEIGHT));
  if (mode === "cloud") {
    const tiers = 5;
    const tierFrac = t * tiers;
    const local = tierFrac - Math.floor(tierFrac);
    const baseCone = TREE_BASE_RADIUS * (1 - t * 0.8) + 0.08;
    const puff = Math.sin(local * Math.PI);
    return baseCone * (0.62 + 0.42 * puff);
  }
  if (mode === "fluffy") {
    const tiers = 6;
    const tierFrac = t * tiers;
    const local = tierFrac - Math.floor(tierFrac);
    const baseCone = TREE_BASE_RADIUS * Math.pow(1 - t * 0.86, 0.88) + 0.06;
    const puff = Math.sin(Math.pow(local, 0.85) * Math.PI);
    return baseCone * (0.76 + 0.28 * puff);
  }
  if (mode === "fir") {
    let maxR = 0.025 * TREE_HEIGHT;
    for (let i = 0; i < FIR_TIERS.length; i += 1) {
      const tier = FIR_TIERS[i];
      const tTop = Math.min(1.0, tier.t + tier.heightFrac);
      if (t >= tier.t - 0.02 && t <= tTop) {
        const local = Math.max(0, Math.min(1, (t - tier.t) / Math.max(0.01, tTop - tier.t)));
        const r = tier.R * TREE_HEIGHT * Math.pow(1 - local, 0.72);
        if (r > maxR) maxR = r;
      }
    }
    if (t > 0.90) {
      const apexFrac = Math.min(1, (t - 0.90) / 0.10);
      const rTip = Math.max(0.018, 0.055 * TREE_HEIGHT * (1 - apexFrac));
      if (rTip > maxR) maxR = rTip;
    }
    return maxR;
  }
  if (mode === "candy" || mode === "helix") {
    const baseCone = TREE_BASE_RADIUS * (1 - t * 0.96) + 0.03;
    const wave = Math.sin(t * Math.PI * 12) * 0.06 * (1 - t * 0.75);
    return Math.max(0.04, baseCone + wave);
  }
  // Evergreen tiered boughs
  const tiers = 7;
  const f = Math.max(0, Math.min(0.999, t)) * tiers;
  const ti = Math.floor(f);
  const local = f - ti;
  const tierOuter = TREE_BASE_RADIUS * Math.pow(1 - (ti / tiers) * 0.84, 0.94);
  const nextOuter = TREE_BASE_RADIUS * Math.pow(1 - ((ti + 1) / tiers) * 0.84, 0.94);
  // Wide flared skirt at local=0 tapering to nextOuter at local=1
  const slope = Math.pow(1 - local, 0.72);
  return nextOuter + (tierOuter - nextOuter * 0.82) * slope;
}

// =============================================================================
// POINT-CLOUD SHADER (Crisp stippled foliage with subtle 3D shading + twinkle)
// =============================================================================
const FOLIAGE_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aSparkle;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSparkle;
  uniform float uPixelRatio;
  uniform float uTime;

  void main() {
    vColor = color;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float dist = max(1.5, -mvPos.z);

    // Subtle twinkle shimmer on a small subset of highlight particles
    float tw = 0.5 + 0.5 * sin(uTime * 2.4 + aPhase);
    float sparkleBoost = aSparkle > 0.5 ? (0.85 + 0.55 * tw) : 1.0;

    // Gentle living sway near the outer rim
    vSparkle = aSparkle;
    vAlpha = aSparkle > 0.5 ? (0.85 + 0.15 * tw) : 1.0;

    float baseSize = aSize * uPixelRatio * (248.0 / dist) * sparkleBoost;
    gl_PointSize = clamp(baseSize, 2.0, 22.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const FOLIAGE_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSparkle;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // Crisp stippled confetti/petal disc with very slight soft edge
    float edge = 1.0 - smoothstep(0.34, 0.5, d);
    // Subtle specular core on sparkle dots
    float core = vSparkle > 0.5 ? (1.0 - smoothstep(0.0, 0.24, d)) * 0.55 : 0.0;
    vec3 col = vColor + vec3(core);

    gl_FragColor = vec4(col, edge * vAlpha);
  }
`;

const GARLAND_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  varying vec3 vColor;
  varying float vGlow;
  uniform float uPixelRatio;
  uniform float uTime;

  void main() {
    vColor = color;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float dist = max(1.5, -mvPos.z);
    float pulse = 0.58 + 0.42 * sin(uTime * 3.1 + aPhase);
    vGlow = pulse;
    gl_PointSize = clamp(aSize * uPixelRatio * (210.0 / dist) * (0.75 + 0.5 * pulse), 1.8, 30.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const GARLAND_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vGlow;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float halo = pow(1.0 - d * 2.0, 2.2);
    float core = smoothstep(0.18, 0.0, d);
    vec3 col = vColor * (0.9 + 0.45 * core) + vec3(core * 0.45);
    gl_FragColor = vec4(col, halo * (0.45 + 0.55 * vGlow));
  }
`;

// =============================================================================
// PARTICLE GEOMETRY GENERATORS (One per silhouette family)
// =============================================================================
function generateFoliageData(preset) {
  const mode = preset.mode || "evergreen";
  const count = Math.min(FOLIAGE_MAX_COUNT, preset.particleCount || FOLIAGE_COUNT);
  const rng = mulberry32(mode === "fir" ? 20261226 : 20261225);
  const positions = new Float32Array(FOLIAGE_MAX_COUNT * 3);
  const colors = new Float32Array(FOLIAGE_MAX_COUNT * 3);
  const sizes = new Float32Array(FOLIAGE_MAX_COUNT);
  const phases = new Float32Array(FOLIAGE_MAX_COUNT);
  const sparkles = new Float32Array(FOLIAGE_MAX_COUNT);
  const stops = preset.stops || STYLE_PRESETS.rainbow.stops;
  const shadowTint = preset.shadowTint || hex(0x1c1830);
  const tempColor = new THREE.Color();
  const whiteColor = new THREE.Color(0xffffff);

  if (mode === "fir") {
    // Allocate points weighted by tier area + narrow pointed apex spire
    const tierWeights = FIR_TIERS.map((tr) => Math.pow(tr.R, 1.35) * (0.7 + tr.branches * 0.04));
    const apexWeight = 0.038;
    const totalW = tierWeights.reduce((a, b) => a + b, 0) + apexWeight;

    // Pre-generate individual branch specs per tier (10-18 branches each)
    const tierBranches = FIR_TIERS.map((tr, ti) => {
      const arr = [];
      for (let bi = 0; bi < tr.branches; bi += 1) {
        const baseAngle = (bi / tr.branches) * Math.PI * 2 + ti * 0.43;
        const angle = baseAngle + (rng() - 0.5) * (0.42 / tr.branches) * Math.PI;
        const lenScale = 0.88 + rng() * 0.24; // +/-12% length variance
        const droop = (0.045 + rng() * 0.035) * TREE_HEIGHT * (0.5 + 0.5 * (1 - tr.t));
        const yJit = (rng() - 0.5) * 0.025 * TREE_HEIGHT;
        arr.push({ angle, lenScale, droop, yJit });
      }
      return arr;
    });

    const pal = FIR_PALETTE;
    const tmp = new THREE.Color();

    for (let i = 0; i < count; i += 1) {
      let pick = rng() * totalW;
      let ti = 0;
      let isApex = false;
      while (ti < FIR_TIERS.length && pick > tierWeights[ti]) {
        pick -= tierWeights[ti];
        ti += 1;
      }
      if (ti >= FIR_TIERS.length) isApex = true;

      let x = 0;
      let y = 0;
      let z = 0;
      let isSparkle = 0;
      let ptSize = 0.07 + rng() * 0.05; // fine grain: 0.07-0.12

      if (isApex) {
        // Narrow pointed tip above tier 7, ending at TREE_APEX_Y
        const u = Math.pow(rng(), 0.72);
        const yBase = TREE_BASE_Y + 0.895 * TREE_HEIGHT;
        y = yBase + u * (TREE_APEX_Y - yBase);
        const rMax = 0.052 * TREE_HEIGHT * (1 - u * 0.92);
        const a = rng() * Math.PI * 2;
        const r = rMax * (0.2 + 0.8 * Math.pow(rng(), 0.45));
        x = Math.cos(a) * r;
        z = Math.sin(a) * r;
        const shadeRand = rng();
        if (u > 0.72 || r > rMax * 0.78) {
          tmp.copy(shadeRand > 0.45 ? pal.highlight : pal.tips);
        } else if (shadeRand < 0.16) {
          tmp.copy(pal.shadow);
        } else if (shadeRand < 0.5) {
          tmp.copy(pal.main);
        } else {
          tmp.copy(pal.light);
        }
      } else {
        const tier = FIR_TIERS[ti];
        const branches = tierBranches[ti];
        const br = branches[Math.floor(rng() * branches.length)];

        // Distance along branch: denser near inner trunk, feathery & gapped near tip
        const u = Math.pow(rng(), 0.76);
        const maxLen = tier.R * TREE_HEIGHT * br.lenScale;
        const dist = u * maxLen;

        // Slight initial droop that turns nearly horizontal at the end
        const droopCurve = br.droop * (1 - Math.exp(-u * 2.8));
        const yTierLow = TREE_BASE_Y + tier.t * TREE_HEIGHT;
        const tierRise = (1 - u) * tier.heightFrac * TREE_HEIGHT * 0.88;

        // Small alternating side sprigs branching off the main bough
        const isSprig = u > 0.16 && rng() < 0.46;
        let sideOffset = 0;
        let forwardOffset = 0;
        let thickness = (0.115 * (1 - u * 0.76) + 0.018) * (0.55 + 0.45 * (1 - tier.t));

        if (isSprig) {
          const sprigSlot = Math.floor(u * 5.5) + 0.5;
          const sideSign = rng() < 0.5 ? -1 : 1;
          const sprigLen = maxLen * (0.18 + rng() * 0.14) * (1 - u * 0.55);
          const sprigU = rng();
          sideOffset = sideSign * sprigLen * sprigU;
          forwardOffset = sprigLen * sprigU * 0.42;
          thickness *= 0.62;
          // Slight gap randomness near outer tips
          if (u > 0.82 && sprigU > 0.72 && rng() < 0.35) {
            sideOffset *= 0.65;
          }
          void sprigSlot;
        } else {
          // Core needle cluster around main branch axis
          sideOffset = (rng() - 0.5) * 2 * thickness * 1.45;
        }

        const localY = (rng() - 0.5) * 2; // -1 bottom .. +1 top
        const yOffset = localY * thickness;

        // Rotate branch + side sprig offsets into world XZ
        const cosA = Math.cos(br.angle);
        const sinA = Math.sin(br.angle);
        const along = dist + forwardOffset;
        x = cosA * along - sinA * sideOffset;
        z = sinA * along + cosA * sideOffset;
        y = yTierLow + tierRise - droopCurve + br.yJit + yOffset;

        // Color from depth within THIS tier (NO bottom-to-top tree gradient!)
        // Thin irregular navy band under each tier; lighter blue on upper faces and tips
        const undersideSignal = localY + (1 - u) * 0.18 + (rng() - 0.5) * 0.28;
        const tipLift = Math.pow(u, 1.55);

        if (undersideSignal < -0.52 && rng() < 0.88) {
          tmp.copy(rng() < 0.62 ? pal.deep : pal.shadow);
        } else if (undersideSignal < -0.22) {
          tmp.copy(rng() < 0.55 ? pal.shadow : pal.midDark);
        } else if (tipLift > 0.58 && localY > -0.15) {
          tmp.copy(rng() < 0.48 ? pal.tips : pal.highlight);
        } else if (localY > 0.42) {
          tmp.copy(rng() < 0.5 ? pal.highlight : pal.light);
        } else if (localY > 0.05) {
          tmp.copy(rng() < 0.55 ? pal.light : pal.main);
        } else {
          tmp.copy(rng() < 0.5 ? pal.main : pal.midDark);
        }

        // Occasional crisp white glint edge particle
        if (u > 0.62 && localY > 0.35 && rng() < 0.008) {
          isSparkle = 1;
        }
      }

      // Tiny variance so the grain reads as crisp stippled foliage
      const jit = 0.95 + rng() * 0.1;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      colors[i * 3] = Math.min(1, tmp.r * jit);
      colors[i * 3 + 1] = Math.min(1, tmp.g * jit);
      colors[i * 3 + 2] = Math.min(1, tmp.b * jit);
      sizes[i] = ptSize * (isSparkle ? 1.45 : 1.0);
      phases[i] = rng() * Math.PI * 2;
      sparkles[i] = isSparkle;
    }

    return { positions, colors, sizes, phases, sparkles, count };
  }

  for (let i = 0; i < FOLIAGE_COUNT; i += 1) {
    let x = 0;
    let y = 0;
    let z = 0;
    let shade = 1.0; // 0 = deep shadow, 1 = bright sunlit top/rim
    let colorT = 0.5;
    let customCol = null;
    let ptSize = 0.11 + rng() * 0.12;
    let isSparkle = 0;

    if (mode === "evergreen") {
      // Stacked scalloped evergreen bough tiers (Rainbow, Forest, Gold, Ice, Mint, etc.)
      const numTiers = preset.tiers || 7;
      // Weight particle density toward lower wider tiers
      const u = rng();
      const tierWeights = [];
      let totalW = 0;
      for (let ti = 0; ti < numTiers; ti += 1) {
        const w = Math.pow(1 - (ti / numTiers) * 0.68, 1.15);
        tierWeights.push(w);
        totalW += w;
      }
      let acc = u * totalW;
      let ti = 0;
      while (ti < numTiers - 1 && acc > tierWeights[ti]) {
        acc -= tierWeights[ti];
        ti += 1;
      }

      const tierFrac = ti / numTiers;
      const nextFrac = (ti + 1) / numTiers;
      const yBottom = TREE_BASE_Y + tierFrac * TREE_HEIGHT * 0.96 - (ti > 0 ? 0.09 : 0);
      const yTop = TREE_BASE_Y + nextFrac * TREE_HEIGHT + 0.14;
      const tierH = yTop - yBottom;

      // More particles near outer flared fringe & upper face for rich tier readability
      const localY = Math.pow(rng(), 1.18);
      const maxR = TREE_BASE_RADIUS * Math.pow(1 - tierFrac * 0.86, 0.94);
      const minR = TREE_BASE_RADIUS * Math.pow(1 - Math.min(1, nextFrac) * 0.88, 0.94) * 0.35;
      const envR = minR + (maxR - minR) * Math.pow(1 - localY, 0.72);

      const angle = rng() * Math.PI * 2;
      // Subtle branch lobes around circumference
      const lobeCount = Math.max(6, 13 - ti);
      const lobe = 1 + Math.sin(angle * lobeCount + ti * 1.9) * 0.095 + Math.sin(angle * (lobeCount * 2 - 1) - ti) * 0.04;
      const radialBias = Math.pow(rng(), 0.42); // denser toward outer shell so silhouette is sharp
      const r = envR * lobe * (0.24 + 0.76 * radialBias);

      // Gentle bough droop toward the outer tip
      const droop = Math.pow(radialBias, 1.8) * (0.2 + (1 - tierFrac) * 0.14);
      x = Math.cos(angle) * r;
      z = Math.sin(angle) * r;
      y = yBottom + localY * tierH - droop + (rng() - 0.5) * 0.06;

      // High-contrast dark underside border under each tier vs bright pastel body
      const isBottomBorder = localY < 0.2;
      const underside = isBottomBorder
        ? localY * 1.4
        : Math.max(0, Math.min(1, 0.28 + (localY - 0.2) * 1.15));
      const rimLift = Math.pow(radialBias, 1.4) * (isBottomBorder ? -0.28 : 0.26);
      shade = 0.12 + 0.86 * underside + rimLift;

      // Map gradient smoothly across height with crisp per-tier color steps
      colorT = (y - TREE_BASE_Y) / TREE_HEIGHT;
      ptSize = (0.13 + rng() * 0.145) * (1.08 - tierFrac * 0.2);
      if (radialBias > 0.9 && localY > 0.45 && rng() < 0.04) isSparkle = 1;
    } else if (mode === "cloud") {
      // Puffy bulbous rounded cloud-like horizontal tiers ("Cloud layers" / Snow)
      const numTiers = preset.tiers || 5;
      const weights = [];
      let totalW = 0;
      for (let ti = 0; ti < numTiers; ti += 1) {
        const w = Math.pow(1 - (ti / numTiers) * 0.62, 1.25);
        weights.push(w);
        totalW += w;
      }
      let acc = rng() * totalW;
      let ti = 0;
      while (ti < numTiers - 1 && acc > weights[ti]) {
        acc -= weights[ti];
        ti += 1;
      }

      const tf = ti / (numTiers - 1);
      const yCenter = TREE_BASE_Y + 0.52 + tf * (TREE_HEIGHT - 0.95);
      const tierR = TREE_BASE_RADIUS * (1 - tf * 0.76) * 0.96;
      const tierThickness = 0.44 - tf * 0.12;

      // Generate puffy torus-ellipsoid cloud cushion
      const angle = rng() * Math.PI * 2;
      const puffLobe = 1 + Math.sin(angle * 7 + ti * 2.3) * 0.08 + Math.cos(angle * 11 - ti) * 0.04;
      const phi = (rng() - 0.5) * Math.PI; // -pi/2 bottom .. +pi/2 top
      const radialShell = 0.52 + 0.48 * Math.pow(rng(), 0.35);
      const r = tierR * puffLobe * radialShell * (0.58 + 0.42 * Math.cos(phi));
      const yOffset = Math.sin(phi) * tierThickness * (0.72 + 0.28 * rng());

      // Tiny airy apex puff right under the star
      if (i > FOLIAGE_COUNT * 0.955) {
        const apT = rng();
        const apR = (1 - apT) * 0.34 + 0.04;
        const apA = rng() * Math.PI * 2;
        x = Math.cos(apA) * apR * Math.pow(rng(), 0.4);
        z = Math.sin(apA) * apR * Math.pow(rng(), 0.4);
        y = TREE_APEX_Y - 0.52 + apT * 0.54;
        shade = 0.55 + 0.45 * apT;
        colorT = 0.85;
      } else {
        x = Math.cos(angle) * r;
        z = Math.sin(angle) * r;
        y = yCenter + yOffset;
        const topness = (Math.sin(phi) + 1) * 0.5;
        shade = 0.14 + 0.92 * Math.pow(topness, 1.1) * (0.68 + 0.32 * radialShell);
        colorT = 0.15 + 0.85 * topness;
      }

      ptSize = 0.125 + rng() * 0.14;
      if (shade > 0.82 && rng() < 0.045) isSparkle = 1;
    } else if (mode === "fluffy") {
      // Airy rounded cherry-blossom / sakura / lavender tiers with inner trunk peeking through
      const numTiers = preset.tiers || 6;
      const weights = [];
      let totalW = 0;
      for (let ti = 0; ti < numTiers; ti += 1) {
        const w = Math.pow(1 - (ti / numTiers) * 0.65, 1.1);
        weights.push(w);
        totalW += w;
      }
      let acc = rng() * totalW;
      let ti = 0;
      while (ti < numTiers - 1 && acc > weights[ti]) {
        acc -= weights[ti];
        ti += 1;
      }

      const tf = ti / (numTiers - 1);
      const yCenter = TREE_BASE_Y + 0.48 + tf * (TREE_HEIGHT - 0.88);
      const tierR = TREE_BASE_RADIUS * Math.pow(1 - tf * 0.78, 0.92);
      const tierH = 0.42 - tf * 0.1;

      const angle = rng() * Math.PI * 2;
      // Organic blossom cluster lobes
      const cluster = 1 + Math.sin(angle * 8 + ti * 1.7) * 0.12 + Math.cos(angle * 13 + ti * 3.1) * 0.06;
      const phi = (rng() - 0.5) * Math.PI;
      const shell = Math.pow(rng(), 0.38);
      const r = tierR * cluster * shell * (0.4 + 0.6 * Math.cos(phi));
      const yOff = Math.sin(phi) * tierH * (0.7 + 0.3 * rng()) - Math.pow(shell, 2) * 0.08;

      x = Math.cos(angle) * r;
      z = Math.sin(angle) * r;
      y = yCenter + yOff;

      const topness = (Math.sin(phi) + 1) * 0.5;
      // Deeper magenta/plum in the inner core, soft pastel on outer blossom tips
      shade = 0.1 + 0.58 * Math.pow(topness, 1.15) + 0.38 * shell;
      colorT = 0.15 + 0.85 * Math.min(1, shell * 0.7 + topness * 0.3);
      ptSize = 0.12 + rng() * 0.135;
      if (shell > 0.82 && rng() < 0.04) isSparkle = 1;
    } else if (mode === "candy") {
      // Airy diagonal peppermint candy-cane spiral ribbons wrapping a cone
      const turns = preset.turns || 3.5;
      const stripeCols = preset.stripeColors || [hex(0xffffff), hex(0xe84863), hex(0xf7a4b4)];
      const t = Math.pow(rng(), 1.32); // more particles on wide bottom
      y = TREE_BASE_Y + t * (TREE_HEIGHT - 0.04);

      const coneR = TREE_BASE_RADIUS * (1 - t * 0.94) + 0.06;
      // Subtle scalloped flare every few layers
      const flare = 1 + Math.sin(t * Math.PI * 10) * 0.08 * (1 - t * 0.5);
      const angle = rng() * Math.PI * 2;

      // Determine which diagonal candy stripe this angle/height hits
      const spiralPhase = (angle / (Math.PI * 2) + t * turns) % 1;
      const sp = spiralPhase < 0 ? spiralPhase + 1 : spiralPhase;

      // Ribbon bands with subtle airy gaps near edges
      const isWhiteBand = sp < 0.42;
      const isRedBand = sp >= 0.46 && sp < 0.76;
      const isPinkBand = sp >= 0.78 && sp < 0.96;

      if (isWhiteBand) {
        customCol = stripeCols[0];
      } else if (isRedBand) {
        customCol = stripeCols[1];
      } else if (isPinkBand) {
        customCol = stripeCols[2];
      } else {
        // Sparse airy shimmer between stripes
        customCol = stripeCols[0];
      }

      const shell = Math.pow(rng(), 0.28); // hug outer conical surface so spirals stay crisp
      const r = coneR * flare * (0.62 + 0.38 * shell);
      x = Math.cos(angle) * r;
      z = Math.sin(angle) * r;

      // Bright outer ribbon face, subtly deeper inner particles
      shade = 0.36 + 0.72 * shell * (0.75 + 0.25 * (1 - Math.abs(Math.sin(t * Math.PI * 10))));
      ptSize = 0.12 + rng() * 0.135;
      if (isWhiteBand && rng() < 0.03) isSparkle = 1;
    } else if (mode === "helix") {
      // Sculptural thick helical aurora ribbons (cyan / aqua / periwinkle / violet)
      const turns = preset.turns || 5.2;
      // 3 interwoven thick spiral arms for lush swirling volume
      const arm = i % 3;
      const t = Math.pow(rng(), 1.26);
      const baseAngle = t * turns * Math.PI * 2 + (arm * Math.PI * 2) / 3;
      const bandSpread = (rng() - 0.5) * 0.95; // thick billowing ribbon cross-section
      const angle = baseAngle + bandSpread * 0.42;

      const tipTaper = Math.pow(1 - t, 0.82);
      const coneR = TREE_BASE_RADIUS * (1 - t * 0.97) + 0.025;
      // Distinct sculptural spiral arms flaring outward near bottom & tapering sharply at apex
      const armFlare = 1 + Math.sin(t * Math.PI * 2 * turns * 0.5) * 0.12 * tipTaper;
      const thickness = (0.04 + 0.34 * tipTaper) * Math.pow(rng(), 0.45);
      const crossAngle = rng() * Math.PI * 2;
      const r = Math.max(0.02, coneR * armFlare + Math.cos(crossAngle) * thickness * 0.92);
      const yJitter = Math.sin(crossAngle) * thickness * 0.52;

      x = Math.cos(angle) * r;
      z = Math.sin(angle) * r;
      y = Math.max(TREE_BASE_Y - 0.04, Math.min(TREE_APEX_Y, TREE_BASE_Y + t * TREE_HEIGHT + yJitter));

      // Color flows across the 3 helical arms and subtly up the tree
      colorT = (arm / 3 + t * 0.55 + Math.cos(crossAngle) * 0.08) % 1;
      const outer = (Math.cos(crossAngle) + 1) * 0.5;
      shade = 0.14 + 0.92 * Math.pow(outer, 0.92);
      ptSize = 0.125 + rng() * 0.14;
      if (outer > 0.78 && rng() < 0.045) isSparkle = 1;
    }

    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;

    if (customCol) {
      tempColor.copy(customCol);
    } else {
      tempColor.copy(sampleGradient(stops, colorT));
    }

    // Blend underside / interior toward shadow tint for rich 3D depth
    const s = Math.max(0.14, Math.min(1.12, shade));
    if (s < 0.72) {
      tempColor.lerp(shadowTint, Math.min(0.92, (0.72 - s) * 1.12));
    } else {
      tempColor.lerp(whiteColor, Math.min(0.42, (s - 0.72) * 0.42));
    }

    // Tiny natural per-dot variance so it looks like handcrafted stipple art
    const jitter = 0.92 + rng() * 0.16;
    colors[i * 3] = Math.min(1, tempColor.r * jitter);
    colors[i * 3 + 1] = Math.min(1, tempColor.g * jitter);
    colors[i * 3 + 2] = Math.min(1, tempColor.b * jitter);

    sizes[i] = ptSize * (isSparkle ? 1.65 : 1.0);
    phases[i] = rng() * Math.PI * 2;
    sparkles[i] = isSparkle;
  }

  return { positions, colors, sizes, phases, sparkles, count };
}

function generateTrunkData() {
  const rng = mulberry32(99123);
  const positions = new Float32Array(TRUNK_COUNT * 3);
  const colors = new Float32Array(TRUNK_COUNT * 3);
  const sizes = new Float32Array(TRUNK_COUNT);
  const phases = new Float32Array(TRUNK_COUNT);
  const sparkles = new Float32Array(TRUNK_COUNT);

  const barkDark = hex(0x301b0e);
  const barkMid = hex(0x613920);
  const barkLight = hex(0x875634);
  const tmp = new THREE.Color();

  for (let i = 0; i < TRUNK_COUNT; i += 1) {
    const t = rng();
    const y = 0.02 + t * 1.05;
    const baseR = 0.35 - t * 0.1;
    const angle = rng() * Math.PI * 2;
    // Vertical bark ridges packed tightly near outer surface
    const ridge = Math.sin(angle * 10 + t * 3.5) * 0.028;
    const r = (baseR + ridge) * (0.82 + 0.18 * Math.sqrt(rng()));

    positions[i * 3] = Math.cos(angle) * r;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(angle) * r;

    const shade = (0.35 + 0.65 * (1 - t * 0.55)) * (0.75 + 0.25 * (ridge > 0 ? 1 : 0.4));
    tmp.copy(barkDark).lerp(barkMid, shade).lerp(barkLight, Math.max(0, shade - 0.68));

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
    sizes[i] = 0.14 + rng() * 0.11;
    phases[i] = rng() * Math.PI * 2;
    sparkles[i] = 0;
  }

  return { positions, colors, sizes, phases, sparkles };
}

function generateGarlandData(mode = "evergreen", colorHex = 0xffd584) {
  const rng = mulberry32(445511);
  const positions = new Float32Array(GARLAND_COUNT * 3);
  const colors = new Float32Array(GARLAND_COUNT * 3);
  const sizes = new Float32Array(GARLAND_COUNT);
  const phases = new Float32Array(GARLAND_COUNT);

  const isFir = mode === "fir";
  const baseCol = isFir ? hexRaw(0xf8db95) : new THREE.Color(colorHex);
  const warmWhite = isFir ? hexRaw(0xfff9ea) : new THREE.Color(0xfff8e2);
  const tmp = new THREE.Color();
  const turns = isFir ? 2.95 : 3.2;

  for (let i = 0; i < GARLAND_COUNT; i += 1) {
    const frac = rng();
    const y = TREE_BASE_Y + (isFir ? 0.38 : 0.22) + frac * (TREE_HEIGHT - (isFir ? 0.46 : 0.36));
    const angle = frac * turns * Math.PI * 2 + (isFir ? 0.85 : 0.6);
    const baseR = silhouetteRadiusAt(y, mode) + (isFir ? 0.44 * (1 - frac * 0.52) : 0.14);

    // Low tight scatter for fir's delicate floating ribbon
    const scatter = isFir ? 0.035 + rng() * 0.08 : 0.08 + rng() * 0.2;
    const aJit = (rng() - 0.5) * (isFir ? 0.09 : 0.22);
    const yJit = (rng() - 0.5) * scatter;
    const r = baseR + (rng() - 0.45) * scatter;

    positions[i * 3] = Math.cos(angle + aJit) * r;
    positions[i * 3 + 1] = y + yJit;
    positions[i * 3 + 2] = Math.sin(angle + aJit) * r;

    const bright = Math.pow(rng(), isFir ? 3.2 : 2.2);
    tmp.copy(baseCol).lerp(warmWhite, bright);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;

    if (isFir) {
      sizes[i] = bright > 0.78 ? 0.22 + rng() * 0.12 : 0.045 + rng() * 0.065;
    } else {
      sizes[i] = bright > 0.65 ? 0.26 + rng() * 0.18 : 0.08 + rng() * 0.14;
    }
    phases[i] = rng() * Math.PI * 2;
  }

  return { positions, colors, sizes, phases };
}

function sampleStyleFromImage(imageUrl, onReady) {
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
      const bands = 6;
      const stops = [];
      for (let b = 0; b < bands; b += 1) {
        const yStart = Math.floor(h * (0.86 - (b + 1) * (0.72 / bands)));
        const yEnd = Math.floor(h * (0.86 - b * (0.72 / bands)));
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
          stops.push(STYLE_PRESETS.rainbow.stops[b].clone());
        }
      }
      const shadowTint = stops[0].clone().multiplyScalar(0.32);
      onReady({
        mode: "evergreen",
        tiers: 7,
        stops,
        shadowTint,
        sparkleColor: 0xfff0c8,
        garlandColor: 0xffd685,
      });
    } catch {
      onReady(STYLE_PRESETS.rainbow);
    }
  };
  img.onerror = () => onReady(STYLE_PRESETS.rainbow);
  img.src = imageUrl;
}

// =============================================================================
// MAIN EXPORT
// =============================================================================
export function createTree3D({ canvas, onProject, reducedMotion = false }) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !IS_MOBILE,
    alpha: true,
    powerPreference: "high-performance",
  });
  const pixelRatio = Math.min(window.devicePixelRatio || 1, IS_MOBILE ? 1.5 : 2);
  renderer.setPixelRatio(pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();

  const FOV = 36;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  camera.position.set(0, 2.45, 8.9);
  camera.lookAt(0, 2.15, 0);

  // Lighting for toy train props & any optional custom GLB tree
  scene.add(new THREE.HemisphereLight(0xfff1d6, 0x1a3028, 1.35));
  const keyLight = new THREE.DirectionalLight(0xffe1b5, 1.85);
  keyLight.position.set(4.5, 6.5, 4.5);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x9ec8f0, 0.85);
  rimLight.position.set(-5.5, 4.0, -3.5);
  scene.add(rimLight);

  const root = new THREE.Group();
  scene.add(root);

  const proceduralGroup = new THREE.Group();
  root.add(proceduralGroup);

  const customTreeGroup = new THREE.Group();
  root.add(customTreeGroup);

  let activeCustomModel = null;
  let customApexY = TREE_APEX_Y;
  let cachedLetters = [];
  let currentMode = "evergreen";

  // Soft ground contact shadow
  const shadowTex = createGlowTexture("rgba(6, 12, 10, 0.56)", "rgba(6, 12, 10, 0)");
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(5.5, 5.5),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.01;
  root.add(shadowPlane);

  // Shared uniforms for particle shaders
  const shaderUniforms = {
    uPixelRatio: { value: pixelRatio },
    uTime: { value: 0 },
  };

  // --- Particle Trunk ---
  const trunkData = generateTrunkData();
  const trunkGeo = new THREE.BufferGeometry();
  trunkGeo.setAttribute("position", new THREE.BufferAttribute(trunkData.positions, 3));
  trunkGeo.setAttribute("color", new THREE.BufferAttribute(trunkData.colors, 3));
  trunkGeo.setAttribute("aSize", new THREE.BufferAttribute(trunkData.sizes, 1));
  trunkGeo.setAttribute("aPhase", new THREE.BufferAttribute(trunkData.phases, 1));
  trunkGeo.setAttribute("aSparkle", new THREE.BufferAttribute(trunkData.sparkles, 1));

  const foliageMat = new THREE.ShaderMaterial({
    uniforms: shaderUniforms,
    vertexShader: FOLIAGE_VERT,
    fragmentShader: FOLIAGE_FRAG,
    transparent: true,
    depthWrite: true,
    vertexColors: true,
  });

  // Matte inner bark core tucked inside the dense particle trunk so the stem never looks hollow
  const trunkCoreGeo = new THREE.CylinderGeometry(0.18, 0.29, 1.02, 16);
  const trunkCoreMat = new THREE.MeshBasicMaterial({ color: 0x382012 });
  const trunkCore = new THREE.Mesh(trunkCoreGeo, trunkCoreMat);
  trunkCore.position.y = 0.52;
  proceduralGroup.add(trunkCore);

  const trunkPoints = new THREE.Points(trunkGeo, foliageMat);
  proceduralGroup.add(trunkPoints);

  // --- Particle Foliage Canopy ---
  const foliageGeo = new THREE.BufferGeometry();
  const initData = generateFoliageData(STYLE_PRESETS.rainbow);
  foliageGeo.setAttribute("position", new THREE.BufferAttribute(initData.positions, 3));
  foliageGeo.setAttribute("color", new THREE.BufferAttribute(initData.colors, 3));
  foliageGeo.setAttribute("aSize", new THREE.BufferAttribute(initData.sizes, 1));
  foliageGeo.setAttribute("aPhase", new THREE.BufferAttribute(initData.phases, 1));
  foliageGeo.setAttribute("aSparkle", new THREE.BufferAttribute(initData.sparkles, 1));

  const foliagePoints = new THREE.Points(foliageGeo, foliageMat);
  proceduralGroup.add(foliagePoints);

  // --- Golden Stardust Spiral Garland ---
  const garlandGeo = new THREE.BufferGeometry();
  const initGarland = generateGarlandData("evergreen", STYLE_PRESETS.rainbow.garlandColor);
  garlandGeo.setAttribute("position", new THREE.BufferAttribute(initGarland.positions, 3));
  garlandGeo.setAttribute("color", new THREE.BufferAttribute(initGarland.colors, 3));
  garlandGeo.setAttribute("aSize", new THREE.BufferAttribute(initGarland.sizes, 1));
  garlandGeo.setAttribute("aPhase", new THREE.BufferAttribute(initGarland.phases, 1));

  const garlandMat = new THREE.ShaderMaterial({
    uniforms: shaderUniforms,
    vertexShader: GARLAND_VERT,
    fragmentShader: GARLAND_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
  });

  const garlandPoints = new THREE.Points(garlandGeo, garlandMat);
  proceduralGroup.add(garlandPoints);

  // --- Twinkling 4-Point Star Sparkle Sprites across the canopy ---
  const sparkleTex = createSparkleTexture();
  const glintTex = createGlowTexture("rgba(255, 255, 255, 1)", "rgba(255, 255, 255, 0)");
  const sparkleSprites = [];
  const sparkleRng = mulberry32(77331);
  for (let i = 0; i < SPARKLE_COUNT; i += 1) {
    const isTiny = i > 58;
    const mat = new THREE.SpriteMaterial({
      map: sparkleTex,
      color: 0xfff2cf,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    const baseScale = isTiny ? 0.1 + sparkleRng() * 0.09 : 0.2 + sparkleRng() * 0.14;
    sprite.scale.set(baseScale, baseScale, 1);
    proceduralGroup.add(sprite);
    sparkleSprites.push({
      sprite,
      baseScale,
      phase: sparkleRng() * Math.PI * 2,
      speed: 1.5 + sparkleRng() * 2.4,
      frac: Math.pow(sparkleRng(), 1.3),
      angle: sparkleRng() * Math.PI * 2,
      offset: 0.04 + sparkleRng() * 0.12,
    });
  }

  function placeSparkles(mode, colorHex) {
    const isFir = mode === "fir";
    const col = new THREE.Color(colorHex);
    for (let i = 0; i < sparkleSprites.length; i += 1) {
      const s = sparkleSprites[i];
      if (isFir && i >= 120) {
        s.sprite.visible = false;
        continue;
      }
      s.sprite.visible = true;
      const targetMap = isFir ? glintTex : sparkleTex;
      if (s.sprite.material.map !== targetMap) {
        s.sprite.material.map = targetMap;
        s.sprite.material.needsUpdate = true;
      }
      const y = TREE_BASE_Y + 0.18 + s.frac * (TREE_HEIGHT - 0.34);
      const r = silhouetteRadiusAt(y, mode) + (isFir ? 0.02 + (s.offset * 0.3) : s.offset);
      s.sprite.position.set(Math.cos(s.angle) * r, y, Math.sin(s.angle) * r);
      s.sprite.material.color.copy(col);
      s.activeScale = isFir ? (0.05 + (i % 11) * 0.0045) : s.baseScale;
      s.sprite.scale.set(s.activeScale, s.activeScale, 1);
    }
  }

  function applyPreset(preset) {
    currentMode = preset.mode || "evergreen";
    const data = generateFoliageData(preset);
    foliageGeo.attributes.position.array.set(data.positions);
    foliageGeo.attributes.color.array.set(data.colors);
    foliageGeo.attributes.aSize.array.set(data.sizes);
    foliageGeo.attributes.aPhase.array.set(data.phases);
    foliageGeo.attributes.aSparkle.array.set(data.sparkles);
    foliageGeo.attributes.position.needsUpdate = true;
    foliageGeo.attributes.color.needsUpdate = true;
    foliageGeo.attributes.aSize.needsUpdate = true;
    foliageGeo.attributes.aPhase.needsUpdate = true;
    foliageGeo.attributes.aSparkle.needsUpdate = true;
    foliageGeo.setDrawRange(0, data.count || FOLIAGE_COUNT);
    foliageGeo.computeBoundingSphere();

    // Adjust trunk radius (~0.04 * TREE_HEIGHT) and height for "fir" ONLY
    if (currentMode === "fir") {
      const targetScaleXZ = (0.04 * TREE_HEIGHT) / 0.29;
      trunkPoints.scale.set(targetScaleXZ, 0.72, targetScaleXZ);
      trunkCore.scale.set(targetScaleXZ, 0.72, targetScaleXZ);
      trunkCore.position.y = 0.37;
    } else {
      trunkPoints.scale.set(1, 1, 1);
      trunkCore.scale.set(1, 1, 1);
      trunkCore.position.y = 0.52;
    }

    const gData = generateGarlandData(currentMode, preset.garlandColor || 0xffd584);
    garlandGeo.attributes.position.array.set(gData.positions);
    garlandGeo.attributes.color.array.set(gData.colors);
    garlandGeo.attributes.aSize.array.set(gData.sizes);
    garlandGeo.attributes.aPhase.array.set(gData.phases);
    garlandGeo.attributes.position.needsUpdate = true;
    garlandGeo.attributes.color.needsUpdate = true;
    garlandGeo.attributes.aSize.needsUpdate = true;
    garlandGeo.attributes.aPhase.needsUpdate = true;

    placeSparkles(currentMode, preset.sparkleColor || 0xffe8b0);

    // Keep ornaments hugged to the active silhouette shape
    if (cachedLetters.length > 0 && !activeCustomModel) {
      setOrnaments(cachedLetters);
    }
  }

  function applyStyle(styleId, imageUrl = "") {
    if (STYLE_PRESETS[styleId]) {
      applyPreset(STYLE_PRESETS[styleId]);
      return;
    }
    if (imageUrl) {
      sampleStyleFromImage(imageUrl, (preset) => applyPreset(preset));
      return;
    }
    applyPreset(STYLE_PRESETS.rainbow);
  }

  applyStyle("rainbow");

  // GLTF + local Draco loader (for toy train props & optional custom tree GLB)
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath("./assets/tree-3d/draco/");
  const gltfLoader = new GLTFLoader();
  gltfLoader.setDRACOLoader(dracoLoader);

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
  function surfaceRadiusAt(y, angle) {
    if (!activeCustomModel) return silhouetteRadiusAt(y, currentMode);
    const dir = new THREE.Vector3(-Math.cos(angle), 0, -Math.sin(angle));
    const origin = new THREE.Vector3(Math.cos(angle) * 6, y, Math.sin(angle) * 6);
    raycaster.set(origin, dir);
    const hits = raycaster.intersectObject(activeCustomModel, true);
    if (hits.length > 0) {
      const p = hits[0].point;
      return Math.hypot(p.x, p.z);
    }
    return silhouetteRadiusAt(y, currentMode);
  }

  let ornamentAnchors = [];
  function setOrnaments(letters) {
    cachedLetters = letters;
    ornamentAnchors = letters.map((letter, i) => {
      const n = letters.length;
      if (n === 1) {
        const y = 2.55;
        const r = Math.max(0.18, surfaceRadiusAt(y, Math.PI / 2) - 0.04);
        return { id: letter.id, local: new THREE.Vector3(0, y, r) };
      }
      const frac = i / Math.max(1, n - 1);
      const y = TREE_BASE_Y + 0.56 + (1 - frac) * (customApexY - TREE_BASE_Y - 1.32);
      const angle = i * 2.3999632;
      const r = Math.max(0.14, surfaceRadiusAt(y, angle) - 0.04);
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

    const box = new THREE.Box3().setFromObject(sceneObj);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const scale = size.y > 0.001 ? TREE_APEX_Y / size.y : 1;
    sceneObj.scale.multiplyScalar(scale);
    sceneObj.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    sceneObj.updateMatrixWorld(true);

    const fittedBox = new THREE.Box3().setFromObject(sceneObj);
    customApexY = fittedBox.max.y;
    topperLocal.set(0, customApexY + 0.06, 0);

    customTreeGroup.add(sceneObj);
    activeCustomModel = sceneObj;
    proceduralGroup.visible = false;

    if (cachedLetters.length > 0) setOrnaments(cachedLetters);
  }

  function clearCustomModel() {
    if (activeCustomModel) {
      customTreeGroup.remove(activeCustomModel);
      activeCustomModel = null;
    }
    customApexY = TREE_APEX_Y;
    topperLocal.set(0, TREE_APEX_Y - 0.04, 0);
    proceduralGroup.visible = true;
    if (cachedLetters.length > 0) setOrnaments(cachedLetters);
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

  fetch(CUSTOM_TREE_MODEL_URL, { method: "HEAD" })
    .then((res) => (res.ok ? loadCustomTreeUrl(CUSTOM_TREE_MODEL_URL) : null))
    .catch(() => {});

  // Orbit / rotation state
  let yaw = 0.14;
  let targetYaw = 0.14;
  let pitch = 0.02;
  let targetPitch = 0.02;
  let zoomZ = 8.9;
  let targetZoomZ = 8.9;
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

  let cachedRect = null;
  function resize() {
    const rect = canvas.getBoundingClientRect();
    cachedRect = rect;
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    const nextPR = Math.min(window.devicePixelRatio || 1, IS_MOBILE ? 1.5 : 2);
    renderer.setPixelRatio(nextPR);
    shaderUniforms.uPixelRatio.value = nextPR;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  const topperLocal = new THREE.Vector3(0, TREE_APEX_Y - 0.04, 0);
  const worldPos = new THREE.Vector3();
  const ndc = new THREE.Vector3();
  const centerAtY = new THREE.Vector3();
  const fovTan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));

  // Pre-allocated pool for visible ornaments so large letter counts cause zero GC churn
  const visibleOrnaments = [];
  const ornamentObjPool = [];
  const CULL_FACING_MIN = -0.18;

  function projectPointInto(localVec, rect, out) {
    worldPos.copy(localVec).applyMatrix4(root.matrixWorld);

    const dist = Math.max(0.5, camera.position.distanceTo(worldPos));
    centerAtY.set(0, worldPos.y, 0);
    const centerDist = camera.position.distanceTo(centerAtY);
    const localR = Math.hypot(localVec.x, localVec.z);
    const rawFacing = localR > 0.05 ? (centerDist - dist) / localR : 1;
    const facing = Math.max(-1, Math.min(1, rawFacing));

    // Fast backface cull: skip NDC projection completely for ornaments behind the tree
    if (out && facing <= CULL_FACING_MIN) {
      return false;
    }

    ndc.copy(worldPos).project(camera);
    // Frustum cull: skip ornaments scrolled/zoomed well off-screen
    if (out && (ndc.x < -1.18 || ndc.x > 1.18 || ndc.y < -1.18 || ndc.y > 1.18 || ndc.z > 1)) {
      return false;
    }

    const x = rect.left + (ndc.x * 0.5 + 0.5) * rect.width;
    const y = rect.top + (-ndc.y * 0.5 + 0.5) * rect.height;
    const pxPerUnit = (rect.height * 0.5) / fovTan / dist;

    if (out) {
      out.x = x;
      out.y = y;
      out.dist = dist;
      out.pxPerUnit = pxPerUnit;
      out.facing = facing;
      return true;
    }
    return { x, y, dist, pxPerUnit, facing };
  }

  function projectPoint(localVec, rect) {
    return projectPointInto(localVec, rect, null);
  }

  let rafId = 0;
  let lastTime = performance.now();

  function animate(now) {
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (paused) return;

    if (autoSpin && !isDragging && !paused) {
      targetYaw += dt * 0.24;
    }

    yaw += (targetYaw - yaw) * Math.min(1, dt * 7);
    pitch += (targetPitch - pitch) * Math.min(1, dt * 7);
    zoomZ += (targetZoomZ - zoomZ) * Math.min(1, dt * 7);

    root.rotation.y = yaw;
    // Narrow (portrait) screens: move the camera back so the whole tree fits
    const fit = Math.max(1, 0.85 / camera.aspect);
    camera.position.set(0, 2.35 + pitch * 2.8, zoomZ * fit);
    camera.lookAt(0, 2.15, 0);

    if (trainCars && !reducedMotion && !paused) {
      trainGroup.rotation.y -= dt * 0.42;
    }

    if (!reducedMotion && proceduralGroup.visible) {
      const t = now * 0.001;
      shaderUniforms.uTime.value = t;

      for (const s of sparkleSprites) {
        const pulse = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
        const flash = Math.pow(pulse, 3.0);
        s.sprite.material.opacity = 0.14 + flash * 0.86;
        const sc = (s.activeScale || s.baseScale) * (0.65 + flash * 0.85);
        s.sprite.scale.set(sc, sc, 1);
      }
    }

    root.updateMatrixWorld();
    renderer.render(scene, camera);

    if (onProject && !paused) {
      const rect = cachedRect || (cachedRect = canvas.getBoundingClientRect());
      const topper = projectPoint(topperLocal, rect);
      visibleOrnaments.length = 0;
      let visCount = 0;
      for (let i = 0; i < ornamentAnchors.length; i += 1) {
        const a = ornamentAnchors[i];
        let slot = ornamentObjPool[visCount];
        if (!slot) {
          slot = { id: "", x: 0, y: 0, dist: 0, pxPerUnit: 0, facing: 0 };
          ornamentObjPool[visCount] = slot;
        }
        if (projectPointInto(a.local, rect, slot)) {
          slot.id = a.id;
          visibleOrnaments[visCount] = slot;
          visCount += 1;
        }
      }
      onProject({ topper, ornaments: visibleOrnaments, rect });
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
      foliageGeo.dispose();
      trunkGeo.dispose();
      trunkCoreGeo.dispose();
      trunkCoreMat.dispose();
      garlandGeo.dispose();
      foliageMat.dispose();
      garlandMat.dispose();
      sparkleTex.dispose();
      glintTex.dispose();
      shadowTex.dispose();
      dracoLoader.dispose();
      renderer.dispose();
    },
  };
}
