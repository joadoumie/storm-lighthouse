import * as THREE from 'three';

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

// Compute a real tangent-space Sobel normal map from a heightfield canvas
function heightToNormal(heightCanvas, strength = 2.8) {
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

function toTexture(canvas, { repeat = [1, 1], srgb = true, maxAniso = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = maxAniso;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildPBRTextures(maxAniso = 8) {
  const r = makeRng(202612);
  const S = 512;

  // --- 1. WET COASTAL GRANITE ASHLAR MASONRY ---
  const stoneAlb = createCanvas(S, S), stoneH = createCanvas(S, S), stoneR = createCanvas(S, S);
  const sa = stoneAlb.getContext('2d'), sh = stoneH.getContext('2d'), sr = stoneR.getContext('2d');
  sa.fillStyle = '#1b1f26'; sa.fillRect(0, 0, S, S);
  sh.fillStyle = '#181818'; sh.fillRect(0, 0, S, S);
  sr.fillStyle = '#d4d4d4'; sr.fillRect(0, 0, S, S);

  const rows = 8, cols = 4;
  const rh = S / rows, cw = S / cols;
  for (let y = 0; y < rows; y++) {
    const off = (y % 2) * (cw * 0.5);
    for (let x = -1; x <= cols; x++) {
      const bx = x * cw + off, by = y * rh;
      const shade = 52 + Math.floor(r() * 34);
      const warm = Math.floor((r() - 0.5) * 14);
      const damp = r() < 0.32;
      // Albedo stone block
      sa.fillStyle = `rgb(${shade + warm},${shade + 3},${shade + 9})`;
      sa.fillRect(bx + 4, by + 4, cw - 8, rh - 8);
      const grad = sa.createLinearGradient(bx, by, bx, by + rh);
      grad.addColorStop(0, 'rgba(255,255,255,0.12)');
      grad.addColorStop(0.5, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.34)');
      sa.fillStyle = grad;
      sa.fillRect(bx + 4, by + 4, cw - 8, rh - 8);
      if (damp) {
        sa.fillStyle = `rgba(22, 44, 34, ${0.18 + r() * 0.22})`;
        sa.fillRect(bx + 4, by + rh - 18, cw - 8, 14);
      }
      // Heightfield (raised beveled stone face, deep recessed mortar)
      const hVal = 175 + Math.floor(r() * 55);
      sh.fillStyle = `rgb(${hVal},${hVal},${hVal})`;
      sh.fillRect(bx + 5, by + 5, cw - 10, rh - 10);
      sh.strokeStyle = 'rgb(115,115,115)';
      sh.lineWidth = 3;
      sh.strokeRect(bx + 5, by + 5, cw - 10, rh - 10);
      // Roughness (damp blocks glisten in lantern & lightning!)
      const rVal = damp ? 85 + Math.floor(r() * 45) : 165 + Math.floor(r() * 55);
      sr.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      sr.fillRect(bx + 4, by + 4, cw - 8, rh - 8);
    }
  }
  // Subtle natural stone grain without harsh pockmarks
  for (let i = 0; i < 6500; i++) {
    const px = r() * S, py = r() * S, sz = 1 + r() * 2.2;
    const bright = r() < 0.5;
    sa.fillStyle = bright ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.065)';
    sa.fillRect(px, py, sz, sz);
    sh.fillStyle = bright ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.04)';
    sh.fillRect(px, py, sz, sz);
  }
  const stoneNorm = heightToNormal(stoneH, 2.2);

  // --- 2. STORM-AGED SHIP'S OAK PLANKS ---
  const woodAlb = createCanvas(S, S), woodH = createCanvas(S, S), woodR = createCanvas(S, S);
  const wa = woodAlb.getContext('2d'), wh = woodH.getContext('2d'), wr = woodR.getContext('2d');
  wa.fillStyle = '#23160d'; wa.fillRect(0, 0, S, S);
  wh.fillStyle = '#202020'; wh.fillRect(0, 0, S, S);
  wr.fillStyle = '#b0b0b0'; wr.fillRect(0, 0, S, S);

  const planks = 6, ph = S / planks;
  for (let i = 0; i < planks; i++) {
    const py = i * ph;
    const br = 76 + Math.floor(r() * 28), bg = 48 + Math.floor(r() * 18), bb = 28 + Math.floor(r() * 12);
    wa.fillStyle = `rgb(${br},${bg},${bb})`; wa.fillRect(0, py + 3, S, ph - 6);
    wh.fillStyle = 'rgb(185,185,185)'; wh.fillRect(0, py + 3, S, ph - 6);
    const rv = 115 + Math.floor(r() * 50);
    wr.fillStyle = `rgb(${rv},${rv},${rv})`; wr.fillRect(0, py + 3, S, ph - 6);
    // Flowing oak grain fibers
    for (let g = 0; g < 44; g++) {
      let gy = py + 5 + r() * (ph - 10);
      const dark = r() < 0.58;
      wa.strokeStyle = dark ? `rgba(18,10,5,${0.18 + r() * 0.25})` : `rgba(138,94,54,${0.12 + r() * 0.16})`;
      wa.lineWidth = 1 + r() * 2.2;
      wh.strokeStyle = dark ? 'rgba(95,95,95,0.25)' : 'rgba(235,235,235,0.18)';
      wh.lineWidth = wa.lineWidth;
      wa.beginPath(); wh.beginPath();
      wa.moveTo(0, gy); wh.moveTo(0, gy);
      for (let x = 24; x <= S; x += 24) {
        gy += (r() - 0.5) * 3.4;
        wa.lineTo(x, gy); wh.lineTo(x, gy);
      }
      wa.stroke(); wh.stroke();
    }
    // Iron rivets near plank ends
    for (const nx of [20, S - 20]) {
      for (const ny of [py + 16, py + ph - 16]) {
        wa.fillStyle = '#181a1f'; wa.beginPath(); wa.arc(nx, ny, 4, 0, Math.PI * 2); wa.fill();
        wh.fillStyle = '#ffffff'; wh.beginPath(); wh.arc(nx, ny, 4, 0, Math.PI * 2); wh.fill();
        wr.fillStyle = '#555555'; wr.beginPath(); wr.arc(nx, ny, 4, 0, Math.PI * 2); wr.fill();
      }
    }
  }
  const woodNorm = heightToNormal(woodH, 2.6);

  // --- 3. CRAGGY WET BASALT CLIFF ROCK ---
  const rockAlb = createCanvas(S, S), rockH = createCanvas(S, S), rockR = createCanvas(S, S);
  const ra = rockAlb.getContext('2d'), rhc = rockH.getContext('2d'), rrc = rockR.getContext('2d');
  ra.fillStyle = '#151a22'; ra.fillRect(0, 0, S, S);
  rhc.fillStyle = '#606060'; rhc.fillRect(0, 0, S, S);
  rrc.fillStyle = '#787878'; rrc.fillRect(0, 0, S, S);
  for (let i = 0; i < 480; i++) {
    const x = r() * S, y = r() * S, w = 22 + r() * 78, h = 14 + r() * 48;
    const v = 24 + Math.floor(r() * 46);
    const hv = 75 + Math.floor(r() * 165);
    ra.fillStyle = `rgba(${v},${v + 5},${v + 12},0.55)`;
    rhc.fillStyle = `rgba(${hv},${hv},${hv},0.5)`;
    ra.beginPath(); rhc.beginPath();
    const pts = [[x, y], [x + w, y + (r() - 0.5) * 18], [x + w * 0.85, y + h], [x - w * 0.12, y + h * 0.85]];
    pts.forEach((p, idx) => {
      if (idx === 0) { ra.moveTo(p[0], p[1]); rhc.moveTo(p[0], p[1]); }
      else { ra.lineTo(p[0], p[1]); rhc.lineTo(p[0], p[1]); }
    });
    ra.closePath(); ra.fill(); rhc.closePath(); rhc.fill();
  }
  const rockNorm = heightToNormal(rockH, 4.2);

  // --- 4. BRUSHED METAL & HAMMERED IRON ---
  const metAlb = createCanvas(256, 256), metH = createCanvas(256, 256);
  const ma = metAlb.getContext('2d'), mh = metH.getContext('2d');
  ma.fillStyle = '#9aa2ad'; ma.fillRect(0, 0, 256, 256);
  mh.fillStyle = '#808080'; mh.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const b = 90 + Math.floor(r() * 110);
    ma.fillStyle = `rgba(${b},${b + 3},${b + 8},0.16)`;
    mh.fillStyle = `rgba(${b},${b},${b},0.22)`;
    const x = r() * 256, y = r() * 256, len = 8 + r() * 24;
    ma.fillRect(x, y, len, 1.5); mh.fillRect(x, y, len, 1.5);
  }
  const metNorm = heightToNormal(metH, 1.6);

  // --- 5. OIL PAINTING LINEN WEAVE + IMPASTO NORMAL MAP ---
  const cnvH = createCanvas(256, 256);
  const ch = cnvH.getContext('2d');
  ch.fillStyle = '#808080'; ch.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    ch.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.16)';
    ch.fillRect(0, y, 256, 1.5);
  }
  for (let x = 0; x < 256; x += 3) {
    ch.fillStyle = x % 6 === 0 ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.14)';
    ch.fillRect(x, 0, 1.5, 256);
  }
  for (let i = 0; i < 320; i++) {
    ch.save();
    ch.translate(r() * 256, r() * 256);
    ch.rotate((r() - 0.5) * 1.4);
    ch.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.2)' : 'rgba(40,40,40,0.2)';
    ch.fillRect(-10, -2, 20, 4);
    ch.restore();
  }
  const canvasNorm = heightToNormal(cnvH, 1.4);

  // --- 6. LUMINOUS FELINE EYE TEXTURE (SLIT PUPIL) ---
  const eyeC = createCanvas(128, 128);
  const ec = eyeC.getContext('2d');
  const eg = ec.createRadialGradient(64, 64, 8, 64, 64, 62);
  eg.addColorStop(0, '#fff9a8');
  eg.addColorStop(0.55, '#d4e83a');
  eg.addColorStop(0.88, '#4a7a18');
  eg.addColorStop(1, '#0c1406');
  ec.fillStyle = eg; ec.fillRect(0, 0, 128, 128);
  // Vertical sharp cat slit pupil
  ec.fillStyle = '#030305';
  ec.beginPath(); ec.ellipse(64, 64, 11, 46, 0, 0, Math.PI * 2); ec.fill();
  // Specular eye glint
  ec.fillStyle = '#ffffff';
  ec.beginPath(); ec.arc(52, 48, 6, 0, Math.PI * 2); ec.fill();

  // --- 7. SOFT VOLUMETRIC HALO SPRITE ---
  const haloC = createCanvas(128, 128);
  const hc = haloC.getContext('2d');
  const hg = hc.createRadialGradient(64, 64, 2, 64, 64, 64);
  hg.addColorStop(0, 'rgba(255, 244, 200, 1.0)');
  hg.addColorStop(0.25, 'rgba(255, 195, 95, 0.55)');
  hg.addColorStop(0.6, 'rgba(235, 130, 40, 0.14)');
  hg.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  hc.fillStyle = hg; hc.fillRect(0, 0, 128, 128);

  return {
    stone: {
      map: toTexture(stoneAlb, { maxAniso }),
      normalMap: toTexture(stoneNorm, { srgb: false, maxAniso }),
      roughnessMap: toTexture(stoneR, { srgb: false, maxAniso }),
    },
    wood: {
      map: toTexture(woodAlb, { maxAniso }),
      normalMap: toTexture(woodNorm, { srgb: false, maxAniso }),
      roughnessMap: toTexture(woodR, { srgb: false, maxAniso }),
    },
    rock: {
      map: toTexture(rockAlb, { maxAniso }),
      normalMap: toTexture(rockNorm, { srgb: false, maxAniso }),
      roughnessMap: toTexture(rockR, { srgb: false, maxAniso }),
    },
    metal: {
      map: toTexture(metAlb, { maxAniso }),
      normalMap: toTexture(metNorm, { srgb: false, maxAniso }),
    },
    canvasNormal: toTexture(canvasNorm, { srgb: false, maxAniso }),
    catEye: toTexture(eyeC, { repeat: [1, 1], maxAniso }),
    halo: toTexture(haloC, { repeat: [1, 1], maxAniso }),
  };
}
