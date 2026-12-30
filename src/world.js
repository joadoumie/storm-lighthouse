import * as THREE from 'three';
import { makeRng } from './textures.js';
import { shuffleMuseumPaintings } from './paintings.js';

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
  const w1 = Math.sin(x * 0.085 + time * 1.45) * 0.48;
  const w2 = Math.cos(z * 0.11 - time * 1.2 + x * 0.04) * 0.38;
  const w3 = Math.sin((x * 0.17 - z * 0.14) + time * 2.15) * 0.20;
  return w1 + w2 + w3;
}

const RELIC_POOL = [
  { name: 'Haunted Mariner’s Compass', kind: 'compass', note: 'The brass needle ignores north and points steadily toward the top of the tower.' },
  { name: 'Brass Storm Sextant', kind: 'astrolabe', note: 'Its vernier scale is frozen on the night the SS Aurelia vanished.' },
  { name: 'Abyssal Black Pearl', kind: 'pearl', note: 'Warm inside your palm, pulsing faintly in rhythm with the ocean swell.' },
  { name: 'Storm-Glass Vial', kind: 'vial', note: 'Crystalline feathers churn violently inside—a fierce gale is upon us.' },
  { name: 'Tarnished Silver Astrolabe', kind: 'astrolabe', note: 'Engraved with tidal charts for a moonless northern sea.' },
  { name: 'Obsidian Cat Key', kind: 'key', note: 'Heavy as iron, slick with sea-salt, etched with a tiny crescent cat.' },
  { name: 'Keeper’s Brass Spyglass', kind: 'spyglass', note: 'Through its cracked lens the distant storm horizon looks far too close.' },
  { name: 'Cursed Navigator’s Compass', kind: 'compass', note: 'Stamped 1692; faint whispers echo when you turn it in the lantern light.' },
  { name: 'Glowstone Reef Idol', kind: 'pearl', note: 'Carved from pale reef bone; guarantees a clean plunge into the deep.' },
  { name: 'Alchemist’s Brine Flask', kind: 'vial', note: 'Luminescent sea-fire swirls inside the stoppered crystal.' },
  { name: 'Skeleton Vault Key', kind: 'key', note: 'Bears the ward stamp of Blackreef Lantern Room, 1842.' },
  { name: 'Gilded Admiral’s Glass', kind: 'spyglass', note: 'Tarnished brass tube engraved with the motto: WATCH THE SWELL.' },
];

// Clone an ARM texture to channel 0 so Three.js applies AO without needing a second UV attribute
function makeAoChannel0(tex) {
  const clone = tex.clone();
  clone.channel = 0;
  clone.needsUpdate = true;
  return clone;
}

// Helper to build custom cylindrical masonry walls with real open storm windows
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
    // Classic weathered maritime lighthouse bands (subtle stone tint, never flat plastic)
    const isLightBand = (Math.floor(iy / 4) % 2 === 1);
    const extCol = isLightBand ? [0.96, 0.93, 0.87] : [0.46, 0.49, 0.55];
    // Darker damp masonry near floor, slightly drier higher up
    const dampGrad = 0.72 + 0.22 * f0;
    const intCol = [dampGrad * 0.96, dampGrad * 0.94, dampGrad * 0.92];

    for (let s = 0; s < SEG_T; s++) {
      const a0 = (s / SEG_T) * Math.PI * 2;
      const a1 = ((s + 1) / SEG_T) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const isWin = windowSet.has(`${s}_${iy}`);

      if (!isWin) {
        pushQuad([c1 * rIn, y0, s1 * rIn], [c0 * rIn, y0, s0 * rIn], [c0 * rIn, y1, s0 * rIn], [c1 * rIn, y1, s1 * rIn],
          s * 0.28, iy * 0.40, (s + 1) * 0.28, (iy + 1) * 0.40, intCol);
        pushQuad([c0 * rOut0, y0, s0 * rOut0], [c1 * rOut0, y0, s1 * rOut0], [c1 * rOut1, y1, s1 * rOut1], [c0 * rOut1, y1, s0 * rOut1],
          s * 0.34, iy * 0.40, (s + 1) * 0.34, (iy + 1) * 0.40, extCol);
      } else {
        const leftOpen = !windowSet.has(`${(s - 1 + SEG_T) % SEG_T}_${iy}`);
        const rightOpen = !windowSet.has(`${(s + 1) % SEG_T}_${iy}`);
        const botOpen = !windowSet.has(`${s}_${iy - 1}`);
        const topOpen = !windowSet.has(`${s}_${iy + 1}`);
        const jc = [0.64, 0.66, 0.72];
        if (leftOpen) {
          pushQuad([c0 * rIn, y0, s0 * rIn], [c0 * rOut0, y0, s0 * rOut0], [c0 * rOut1, y1, s0 * rOut1], [c0 * rIn, y1, s0 * rIn], 0, 0, 0.5, 0.45, jc);
          pushQuad([c0 * rOut0, y0, s0 * rOut0], [c0 * rIn, y0, s0 * rIn], [c0 * rIn, y1, s0 * rIn], [c0 * rOut1, y1, s0 * rOut1], 0, 0, 0.5, 0.45, jc);
        }
        if (rightOpen) {
          pushQuad([c1 * rOut0, y0, s1 * rOut0], [c1 * rIn, y0, s1 * rIn], [c1 * rIn, y1, s1 * rIn], [c1 * rOut1, y1, s1 * rOut1], 0, 0, 0.5, 0.45, jc);
          pushQuad([c1 * rIn, y0, s1 * rIn], [c1 * rOut0, y0, s1 * rOut0], [c1 * rOut1, y1, s1 * rOut1], [c1 * rIn, y1, s1 * rIn], 0, 0, 0.5, 0.45, jc);
        }
        if (botOpen) {
          pushQuad([c0 * rIn, y0, s0 * rIn], [c1 * rIn, y0, s1 * rIn], [c1 * rOut0, y0, s1 * rOut0], [c0 * rOut0, y0, s0 * rOut0], 0, 0, 0.5, 0.45, [0.58, 0.62, 0.68]);
          pushQuad([c1 * rIn, y0, s1 * rIn], [c0 * rIn, y0, s0 * rIn], [c0 * rOut0, y0, s0 * rOut0], [c1 * rOut0, y0, s1 * rOut0], 0, 0, 0.5, 0.45, [0.58, 0.62, 0.68]);
        }
        if (topOpen) {
          pushQuad([c1 * rIn, y1, s1 * rIn], [c0 * rIn, y1, s0 * rIn], [c0 * rOut1, y1, s0 * rOut1], [c1 * rOut1, y1, s1 * rOut1], 0, 0, 0.5, 0.45, [0.50, 0.52, 0.58]);
          pushQuad([c0 * rIn, y1, s0 * rIn], [c1 * rIn, y1, s1 * rIn], [c1 * rOut1, y1, s1 * rOut1], [c0 * rOut1, y1, s0 * rOut1], 0, 0, 0.5, 0.45, [0.50, 0.52, 0.58]);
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

// Smooth spline-lofted tube with elliptical cross sections for organic anatomy (no visible primitive seams)
function buildLoftedProfile(rings, radialSegs = 20) {
  const pos = [], uvs = [], idx = [];
  for (let r = 0; r < rings.length; r++) {
    const [cx, cy, cz, rx, ry, tiltX = 0] = rings[r];
    const v = r / (rings.length - 1);
    const ct = Math.cos(tiltX), st = Math.sin(tiltX);
    for (let s = 0; s <= radialSegs; s++) {
      const a = (s / radialSegs) * Math.PI * 2;
      const lx = Math.cos(a) * rx;
      const ly = Math.sin(a) * ry;
      const wy = ly * ct;
      const wz = ly * st;
      pos.push(cx + lx, cy + wy, cz + wz);
      uvs.push(s / radialSegs, v);
    }
  }
  const stride = radialSegs + 1;
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = r * stride + s, b = a + stride;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// Build Dual-Pose High-Detail Black Cat:
// 1. Sculpted 6,863-vertex seated feline (from Poly Haven CC0 concrete_cat_statue, re-shaded in rim-lit glossy black fur)
// 2. Smooth spline-lofted anatomical prowling feline (active when walking up the spiral stairs!)
function buildBlackCat(pbr) {
  const root = new THREE.Group();

  const furMat = new THREE.MeshPhysicalMaterial({
    color: 0x010204,
    roughness: 0.86,
    metalness: 0.0,
    envMapIntensity: 0.14,
    normalMap: pbr.furNormal,
    normalScale: new THREE.Vector2(0.28, 0.28),
    sheen: 0.24,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0x22385c),
  });
  const innerEarMat = new THREE.MeshStandardMaterial({ color: 0x261519, roughness: 0.72 });
  const eyeMat = new THREE.MeshStandardMaterial({
    map: pbr.catEye,
    emissive: new THREE.Color(0xf6be28),
    emissiveMap: pbr.catEye,
    emissiveIntensity: 1.95,
    roughness: 0.08,
    metalness: 0.05,
  });
  const whiskerMat = new THREE.MeshBasicMaterial({ color: 0x8a92a4, transparent: true, opacity: 0.48 });

  // --- POSE A: SCULPTED SITTING BLACK CAT (6,863-vertex scanned sculpture) ---
  const sitGroup = new THREE.Group();
  const sitModel = pbr.models.catStatue.clone(true);
  sitModel.traverse((obj) => {
    if (obj.isMesh) {
      obj.material = furMat;
      obj.receiveShadow = true;
    }
  });
  const sitScale = 1.88;
  sitModel.scale.setScalar(sitScale);
  sitGroup.add(sitModel);

  // Two luminous amber slit-pupil eyes seated cleanly proud of the sculpted eye slits (zero cheek protrusion!)
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0092 * sitScale, 14, 12), eyeMat);
    eye.scale.set(1.12, 0.72, 0.44);
    eye.position.set((0.007 + side * 0.0175) * sitScale, 0.219 * sitScale, 0.0865 * sitScale);
    eye.rotation.y = side * 0.16 - Math.PI * 0.5;
    eye.rotation.z = side * 0.10;
    sitGroup.add(eye);

    for (let w = -1; w <= 1; w++) {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0006, 0.10, 4), whiskerMat);
      wh.position.set((0.005 + side * 0.042) * sitScale, (0.200 + w * 0.006) * sitScale, 0.090 * sitScale);
      wh.rotation.z = Math.PI * 0.5 + side * w * 0.14;
      wh.rotation.y = -side * 0.26;
      sitGroup.add(wh);
    }
  }
  root.add(sitGroup);

  // --- POSE B: SMOOTH SPLINE-LOFTED ANATOMICAL PROWLING BLACK CAT ---
  const walkGroup = new THREE.Group();
  walkGroup.position.y = 0.29;
  walkGroup.visible = false;

  // Continuous smooth torso from tail-base -> haunches -> slender waist -> ribcage -> chest -> neck base
  const torsoGeo = buildLoftedProfile([
    [0,  0.03, -0.30, 0.008, 0.008],
    [0,  0.04, -0.26, 0.072, 0.084],
    [0,  0.03, -0.18, 0.118, 0.128],
    [0,  0.02, -0.07, 0.094, 0.102],
    [0,  0.02,  0.06, 0.104, 0.120],
    [0,  0.04,  0.17, 0.112, 0.124],
    [0,  0.09,  0.24, 0.076, 0.086, -0.35],
    [0,  0.16,  0.29, 0.062, 0.066, -0.45],
    [0,  0.20,  0.31, 0.012, 0.012, -0.45],
  ], 22);
  const torsoMesh = new THREE.Mesh(torsoGeo, furMat);
  torsoMesh.castShadow = true;
  walkGroup.add(torsoMesh);

  // Sculpted feline head (smooth lofted skull -> cheeks -> tapered muzzle)
  const head = new THREE.Group();
  head.position.set(0, 0.19, 0.30);
  const headGeo = buildLoftedProfile([
    [0,  0.01, -0.09, 0.012, 0.012],
    [0,  0.01, -0.06, 0.078, 0.074],
    [0,  0.00,  0.00, 0.102, 0.088],
    [0, -0.01,  0.06, 0.074, 0.066],
    [0, -0.02,  0.11, 0.044, 0.038],
    [0, -0.02,  0.14, 0.016, 0.014],
  ], 18);
  head.add(new THREE.Mesh(headGeo, furMat));

  for (const side of [-1, 1]) {
    const earGeo = new THREE.ConeGeometry(0.038, 0.105, 8);
    const ear = new THREE.Mesh(earGeo, furMat);
    ear.scale.set(0.85, 1, 0.55);
    ear.position.set(side * 0.060, 0.096, -0.01);
    ear.rotation.z = -side * 0.20;
    ear.rotation.x = 0.14;
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.020, 0.068, 6), innerEarMat);
    inner.scale.set(0.85, 1, 0.45);
    inner.position.set(side * 0.058, 0.092, 0.010);
    inner.rotation.copy(ear.rotation);
    head.add(ear, inner);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.021, 14, 10), eyeMat);
    eye.scale.set(1.18, 0.78, 0.52);
    eye.position.set(side * 0.042, 0.012, 0.088);
    eye.rotation.y = side * 0.24 - Math.PI * 0.5;
    head.add(eye);

    for (let w = -1; w <= 1; w++) {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.0014, 0.0007, 0.11, 4), whiskerMat);
      wh.position.set(side * 0.078, -0.022 + w * 0.010, 0.098);
      wh.rotation.z = Math.PI * 0.5 + side * w * 0.15;
      wh.rotation.y = -side * 0.25;
      head.add(wh);
    }
  }
  walkGroup.add(head);

  // 4 Tapered Articulated Feline Legs (upper thigh/shoulder + bent shin + sleek paw)
  const legs = [];
  const legGeo = buildLoftedProfile([
    [0,  0.02,  0.00, 0.040, 0.044],
    [0, -0.06, -0.008, 0.032, 0.036],
    [0, -0.15, -0.014, 0.024, 0.026],
    [0, -0.24,  0.004, 0.019, 0.021],
    [0, -0.275, 0.026, 0.025, 0.016],
    [0, -0.290, 0.036, 0.012, 0.008],
  ], 12);
  [
    [-0.068, 0.01,  0.17,  1],
    [ 0.068, 0.01,  0.17, -1],
    [-0.074, 0.01, -0.18, -1],
    [ 0.074, 0.01, -0.18,  1],
  ].forEach(([lx, ly, lz, phaseSign]) => {
    const piv = new THREE.Group();
    piv.position.set(lx, ly, lz);
    const mesh = new THREE.Mesh(legGeo, furMat);
    mesh.castShadow = true;
    piv.add(mesh);
    walkGroup.add(piv);
    legs.push({ pivot: piv, phaseSign });
  });

  // 7-Segment Sinuous High-Arched Tail
  const tailSegments = [];
  let parent = walkGroup;
  for (let s = 0; s < 7; s++) {
    const piv = new THREE.Group();
    if (s === 0) {
      piv.position.set(0, 0.06, -0.27);
      piv.rotation.x = -0.58;
    } else {
      piv.position.set(0, 0.082, 0);
    }
    const rBot = 0.021 - s * 0.0020;
    const rTop = 0.019 - s * 0.0020;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, 0.088, 10), furMat);
    seg.position.y = 0.044;
    piv.add(seg);
    parent.add(piv);
    tailSegments.push(piv);
    parent = piv;
  }
  root.add(walkGroup);

  // Subtle amber eye glint point light
  const eyeGlow = new THREE.PointLight(0xf6be38, 0.55, 2.8);
  eyeGlow.position.set(0, 0.42, 0.34);
  root.add(eyeGlow);

  return { root, sitGroup, walkGroup, head, legs, tailSegments };
}

// Build recognizable sculpted 3D relics inside opened chests (using real seadogs_compass GLTF for compasses!)
function buildRelicMesh(kind, goldMat, glowCol, pbr) {
  const g = new THREE.Group();
  const glowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(...glowCol),
    emissive: new THREE.Color(...glowCol),
    emissiveIntensity: 1.12,
    roughness: 0.22,
    metalness: 0.35,
  });

  if (kind === 'compass' && pbr.models.compass) {
    const comp = pbr.models.compass.clone(true);
    comp.scale.setScalar(2.6);
    const lid = comp.getObjectByName('seadogs_compass_lid');
    if (lid) lid.rotation.x = -1.75;
    comp.rotation.x = 0.35;
    const aura = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.008, 8, 24), glowMat);
    aura.rotation.x = Math.PI * 0.5;
    g.add(comp, aura);
  } else if (kind === 'astrolabe') {
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.015, 10, 28), goldMat);
    const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.012, 10, 28), goldMat);
    r2.rotation.y = Math.PI * 0.5;
    const r3 = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.010, 8, 24), goldMat);
    r3.rotation.x = Math.PI * 0.45;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.044, 0), glowMat);
    g.add(r1, r2, r3, core);
  } else if (kind === 'pearl') {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.105, 22, 18), glowMat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.013, 8, 28), goldMat);
    ring.rotation.x = Math.PI * 0.35;
    g.add(orb, ring);
  } else if (kind === 'vial') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.060, 0.082, 0.18, 16), glowMat);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.042, 0.07, 14), goldMat);
    neck.position.y = 0.125;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), goldMat);
    cap.position.y = 0.17;
    g.add(body, neck, cap);
  } else if (kind === 'key') {
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.015, 8, 18), goldMat);
    bow.position.y = 0.11;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 10), goldMat);
    shaft.position.y = -0.05;
    const bit = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.016), glowMat);
    bit.position.set(0.034, -0.13, 0);
    g.add(bow, shaft, bit);
  } else {
    const t1 = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.048, 0.18, 16), goldMat);
    const t2 = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.036, 0.14, 16), goldMat);
    t2.position.y = 0.13;
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 10), glowMat);
    lens.position.y = -0.095;
    g.rotation.z = 0.55;
    g.add(t1, t2, lens);
  }
  return g;
}

export function buildStormWorld(scene, pbr, loadedArts, seed) {
  const rng = makeRng(seed);
  const worldGroup = new THREE.Group();
  const interiorGroup = new THREE.Group();
  worldGroup.add(interiorGroup);
  scene.add(worldGroup);

  // ============================================================================
  // SHARED PHOTOSCANNED PBR MATERIALS (Poly Haven CC0 Diffuse + Normal + ARM)
  // ============================================================================
  const stoneAo = makeAoChannel0(pbr.stone.armMap);
  const floorAo = makeAoChannel0(pbr.floor.armMap);
  const woodAo  = makeAoChannel0(pbr.wood.armMap);
  const rockAo  = makeAoChannel0(pbr.rock.armMap);
  const metalAo = makeAoChannel0(pbr.metal.armMap);

  const matStone = new THREE.MeshStandardMaterial({
    map: pbr.stone.map,
    normalMap: pbr.stone.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: pbr.stone.armMap,
    aoMap: stoneAo,
    aoMapIntensity: 0.9,
    roughness: 0.92,
    metalness: 0.05,
    vertexColors: true,
  });

  const matStonePlain = new THREE.MeshStandardMaterial({
    map: pbr.stone.map,
    normalMap: pbr.stone.normalMap,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughnessMap: pbr.stone.armMap,
    aoMap: stoneAo,
    aoMapIntensity: 0.85,
    roughness: 0.88,
    metalness: 0.05,
    color: 0xaeb2ba,
  });

  // Floor flagstones with crisp tile repeat
  const floorDiff = pbr.floor.map.clone(); floorDiff.repeat.set(3.2, 3.2); floorDiff.needsUpdate = true;
  const floorNor  = pbr.floor.normalMap.clone(); floorNor.repeat.set(3.2, 3.2); floorNor.needsUpdate = true;
  const floorArm  = pbr.floor.armMap.clone(); floorArm.repeat.set(3.2, 3.2); floorArm.needsUpdate = true;
  const floorAoT  = makeAoChannel0(floorArm); floorAoT.repeat.set(3.2, 3.2); floorAoT.needsUpdate = true;
  const matFloor = new THREE.MeshStandardMaterial({
    map: floorDiff,
    normalMap: floorNor,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: floorArm,
    aoMap: floorAoT,
    aoMapIntensity: 1.0,
    roughness: 0.82, // slightly damp stone catches lantern sheen
    metalness: 0.06,
    color: 0x9aa0aa,
  });

  const matWood = new THREE.MeshStandardMaterial({
    map: pbr.wood.map,
    normalMap: pbr.wood.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: pbr.wood.armMap,
    aoMap: woodAo,
    aoMapIntensity: 0.85,
    roughness: 0.82,
    metalness: 0.04,
    color: 0x9e836c,
  });

  const matDarkWood = new THREE.MeshStandardMaterial({
    map: pbr.wood.map,
    normalMap: pbr.wood.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: pbr.wood.armMap,
    aoMap: woodAo,
    aoMapIntensity: 0.9,
    roughness: 0.72,
    metalness: 0.06,
    color: 0x563928,
  });

  const matIron = new THREE.MeshStandardMaterial({
    map: pbr.metal.map,
    normalMap: pbr.metal.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: pbr.metal.armMap,
    aoMap: metalAo,
    aoMapIntensity: 0.8,
    roughness: 0.48,
    metalness: 0.88,
    color: 0x3b424f,
  });

  const matBrass = new THREE.MeshStandardMaterial({
    map: pbr.metal.map,
    normalMap: pbr.metal.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: pbr.metal.armMap,
    roughness: 0.30,
    metalness: 0.92,
    color: 0xd4a44e,
  });

  const matCopperDome = new THREE.MeshStandardMaterial({
    map: pbr.metal.map,
    normalMap: pbr.metal.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: pbr.metal.armMap,
    roughness: 0.56,
    metalness: 0.68,
    color: 0x2c665a,
  });

  const rockDiff = pbr.rock.map.clone(); rockDiff.repeat.set(4.5, 2.5); rockDiff.needsUpdate = true;
  const rockNor  = pbr.rock.normalMap.clone(); rockNor.repeat.set(4.5, 2.5); rockNor.needsUpdate = true;
  const rockArm  = pbr.rock.armMap.clone(); rockArm.repeat.set(4.5, 2.5); rockArm.needsUpdate = true;
  const rockAoT  = makeAoChannel0(rockArm); rockAoT.repeat.set(4.5, 2.5); rockAoT.needsUpdate = true;
  const matRock = new THREE.MeshStandardMaterial({
    map: rockDiff,
    normalMap: rockNor,
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughnessMap: rockArm,
    aoMap: rockAoT,
    aoMapIntensity: 0.9,
    roughness: 0.62,
    metalness: 0.08,
    color: 0x7c8899,
  });

  const matRainGlass = new THREE.MeshPhysicalMaterial({
    color: 0x8bb6d8,
    normalMap: pbr.rainGlassNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.12,
    metalness: 0.15,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
  });

  const matFlame  = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.40, 0.48) });
  const matBeacon = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 1.28, 1.55) });

  // ============================================================================
  // A. STORMY SKY DOME SHADER & GERSTNER WAVE OCEAN SHADER (WITH SSS & CAUSTICS)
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
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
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
        vec3 horizon = vec3(0.036, 0.062, 0.112);
        vec3 zenith  = vec3(0.007, 0.013, 0.030);
        vec3 col = mix(horizon, zenith, pow(h, 0.48));

        vec2 uv = d.xz / (max(d.y, 0.05) + 0.16);
        float c1 = fbm(uv * 1.10 + vec2(uTime * 0.026, -uTime * 0.014));
        float c2 = fbm(uv * 2.45 - vec2(uTime * 0.042, uTime * 0.020));
        float clouds = smoothstep(0.24, 0.80, c1 * 0.65 + c2 * 0.45) * smoothstep(-0.04, 0.22, h);

        vec3 moonDir = normalize(vec3(-0.55, 0.48, -0.46));
        float mDot = max(dot(d, moonDir), 0.0);
        float silverRim = pow(mDot, 7.0) * smoothstep(0.34, 0.72, c2) * (1.0 - clouds * 0.35);

        vec3 cloudDark = vec3(0.011, 0.019, 0.038);
        vec3 cloudEdge = vec3(0.095, 0.150, 0.255) + vec3(0.75, 0.90, 1.25) * uLightning;
        col = mix(col, mix(cloudDark, cloudEdge, c2 * 0.68), clouds * 0.90);
        col += vec3(0.32, 0.44, 0.64) * silverRim * 0.55;

        // Soft veiled silver moon behind clouds (never clips into harsh flat white orb)
        float moonDisc = smoothstep(0.9974, 0.9990, mDot) * (1.0 - clouds * 0.65);
        float moonHalo = pow(mDot, 18.0) * 0.24 + pow(mDot, 120.0) * 0.38;
        col += vec3(0.78, 0.88, 1.02) * (moonDisc * 0.95 + moonHalo * (1.0 - clouds * 0.48));

        float strike = pow(max(dot(d, normalize(uLightningDir)), 0.0), 3.4);
        col += vec3(0.55, 0.74, 1.15) * uLightning * (0.24 + 1.35 * strike) * (0.35 + 0.85 * clouds);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(330, 36, 22), skyMat);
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
    const RINGS = 90, SEGS = 120;
    const pos = [], idx = [];
    for (let r = 0; r <= RINGS; r++) {
      const t = r / RINGS;
      const rad = 5.2 + Math.pow(t, 2.2) * 345.0;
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
      varying float vCrest;
      void main() {
        vec3 p = position;
        float dist = length(p.xz);
        float damp = clamp((dist - 5.5) / 8.0, 0.28, 1.0);
        float t = uTime;
        float w1 = sin(p.x * 0.085 + t * 1.45);
        float w2 = cos(p.z * 0.11 - t * 1.2 + p.x * 0.04);
        float w3 = sin((p.x * 0.17 - p.z * 0.14) + t * 2.15);
        float w4 = cos((p.x * 0.30 + p.z * 0.25) - t * 2.9);
        float h = (w1 * 0.48 + w2 * 0.38 + w3 * 0.20 + w4 * 0.09) * damp;
        p.y += h;

        float dx = (cos(p.x * 0.085 + t * 1.45) * 0.085 * 0.48
                  - sin(p.z * 0.11 - t * 1.2 + p.x * 0.04) * 0.04 * 0.38
                  + cos((p.x * 0.17 - p.z * 0.14) + t * 2.15) * 0.17 * 0.20
                  - sin((p.x * 0.30 + p.z * 0.25) - t * 2.9) * 0.30 * 0.09) * damp;
        float dz = (-sin(p.z * 0.11 - t * 1.2 + p.x * 0.04) * 0.11 * 0.38
                  - cos((p.x * 0.17 - p.z * 0.14) + t * 2.15) * 0.14 * 0.20
                  - sin((p.x * 0.30 + p.z * 0.25) - t * 2.9) * 0.25 * 0.09) * damp;

        vNorm = normalize(vec3(-dx * 2.1, 1.0, -dz * 2.1));
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vCrest = clamp((h + 0.08) * 1.2, 0.0, 1.0);
        // Tight coastal surf ring right around the cliff waterline + breaking deep-water whitecaps
        vFoam = smoothstep(0.54, 1.02, h) * 0.72 + smoothstep(12.2, 7.6, dist) * (0.55 + 0.45 * sin(t * 2.8 - dist * 1.4));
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
      varying float vCrest;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), f.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), f.x), f.y);
      }

      void main() {
        vec3 N = normalize(vNorm);
        float n1 = noise(vWorldPos.xz * 0.72 + vec2(uTime * 0.88, -uTime * 0.56));
        float n2 = noise(vWorldPos.xz * 1.75 + vec2(-uTime * 0.98, uTime * 0.74));
        float n3 = noise(vWorldPos.xz * 3.60 + vec2(uTime * 1.35, uTime * 0.92));
        N = normalize(N + vec3((n1 - 0.5) * 0.28 + (n3 - 0.5) * 0.10, 0.0, (n2 - 0.5) * 0.28 + (n3 - 0.5) * 0.10));
        if (uUnderwater > 0.5) N = -N;

        vec3 V = normalize(cameraPosition - vWorldPos + vec3(1e-5));
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.6);

        vec3 deepCol = vec3(0.005, 0.018, 0.038);
        vec3 sssCol  = vec3(0.016, 0.098, 0.128);
        vec3 skyRefl = mix(vec3(0.038, 0.076, 0.142), vec3(0.50, 0.68, 1.04), uLightning * 0.90);

        vec3 col = mix(deepCol, sssCol, clamp(vCrest * 0.48, 0.0, 0.72));
        col = mix(col, skyRefl, clamp(fresnel * 0.82, 0.05, 0.86));

        vec3 moonDir = normalize(vec3(-0.55, 0.48, -0.46));
        vec3 H = normalize(moonDir + V);
        float moonSpec = pow(max(dot(N, H), 0.0), 110.0) * (1.35 + uLightning * 2.8);
        col += vec3(0.68, 0.84, 1.15) * moonSpec;

        // Rotating golden Fresnel lighthouse beam shimmer across the storm sea (attenuated cleanly before horizon)
        vec3 toPt = normalize(vWorldPos - uBeamOrigin);
        float beamAlign = abs(dot(normalize(toPt.xz), normalize(uBeamDir.xz)));
        float beamGlow = smoothstep(0.958, 0.998, beamAlign) * exp(-length(vWorldPos.xz) * 0.024);
        col += vec3(1.15, 0.85, 0.40) * beamGlow * (0.35 + 0.70 * max(dot(N, normalize(vec3(-vWorldPos.x, 28.0, -vWorldPos.z))), 0.0));

        // Organic broken whitecaps & coastal rock surf (never a flat pale strip!)
        float foamNoise = noise(vWorldPos.xz * 1.15 + vec2(uTime * 0.52, -uTime * 0.30)) * noise(vWorldPos.xz * 2.4 - uTime * 0.4);
        float foamMask = smoothstep(0.28, 0.78, vFoam * (0.45 + 1.45 * foamNoise));
        vec3 foamCol = mix(vec3(0.24, 0.36, 0.48), vec3(0.85, 0.94, 1.05), uLightning * 0.85);
        col = mix(col, foamCol, clamp(foamMask * 0.72, 0.0, 0.78));

        if (uUnderwater > 0.5) {
          float caust = pow(n1 * n2 * 2.2, 2.0);
          col += vec3(0.08, 0.34, 0.42) * caust;
        }

        float dist = length(cameraPosition - vWorldPos);
        float fogF = 1.0 - exp(-pow(dist * mix(0.0076, 0.072, uUnderwater), 1.45));
        vec3 fogCol = mix(mix(vec3(0.018, 0.034, 0.064), vec3(0.22, 0.31, 0.46), uLightning * 0.75), vec3(0.010, 0.072, 0.105), uUnderwater);
        col = mix(col, fogCol, clamp(fogF, 0.0, 0.99));
        gl_FragColor = vec4(col, 0.97);
      }
    `,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  worldGroup.add(oceanMesh);

  // ============================================================================
  // B. SMOOTH STRATIFIED VOLCANIC BASALT PROMONTORY & COASTAL SEA STACKS
  // ============================================================================
  const islandGeo = new THREE.CylinderGeometry(6.6, 13.8, 9.2, 48, 14, false);
  const iPos = islandGeo.attributes.position;
  for (let i = 0; i < iPos.count; i++) {
    const x = iPos.getX(i), y = iPos.getY(i), z = iPos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.1) {
      const ang = Math.atan2(z, x);
      const topFrac = (y + 4.6) / 9.2;
      const frontSteep = Math.max(0, Math.cos(ang)) * (1 - topFrac) * 3.4;
      const crag = (Math.sin(ang * 4 + y * 0.55) * 0.55 + Math.cos(ang * 7 - y * 0.75) * 0.32) * (1 - topFrac * 0.65);
      const newR = Math.max(5.85, r - frontSteep + crag);
      iPos.setX(i, Math.cos(ang) * newR);
      iPos.setZ(i, Math.sin(ang) * newR);
    }
  }
  islandGeo.computeVertexNormals();
  const island = new THREE.Mesh(islandGeo, matRock);
  island.position.y = -0.55;
  island.receiveShadow = true;
  worldGroup.add(island);

  // Smooth stratified organic coastal boulders (continuous 3D wave displacement — ZERO sharp faceted shards!)
  const baseRockGeo = new THREE.IcosahedronGeometry(1.0, 3);
  for (let b = 0; b < 14; b++) {
    const ang = (b / 14) * Math.PI * 2 + 0.42;
    if (Math.abs(Math.atan2(Math.sin(ang), Math.cos(ang))) < 0.56) continue;
    const dist = 10.6 + rng() * 6.5;
    const sx = 1.6 + rng() * 1.8;
    const sy = 1.1 + rng() * 1.5;
    const sz = 1.6 + rng() * 1.8;
    const phase = rng() * 10.0;
    const bGeo = baseRockGeo.clone();
    const bp = bGeo.attributes.position;
    for (let k = 0; k < bp.count; k++) {
      const vx = bp.getX(k), vy = bp.getY(k), vz = bp.getZ(k);
      const disp = 1.0
        + 0.18 * Math.sin(vx * 3.1 + phase) * Math.cos(vz * 2.9 - phase)
        + 0.11 * Math.sin(vy * 4.8 + vx * 2.2)
        + 0.06 * Math.cos((vx + vy + vz) * 6.0);
      // Flatten underside slightly and taper rounded crest naturally
      const ySculpt = vy > 0 ? vy * (0.95 - 0.12 * vy) : vy * 0.72;
      bp.setXYZ(k, vx * sx * disp, ySculpt * sy * disp, vz * sz * disp);
    }
    bGeo.computeVertexNormals();
    const boulder = new THREE.Mesh(bGeo, matRock);
    boulder.position.set(Math.cos(ang) * dist, -0.35 + rng() * 0.85, Math.sin(ang) * dist);
    boulder.rotation.y = rng() * Math.PI * 2;
    worldGroup.add(boulder);
  }

  // ============================================================================
  // C. GOTHIC LIGHTHOUSE TOWER, STORM WINDOWS & VOLUMETRIC MOONLIGHT SHAFTS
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

  // Exterior flush architectural stone cornice ledges around the lighthouse tower
  for (const cy of [TOWER.groundY + 0.35, TOWER.groundY + 8.0, TOWER.groundY + 16.0]) {
    const f = (cy - TOWER.groundY) / (TOWER.topY - TOWER.groundY);
    const rBand = (5.85 * (1 - f) + 5.10 * f) + 0.03;
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(rBand, rBand + 0.04, 0.24, 48), matStonePlain);
    belt.position.y = cy;
    worldGroup.add(belt);
  }

  // Vaulted stone ribs strictly spanning the open ground rotunda ceiling (clear of ascending stairs & paintings)
  for (const frac of [-0.88, -0.70, -0.52, -0.34, -0.16]) {
    const ang = frac * Math.PI;
    const pts = [];
    for (let t = 0; t <= 8; t++) {
      const u = t / 8;
      const rad = TOWER.coreR + 0.04 + u * (TOWER.innerR - TOWER.coreR - 0.06);
      const archY = TOWER.groundY + 4.4 + Math.sin(u * Math.PI) * 0.85;
      pts.push(new THREE.Vector3(Math.cos(ang) * rad, archY, Math.sin(ang) * rad));
    }
    const ribCurve = new THREE.CatmullRomCurve3(pts);
    const rib = new THREE.Mesh(new THREE.TubeGeometry(ribCurve, 14, 0.085, 6, false), matStonePlain);
    worldGroup.add(rib);
  }

  // Volumetric Moonlight God-Ray Shaft Shader for every storm window!
  const shaftUniforms = {
    uTime: { value: 0 },
    uLightning: { value: 0 },
  };
  const shaftMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: shaftUniforms,
    vertexShader: `
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      varying float vAlong;
      void main() {
        // Cylinder runs from y = +L/2 (window) to y = -L/2 (floor)
        vAlong = clamp((2.6 - position.y) / 5.2, 0.0, 1.0);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uLightning;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      varying float vAlong;
      void main() {
        float edge = pow(abs(dot(normalize(vNormalV), normalize(vViewDir))), 1.85);
        float fade = smoothstep(0.0, 0.10, vAlong) * pow(1.0 - vAlong, 1.55);
        float shimmer = 0.85 + 0.15 * sin(vAlong * 10.0 - uTime * 1.4);
        vec3 baseCol = mix(vec3(0.42, 0.62, 0.94), vec3(0.84, 0.94, 1.15), uLightning * 0.85);
        float alpha = edge * fade * shimmer * (0.095 + uLightning * 0.24);
        gl_FragColor = vec4(baseCol, alpha);
      }
    `,
  });

  // Storm window iron mullions, rain-streaked glass & diagonal volumetric moonlight shafts
  const mullionGeo = new THREE.CylinderGeometry(0.026, 0.026, 2.02, 6);
  const crossBarGeo = new THREE.BoxGeometry(0.04, 0.04, 0.68);
  const winPaneGeo = new THREE.PlaneGeometry(0.64, 1.98);
  const shaftGeo = new THREE.CylinderGeometry(0.32, 1.15, 5.2, 16, 1, true);
  for (const ws of windowSlots) {
    const am = ((ws.seg + 0.5) / SEG_T) * Math.PI * 2;
    const rm = TOWER.innerR + 0.34;
    const wy = TOWER.groundY + ws.wy + 1.0;

    const vbar = new THREE.Mesh(mullionGeo, matIron);
    vbar.position.set(Math.cos(am) * rm, wy, Math.sin(am) * rm);
    const hbar1 = new THREE.Mesh(crossBarGeo, matIron);
    hbar1.position.set(Math.cos(am) * rm, wy + 0.32, Math.sin(am) * rm);
    hbar1.rotation.y = -am;
    const hbar2 = new THREE.Mesh(crossBarGeo, matIron);
    hbar2.position.set(Math.cos(am) * rm, wy - 0.32, Math.sin(am) * rm);
    hbar2.rotation.y = -am;

    const pane = new THREE.Mesh(winPaneGeo, matRainGlass);
    pane.position.set(Math.cos(am) * (rm + 0.04), wy, Math.sin(am) * (rm + 0.04));
    pane.lookAt(0, wy, 0);
    worldGroup.add(vbar, hbar1, hbar2, pane);

    // Volumetric moonlight shaft slanting inward and downward from the storm window
    const shaft = new THREE.Mesh(shaftGeo, shaftMat);
    const inX = -Math.cos(am), inZ = -Math.sin(am);
    shaft.position.set(Math.cos(am) * (TOWER.innerR - 1.35), wy - 1.15, Math.sin(am) * (TOWER.innerR - 1.35));
    const targetDir = new THREE.Vector3(inX * 0.72, -0.69, inZ * 0.72).normalize();
    shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), targetDir);
    worldGroup.add(shaft);
  }

  // ============================================================================
  // D. GROUND ROTUNDA — MONASTERY FLAGSTONES, KEEPER'S DESK, CANDLES & BARRELS
  // ============================================================================
  const groundFloor = new THREE.Mesh(new THREE.CylinderGeometry(5.9, 5.9, 0.5, 44), matFloor);
  groundFloor.position.y = TOWER.groundY - 0.25;
  groundFloor.receiveShadow = true;
  worldGroup.add(groundFloor);

  // Reflective wet rainwater puddles catching real HDRI night reflections & lantern flames!
  const puddleMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b121c,
    roughness: 0.04,
    metalness: 0.35,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.68,
  });
  [[-1.8, -1.6, 1.05], [1.9, -2.0, 0.85], [-2.5, 1.2, 0.72]].forEach(([px, pz, pr]) => {
    const pud = new THREE.Mesh(new THREE.CircleGeometry(pr, 24), puddleMat);
    pud.rotation.x = -Math.PI * 0.5;
    pud.position.set(px, TOWER.groundY + 0.012, pz);
    worldGroup.add(pud);
  });

  // Heavy arched iron-studded oak storm door with stone architrave behind spawn
  const dAng = -0.58 * Math.PI;
  const doorGrp = new THREE.Group();
  doorGrp.position.set(Math.cos(dAng) * (TOWER.innerR - 0.08), TOWER.groundY + 1.4, Math.sin(dAng) * (TOWER.innerR - 0.08));
  doorGrp.rotation.y = -dAng;
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.30, 3.02, 2.02), matStonePlain);
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.82, 1.72), matDarkWood);
  doorLeaf.position.x = -0.05;
  doorGrp.add(doorFrame, doorLeaf);
  [-0.78, 0.0, 0.78].forEach(hy => {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, 1.66), matIron);
    strap.position.set(-0.05, hy, 0);
    doorGrp.add(strap);
  });
  const doorRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 8, 18), matBrass);
  doorRing.position.set(-0.19, -0.05, 0.48);
  doorRing.rotation.y = Math.PI * 0.5;
  doorGrp.add(doorRing);
  worldGroup.add(doorGrp);

  // KEEPER'S STUDY DESK (Real Poly Haven WoodenTable_01 + brass_candleholders + Logbook + seadogs_compass!)
  const deskGroup = new THREE.Group();
  const deskAng = -0.92 * Math.PI;
  deskGroup.position.set(Math.cos(deskAng) * 3.35, TOWER.groundY, Math.sin(deskAng) * 3.35);
  deskGroup.lookAt(0, TOWER.groundY, 0);

  const tableClone = pbr.models.table.clone(true);
  tableClone.scale.set(0.84, 1.56, 1.15); // ~1.51m wide x 0.86m waist-high desk x 0.76m deep
  tableClone.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; } });
  deskGroup.add(tableClone);

  const deskTopY = 0.858;
  // Open Keeper's Storm Logbook on desk (warm aged parchment tone so ink stays crisp with zero glare)
  const bookCover = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.024, 0.38), matDarkWood);
  bookCover.position.set(-0.06, deskTopY + 0.012, 0.02);
  bookCover.rotation.y = 0.08;
  const bookPages = new THREE.Mesh(
    new THREE.PlaneGeometry(0.50, 0.34),
    new THREE.MeshStandardMaterial({ map: pbr.parchment, color: 0x7c6a52, roughness: 0.96, metalness: 0.0 })
  );
  bookPages.rotation.x = -Math.PI * 0.5;
  bookPages.rotation.z = -0.08;
  bookPages.position.set(-0.06, deskTopY + 0.026, 0.02);
  deskGroup.add(bookCover, bookPages);

  // Real sculpted brass candleholders with flickering flames on the Keeper's desk
  const candleFlames = [];
  if (pbr.models.candles) {
    const c1 = pbr.models.candles.getObjectByName('brass_candleholder_01');
    const c2 = pbr.models.candles.getObjectByName('brass_candleholder_02');
    if (c1) {
      const m1 = c1.clone(true);
      m1.position.set(-0.54, deskTopY, -0.10);
      m1.scale.setScalar(0.95);
      deskGroup.add(m1);
      const fl1 = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), matFlame);
      fl1.scale.set(0.75, 1.75, 0.75);
      fl1.position.set(-0.54, deskTopY + 0.335, -0.10);
      const h1 = new THREE.Sprite(new THREE.SpriteMaterial({ map: pbr.halo, color: 0xffb85c, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.42 }));
      h1.position.copy(fl1.position); h1.scale.set(0.38, 0.38, 1);
      deskGroup.add(fl1, h1);
      candleFlames.push({ flame: fl1, halo: h1, phase: 1.2 });
    }
    if (c2) {
      const m2 = c2.clone(true);
      m2.position.set(0.48, deskTopY, -0.12);
      m2.rotation.y = -0.35;
      m2.scale.setScalar(0.95);
      deskGroup.add(m2);
      const fl2 = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), matFlame);
      fl2.scale.set(0.75, 1.65, 0.75);
      fl2.position.set(0.48, deskTopY + 0.255, -0.12);
      const h2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: pbr.halo, color: 0xffb85c, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.38 }));
      h2.position.copy(fl2.position); h2.scale.set(0.32, 0.32, 1);
      deskGroup.add(fl2, h2);
      candleFlames.push({ flame: fl2, halo: h2, phase: 3.7 });
    }
  }
  // Real sculpted brass nautical compass resting beside the logbook
  if (pbr.models.compass) {
    const deskComp = pbr.models.compass.clone(true);
    deskComp.position.set(0.32, deskTopY, 0.14);
    deskComp.rotation.y = -0.6;
    deskComp.scale.setScalar(1.9);
    const lid = deskComp.getObjectByName('seadogs_compass_lid');
    if (lid) lid.rotation.x = -1.6;
    deskGroup.add(deskComp);
  }
  const deskLightPos = new THREE.Vector3();
  deskGroup.updateMatrixWorld(true);
  deskLightPos.set(0, deskTopY + 0.68, 0.18).applyMatrix4(deskGroup.matrixWorld);
  interiorGroup.add(deskGroup);

  // Real sculpted Poly Haven oak & iron-hooped barrels placed cleanly clear of desk, door, and chests!
  [
    [-3.15,  1.95, 0.5, 0.96],
    [-2.42,  2.72, 2.1, 0.92],
    [-3.68,  1.15, 3.0, 0.88],
  ].forEach(([bx, bz, rotY, sc]) => {
    const bClone = pbr.models.barrel.clone(true);
    bClone.position.set(bx, TOWER.groundY, bz);
    bClone.rotation.y = rotY;
    bClone.scale.setScalar(sc);
    bClone.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; } });
    interiorGroup.add(bClone);
  });

  // Central Fluted Granite Core Column + Forged Iron Structural Collars
  const coreCol = new THREE.Mesh(new THREE.CylinderGeometry(TOWER.coreR, TOWER.coreR + 0.06, TOWER.topY - TOWER.groundY, 32), matStonePlain);
  coreCol.position.y = (TOWER.groundY + TOWER.topY) * 0.5;
  coreCol.castShadow = true; coreCol.receiveShadow = true;
  worldGroup.add(coreCol);
  for (let ry = TOWER.groundY + 2.4; ry < TOWER.topY; ry += 3.0) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(TOWER.coreR + 0.055, TOWER.coreR + 0.055, 0.15, 28), matIron);
    band.position.y = ry;
    worldGroup.add(band);
  }

  // ============================================================================
  // E. 144-STEP AGED OAK SPIRAL STAIRCASE + CURVED HELICAL BRASS HANDRAIL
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
  const nosingMatrices = [];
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

    addStepQuad(p00t, p01t, p11t, p10t, 0.45, 1.8);
    addStepQuad(p00b, p10b, p11b, p01b, 1.6, 0.45);
    addStepQuad(p00b, p00t, p10t, p10b, 1.6, 0.22);
    addStepQuad(p01t, p01b, p11b, p11t, 1.6, 0.22);

    // Subtle brass tread nosing strip on every rising step
    const rMid = (r0 + r1) * 0.5;
    dummy.position.set(c0 * rMid, yTop + 0.004, s0 * rMid);
    dummy.rotation.set(0, -t0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    nosingMatrices.push(dummy.matrix.clone());

    const rRail = TOWER.coreR + 0.22;
    const tMid = t0 + dTheta * 0.5;
    railPts.push(new THREE.Vector3(Math.cos(t0) * rRail, stairHeightAt(t0) + 0.98, Math.sin(t0) * rRail));
    if (i % 2 === 0) {
      dummy.position.set(Math.cos(tMid) * rRail, yTop + 0.49, Math.sin(tMid) * rRail);
      dummy.rotation.set(0, -tMid, 0);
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

  // Brass tread nosings
  const nosingInst = new THREE.InstancedMesh(new THREE.BoxGeometry(TOWER.innerR - TOWER.coreR - 0.14, 0.014, 0.026), matBrass, nosingMatrices.length);
  nosingMatrices.forEach((m, i) => nosingInst.setMatrixAt(i, m));
  nosingInst.instanceMatrix.needsUpdate = true;
  worldGroup.add(nosingInst);

  // Instanced Wrought-Iron Balusters + Smooth Continuous Helical Brass Handrail
  const balInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.022, 0.028, 0.98, 8), matIron, balusterMatrices.length);
  balusterMatrices.forEach((m, i) => balInst.setMatrixAt(i, m));
  balInst.instanceMatrix.needsUpdate = true;
  worldGroup.add(balInst);

  const railCurve = new THREE.CatmullRomCurve3(railPts);
  const handrail = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 280, 0.042, 10, false), matBrass);
  worldGroup.add(handrail);

  // ============================================================================
  // F. TOP LANTERN ROOM, CLOCKWORK DRIVE, COPPER DOME, GALLERY & FRESNEL OPTIC
  // ============================================================================
  const topY = TOWER.topY;
  const topSegs = 40;
  for (let i = 0; i < topSegs; i++) {
    const a0 = (i / topSegs) * Math.PI * 2;
    const a1 = ((i + 1) / topSegs) * Math.PI * 2;
    const mid = (a0 + a1) * 0.5;
    const isHole = (mid > 0.42 * Math.PI && mid < 0.96 * Math.PI);
    if (!isHole) {
      const wedge = new THREE.Mesh(new THREE.CylinderGeometry(4.72, 4.72, 0.28, 2, 1, false, Math.PI * 0.5 - a1, a1 - a0 + 0.005), matFloor);
      wedge.position.y = topY - 0.14;
      wedge.receiveShadow = true;
      worldGroup.add(wedge);
    }
  }

  // Exterior cantilevered iron gallery ring + sculpted corbel brackets underneath
  const catwalkGeo = new THREE.RingGeometry(4.65, 6.55, 48);
  catwalkGeo.rotateX(-Math.PI * 0.5);
  const catwalk = new THREE.Mesh(catwalkGeo, matIron);
  catwalk.position.y = topY - 0.01;
  catwalk.receiveShadow = true;
  worldGroup.add(catwalk);

  const corbelRing = new THREE.Mesh(new THREE.CylinderGeometry(6.55, 5.08, 1.38, 36), matStonePlain);
  corbelRing.position.y = topY - 0.72;
  worldGroup.add(corbelRing);

  for (let c = 0; c < 18; c++) {
    const ca = (c / 18) * Math.PI * 2;
    const corb = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.95, 0.24), matStonePlain);
    corb.position.set(Math.cos(ca) * 5.75, topY - 0.62, Math.sin(ca) * 5.75);
    corb.rotation.y = -ca;
    worldGroup.add(corb);
  }

  // Exterior gallery iron railing with dramatic open storm-breached OCEAN LEAP facing +X (angle 0)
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
      const bPost = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.32, 10), matIron);
      bPost.position.set(Math.cos(mid) * rr, topY + 0.66, Math.sin(mid) * rr);
      const bCap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.14, 8), matBrass);
      bCap.position.set(Math.cos(mid) * rr, topY + 1.54, Math.sin(mid) * rr);
      const bOrb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), matBeacon);
      bOrb.position.set(Math.cos(mid) * rr, topY + 1.38, Math.sin(mid) * rr);
      const bSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: pbr.halo, color: 0x6ce8ff, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.45 }));
      bSprite.position.copy(bOrb.position); bSprite.scale.set(1.05, 1.05, 1);
      worldGroup.add(bPost, bCap, bOrb, bSprite);
    }
  }

  // Lantern Room Mullions, Knee-Wall, Rain-Streaked Glass Panes & Open Storm Doorway (+X)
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
      const knee = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, chord + 0.04), matIron);
      knee.position.set(Math.cos(mid) * rG, topY + 0.52, Math.sin(mid) * rG);
      knee.rotation.y = -mid;
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(chord, 4.0), matRainGlass);
      pane.position.set(Math.cos(mid) * rG, topY + 3.02, Math.sin(mid) * rG);
      pane.rotation.y = -mid + Math.PI * 0.5;
      worldGroup.add(knee, pane);
    } else {
      const transom = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.9, chord + 0.06), matIron);
      transom.position.set(Math.cos(mid) * rG, topY + 4.05, Math.sin(mid) * rG);
      transom.rotation.y = -mid;
      const porchOrb = new THREE.Mesh(new THREE.SphereGeometry(0.10, 12, 10), matFlame);
      porchOrb.position.set(Math.cos(mid) * (rG + 0.3), topY + 2.95, Math.sin(mid) * (rG + 0.3));
      worldGroup.add(transom, porchOrb);
    }
  }

  // Oxidized Verdigris Copper Cupola Dome + Brass Lightning Finial
  const cornice = new THREE.Mesh(new THREE.CylinderGeometry(5.18, 4.96, 0.48, 28), matIron);
  cornice.position.y = topY + 5.2;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(4.84, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.5), matCopperDome);
  dome.scale.set(1, 0.65, 1); dome.position.y = topY + 5.35;
  const finialBall = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14), matBrass);
  finialBall.position.y = topY + 8.65;
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.11, 2.8, 12), matBrass);
  spire.position.y = topY + 10.2;
  worldGroup.add(cornice, dome, finialBall, spire);

  // Fluted Cast-Iron & Brass Clockwork Pedestal + Crystal Fresnel Lens + Volumetric Beams
  const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(1.04, 1.32, 1.55, 24), matIron);
  pedBase.position.y = topY + 0.77;
  const pedCollarBot = new THREE.Mesh(new THREE.TorusGeometry(1.30, 0.06, 8, 28), matBrass);
  pedCollarBot.rotation.x = Math.PI * 0.5; pedCollarBot.position.y = topY + 0.14;
  const pedCollarMid = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.045, 8, 28), matBrass);
  pedCollarMid.rotation.x = Math.PI * 0.5; pedCollarMid.position.y = topY + 0.84;
  const pedRing = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.16, 0.24, 28), matBrass);
  pedRing.position.y = topY + 1.65;
  worldGroup.add(pedBase, pedCollarBot, pedCollarMid, pedRing);
  for (let r = 0; r < 8; r++) {
    const ra = (r / 8) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.48, 0.12), matBrass);
    rib.position.set(Math.cos(ra) * 1.16, topY + 0.77, Math.sin(ra) * 1.16);
    rib.rotation.y = -ra;
    worldGroup.add(rib);
  }

  // Clockwork drive gear wheels around pedestal
  const clockGear = new THREE.Group();
  clockGear.position.set(0, topY + 1.48, 0);
  const gearRing = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.055, 8, 28), matBrass);
  gearRing.rotation.x = Math.PI * 0.5;
  clockGear.add(gearRing);
  for (let g = 0; g < 16; g++) {
    const ga = (g / 16) * Math.PI * 2;
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.07), matBrass);
    tooth.position.set(Math.cos(ga) * 1.24, 0, Math.sin(ga) * 1.24);
    tooth.rotation.y = -ga;
    clockGear.add(tooth);
  }
  worldGroup.add(clockGear);

  const fresnelGroup = new THREE.Group();
  fresnelGroup.position.set(0, topY + 2.75, 0);
  // Crisp amber-crystal prism rings (readable glass + brass detail without blinding white washout!)
  const opticCrystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xffdfa0,
    emissive: new THREE.Color(0xd68c24),
    emissiveIntensity: 0.78,
    roughness: 0.12,
    metalness: 0.14,
  });
  const opticCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 16, 12),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.1, 1.55, 0.72) })
  );
  fresnelGroup.add(opticCore);
  for (let ring = -2; ring <= 2; ring++) {
    const rad = 0.88 - Math.abs(ring) * 0.11;
    const prism = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.105, 12, 32), opticCrystalMat);
    prism.rotation.x = Math.PI * 0.5; prism.position.y = ring * 0.34;
    const brassBand = new THREE.Mesh(new THREE.TorusGeometry(rad + 0.045, 0.024, 8, 32), matBrass);
    brassBand.rotation.x = Math.PI * 0.5; brassBand.position.y = ring * 0.34;
    fresnelGroup.add(prism, brassBand);
  }
  for (const sgn of [-1, 1]) {
    const bullseye = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 16), opticCrystalMat);
    bullseye.scale.set(1, 1, 0.45); bullseye.position.z = sgn * 0.82;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.038, 8, 28), matBrass);
    rim.position.z = sgn * 0.84;
    fresnelGroup.add(bullseye, rim);
  }

  // Volumetric Shader Light Cones (clean atmospheric shafts without blown-out glare ring)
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
        vAlong = clamp((abs(position.z) - 1.2) / 115.0, 0.0, 1.0);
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
        float edge = pow(abs(dot(normalize(vNormalV), normalize(vViewDir))), 2.6);
        float fade = pow(1.0 - vAlong, 2.0) * smoothstep(0.0, 0.06, vAlong);
        float mist = 0.86 + 0.14 * sin(vAlong * 16.0 - uTime * 2.0);
        vec3 col = mix(vec3(1.0, 0.88, 0.56), vec3(0.88, 0.66, 0.30), vAlong);
        gl_FragColor = vec4(col, edge * fade * mist * 0.16);
      }
    `,
  });
  for (const sgn of [1, -1]) {
    const coneGeo = new THREE.CylinderGeometry(0.55, 11.5, 115.0, 28, 1, true);
    coneGeo.rotateX(sgn * Math.PI * 0.5);
    coneGeo.translate(0, 0, sgn * 58.8);
    const cone = new THREE.Mesh(coneGeo, beamMat);
    cone.rotation.x = sgn * 0.06;
    fresnelGroup.add(cone);
  }
  const fresnelLight = new THREE.PointLight(0xffd684, 18, 28, 1.5);
  fresnelGroup.add(fresnelLight);
  worldGroup.add(fresnelGroup);

  // ============================================================================
  // G. 14 SLEEK SCULPTED VICTORIAN WROUGHT-IRON WALL LANTERNS (LIGHTWEIGHT & CRISP)
  // ============================================================================
  const sconces = [];
  sconces.push({
    x: deskLightPos.x, y: deskLightPos.y, z: deskLightPos.z,
    phase: 2.1, flame: null, halo: null, isDesk: true,
  });

  const sconceGlassMat = new THREE.MeshStandardMaterial({
    color: 0xffd28c,
    emissive: new THREE.Color(0xff9a34),
    emissiveIntensity: 0.72,
    roughness: 0.22,
    metalness: 0.05,
    transparent: true,
    opacity: 0.62,
  });

  // Shared lightweight geometries for all 14 hanging Victorian iron/brass lanterns
  const scPlateGeo = new THREE.BoxGeometry(0.05, 0.36, 0.12);
  const scArmGeo   = new THREE.BoxGeometry(0.38, 0.04, 0.04);
  const scBraceGeo = new THREE.BoxGeometry(0.32, 0.03, 0.03);
  const scCapGeo   = new THREE.ConeGeometry(0.15, 0.12, 6);
  const scCollarGeo = new THREE.CylinderGeometry(0.095, 0.12, 0.05, 6);
  const scGlassGeo = new THREE.CylinderGeometry(0.09, 0.075, 0.24, 6);
  const scBaseGeo  = new THREE.CylinderGeometry(0.11, 0.085, 0.07, 6);
  const scBarGeo   = new THREE.CylinderGeometry(0.008, 0.008, 0.27, 5);
  const scFlameGeo = new THREE.SphereGeometry(0.036, 8, 8);

  for (let i = 0; i < 14; i++) {
    let theta = 0.25 * Math.PI + i * (0.48 * Math.PI);
    // Keep wall sconces clear of open storm window cutouts so no warm glow peeks outside!
    for (let pass = 0; pass < 3; pass++) {
      for (const ws of windowSlots) {
        const aDiff = Math.abs(Math.atan2(Math.sin(theta - ws.theta), Math.cos(theta - ws.theta)));
        const yDiff = Math.abs((stairHeightAt(theta) + 2.52) - (TOWER.groundY + ws.wy + 1.0));
        if (aDiff < 0.34 && yDiff < 2.2) theta += 0.26;
      }
    }
    const y = stairHeightAt(theta) + 2.52;
    const rS = TOWER.innerR - 0.38;
    const x = Math.cos(theta) * rS, z = Math.sin(theta) * rS;

    const scGrp = new THREE.Group();
    scGrp.position.set(x, y, z);
    scGrp.rotation.y = -theta;

    const plate = new THREE.Mesh(scPlateGeo, matIron); plate.position.set(0.32, 0.18, 0);
    const arm   = new THREE.Mesh(scArmGeo, matIron);   arm.position.set(0.16, 0.26, 0);
    const brace = new THREE.Mesh(scBraceGeo, matIron); brace.position.set(0.19, 0.13, 0); brace.rotation.z = 0.68;
    scGrp.add(plate, arm, brace);

    const lanternBody = new THREE.Group();
    lanternBody.position.set(0, 0.24, 0);
    const cap   = new THREE.Mesh(scCapGeo, matBrass);   cap.position.y = -0.09;
    const colr  = new THREE.Mesh(scCollarGeo, matIron); colr.position.y = -0.16;
    const glass = new THREE.Mesh(scGlassGeo, sconceGlassMat); glass.position.y = -0.30;
    const base  = new THREE.Mesh(scBaseGeo, matBrass);  base.position.y = -0.44;
    lanternBody.add(cap, colr, glass, base);
    for (let k = 0; k < 4; k++) {
      const ba = k * Math.PI * 0.5 + Math.PI * 0.25;
      const bar = new THREE.Mesh(scBarGeo, matIron);
      bar.position.set(Math.cos(ba) * 0.105, -0.30, Math.sin(ba) * 0.105);
      lanternBody.add(bar);
    }
    const flame = new THREE.Mesh(scFlameGeo, matFlame);
    flame.scale.set(0.75, 1.65, 0.75);
    flame.position.y = -0.30;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: pbr.halo, color: 0xffb85c, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.48,
    }));
    halo.position.copy(flame.position);
    halo.scale.set(1.05, 1.05, 1);
    lanternBody.add(flame, halo);
    scGrp.add(lanternBody);

    interiorGroup.add(scGrp);
    sconces.push({ x, y: y - 0.06, z, phase: rng() * 12, flame, halo, lanternGroup: lanternBody, group: scGrp });
  }

  // ============================================================================
  // H. 14 REAL MUSEUM MASTERPIECES IN SCULPTED CARVED BAROQUE GILDED FRAMES
  // ============================================================================
  const shuffledArts = shuffleMuseumPaintings(loadedArts, seed);
  const paintings = [];
  const matPlaque = new THREE.MeshStandardMaterial({
    map: pbr.plaque,
    roughness: 0.42,
    metalness: 0.45,
    color: 0xe6c886,
  });

  for (let i = 0; i < 14; i++) {
    let theta = 0.34 * Math.PI + i * (0.465 * Math.PI);
    for (let pass = 0; pass < 3; pass++) {
      for (const ws of windowSlots) {
        const aDiff = Math.abs(Math.atan2(Math.sin(theta - ws.theta), Math.cos(theta - ws.theta)));
        const yDiff = Math.abs((stairHeightAt(theta) + 1.56) - (TOWER.groundY + ws.wy + 1.0));
        if (aDiff < 0.52 && yDiff < 2.4) theta += 0.35;
      }
    }
    const py = stairHeightAt(theta) + 1.56;
    const pr = TOWER.innerR - 0.24;
    const px = Math.cos(theta) * pr, pz = Math.sin(theta) * pr;

    const art = shuffledArts[i % shuffledArts.length];
    const aspect = art.width / art.height;
    let fw, fh;
    if (aspect >= 1.0) {
      fw = Math.min(1.78, 1.28 * Math.min(aspect, 1.48));
      fh = fw / aspect;
    } else {
      fh = 1.38;
      fw = fh * aspect;
    }

    const pGrp = new THREE.Group();
    pGrp.position.set(px, py, pz);
    pGrp.lookAt(0, py, 0);

    // Real carved baroque gilded frame (`fancy_picture_frame_01`: inner opening ~0.538 x 0.400)
    const frameClone = pbr.models.frame.clone(true);
    const defaultCanvas = frameClone.getObjectByName('fancy_picture_frame_01_canvas');
    if (defaultCanvas) defaultCanvas.visible = false;
    frameClone.scale.set(fw / 0.534, fh / 0.396, 3.6);
    pGrp.add(frameClone);

    // Engraved antique brass museum title plaque below frame
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.11, 0.025), matPlaque);
    plaque.position.set(0, -fh * 0.5 - 0.17, 0.02);
    pGrp.add(plaque);

    // Brass gallery picture lamp arched above frame
    const lampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.28, 6), matBrass);
    lampArm.rotation.x = Math.PI * 0.5;
    lampArm.position.set(0, fh * 0.5 + 0.15, 0.13);
    const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.046, 0.52, 10), matBrass);
    lampShade.rotation.z = Math.PI * 0.5;
    lampShade.position.set(0, fh * 0.5 + 0.13, 0.26);
    const lampBulb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.022, 0.026), matFlame);
    lampBulb.position.set(0, fh * 0.5 + 0.10, 0.26);
    pGrp.add(lampArm, lampShade, lampBulb);

    // Authentic Museum Oil Painting Canvas (crisp real brushwork, zero synthetic grid moiré!)
    const artMat = new THREE.MeshStandardMaterial({
      map: art.texture,
      roughness: 0.54,
      metalness: 0.02,
      emissive: new THREE.Color(0xfff4e0),
      emissiveMap: art.texture,
      emissiveIntensity: 0.24,
    });
    const artPlane = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), artMat);
    artPlane.position.z = 0.030;
    pGrp.add(artPlane);

    interiorGroup.add(pGrp);
    paintings.push({
      id: i, x: px, y: py, z: pz, theta,
      title: art.title,
      artist: art.artist,
      note: art.note,
      file: art.file,
      mat: artMat,
      group: pGrp,
      inspected: false,
    });
  }

  // ============================================================================
  // I. 12 REAL SCULPTED INTERACTIVE TREASURE CHESTS & MARITIME CRATES
  // ============================================================================
  const boxPlacements = [
    { theta: -0.25 * Math.PI, r: 3.45, y: TOWER.groundY, style: 'chest' },
    { theta: -0.74 * Math.PI, r: 3.55, y: TOWER.groundY, style: 'crate' },
    { theta: 0.78 * Math.PI, r: 3.74, y: stairHeightAt(0.78 * Math.PI), style: 'crate' },
    { theta: 1.40 * Math.PI, r: 3.78, y: stairHeightAt(1.40 * Math.PI), style: 'chest' },
    { theta: 2.08 * Math.PI, r: 3.74, y: stairHeightAt(2.08 * Math.PI), style: 'crate' },
    { theta: 2.80 * Math.PI, r: 3.78, y: stairHeightAt(2.80 * Math.PI), style: 'chest' },
    { theta: 3.55 * Math.PI, r: 3.74, y: stairHeightAt(3.55 * Math.PI), style: 'crate' },
    { theta: 4.20 * Math.PI, r: 3.78, y: stairHeightAt(4.20 * Math.PI), style: 'chest' },
    { theta: 5.05 * Math.PI, r: 3.74, y: stairHeightAt(5.05 * Math.PI), style: 'crate' },
    { theta: 5.60 * Math.PI, r: 3.78, y: stairHeightAt(5.60 * Math.PI), style: 'chest' },
    { theta: 0.26 * Math.PI, r: 3.45, y: TOWER.topY, style: 'crate' },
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
    let lidPivot = null;
    let lockNode = null;
    let h = 0.52;

    if (isChest) {
      // Real Poly Haven iron-strapped vaulted oak treasure chest (receiveShadow only for fast perf)
      const model = pbr.models.chest.clone(true);
      model.scale.setScalar(0.94);
      model.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; } });
      lidPivot = model.getObjectByName('treasure_chest_lid');
      lockNode = model.getObjectByName('treasure_chest_lock');
      h = 0.54;
      grp.add(model);
    } else {
      // Real Poly Haven weathered maritime wooden crate with hemp rope handles
      const model = pbr.models.crate.clone(true);
      model.scale.setScalar(1.22);
      model.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; } });
      const rawLid = model.getObjectByName('wooden_crate_01_lid');
      lockNode = model.getObjectByName('wooden_crate_01_latch');
      lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.31, -0.195);
      model.add(lidPivot);
      if (rawLid) {
        model.remove(rawLid);
        rawLid.position.set(0, -0.31, 0.195);
        lidPivot.add(rawLid);
      }
      h = 0.42;
      grp.add(model);
    }

    const relicInfo = shuffledRelics[idx % shuffledRelics.length];
    const glowCol = idx % 3 === 0 ? [0.42, 0.96, 0.92] : [1.0, 0.78, 0.34];
    const relicMesh = buildRelicMesh(relicInfo.kind, matBrass, glowCol, pbr);
    relicMesh.position.set(0, h * 0.65, 0);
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
    glowSprite.scale.set(0.78, 0.78, 1);
    grp.add(glowSprite);

    interiorGroup.add(grp);
    boxes.push({
      id: idx, x, y: bp.y, z, h, style: bp.style,
      grp, lidPivot, lockNode, relicMesh, glowSprite,
      relic: relicInfo, glowCol,
      open: false, openAnim: 0,
    });
  });

  // ============================================================================
  // J. DUAL-POSE SCULPTED BLACK CAT (STARTS NEAR GROUND STAIRS -> LEADS TO SUMMIT)
  // ============================================================================
  const catRig = buildBlackCat(pbr);
  interiorGroup.add(catRig.root);
  const cat = {
    rig: catRig,
    waypoints: [0.16 * Math.PI, 0.92 * Math.PI, 2.05 * Math.PI, 3.45 * Math.PI, 5.15 * Math.PI, 6.94 * Math.PI],
    wpIndex: 0,
    theta: 0.16 * Math.PI,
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
    cat.rig.root.position.set(cat.x, cat.y, cat.z);
  };
  cat.syncPos();

  // ============================================================================
  // K. ATMOSPHERIC FLOATING DUST MOTES (INSIDE TOWER) + EXTERIOR STORM RAIN & BOLT
  // ============================================================================
  const N_MOTES = 460;
  const motePos = new Float32Array(N_MOTES * 3);
  const moteSeeds = [];
  for (let i = 0; i < N_MOTES; i++) {
    const a = rng() * Math.PI * 2;
    const rad = TOWER.coreR + 0.35 + rng() * (TOWER.innerR - TOWER.coreR - 0.65);
    const y = TOWER.groundY + 0.4 + rng() * (TOWER.topY - TOWER.groundY + 3.2);
    motePos[i * 3] = Math.cos(a) * rad;
    motePos[i * 3 + 1] = y;
    motePos[i * 3 + 2] = Math.sin(a) * rad;
    moteSeeds.push({ a, rad, y, phase: rng() * 10, spd: 0.08 + rng() * 0.16 });
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    map: pbr.dustMote,
    size: 0.075,
    color: 0xdce6f5,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustMotes = new THREE.Points(moteGeo, moteMat);
  interiorGroup.add(dustMotes);

  // 2,800 Exterior Rain Streaks (strictly masked outside tower walls)
  const N_RAIN = 2800;
  const rainSeeds = [];
  const rainPos = new Float32Array(N_RAIN * 6);
  for (let i = 0; i < N_RAIN; i++) {
    const a = rng() * Math.PI * 2;
    const rad = 6.2 + rng() * 38.0;
    rainSeeds.push({ x: Math.cos(a) * rad, y: rng() * 46, z: Math.sin(a) * rad, spd: 22 + rng() * 14, len: 0.72 + rng() * 0.78 });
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
  // L. HANDHELD VIEW-SPACE REAL SCULPTED `Lantern_01` STORM LANTERN
  // ============================================================================
  const handLantern = new THREE.Group();
  const hlModel = pbr.models.lantern.clone(true);
  hlModel.scale.setScalar(1.08);
  hlModel.position.set(0, -0.15, 0);
  const hlGlass = hlModel.getObjectByName('Lantern_01_glass');
  if (hlGlass) {
    hlGlass.material = new THREE.MeshPhysicalMaterial({
      color: 0xffe0a8,
      emissive: new THREE.Color(0xff9c38),
      emissiveIntensity: 0.48,
      roughness: 0.16,
      metalness: 0.05,
      transparent: true,
      opacity: 0.56,
    });
  }
  const hlFlame = new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 8), matFlame);
  hlFlame.scale.set(0.75, 1.85, 0.75);
  hlFlame.position.set(0, -0.15 + 0.095 * 1.08, 0);
  const hlHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: pbr.halo, color: 0xffb852, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.28,
  }));
  hlHalo.position.copy(hlFlame.position);
  hlHalo.scale.set(0.20, 0.20, 1);
  handLantern.add(hlModel, hlFlame, hlHalo);
  handLantern.position.set(0.34, -0.26, -0.54);
  handLantern.rotation.set(0.08, -0.24, 0.05);

  return {
    worldGroup,
    interiorGroup,
    skyDome,
    skyUniforms,
    oceanUniforms,
    beamUniforms,
    shaftUniforms,
    fresnelGroup,
    clockGear,
    sconces,
    candleFlames,
    paintings,
    boxes,
    cat,
    moteSeeds,
    moteGeo,
    rainSeeds,
    rainGeo,
    rainMat,
    boltGeo,
    boltMat,
    handLantern,
    hlFlame,
    hlHalo,
    matRainGlass,
  };
}
