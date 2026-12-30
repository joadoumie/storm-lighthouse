import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function heightToNormal(heightCanvas, strength = 2.0) {
  const w = heightCanvas.width, h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const outCanvas = createCanvas(w, h);
  const outCtx = outCanvas.getContext('2d');
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1), t = sample(x, y - 1), tr = sample(x + 1, y - 1);
      const l  = sample(x - 1, y),                           r  = sample(x + 1, y);
      const bl = sample(x - 1, y + 1), b = sample(x, y + 1), br = sample(x + 1, y + 1);
      const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);
      let nx = -dx * strength;
      let ny = -dy * strength;
      let nz = 1.0;
      const inv = 1.0 / Math.hypot(nx, ny, nz);
      nx *= inv; ny *= inv; nz *= inv;
      const i = (y * w + x) * 4;
      dst[i]     = Math.round((nx * 0.5 + 0.5) * 255);
      dst[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[i + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

function toCanvasTex(canvas, { repeat = [1, 1], srgb = true, maxAniso = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = maxAniso;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildProceduralUtilities(maxAniso) {
  const r = makeRng(20261230);

  // 1. Oil painting linen weave & impasto normal map
  const cnvH = createCanvas(256, 256);
  const ch = cnvH.getContext('2d');
  ch.fillStyle = '#808080'; ch.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    ch.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.14)';
    ch.fillRect(0, y, 256, 1.5);
  }
  for (let x = 0; x < 256; x += 3) {
    ch.fillStyle = x % 6 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.12)';
    ch.fillRect(x, 0, 1.5, 256);
  }
  for (let i = 0; i < 280; i++) {
    ch.save();
    ch.translate(r() * 256, r() * 256);
    ch.rotate((r() - 0.5) * 1.4);
    ch.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(40,40,40,0.18)';
    ch.fillRect(-10, -2, 20, 4);
    ch.restore();
  }
  const canvasNormal = toCanvasTex(heightToNormal(cnvH, 1.25), { srgb: false, maxAniso });

  // 2. Rain-streaked glass normal map for storm windows & lantern dome
  const rainH = createCanvas(256, 256);
  const rh = rainH.getContext('2d');
  rh.fillStyle = '#606060'; rh.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 42; i++) {
    const sx = r() * 256, sy = r() * 256, len = 38 + r() * 110;
    const grad = rh.createLinearGradient(sx, sy, sx, sy + len);
    grad.addColorStop(0, 'rgba(130,130,130,0)');
    grad.addColorStop(0.7, 'rgba(220,220,220,0.65)');
    grad.addColorStop(1, 'rgba(255,255,255,0.95)');
    rh.strokeStyle = grad;
    rh.lineWidth = 1.4 + r() * 2.4;
    rh.lineCap = 'round';
    rh.beginPath();
    rh.moveTo(sx, sy);
    rh.bezierCurveTo(sx + (r() - 0.5) * 6, sy + len * 0.4, sx + (r() - 0.5) * 6, sy + len * 0.7, sx, sy + len);
    rh.stroke();
    rh.fillStyle = '#ffffff';
    rh.beginPath(); rh.arc(sx, sy + len, 2.2 + r() * 2.5, 0, Math.PI * 2); rh.fill();
  }
  for (let i = 0; i < 160; i++) {
    rh.fillStyle = `rgba(235,235,235,${0.35 + r() * 0.5})`;
    rh.beginPath(); rh.arc(r() * 256, r() * 256, 0.9 + r() * 2.0, 0, Math.PI * 2); rh.fill();
  }
  const rainGlassNormal = toCanvasTex(heightToNormal(rainH, 2.2), { repeat: [2, 2], srgb: false, maxAniso });

  // 3. Glossy feline fur micro-normal map
  const furH = createCanvas(256, 256);
  const fh = furH.getContext('2d');
  fh.fillStyle = '#808080'; fh.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const x = r() * 256, y = r() * 256;
    fh.strokeStyle = r() < 0.5 ? 'rgba(220,220,220,0.28)' : 'rgba(35,35,35,0.28)';
    fh.lineWidth = 1;
    fh.beginPath();
    fh.moveTo(x, y);
    fh.lineTo(x + (r() - 0.5) * 2.2, y + 6 + r() * 8);
    fh.stroke();
  }
  const furNormal = toCanvasTex(heightToNormal(furH, 1.3), { repeat: [4, 4], srgb: false, maxAniso });

  // 4. Luminous feline eye texture (amber-gold iris with sharp vertical slit pupil)
  const eyeC = createCanvas(128, 128);
  const ec = eyeC.getContext('2d');
  const eg = ec.createRadialGradient(64, 64, 6, 64, 64, 60);
  eg.addColorStop(0, '#fff4a3');
  eg.addColorStop(0.45, '#f2b824');
  eg.addColorStop(0.82, '#8a520c');
  eg.addColorStop(1, '#120804');
  ec.fillStyle = eg; ec.fillRect(0, 0, 128, 128);
  // Subtle iris radial striations
  ec.strokeStyle = 'rgba(255, 240, 175, 0.25)';
  ec.lineWidth = 1.5;
  for (let a = 0; a < 36; a++) {
    const ang = (a / 36) * Math.PI * 2;
    ec.beginPath();
    ec.moveTo(64 + Math.cos(ang) * 14, 64 + Math.sin(ang) * 14);
    ec.lineTo(64 + Math.cos(ang) * 52, 64 + Math.sin(ang) * 52);
    ec.stroke();
  }
  ec.fillStyle = '#040406';
  ec.beginPath(); ec.ellipse(64, 64, 10, 44, 0, 0, Math.PI * 2); ec.fill();
  ec.fillStyle = '#ffffff';
  ec.beginPath(); ec.arc(50, 46, 6.5, 0, Math.PI * 2); ec.fill();
  ec.beginPath(); ec.arc(76, 78, 2.5, 0, Math.PI * 2); ec.fill();
  const catEye = toCanvasTex(eyeC, { repeat: [1, 1], maxAniso });

  // 5. Soft volumetric lantern halo sprite
  const haloC = createCanvas(128, 128);
  const hc = haloC.getContext('2d');
  const hg = hc.createRadialGradient(64, 64, 1, 64, 64, 64);
  hg.addColorStop(0, 'rgba(255, 244, 206, 1.0)');
  hg.addColorStop(0.22, 'rgba(255, 192, 92, 0.50)');
  hg.addColorStop(0.55, 'rgba(225, 125, 38, 0.13)');
  hg.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  hc.fillStyle = hg; hc.fillRect(0, 0, 128, 128);
  const halo = toCanvasTex(haloC, { repeat: [1, 1], maxAniso });

  // 6. Dust mote soft circle sprite
  const moteC = createCanvas(64, 64);
  const mc = moteC.getContext('2d');
  const mg = mc.createRadialGradient(32, 32, 1, 32, 32, 30);
  mg.addColorStop(0, 'rgba(255, 244, 220, 0.95)');
  mg.addColorStop(0.45, 'rgba(200, 220, 250, 0.38)');
  mg.addColorStop(1, 'rgba(0, 0, 0, 0)');
  mc.fillStyle = mg; mc.fillRect(0, 0, 64, 64);
  const dustMote = toCanvasTex(moteC, { repeat: [1, 1], maxAniso });

  // 7. Keeper's open storm logbook parchment page
  const bookC = createCanvas(512, 384);
  const bc = bookC.getContext('2d');
  bc.fillStyle = '#c8b48e'; bc.fillRect(0, 0, 512, 384);
  const bg = bc.createLinearGradient(0, 0, 512, 0);
  bg.addColorStop(0, 'rgba(42,26,12,0.34)');
  bg.addColorStop(0.08, 'rgba(0,0,0,0)');
  bg.addColorStop(0.48, 'rgba(0,0,0,0)');
  bg.addColorStop(0.5, 'rgba(28,16,8,0.58)');
  bg.addColorStop(0.52, 'rgba(0,0,0,0)');
  bg.addColorStop(0.92, 'rgba(0,0,0,0)');
  bg.addColorStop(1, 'rgba(42,26,12,0.34)');
  bc.fillStyle = bg; bc.fillRect(0, 0, 512, 384);
  bc.fillStyle = '#2c1e14';
  bc.font = 'italic 19px Georgia, serif';
  bc.fillText('BLACKREEF LOG — DEC 1894', 24, 46);
  bc.fillText('BAROMETER FALLING FAST', 274, 46);
  bc.font = '14px Georgia, serif';
  const leftLines = [
    'Oct 14 — Gale force NNE.',
    'The black cat sat by step 44',
    'refusing to come inside.',
    'Oct 19 — Optic oil runs low.',
    'Strange lights beneath the',
    'surf again near the shoal.',
    'Oct 31 — Storm windows',
    'rattle as if hands knock.',
    'DO NOT LET THE BEAM DIE.',
  ];
  leftLines.forEach((ln, idx) => bc.fillText(ln, 26, 86 + idx * 28));
  // Sketch of lighthouse & compass rose on right page
  bc.strokeStyle = '#3a271a'; bc.lineWidth = 2;
  bc.beginPath(); bc.arc(386, 175, 58, 0, Math.PI * 2); bc.stroke();
  bc.beginPath(); bc.moveTo(386, 105); bc.lineTo(386, 245); bc.moveTo(316, 175); bc.lineTo(456, 175); bc.stroke();
  bc.fillText('N', 381, 98); bc.fillText('28m LEAP -> EAST', 310, 290);
  bc.fillText('SWELL DEPTH: 40 FATHOMS', 284, 322);
  const parchment = toCanvasTex(bookC, { repeat: [1, 1], maxAniso });

  // 8. Engraved antique brass museum title plaque
  const plqC = createCanvas(256, 64);
  const pc = plqC.getContext('2d');
  const pg = pc.createLinearGradient(0, 0, 256, 64);
  pg.addColorStop(0, '#c89e4b'); pg.addColorStop(0.5, '#e6c273'); pg.addColorStop(1, '#9c742e');
  pc.fillStyle = pg; pc.fillRect(0, 0, 256, 64);
  pc.strokeStyle = '#3a2810'; pc.lineWidth = 4; pc.strokeRect(6, 6, 244, 52);
  pc.fillStyle = '#241808';
  pc.font = 'bold 16px Georgia, serif';
  pc.textAlign = 'center';
  pc.fillText('BLACKREEF COLLECTION', 128, 30);
  pc.font = 'italic 12px Georgia, serif';
  pc.fillText('Keeper’s Gallery — Est. 1842', 128, 48);
  const plaque = toCanvasTex(plqC, { repeat: [1, 1], maxAniso });

  return { canvasNormal, rainGlassNormal, furNormal, catEye, halo, dustMote, parchment, plaque };
}

export async function loadStormAssets(renderer, maxAniso = 8, onProgress = () => {}) {
  const texLoader = new THREE.TextureLoader();
  const rgbeLoader = new RGBELoader();
  const gltfLoader = new GLTFLoader();

  const pbrNames = ['stone', 'floor', 'wood', 'rock', 'metal'];
  const modelMap = {
    lantern: './models/Lantern_01/Lantern_01.gltf',
    chest: './models/treasure_chest/treasure_chest.gltf',
    crate: './models/wooden_crate_01/wooden_crate_01.gltf',
    barrel: './models/wine_barrel_01/wine_barrel_01.gltf',
    table: './models/WoodenTable_01/WoodenTable_01.gltf',
    candles: './models/brass_candleholders/brass_candleholders.gltf',
    compass: './models/seadogs_compass/seadogs_compass.gltf',
    frame: './models/fancy_picture_frame_01/fancy_picture_frame_01.gltf',
    catStatue: './models/concrete_cat_statue/concrete_cat_statue.gltf',
  };

  const totalTasks = pbrNames.length * 3 + 1 + Object.keys(modelMap).length;
  let doneTasks = 0;
  const tick = (label) => {
    doneTasks++;
    onProgress(Math.min(1, doneTasks / totalTasks), label);
  };

  const loadTex = (url, srgb) =>
    new Promise((resolve, reject) => {
      texLoader.load(
        url,
        (t) => {
          t.wrapS = THREE.RepeatWrapping;
          t.wrapT = THREE.RepeatWrapping;
          t.anisotropy = maxAniso;
          t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          t.needsUpdate = true;
          tick(url);
          resolve(t);
        },
        undefined,
        reject
      );
    });

  // Load 5 photoscanned Poly Haven PBR texture sets
  const pbrSets = {};
  const pbrPromises = pbrNames.map(async (name) => {
    const [map, normalMap, armMap] = await Promise.all([
      loadTex(`./textures/${name}_diff.jpg`, true),
      loadTex(`./textures/${name}_nor.jpg`, false),
      loadTex(`./textures/${name}_arm.jpg`, false),
    ]);
    pbrSets[name] = { map, normalMap, armMap };
  });

  // Load real coastal night HDRI and prefilter with PMREMGenerator
  const hdriPromise = new Promise((resolve) => {
    rgbeLoader.load(
      './env/night_coast.hdr',
      (hdrTex) => {
        const pmrem = new THREE.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();
        const envRT = pmrem.fromEquirectangular(hdrTex);
        hdrTex.dispose();
        pmrem.dispose();
        tick('HDRI environment');
        resolve(envRT.texture);
      },
      undefined,
      () => {
        tick('HDRI fallback');
        resolve(null);
      }
    );
  });

  // Load all 9 sculpted CC0 GLTF models
  const models = {};
  const modelPromises = Object.entries(modelMap).map(
    ([key, url]) =>
      new Promise((resolve, reject) => {
        gltfLoader.load(
          url,
          (gltf) => {
            gltf.scene.traverse((obj) => {
              if (obj.isMesh && obj.material) {
                const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
                mats.forEach((m) => {
                  if (m.map) m.map.anisotropy = maxAniso;
                  if (m.normalMap) m.normalMap.anisotropy = maxAniso;
                });
              }
            });
            models[key] = gltf.scene;
            tick(`Model ${key}`);
            resolve();
          },
          undefined,
          reject
        );
      })
  );

  await Promise.all([...pbrPromises, hdriPromise, ...modelPromises]);
  const envMap = await hdriPromise;
  const utils = buildProceduralUtilities(maxAniso);

  return {
    ...pbrSets,
    ...utils,
    envMap,
    models,
  };
}
