import * as THREE from 'three';
import { makeRng } from './textures.js';
import { ART_CATALOG, generateOilPainting } from './paintings.js';

export const TOWER = {
  groundY: 4.0,
  topY: 28.0,
  innerR: 4.65,
  coreR: 1.05,
  maxTheta: 7.0 * Math.PI, // 3.5 full turns
  landings: [1.4 * Math.PI, 2.8 * Math.PI, 4.2 * Math.PI, 5.6 * Math.PI],
  landingHalf: 0.14 * Math.PI,
};
TOWER.totalFlat = TOWER.landings.length * TOWER.landingHalf * 2;
TOWER.climbSpan = TOWER.maxTheta - TOWER.totalFlat;

export function stairHeightAt(theta) {
  if (theta <= 0) return TOWER.groundY;
  if (theta >= TOWER.maxTheta) return TOWER.topY;
  let flat = 0;
  for (let i = 0; i < TOWER.landings.length; i++) {
    const a = TOWER.landings[i] - TOWER.landingHalf;
    const b = TOWER.landings[i] + TOWER.landingHalf;
    if (theta > a) flat += Math.min(theta, b) - a;
  }
  const effective = Math.max(0, theta - flat);
  return TOWER.groundY + (TOWER.topY - TOWER.groundY) * (effective / TOWER.climbSpan);
}

export function oceanWaveHeight(x, z, time) {
  const w1 = Math.sin(x * 0.085 + time * 1.45) * 0.44;
  const w2 = Math.cos(z * 0.11 - time * 1.2 + x * 0.04) * 0.36;
  const w3 = Math.sin((x * 0.17 - z * 0.14) + time * 2.15) * 0.19;
  return w1 + w2 + w3;
}

const RELIC_POOL = [
  { name: 'Brass Storm Sextant', kind: 'astrolabe', note: 'Its vernier scale is frozen on the night the SS Aurelia vanished.' },
  { name: 'Abyssal Black Pearl', kind: 'pearl', note: 'Warm inside your palm, pulsing faintly in rhythm with the ocean swell.' },
  { name: 'Haunted Mariner’s Compass', kind: 'compass', note: 'The needle ignores north and points steadily toward the top of the tower.' },
  { name: 'Storm-Glass Vial', kind: 'vial', note: 'Crystalline feathers churn violently inside—a fierce gale is upon us.' },
  { name: 'Tarnished Silver Astrolabe', kind: 'astrolabe', note: 'Engraved with tidal charts for a moonless northern sea.' },
  { name: 'Obsidian Cat Key', kind: 'key', note: 'Heavy as iron, slick with sea-salt, etched with a tiny crescent cat.' },
  { name: 'Keeper’s Brass Spyglass', kind: 'spyglass', note: 'Through its cracked lens the distant storm horizon looks far too close.' },
  { name: 'Cursed Spanish Doubloon', kind: 'compass', note: 'Stamped 1692; faint whispers echo when you turn it in the lantern light.' },
  { name: 'Glowstone Reef Idol', kind: 'pearl', note: 'Carved from pale reef bone; guarantees a clean plunge into the deep.' },
  { name: 'Alchemist’s Brine Flask', kind: 'vial', note: 'Luminescent sea-fire swirls inside the stoppered crystal.' },
  { name: 'Skeleton Vault Key', kind: 'key', note: 'Bears the ward stamp of Blackreef Lantern Room, 1842.' },
  { name: 'Gilded Admiral’s Glass', kind: 'spyglass', note: 'Tarnished brass tube engraved with the motto: WATCH THE SWELL.' },
];

// Helper to build a custom BufferGeometry from quads for exact cylindrical walls with window cutouts
function buildCylinderWallWithWindows(windowSet, SEG_T, SEG_Y) {
  const pos = [], norm = [], uv = [], col = [], idx = [];
  let vc = 0;
  const pushQuad = (p0, p1, p2, p3, u0, v0, u1, v1, rgb) => {
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
    const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    const pts = [p0, p1, p2, p3];
    const uvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    const base = vc;
    for (let i = 0; i < 4; i++) {
      pos.push(pts[i][0], pts[i][1], pts[i][2]);
      norm.push(nx, ny, nz);
      uv.push(uvs[i][0], uvs[i][1]);
      col.push(rgb[0], rgb[1], rgb[2]);
      vc++;
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  const rIn = TOWER.innerR;
  for (let iy = 0; iy < SEG_Y; iy++) {
    const y0 = TOWER.groundY + iy, y1 = y0 + 1.0;
    const f0 = iy / SEG_Y, f1 = (iy + 1) / SEG_Y;
    const rOut0 = 5.85 * (1 - f0) + 5.10 * f0;
    const rOut1 = 5.85 * (1 - f1) + 5.10 * f1;
    const isLightBand = (Math.floor(iy / 4) % 2 === 1);
    const extCol = isLightBand ? [0.92, 0.90, 0.85] : [0.34, 0.37, 0.42];
    const intCol = [0.80, 0.77, 0.74];

    for (let s = 0; s < SEG_T; s++) {
      const a0 = (s / SEG_T) * Math.PI * 2;
      const a1 = ((s + 1) / SEG_T) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const isWin = windowSet.has(`${s}_${iy}`);

      if (!isWin) {
        // Interior wall
        pushQuad([c1 * rIn, y0, s1 * rIn], [c0 * rIn, y0, s0 * rIn], [c0 * rIn, y1, s0 * rIn], [c1 * rIn, y1, s1 * rIn],
          s * 0.35, iy * 0.5, (s + 1) * 0.35, (iy + 1) * 0.5, intCol);
        // Exterior wall
        pushQuad([c0 * rOut0, y0, s0 * rOut0], [c1 * rOut0, y0, s1 * rOut0], [c1 * rOut1, y1, s1 * rOut1], [c0 * rOut1, y1, s0 * rOut1],
          s * 0.4, iy * 0.5, (s + 1) * 0.4, (iy + 1) * 0.5, extCol);
      } else {
        // Solid double-sided deep stone window embrasure
        const leftOpen = !windowSet.has(`${(s - 1 + SEG_T) % SEG_T}_${iy}`);
        const rightOpen = !windowSet.has(`${(s + 1) % SEG_T}_${iy}`);
        const botOpen = !windowSet.has(`${s}_${iy - 1}`);
        const topOpen = !windowSet.has(`${s}_${iy + 1}`);
        const jc = [0.58, 0.60, 0.65];
        if (leftOpen) {
          pushQuad([c0 * rIn, y0, s0 * rIn], [c0 * rOut0, y0, s0 * rOut0], [c0 * rOut1, y1, s0 * rOut1], [c0 * rIn, y1, s0 * rIn], 0, 0, 0.6, 0.6, jc);
          pushQuad([c0 * rOut0, y0, s0 * rOut0], [c0 * rIn, y0, s0 * rIn], [c0 * rIn, y1, s0 * rIn], [c0 * rOut1, y1, s0 * rOut1], 0, 0, 0.6, 0.6, jc);
        }
        if (rightOpen) {
          pushQuad([c1 * rOut0, y0, s1 * rOut0], [c1 * rIn, y0, s1 * rIn], [c1 * rIn, y1, s1 * rIn], [c1 * rOut1, y1, s1 * rOut1], 0, 0, 0.6, 0.6, jc);
          pushQuad([c1 * rIn, y0, s1 * rIn], [c1 * rOut0, y0, s1 * rOut0], [c1 * rOut1, y1, s1 * rOut1], [c1 * rIn, y1, s1 * rIn], 0, 0, 0.6, 0.6, jc);
        }
        if (botOpen) {
          pushQuad([c0 * rIn, y0, s0 * rIn], [c1 * rIn, y0, s1 * rIn], [c1 * rOut0, y0, s1 * rOut0], [c0 * rOut0, y0, s0 * rOut0], 0, 0, 0.6, 0.6, [0.54, 0.56, 0.60]);
          pushQuad([c1 * rIn, y0, s1 * rIn], [c0 * rIn, y0, s0 * rIn], [c0 * rOut0, y0, s0 * rOut0], [c1 * rOut0, y0, s1 * rOut0], 0, 0, 0.6, 0.6, [0.54, 0.56, 0.60]);
        }
        if (topOpen) {
          pushQuad([c1 * rIn, y1, s1 * rIn], [c0 * rIn, y1, s0 * rIn], [c0 * rOut1, y1, s0 * rOut1], [c1 * rOut1, y1, s1 * rOut1], 0, 0, 0.6, 0.6, [0.46, 0.48, 0.54]);
          pushQuad([c0 * rIn, y1, s0 * rIn], [c1 * rIn, y1, s1 * rIn], [c1 * rOut1, y1, s1 * rOut1], [c0 * rOut1, y1, s0 * rOut1], 0, 0, 0.6, 0.6, [0.46, 0.48, 0.54]);
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

// Build bespoke recognizable 3D relics inside opened sea chests
function buildRelicMesh(kind, goldMat, glowCol) {
  const g = new THREE.Group();
  const glowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(...glowCol),
    emissive: new THREE.Color(...glowCol),
    emissiveIntensity: 2.2,
    roughness: 0.15,
    metalness: 0.4,
  });

  if (kind === 'astrolabe') {
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.016, 10, 24), goldMat);
    const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.013, 10, 24), goldMat);
    r2.rotation.y = Math.PI * 0.5;
    const r3 = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.01, 8, 20), goldMat);
    r3.rotation.x = Math.PI * 0.45;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), glowMat);
    g.add(r1, r2, r3, core);
  } else if (kind === 'pearl') {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 16), glowMat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.014, 8, 24), goldMat);
    ring.rotation.x = Math.PI * 0.35;
    g.add(orb, ring);
  } else if (kind === 'compass') {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.036, 20), goldMat);
    disc.rotation.x = Math.PI * 0.22;
    const needle = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.2, 4), glowMat);
    needle.position.y = 0.03;
    needle.rotation.z = Math.PI * 0.5;
    g.add(disc, needle);
  } else if (kind === 'vial') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.19, 14), glowMat);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.045, 0.07, 12), goldMat);
    neck.position.y = 0.13;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), goldMat);
    cap.position.y = 0.175;
    g.add(body, neck, cap);
  } else if (kind === 'key') {
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 8, 16), goldMat);
    bow.position.y = 0.11;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.24, 8), goldMat);
    shaft.position.y = -0.05;
    const bit = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.018), glowMat);
    bit.position.set(0.035, -0.13, 0);
    g.add(bow, shaft, bit);
  } else {
    // spyglass
    const t1 = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.18, 14), goldMat);
    const t2 = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.14, 14), goldMat);
    t2.position.y = 0.13;
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 8), glowMat);
    lens.position.y = -0.095;
    g.rotation.z = 0.55;
    g.add(t1, t2, lens);
  }
  return g;
}

// Build High-Detail Sculpted Articulated 3D Black Cat
function buildBlackCat(catEyeTex) {
  const root = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({
    color: 0x0b0c12,
    roughness: 0.44,
    metalness: 0.12,
  });
  const innerEarMat = new THREE.MeshStandardMaterial({ color: 0x2c171b, roughness: 0.7 });
  const eyeMat = new THREE.MeshStandardMaterial({
    map: catEyeTex,
    emissive: new THREE.Color(0xcce628),
    emissiveMap: catEyeTex,
    emissiveIntensity: 2.3,
    roughness: 0.12,
    metalness: 0.05,
  });
  const whiskerMat = new THREE.MeshBasicMaterial({ color: 0x6f7684 });

  // Sleek torso (chest + waist + muscular haunches)
  const body = new THREE.Group();
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 14), furMat);
  chest.scale.set(0.95, 1.0, 1.25); chest.position.set(0, 0.02, 0.14);
  const waist = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.24, 8, 16), furMat);
  waist.rotation.x = Math.PI * 0.5; waist.position.set(0, 0.01, -0.02);
  const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.142, 18, 14), furMat);
  haunch.scale.set(0.98, 1.02, 1.18); haunch.position.set(0, 0.02, -0.17);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.095, 0.14, 12), furMat);
  neck.position.set(0, 0.11, 0.24); neck.rotation.x = 0.35;
  body.add(chest, waist, haunch, neck);
  root.add(body);

  // Sculpted feline head, pointed ears, glowing slit-pupil eyes & whiskers
  const head = new THREE.Group();
  head.position.set(0, 0.18, 0.30);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.118, 18, 14), furMat);
  skull.scale.set(1.06, 0.94, 1.02);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), furMat);
  muzzle.scale.set(1.1, 0.78, 1.05); muzzle.position.set(0, -0.03, 0.095);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), innerEarMat);
  nose.position.set(0, -0.018, 0.148);
  head.add(skull, muzzle, nose);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.115, 6), furMat);
    ear.position.set(side * 0.072, 0.115, -0.01);
    ear.rotation.z = -side * 0.22;
    ear.rotation.x = 0.14;
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.075, 5), innerEarMat);
    inner.position.set(side * 0.070, 0.11, 0.012);
    inner.rotation.copy(ear.rotation);
    head.add(ear, inner);

    // Glowing golden-emerald eye oriented forward (+Z)
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), eyeMat);
    eye.scale.set(1.12, 0.82, 0.65);
    eye.position.set(side * 0.048, 0.016, 0.105);
    eye.rotation.y = side * 0.22 - Math.PI * 0.5; // align UV center forward
    head.add(eye);

    // Delicate whiskers
    for (let w = -1; w <= 1; w++) {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.001, 0.12, 4), whiskerMat);
      wh.position.set(side * 0.085, -0.028 + w * 0.012, 0.115);
      wh.rotation.z = Math.PI * 0.5 + side * w * 0.15;
      wh.rotation.y = -side * 0.25;
      head.add(wh);
    }
  }
  root.add(head);

  // 4 Articulated Legs (upper + lower + paw)
  const legs = [];
  [
    [-0.085, 0.0, 0.18, 1],
    [0.085, 0.0, 0.18, -1],
    [-0.09, 0.0, -0.18, -1],
    [0.09, 0.0, -0.18, 1],
  ].forEach(([lx, ly, lz, phaseSign]) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, ly, lz);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.11, 6, 10), furMat);
    upper.position.y = -0.08;
    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.12, 6, 10), furMat);
    lower.position.set(0, -0.20, 0.01);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), furMat);
    paw.scale.set(0.95, 0.55, 1.35);
    paw.position.set(0, -0.275, 0.028);
    legPivot.add(upper, lower, paw);
    root.add(legPivot);
    legs.push({ pivot: legPivot, phaseSign });
  });

  // 6-Segment Sinuous Tail
  const tailSegments = [];
  let parent = root;
  for (let s = 0; s < 6; s++) {
    const piv = new THREE.Group();
    if (s === 0) {
      piv.position.set(0, 0.07, -0.28);
      piv.rotation.x = -0.52;
    } else {
      piv.position.set(0, 0.095, 0);
    }
    const seg = new THREE.Mesh(new THREE.CapsuleGeometry(0.022 - s * 0.0022, 0.085, 5, 8), furMat);
    seg.position.y = 0.05;
    piv.add(seg);
    parent.add(piv);
    tailSegments.push(piv);
    parent = piv;
  }

  // Subtle cat eye point light so you catch a faint eerie glint in the dark
  const eyeGlow = new THREE.PointLight(0xd9f050, 0.55, 3.2);
  eyeGlow.position.set(0, 0.22, 0.42);
  root.add(eyeGlow);

  return { root, head, legs, tailSegments };
}

export function buildStormWorld(scene, pbr, seed, maxAniso = 8) {
  const rng = makeRng(seed);
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  // Shared PBR Materials
  const matStone = new THREE.MeshStandardMaterial({
    map: pbr.stone.map,
    normalMap: pbr.stone.normalMap,
    normalScale: new THREE.Vector2(0.88, 0.88),
    roughnessMap: pbr.stone.roughnessMap,
    roughness: 0.94,
    metalness: 0.04,
    vertexColors: true,
  });
  const matStonePlain = new THREE.MeshStandardMaterial({
    map: pbr.stone.map,
    normalMap: pbr.stone.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: pbr.stone.roughnessMap,
    roughness: 0.90,
    metalness: 0.04,
    color: 0xbcb8b2,
  });
  const matWood = new THREE.MeshStandardMaterial({
    map: pbr.wood.map,
    normalMap: pbr.wood.normalMap,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: pbr.wood.roughnessMap,
    roughness: 0.82,
    metalness: 0.05,
    color: 0xd8c6b2,
  });
  const matDarkWood = new THREE.MeshStandardMaterial({
    map: pbr.wood.map,
    normalMap: pbr.wood.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: pbr.wood.roughnessMap,
    roughness: 0.72,
    metalness: 0.06,
    color: 0x6f4b34,
  });
  const matMahogany = new THREE.MeshStandardMaterial({
    map: pbr.wood.map,
    normalMap: pbr.wood.normalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.42,
    metalness: 0.08,
    color: 0x5c241d,
  });
  const matIron = new THREE.MeshStandardMaterial({
    map: pbr.metal.map,
    normalMap: pbr.metal.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.44,
    metalness: 0.86,
    color: 0x3b404c,
  });
  const matBrass = new THREE.MeshStandardMaterial({
    map: pbr.metal.map,
    normalMap: pbr.metal.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.28,
    metalness: 0.92,
    color: 0xd8ab56,
  });
  const matCopperDome = new THREE.MeshStandardMaterial({
    map: pbr.metal.map,
    normalMap: pbr.metal.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.54,
    metalness: 0.65,
    color: 0x2f685c,
  });
  const matRock = new THREE.MeshStandardMaterial({
    map: pbr.rock.map,
    normalMap: pbr.rock.normalMap,
    normalScale: new THREE.Vector2(1.85, 1.85),
    roughnessMap: pbr.rock.roughnessMap,
    roughness: 0.78,
    metalness: 0.08,
    color: 0x7b8696,
  });
  const matGlass = new THREE.MeshPhysicalMaterial({
    color: 0x8bb4d4,
    roughness: 0.14,
    metalness: 0.1,
    transmission: 0.0,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
  });
  const matFlame = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.65, 0.65) });
  const matBeacon = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 2.2, 2.6) });

  // ============================================================================
  // A. STORMY SKY DOME SHADER & GERSTNER WAVE OCEAN SHADER
  // ============================================================================
  const skyUniforms = {
    uTime: { value: 0 },
    uLightning: { value: 0 },
    uLightningDir: { value: new THREE.Vector3(-0.6, 0.45, -0.6) },
  };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform float uTime;
      uniform float uLightning;
      uniform vec3 uLightningDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), f.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = p * 2.07 + vec2(13.1, 7.4);
          a *= 0.5;
        }
        return v;
      }
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 horizon = vec3(0.036, 0.058, 0.105);
        vec3 zenith  = vec3(0.008, 0.014, 0.030);
        vec3 col = mix(horizon, zenith, pow(h, 0.52));

        vec2 uv = d.xz / (max(d.y, 0.06) + 0.18);
        float c1 = fbm(uv * 1.15 + vec2(uTime * 0.028, -uTime * 0.015));
        float c2 = fbm(uv * 2.55 - vec2(uTime * 0.044, uTime * 0.022));
        float clouds = smoothstep(0.25, 0.82, c1 * 0.65 + c2 * 0.45) * smoothstep(-0.04, 0.24, h);

        vec3 cloudDark = vec3(0.012, 0.020, 0.038);
        vec3 cloudEdge = vec3(0.09, 0.14, 0.24) + vec3(0.75, 0.90, 1.25) * uLightning;
        col = mix(col, mix(cloudDark, cloudEdge, c2 * 0.68), clouds * 0.9);

        // Eerie silver moon peering through racing clouds
        vec3 moonDir = normalize(vec3(-0.55, 0.50, -0.44));
        float mDot = max(dot(d, moonDir), 0.0);
        float moonDisc = smoothstep(0.9968, 0.9986, mDot) * (1.0 - clouds * 0.62);
        float moonHalo = pow(mDot, 14.0) * 0.34 + pow(mDot, 120.0) * 0.65;
        col += vec3(0.82, 0.90, 1.05) * (moonDisc * 2.2 + moonHalo * (1.0 - clouds * 0.42));

        // Sheet lightning illumination behind clouds
        float strike = pow(max(dot(d, normalize(uLightningDir)), 0.0), 3.5);
        col += vec3(0.55, 0.72, 1.15) * uLightning * (0.28 + 1.45 * strike) * (0.35 + 0.85 * clouds);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(320, 32, 20), skyMat);
  worldGroup.add(skyDome);

  // High-density Radial Gerstner Wave Ocean
  const oceanUniforms = {
    uTime: { value: 0 },
    uLightning: { value: 0 },
    uBeamDir: { value: new THREE.Vector3(0, -0.07, 1) },
    uBeamOrigin: { value: new THREE.Vector3(0, TOWER.topY + 2.6, 0) },
    uUnderwater: { value: 0 },
  };
  const oceanGeo = new THREE.BufferGeometry();
  {
    const RINGS = 84, SEGS = 112;
    const pos = [], idx = [];
    for (let r = 0; r <= RINGS; r++) {
      const t = r / RINGS;
      const rad = 5.2 + Math.pow(t, 2.22) * 340.0;
      for (let s = 0; s <= SEGS; s++) {
        const a = (s / SEGS) * Math.PI * 2;
        pos.push(Math.cos(a) * rad, 0, Math.sin(a) * rad);
      }
    }
    const stride = SEGS + 1;
    for (let r = 0; r < RINGS; r++) {
      for (let s = 0; s < SEGS; s++) {
        const a = r * stride + s, b = a + stride;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    oceanGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    oceanGeo.setIndex(idx);
  }
  const oceanMat = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    uniforms: oceanUniforms,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec3 vNorm;
      varying float vFoam;
      void main() {
        vec3 p = position;
        float dist = length(p.xz);
        float damp = clamp((dist - 5.5) / 8.0, 0.25, 1.0);
        float t = uTime;
        float w1 = sin(p.x * 0.085 + t * 1.45);
        float w2 = cos(p.z * 0.11 - t * 1.2 + p.x * 0.04);
        float w3 = sin((p.x * 0.17 - p.z * 0.14) + t * 2.15);
        float w4 = cos((p.x * 0.30 + p.z * 0.25) - t * 2.9);
        float h = (w1 * 0.44 + w2 * 0.36 + w3 * 0.19 + w4 * 0.09) * damp;
        p.y += h;

        float dx = (cos(p.x * 0.085 + t * 1.45) * 0.085 * 0.44
                  - sin(p.z * 0.11 - t * 1.2 + p.x * 0.04) * 0.04 * 0.36
                  + cos((p.x * 0.17 - p.z * 0.14) + t * 2.15) * 0.17 * 0.19
                  - sin((p.x * 0.30 + p.z * 0.25) - t * 2.9) * 0.30 * 0.09) * damp;
        float dz = (-sin(p.z * 0.11 - t * 1.2 + p.x * 0.04) * 0.11 * 0.36
                  - cos((p.x * 0.17 - p.z * 0.14) + t * 2.15) * 0.14 * 0.19
                  - sin((p.x * 0.30 + p.z * 0.25) - t * 2.9) * 0.25 * 0.09) * damp;

        vNorm = normalize(vec3(-dx * 1.9, 1.0, -dz * 1.9));
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vFoam = smoothstep(0.32, 0.88, h) + smoothstep(16.5, 8.2, dist) * (0.58 + 0.42 * sin(t * 2.7 - dist * 1.25));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uLightning;
      uniform vec3 uBeamDir;
      uniform vec3 uBeamOrigin;
      uniform float uUnderwater;
      varying vec3 vWorldPos;
      varying vec3 vNorm;
      varying float vFoam;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), f.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), f.x), f.y);
      }

      void main() {
        vec3 N = normalize(vNorm);
        float n1 = noise(vWorldPos.xz * 0.65 + vec2(uTime * 0.85, -uTime * 0.55));
        float n2 = noise(vWorldPos.xz * 1.55 + vec2(-uTime * 0.95, uTime * 0.72));
        N = normalize(N + vec3((n1 - 0.5) * 0.24, 0.0, (n2 - 0.5) * 0.24));
        if (uUnderwater > 0.5) N = -N;

        vec3 V = normalize(cameraPosition - vWorldPos + vec3(1e-5));
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.0);

        vec3 deepCol = vec3(0.008, 0.028, 0.052);
        vec3 shallowCol = vec3(0.022, 0.095, 0.125);
        vec3 skyRefl = mix(vec3(0.045, 0.085, 0.155), vec3(0.55, 0.72, 1.05), uLightning * 0.9);
        vec3 col = mix(deepCol, shallowCol, clamp(vFoam * 0.35, 0.0, 1.0));
        col = mix(col, skyRefl, clamp(fresnel * 0.94, 0.06, 0.96));

        vec3 moonDir = normalize(vec3(-0.55, 0.50, -0.44));
        vec3 H = normalize(moonDir + V);
        float moonSpec = pow(max(dot(N, H), 0.0), 96.0) * (1.2 + uLightning * 3.0);
        col += vec3(0.68, 0.84, 1.15) * moonSpec;

        // Rotating golden lighthouse beam reflection across churning sea!
        vec3 toPt = normalize(vWorldPos - uBeamOrigin);
        float beamAlign = abs(dot(normalize(toPt.xz), normalize(uBeamDir.xz)));
        float beamGlow = smoothstep(0.952, 0.998, beamAlign) * exp(-length(vWorldPos.xz) * 0.0082);
        col += vec3(1.55, 1.15, 0.55) * beamGlow * (0.4 + 0.8 * max(dot(N, normalize(vec3(-vWorldPos.x, 28.0, -vWorldPos.z))), 0.0));

        float foamNoise = noise(vWorldPos.xz * 0.88 + vec2(uTime * 0.45, uTime * 0.25));
        float foamMask = smoothstep(0.42, 0.96, vFoam * (0.65 + 0.7 * foamNoise));
        vec3 foamCol = mix(vec3(0.32, 0.42, 0.52), vec3(0.95, 1.0, 1.1), uLightning * 0.85);
        col = mix(col, foamCol, clamp(foamMask * 0.82, 0.0, 0.88));

        float dist = length(cameraPosition - vWorldPos);
        float fogF = 1.0 - exp(-pow(dist * mix(0.008, 0.075, uUnderwater), 1.45));
        vec3 fogCol = mix(mix(vec3(0.022, 0.038, 0.070), vec3(0.24, 0.32, 0.48), uLightning * 0.75), vec3(0.012, 0.075, 0.105), uUnderwater);
        col = mix(col, fogCol, clamp(fogF, 0.0, 0.99));
        gl_FragColor = vec4(col, 0.96);
      }
    `,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  worldGroup.add(oceanMesh);

  // ============================================================================
  // B. ROCKY VOLCANIC PROMONTORY & COASTAL SEA STACKS
  // ============================================================================
  const islandGeo = new THREE.CylinderGeometry(6.6, 14.5, 9.0, 36, 10, false);
  const iPos = islandGeo.attributes.position;
  for (let i = 0; i < iPos.count; i++) {
    const x = iPos.getX(i), y = iPos.getY(i), z = iPos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.1) {
      const ang = Math.atan2(z, x);
      const topFrac = (y + 4.5) / 9.0;
      const frontSteep = Math.max(0, Math.cos(ang)) * (1 - topFrac) * 3.4; // keep ocean splash zone clear
      const crag = (Math.sin(ang * 5 + y * 0.8) * 0.65 + Math.cos(ang * 9 - y * 1.1) * 0.42) * (1 - topFrac * 0.6);
      const newR = Math.max(5.8, r - frontSteep + crag);
      iPos.setX(i, Math.cos(ang) * newR);
      iPos.setZ(i, Math.sin(ang) * newR);
    }
  }
  islandGeo.computeVertexNormals();
  const island = new THREE.Mesh(islandGeo, matRock);
  island.position.y = -0.5;
  island.receiveShadow = true;
  worldGroup.add(island);

  // Scattered rugged basalt sea-stacks & boulders around waterline (clear of +X leap zone)
  for (let b = 0; b < 16; b++) {
    const ang = (b / 16) * Math.PI * 2 + 0.35;
    if (Math.abs(Math.atan2(Math.sin(ang), Math.cos(ang))) < 0.48) continue;
    const dist = 10.2 + rng() * 5.8;
    const bGeo = new THREE.DodecahedronGeometry(1.5 + rng() * 2.1, 1);
    const bp = bGeo.attributes.position;
    for (let k = 0; k < bp.count; k++) {
      bp.setXYZ(k, bp.getX(k) * (0.8 + rng() * 0.4), bp.getY(k) * (0.7 + rng() * 0.55), bp.getZ(k) * (0.8 + rng() * 0.4));
    }
    bGeo.computeVertexNormals();
    const boulder = new THREE.Mesh(bGeo, matRock);
    boulder.position.set(Math.cos(ang) * dist, -0.2 + rng() * 1.6, Math.sin(ang) * dist);
    boulder.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    worldGroup.add(boulder);
  }

  // ============================================================================
  // C. LIGHTHOUSE TOWER WITH REAL OPEN GOTHIC STORM WINDOWS
  // ============================================================================
  const SEG_T = 48, SEG_Y = 24;
  const windowSet = new Set();
  const windowSlots = [];
  for (let w = 0; w < 10; w++) {
    const theta = 0.72 * Math.PI + w * (0.62 * Math.PI);
    const wy = Math.floor(stairHeightAt(theta) + 1.2 - TOWER.groundY);
    const seg = ((Math.round((theta / (Math.PI * 2)) * SEG_T)) % SEG_T + SEG_T) % SEG_T;
    if (wy >= 1 && wy <= SEG_Y - 3) {
      windowSet.add(`${seg}_${wy}`);
      windowSet.add(`${seg}_${wy + 1}`);
      windowSlots.push({ seg, wy, theta });
    }
  }
  const towerMesh = new THREE.Mesh(buildCylinderWallWithWindows(windowSet, SEG_T, SEG_Y), matStone);
  towerMesh.receiveShadow = true;
  worldGroup.add(towerMesh);

  // Gothic iron mullion bars inside each real storm window
  const mullionGeo = new THREE.CylinderGeometry(0.028, 0.028, 2.0, 6);
  const crossBarGeo = new THREE.BoxGeometry(0.04, 0.04, 0.65);
  for (const ws of windowSlots) {
    const am = ((ws.seg + 0.5) / SEG_T) * Math.PI * 2;
    const rm = TOWER.innerR + 0.35;
    const wy = TOWER.groundY + ws.wy + 1.0;
    const vbar = new THREE.Mesh(mullionGeo, matIron);
    vbar.position.set(Math.cos(am) * rm, wy, Math.sin(am) * rm);
    const hbar = new THREE.Mesh(crossBarGeo, matIron);
    hbar.position.set(Math.cos(am) * rm, wy + 0.15, Math.sin(am) * rm);
    hbar.rotation.y = -am;
    worldGroup.add(vbar, hbar);
  }

  // Ground Floor Flagstone Slab + Damp Reflective Puddles + Heavy Iron-Studded Storm Door + Barrels
  const groundFloor = new THREE.Mesh(new THREE.CylinderGeometry(5.9, 5.9, 0.5, 40), matStonePlain);
  groundFloor.position.y = TOWER.groundY - 0.25;
  groundFloor.receiveShadow = true;
  worldGroup.add(groundFloor);

  // Reflective rainwater puddles on ground floor
  const puddleMat = new THREE.MeshStandardMaterial({ color: 0x0d1620, roughness: 0.06, metalness: 0.65, transparent: true, opacity: 0.68 });
  [[-1.8, -1.6, 1.05], [1.9, -2.0, 0.85], [-2.5, 1.2, 0.72]].forEach(([px, pz, pr]) => {
    const pud = new THREE.Mesh(new THREE.CircleGeometry(pr, 20), puddleMat);
    pud.rotation.x = -Math.PI * 0.5;
    pud.position.set(px, TOWER.groundY + 0.012, pz);
    worldGroup.add(pud);
  });

  // Heavy iron-studded entrance door behind spawn
  const dAng = -0.58 * Math.PI;
  const doorGrp = new THREE.Group();
  doorGrp.position.set(Math.cos(dAng) * (TOWER.innerR - 0.08), TOWER.groundY + 1.4, Math.sin(dAng) * (TOWER.innerR - 0.08));
  doorGrp.rotation.y = -dAng;
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.8, 1.72), matDarkWood);
  doorGrp.add(doorLeaf);
  [-0.75, 0.75].forEach(hy => {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 1.66), matIron);
    strap.position.y = hy;
    doorGrp.add(strap);
  });
  const doorRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 8, 16), matBrass);
  doorRing.position.set(-0.14, -0.05, 0.45);
  doorRing.rotation.y = Math.PI * 0.5;
  doorGrp.add(doorRing);
  worldGroup.add(doorGrp);

  // Atmospheric maritime barrels on ground floor
  const barrelGeo = new THREE.CylinderGeometry(0.32, 0.34, 0.88, 14);
  const hoopGeo = new THREE.TorusGeometry(0.345, 0.016, 6, 16);
  [[-3.2, -1.6], [-3.6, -0.8], [-2.9, -2.3]].forEach(([bx, bz]) => {
    const bg = new THREE.Group();
    bg.position.set(bx, TOWER.groundY + 0.44, bz);
    bg.add(new THREE.Mesh(barrelGeo, matDarkWood));
    [-0.25, 0.25].forEach(hy => {
      const h = new THREE.Mesh(hoopGeo, matIron);
      h.rotation.x = Math.PI * 0.5; h.position.y = hy;
      bg.add(h);
    });
    worldGroup.add(bg);
  });

  // Central Fluted Granite Core Column + Riveted Iron Bands
  const coreCol = new THREE.Mesh(new THREE.CylinderGeometry(TOWER.coreR, TOWER.coreR + 0.05, TOWER.topY - TOWER.groundY, 28), matStonePlain);
  coreCol.position.y = (TOWER.groundY + TOWER.topY) * 0.5;
  coreCol.castShadow = true; coreCol.receiveShadow = true;
  worldGroup.add(coreCol);
  for (let ry = TOWER.groundY + 2.4; ry < TOWER.topY; ry += 3.0) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(TOWER.coreR + 0.05, TOWER.coreR + 0.05, 0.14, 24), matIron);
    band.position.y = ry;
    worldGroup.add(band);
  }

  // ============================================================================
  // D. 144-STEP SCULPTED OAK SPIRAL STAIRCASE + SMOOTH CURVED BRASS HANDRAIL
  // ============================================================================
  const N_STEPS = 144;
  const dTheta = TOWER.maxTheta / N_STEPS;
  const stepPos = [], stepNorm = [], stepUV = [], stepIdx = [];
  let svc = 0;
  const addStepQuad = (p0, p1, p2, p3, u1 = 1, v1 = 1) => {
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
    const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    const b = svc;
    [p0, p1, p2, p3].forEach((p, k) => {
      stepPos.push(p[0], p[1], p[2]);
      stepNorm.push(nx, ny, nz);
      stepUV.push(k === 1 || k === 2 ? u1 : 0, k >= 2 ? v1 : 0);
      svc++;
    });
    stepIdx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };

  const railPts = [];
  const balusterMatrices = [];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < N_STEPS; i++) {
    const t0 = i * dTheta, t1 = (i + 1) * dTheta + 0.016;
    const yTop = stairHeightAt(t0 + dTheta * 0.5);
    const yBot = yTop - 0.26;
    const c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
    const r0 = TOWER.coreR - 0.02, r1 = TOWER.innerR + 0.03;

    const p00t = [c0 * r0, yTop, s0 * r0], p10t = [c0 * r1, yTop, s0 * r1];
    const p11t = [c1 * r1, yTop, s1 * r1], p01t = [c1 * r0, yTop, s1 * r0];
    const p00b = [c0 * r0, yBot, s0 * r0], p10b = [c0 * r1, yBot, s0 * r1];
    const p11b = [c1 * r1, yBot, s1 * r1], p01b = [c1 * r0, yBot, s1 * r0];

    addStepQuad(p00t, p01t, p11t, p10t, 0.5, 1.8); // oak tread top
    addStepQuad(p00b, p10b, p11b, p01b, 1.6, 0.5); // underside
    addStepQuad(p00b, p00t, p10t, p10b, 1.6, 0.25); // front riser
    addStepQuad(p01t, p01b, p11b, p11t, 1.6, 0.25); // back riser

    const rRail = TOWER.coreR + 0.22;
    railPts.push(new THREE.Vector3(c0 * rRail, stairHeightAt(t0) + 0.98, s0 * rRail));
    if (i % 2 === 0) {
      dummy.position.set(c0 * rRail, yTop + 0.49, s0 * rRail);
      dummy.rotation.set(0, -t0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      balusterMatrices.push(dummy.matrix.clone());
    }
  }
  const stairGeo = new THREE.BufferGeometry();
  stairGeo.setAttribute('position', new THREE.Float32BufferAttribute(stepPos, 3));
  stairGeo.setAttribute('normal', new THREE.Float32BufferAttribute(stepNorm, 3));
  stairGeo.setAttribute('uv', new THREE.Float32BufferAttribute(stepUV, 2));
  stairGeo.setIndex(stepIdx);
  const stairMesh = new THREE.Mesh(stairGeo, matWood);
  stairMesh.receiveShadow = true; stairMesh.castShadow = true;
  worldGroup.add(stairMesh);

  // Instanced Wrought-Iron Balusters + Smooth Continuous Helical Brass Handrail!
  const balInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.022, 0.028, 0.98, 8), matIron, balusterMatrices.length);
  balusterMatrices.forEach((m, i) => balInst.setMatrixAt(i, m));
  balInst.instanceMatrix.needsUpdate = true;
  worldGroup.add(balInst);

  const railCurve = new THREE.CatmullRomCurve3(railPts);
  const handrail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 280, 0.042, 10, false), matBrass);
  worldGroup.add(handrail);

  // ============================================================================
  // E. TOP LANTERN ROOM, COPPER CUPOLA DOME, EXTERIOR GALLERY & FRESNEL OPTIC
  // ============================================================================
  const topY = TOWER.topY;
  // Lantern floor ring with stairwell cutout at angle in [0.42*PI, 0.96*PI]
  const topSegs = 40;
  for (let i = 0; i < topSegs; i++) {
    const a0 = (i / topSegs) * Math.PI * 2;
    const a1 = ((i + 1) / topSegs) * Math.PI * 2;
    const mid = (a0 + a1) * 0.5;
    const isHole = (mid > 0.42 * Math.PI && mid < 0.96 * Math.PI);
    if (!isHole) {
      const wedge = new THREE.Mesh(new THREE.CylinderGeometry(4.72, 4.72, 0.28, 2, 1, false, Math.PI * 0.5 - a1, a1 - a0 + 0.005), matStonePlain);
      wedge.position.y = topY - 0.14;
      wedge.receiveShadow = true;
      worldGroup.add(wedge);
    }
  }
  // Exterior cantilevered iron gallery ring (r = 4.65 to 6.55) + stone corbel flare underneath
  const catwalkGeo = new THREE.RingGeometry(4.65, 6.55, 48);
  catwalkGeo.rotateX(-Math.PI * 0.5);
  const catwalk = new THREE.Mesh(catwalkGeo, matIron);
  catwalk.position.y = topY - 0.01;
  catwalk.receiveShadow = true;
  worldGroup.add(catwalk);

  const corbelRing = new THREE.Mesh(new THREE.CylinderGeometry(6.55, 5.08, 1.35, 36), matStonePlain);
  corbelRing.position.y = topY - 0.72;
  worldGroup.add(corbelRing);

  // Exterior gallery iron railing with dramatic open storm-breached OCEAN LEAP facing +X (angle near 0)
  for (let i = 0; i < topSegs; i++) {
    const a0 = (i / topSegs) * Math.PI * 2;
    const a1 = ((i + 1) / topSegs) * Math.PI * 2;
    const mid = (a0 + a1) * 0.5;
    const normAng = Math.atan2(Math.sin(mid), Math.cos(mid));
    const isLeapGap = Math.abs(normAng) < 0.27;
    const rr = 6.45;
    if (!isLeapGap) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 1.08, 8), matIron);
      post.position.set(Math.cos(a0) * rr, topY + 0.54, Math.sin(a0) * rr);
      worldGroup.add(post);
      const segW = 2 * rr * Math.sin(Math.PI / topSegs) + 0.04;
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.065, segW), matBrass);
      topRail.position.set(Math.cos(mid) * rr, topY + 1.06, Math.sin(mid) * rr);
      topRail.rotation.y = -mid;
      const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, segW), matIron);
      midRail.position.set(Math.cos(mid) * rr, topY + 0.55, Math.sin(mid) * rr);
      midRail.rotation.y = -mid;
      worldGroup.add(topRail, midRail);
    } else if (Math.abs(Math.abs(normAng) - 0.24) < 0.09) {
      // Glowing storm beacons flanking the open ocean leap breach!
      const bPost = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.32, 10), matIron);
      bPost.position.set(Math.cos(mid) * rr, topY + 0.66, Math.sin(mid) * rr);
      const bOrb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), matBeacon);
      bOrb.position.set(Math.cos(mid) * rr, topY + 1.40, Math.sin(mid) * rr);
      const bSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: pbr.halo, color: 0x6ce8ff, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.72 }));
      bSprite.position.copy(bOrb.position); bSprite.scale.set(1.5, 1.5, 1);
      worldGroup.add(bPost, bOrb, bSprite);
    }
  }

  // Lantern Room Mullions, Knee-Wall, Glass Panes & Open Storm Doorway (+X, angle 0)
  const glassSegs = 14;
  const rG = 4.68;
  for (let i = 0; i < glassSegs; i++) {
    const a0 = (i / glassSegs) * Math.PI * 2;
    const a1 = ((i + 1) / glassSegs) * Math.PI * 2;
    const mid = (a0 + a1) * 0.5;
    const normAng = Math.atan2(Math.sin(mid), Math.cos(mid));
    const isDoor = Math.abs(normAng) < 0.25;
    const mul = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 5.1, 8), matIron);
    mul.position.set(Math.cos(a0) * rG, topY + 2.55, Math.sin(a0) * rG);
    worldGroup.add(mul);

    const chord = 2 * rG * Math.sin(Math.PI / glassSegs);
    if (!isDoor) {
      const knee = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, chord + 0.04), matIron);
      knee.position.set(Math.cos(mid) * rG, topY + 0.52, Math.sin(mid) * rG);
      knee.rotation.y = -mid;
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(chord, 4.0), matGlass);
      pane.position.set(Math.cos(mid) * rG, topY + 3.02, Math.sin(mid) * rG);
      pane.rotation.y = -mid + Math.PI * 0.5;
      worldGroup.add(knee, pane);
    } else {
      const transom = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.9, chord + 0.06), matIron);
      transom.position.set(Math.cos(mid) * rG, topY + 4.05, Math.sin(mid) * rG);
      transom.rotation.y = -mid;
      const porchOrb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), matFlame);
      porchOrb.position.set(Math.cos(mid) * (rG + 0.3), topY + 2.95, Math.sin(mid) * (rG + 0.3));
      worldGroup.add(transom, porchOrb);
    }
  }

  // Oxidized Verdigris Copper Dome Cupola + Brass Finial Spire
  const cornice = new THREE.Mesh(new THREE.CylinderGeometry(5.15, 4.95, 0.45, 24), matIron);
  cornice.position.y = topY + 5.2;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(4.82, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), matCopperDome);
  dome.scale.set(1, 0.65, 1); dome.position.y = topY + 5.35;
  const finialBall = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), matBrass);
  finialBall.position.y = topY + 8.65;
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.11, 2.8, 10), matBrass);
  spire.position.y = topY + 10.2;
  worldGroup.add(cornice, dome, finialBall, spire);

  // Ornate Cast-Iron Pedestal & Rotating Brass/Crystal Fresnel Lens + Volumetric Beams!
  const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.32, 1.55, 20), matIron);
  pedBase.position.y = topY + 0.77;
  const pedRing = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 0.25, 24), matBrass);
  pedRing.position.y = topY + 1.65;
  worldGroup.add(pedBase, pedRing);

  const fresnelGroup = new THREE.Group();
  fresnelGroup.position.set(0, topY + 2.75, 0);
  const opticGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c4, emissive: new THREE.Color(2.4, 1.75, 0.72), emissiveIntensity: 1.4,
    roughness: 0.1, metalness: 0.2,
  });
  for (let ring = -2; ring <= 2; ring++) {
    const rad = 0.88 - Math.abs(ring) * 0.11;
    const prism = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.11, 10, 28), opticGlowMat);
    prism.rotation.x = Math.PI * 0.5; prism.position.y = ring * 0.34;
    const brassBand = new THREE.Mesh(new THREE.TorusGeometry(rad + 0.04, 0.022, 8, 28), matBrass);
    brassBand.rotation.x = Math.PI * 0.5; brassBand.position.y = ring * 0.34;
    fresnelGroup.add(prism, brassBand);
  }
  for (const sgn of [-1, 1]) {
    const bullseye = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14), opticGlowMat);
    bullseye.scale.set(1, 1, 0.45); bullseye.position.z = sgn * 0.82;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.036, 8, 24), matBrass);
    rim.position.z = sgn * 0.84;
    fresnelGroup.add(bullseye, rim);
  }

  // Volumetric Shader Light Cones (smooth Fresnel edge falloff + swirling mist modulation)
  const beamUniforms = { uTime: { value: 0 } };
  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: beamUniforms,
    vertexShader: `
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      varying float vAlong;
      void main() {
        vAlong = clamp((abs(position.z) - 0.8) / 155.0, 0.0, 1.0);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      varying float vAlong;
      void main() {
        float edge = pow(abs(dot(normalize(vNormalV), normalize(vViewDir))), 1.7);
        float fade = pow(1.0 - vAlong, 1.65) * smoothstep(0.0, 0.03, vAlong);
        float mist = 0.84 + 0.16 * sin(vAlong * 18.0 - uTime * 2.2);
        vec3 col = mix(vec3(1.0, 0.92, 0.64), vec3(0.92, 0.72, 0.36), vAlong);
        float a = edge * fade * mist * 0.34;
        gl_FragColor = vec4(col, a);
      }
    `,
  });
  for (const sgn of [1, -1]) {
    const coneGeo = new THREE.CylinderGeometry(0.65, 22.0, 155.0, 28, 1, true);
    coneGeo.rotateX(sgn * Math.PI * 0.5);
    coneGeo.translate(0, 0, sgn * 78.3);
    const cone = new THREE.Mesh(coneGeo, beamMat);
    cone.rotation.x = sgn * 0.07;
    fresnelGroup.add(cone);
  }
  const fresnelLight = new THREE.PointLight(0xffd98a, 42, 32, 1.4);
  fresnelGroup.add(fresnelLight);
  worldGroup.add(fresnelGroup);

  // ============================================================================
  // F. 14 SCULPTED WROUGHT-IRON WALL SCONCE LANTERNS + VOLUMETRIC HALOS
  // ============================================================================
  const sconces = [];
  for (let i = 0; i < 14; i++) {
    const theta = 0.25 * Math.PI + i * (0.48 * Math.PI);
    const y = stairHeightAt(theta) + 2.55;
    const rS = TOWER.innerR - 0.36;
    const x = Math.cos(theta) * rS, z = Math.sin(theta) * rS;

    const scGrp = new THREE.Group();
    scGrp.position.set(x, y, z);
    scGrp.rotation.y = -theta;
    // Wall bracket & hexagonal iron lantern cage
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.045, 0.045), matIron);
    arm.position.set(0.18, 0.14, 0);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.14, 6), matIron);
    cap.position.y = 0.19;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.07, 6), matIron);
    base.position.y = -0.18;
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), matFlame);
    flame.scale.set(0.85, 1.55, 0.85);
    scGrp.add(arm, cap, base, flame);
    for (let k = 0; k < 4; k++) {
      const ba = k * Math.PI * 0.5 + Math.PI * 0.25;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.30, 5), matIron);
      bar.position.set(Math.cos(ba) * 0.10, 0.0, Math.sin(ba) * 0.10);
      scGrp.add(bar);
    }
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: pbr.halo, color: 0xffb85c, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.62,
    }));
    halo.scale.set(1.25, 1.25, 1);
    scGrp.add(halo);
    worldGroup.add(scGrp);
    sconces.push({ x, y, z, phase: rng() * 12, flame, halo });
  }

  // ============================================================================
  // G. 14 RANDOMLY GENERATED MUSEUM OIL PAINTINGS IN MULTI-TIER BAROQUE FRAMES
  // ============================================================================
  const styleOrder = [];
  while (styleOrder.length < 14) {
    const batch = ART_CATALOG.slice();
    for (let i = batch.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [batch[i], batch[j]] = [batch[j], batch[i]];
    }
    styleOrder.push(...batch);
  }

  const paintings = [];
  const matEbony = new THREE.MeshStandardMaterial({ color: 0x18120e, roughness: 0.48, metalness: 0.12 });

  for (let i = 0; i < 14; i++) {
    let theta = 0.34 * Math.PI + i * (0.465 * Math.PI);
    for (let pass = 0; pass < 3; pass++) {
      for (const ws of windowSlots) {
        const aDiff = Math.abs(Math.atan2(Math.sin(theta - ws.theta), Math.cos(theta - ws.theta)));
        const yDiff = Math.abs((stairHeightAt(theta) + 1.85) - (TOWER.groundY + ws.wy + 1.0));
        if (aDiff < 0.52 && yDiff < 2.6) theta += 0.35;
      }
    }
    const py = stairHeightAt(theta) + 1.88;
    const pr = TOWER.innerR - 0.16;
    const px = Math.cos(theta) * pr, pz = Math.sin(theta) * pr;

    const cat = styleOrder[i];
    const artSeed = ((seed + i * 7919) ^ Math.floor(rng() * 0xfffffff)) >>> 0;
    const title = cat.titles[Math.floor(rng() * cat.titles.length)] + `, ${1848 + Math.floor(rng() * 48)}`;
    const note = cat.notes[Math.floor(rng() * cat.notes.length)];
    const art = generateOilPainting(cat.style, artSeed, maxAniso);

    const pGrp = new THREE.Group();
    pGrp.position.set(px, py, pz);
    // Point local +Z inward toward the center of the tower!
    pGrp.lookAt(0, py, 0);

    const fw = 1.92, fh = 1.44;
    // Outer dark ebony molding
    const back = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.30, fh + 0.30, 0.08), matEbony);
    back.position.z = -0.02;
    pGrp.add(back);
    // Sculpted gilded gold-leaf frame rails
    const topF = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.22, 0.11, 0.11), matBrass);
    topF.position.set(0, fh * 0.5 + 0.055, 0.02);
    const botF = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.22, 0.11, 0.11), matBrass);
    botF.position.set(0, -fh * 0.5 - 0.055, 0.02);
    const leftF = new THREE.Mesh(new THREE.BoxGeometry(0.11, fh, 0.11), matBrass);
    leftF.position.set(-fw * 0.5 - 0.055, 0, 0.02);
    const rightF = new THREE.Mesh(new THREE.BoxGeometry(0.11, fh, 0.11), matBrass);
    rightF.position.set(fw * 0.5 + 0.055, 0, 0.02);
    pGrp.add(topF, botF, leftF, rightF);

    // Gilded corner rosettes
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
      const ros = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 1), matBrass);
      ros.scale.set(1, 1, 0.5);
      ros.position.set(sx * (fw * 0.5 + 0.06), sy * (fh * 0.5 + 0.06), 0.065);
      pGrp.add(ros);
    });
    // Brass museum title plaque below
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.10, 0.03), matBrass);
    plaque.position.set(0, -fh * 0.5 - 0.22, 0.01);
    pGrp.add(plaque);
    // Brass gallery picture lamp arched above frame!
    const lampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.28, 6), matBrass);
    lampArm.rotation.x = Math.PI * 0.5;
    lampArm.position.set(0, fh * 0.5 + 0.20, 0.12);
    const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.048, 0.52, 10), matBrass);
    lampShade.rotation.z = Math.PI * 0.5;
    lampShade.position.set(0, fh * 0.5 + 0.18, 0.25);
    const lampBulb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.03), matFlame);
    lampBulb.position.set(0, fh * 0.5 + 0.145, 0.25);
    pGrp.add(lampArm, lampShade, lampBulb);

    // Actual Oil Painting Canvas with real linen/impasto Normal Map + subtle gallery self-illumination!
    const artMat = new THREE.MeshStandardMaterial({
      map: art.texture,
      normalMap: pbr.canvasNormal,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughness: 0.46,
      metalness: 0.04,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: art.texture,
      emissiveIntensity: 0.34,
    });
    const artPlane = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), artMat);
    artPlane.position.z = 0.04;
    pGrp.add(artPlane);

    worldGroup.add(pGrp);
    paintings.push({
      id: i, x: px, y: py, z: pz, title, note,
      dataUrl: art.dataUrl, mat: artMat, inspected: false,
    });
  }

  // ============================================================================
  // H. 12 ORNATE INTERACTIVE SEA CHESTS, CARGO CRATES & CURIOSITY BOXES
  // ============================================================================
  const boxPlacements = [
    { theta: -0.25 * Math.PI, r: 3.45, y: TOWER.groundY, style: 'chest' },
    { theta: -0.82 * Math.PI, r: 3.55, y: TOWER.groundY, style: 'crate' },
    { theta: 0.78 * Math.PI, r: 3.74, y: stairHeightAt(0.78 * Math.PI), style: 'crate' },
    { theta: 1.40 * Math.PI, r: 3.80, y: stairHeightAt(1.40 * Math.PI), style: 'chest' },
    { theta: 2.08 * Math.PI, r: 3.74, y: stairHeightAt(2.08 * Math.PI), style: 'curiosity' },
    { theta: 2.80 * Math.PI, r: 3.80, y: stairHeightAt(2.80 * Math.PI), style: 'chest' },
    { theta: 3.55 * Math.PI, r: 3.74, y: stairHeightAt(3.55 * Math.PI), style: 'crate' },
    { theta: 4.20 * Math.PI, r: 3.80, y: stairHeightAt(4.20 * Math.PI), style: 'curiosity' },
    { theta: 5.05 * Math.PI, r: 3.74, y: stairHeightAt(5.05 * Math.PI), style: 'crate' },
    { theta: 5.60 * Math.PI, r: 3.80, y: stairHeightAt(5.60 * Math.PI), style: 'chest' },
    { theta: 0.26 * Math.PI, r: 3.45, y: TOWER.topY, style: 'curiosity' },
    { theta: -0.32 * Math.PI, r: 3.45, y: TOWER.topY, style: 'chest' },
  ];

  const shuffledRelics = RELIC_POOL.slice().sort(() => rng() - 0.5);
  const boxes = [];

  boxPlacements.forEach((bp, idx) => {
    const x = Math.cos(bp.theta) * bp.r, z = Math.sin(bp.theta) * bp.r;
    const grp = new THREE.Group();
    grp.position.set(x, bp.y, z);
    grp.lookAt(0, bp.y, 0);

    const isChest = bp.style === 'chest';
    const isCurio = bp.style === 'curiosity';
    const w = isChest ? 0.96 : isCurio ? 0.66 : 0.86;
    const h = isChest ? 0.52 : isCurio ? 0.44 : 0.66;
    const d = isChest ? 0.60 : isCurio ? 0.50 : 0.66;
    const bodyMat = isCurio ? matMahogany : isChest ? matDarkWood : matWood;
    const trimMat = isChest || isCurio ? matBrass : matIron;

    // Hollow 5-wall box body so you actually see inside when the lid swings open!
    const wall = 0.06;
    const bot = new THREE.Mesh(new THREE.BoxGeometry(w, wall, d), bodyMat); bot.position.y = wall * 0.5;
    const fW = new THREE.Mesh(new THREE.BoxGeometry(w, h, wall), bodyMat); fW.position.set(0, h * 0.5, d * 0.5 - wall * 0.5);
    const bW = new THREE.Mesh(new THREE.BoxGeometry(w, h, wall), bodyMat); bW.position.set(0, h * 0.5, -d * 0.5 + wall * 0.5);
    const lW = new THREE.Mesh(new THREE.BoxGeometry(wall, h, d - wall * 2), bodyMat); lW.position.set(-w * 0.5 + wall * 0.5, h * 0.5, 0);
    const rW = new THREE.Mesh(new THREE.BoxGeometry(wall, h, d - wall * 2), bodyMat); rW.position.set(w * 0.5 - wall * 0.5, h * 0.5, 0);
    grp.add(bot, fW, bW, lW, rW);

    // Ornate corner brackets, brass lock escutcheon & side carry rings
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.065, h + 0.02, 0.065), trimMat);
      post.position.set(sx * (w * 0.5 + 0.005), h * 0.5, sz * (d * 0.5 + 0.005));
      grp.add(post);
    });
    const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.03), matBrass);
    lockPlate.position.set(0, h * 0.82, d * 0.5 + 0.015);
    grp.add(lockPlate);
    if (isChest) {
      [-1, 1].forEach(s => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.014, 6, 14), matIron);
        ring.rotation.y = Math.PI * 0.5;
        ring.position.set(s * (w * 0.5 + 0.02), h * 0.52, 0);
        grp.add(ring);
      });
    }

    // Hinged Lid Pivot along back edge (-d*0.5, h)
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, h, -d * 0.5);
    if (isChest) {
      // Domed half-cylinder vaulted chest lid!
      const domeLid = new THREE.Mesh(new THREE.CylinderGeometry(d * 0.51, d * 0.51, w + 0.03, 14, 1, false, 0, Math.PI), bodyMat);
      domeLid.rotation.z = Math.PI * 0.5;
      domeLid.position.set(0, 0, d * 0.5);
      lidPivot.add(domeLid);
      [-w * 0.34, w * 0.34].forEach(bx => {
        const strap = new THREE.Mesh(new THREE.TorusGeometry(d * 0.52, 0.022, 6, 16, Math.PI), matBrass);
        strap.rotation.y = Math.PI * 0.5;
        strap.position.set(bx, 0, d * 0.5);
        lidPivot.add(strap);
      });
    } else {
      const flatLid = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.09, d + 0.04), bodyMat);
      flatLid.position.set(0, 0.045, d * 0.5);
      lidPivot.add(flatLid);
      [-w * 0.32, w * 0.32].forEach(bx => {
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, d + 0.06), trimMat);
        band.position.set(bx, 0.05, d * 0.5);
        lidPivot.add(band);
      });
    }
    grp.add(lidPivot);

    // Bespoke 3D Relic + Soft Glow Sprite inside chest
    const relicInfo = shuffledRelics[idx % shuffledRelics.length];
    const glowCol = idx % 3 === 0 ? [0.45, 0.96, 0.90] : [1.0, 0.78, 0.36];
    const relicMesh = buildRelicMesh(relicInfo.kind, matBrass, glowCol);
    relicMesh.position.set(0, h * 0.5, 0);
    relicMesh.visible = false;
    grp.add(relicMesh);

    const glowSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: pbr.halo,
      color: new THREE.Color(...glowCol),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0,
    }));
    glowSprite.position.set(0, h + 0.28, 0);
    glowSprite.scale.set(1.3, 1.3, 1);
    grp.add(glowSprite);

    worldGroup.add(grp);
    boxes.push({
      id: idx, x, y: bp.y, z, h, style: bp.style,
      grp, lidPivot, relicMesh, glowSprite,
      relic: relicInfo, glowCol,
      open: false, openAnim: 0,
    });
  });

  // ============================================================================
  // I. ARTICULATED 3D BLACK CAT
  // ============================================================================
  const catRig = buildBlackCat(pbr.catEye);
  worldGroup.add(catRig.root);
  const cat = {
    rig: catRig,
    waypoints: [0.82 * Math.PI, 1.95 * Math.PI, 3.40 * Math.PI, 5.10 * Math.PI, 6.94 * Math.PI],
    wpIndex: 0,
    theta: 0.82 * Math.PI,
    r: 2.55,
    x: 0, y: 0, z: 0,
    yaw: 0,
    moving: false,
    walkPhase: 0,
    encounters: 0,
    pettedCount: 0,
    lastMeowTime: -10,
  };
  cat.syncPos = () => {
    cat.x = Math.cos(cat.theta) * cat.r;
    cat.z = Math.sin(cat.theta) * cat.r;
    cat.y = stairHeightAt(cat.theta);
    cat.rig.root.position.set(cat.x, cat.y + 0.30, cat.z);
  };
  cat.syncPos();

  // ============================================================================
  // J. 3,000 EXTERIOR FALLING RAIN STREAKS + 3D JAGGED LIGHTNING BOLT
  // ============================================================================
  const N_RAIN = 2800;
  const rainSeeds = [];
  const rainPos = new Float32Array(N_RAIN * 6);
  for (let i = 0; i < N_RAIN; i++) {
    const a = rng() * Math.PI * 2;
    const rad = 6.2 + rng() * 38.0;
    rainSeeds.push({ x: Math.cos(a) * rad, y: rng() * 46, z: Math.sin(a) * rad, spd: 21 + rng() * 14, len: 0.72 + rng() * 0.75 });
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: 0xa4c4eb, transparent: true, opacity: 0.34 });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  worldGroup.add(rainLines);

  const boltGeo = new THREE.BufferGeometry();
  const boltPos = new Float32Array(12 * 3);
  boltGeo.setAttribute('position', new THREE.BufferAttribute(boltPos, 3));
  const boltMat = new THREE.LineBasicMaterial({ color: new THREE.Color(2.4, 2.7, 3.6), transparent: true, opacity: 0 });
  const boltLine = new THREE.Line(boltGeo, boltMat);
  boltLine.frustumCulled = false;
  worldGroup.add(boltLine);

  // ============================================================================
  // K. HANDHELD VIEW-SPACE ORNATE BRASS STORM LANTERN
  // ============================================================================
  const handLantern = new THREE.Group();
  const hlBase = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.055, 12), matBrass);
  hlBase.position.y = -0.14;
  const hlTop = new THREE.Mesh(new THREE.ConeGeometry(0.084, 0.075, 12), matBrass);
  hlTop.position.y = 0.14;
  const hlHandle = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 14), matBrass);
  hlHandle.position.y = 0.19;
  const hlGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.22, 12), matGlass);
  const hlFlame = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), matFlame);
  hlFlame.scale.set(0.85, 1.8, 0.85);
  const hlHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: pbr.halo, color: 0xffb852, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.30,
  }));
  hlHalo.scale.set(0.24, 0.24, 1);
  handLantern.add(hlBase, hlTop, hlHandle, hlGlass, hlFlame, hlHalo);
  for (let k = 0; k < 4; k++) {
    const ba = k * Math.PI * 0.5;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.26, 6), matBrass);
    bar.position.set(Math.cos(ba) * 0.068, 0, Math.sin(ba) * 0.068);
    handLantern.add(bar);
  }
  handLantern.position.set(0.36, -0.30, -0.56);

  return {
    worldGroup,
    skyDome,
    skyUniforms,
    oceanUniforms,
    beamUniforms,
    fresnelGroup,
    sconces,
    paintings,
    boxes,
    cat,
    rainSeeds,
    rainGeo,
    rainMat,
    boltGeo,
    boltMat,
    handLantern,
    hlFlame,
    hlHalo,
  };
}
