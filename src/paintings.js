import * as THREE from 'three';
import { makeRng } from './textures.js';

export const ART_CATALOG = [
  {
    style: 'galleon',
    titles: ['The Wreck of the Sovereign', 'Gale Off Cape Dismal', 'The Phantom Brigantine', 'Last Crossing of the Halcyon'],
    notes: [
      'Painted in frantic impasto strokes during the winter tempest of 1883.',
      'The third keeper swore he watched this very hull break across Blackreef.',
      'Salt rime clings to the lower gilded molding.'
    ]
  },
  {
    style: 'leviathan',
    titles: ['What Sleeps Beneath the Shelf', 'Nocturne of the Abyssal Maw', 'The Tentacled Omen', 'Leviathan Rising'],
    notes: [
      'Found rolled tightly inside a wax-sealed brass tube at dead low tide.',
      'No signature—only brass compass bearings pointing directly beneath this tower.',
      'Its bioluminescent eyes seem to follow your lantern flame.'
    ]
  },
  {
    style: 'lighthouse',
    titles: ['Vigil of Blackreef Tower', 'The Seventh Beam', 'Tempest on the Promontory', 'Light Against the Void'],
    notes: [
      'An oil study of this very lighthouse painted from a foundering skiff.',
      'Look closely at the upper iron gallery—someone stands at the open breach.',
      'The warm ochre beam holds its glow even when every lamp is extinguished.'
    ]
  },
  {
    style: 'portrait',
    titles: ['Portrait of Keeper Alistair', 'The Watcher in Yellow Oilskin', 'He Who Never Slept', 'The Last Keeper'],
    notes: [
      'He climbed these spiral stairs four thousand times and vanished one stormy midnight.',
      'His brass storm lantern burns the same gold as the optic above.',
      'Scratched into the back of the panel: DO NOT LET IT GO OUT.'
    ]
  },
  {
    style: 'celestial',
    titles: ['Chart of the Sunken Stars', 'Astrolabe of the Midnight Tide', 'The Forbidden Ephemeris', 'Navigator’s Nocturne'],
    notes: [
      'Illuminated in real gold leaf over deep Prussian-indigo parchment.',
      'Half the constellations charted here have never appeared in any northern sky.',
      'A crimson meridian marks tonight’s exact storm-tide alignment.'
    ]
  },
  {
    style: 'cathedral',
    titles: ['The Drowned Sanctuary', 'Arches Beneath the Swell', 'Cathedral of Kelp & Bone', 'Vespers at Forty Fathoms'],
    notes: [
      'Submerged gothic vaults glazed in translucent emerald and cobalt oil.',
      'Fishermen whisper that bronze bells still toll beneath Blackreef when the wind drops.',
      'Left behind by an unnamed painter who sheltered here for a single night.'
    ]
  },
  {
    style: 'bloodmoon',
    titles: ['Crimson Eclipse at Low Water', 'Blood Moon Over the Crags', 'The Red Tide’s Promise', 'Omen in Copper & Ash'],
    notes: [
      'Thick crimson glazes layered over dark obsidian palette-knife sea stacks.',
      'Every gull on the canvas is fleeing away from the promontory.',
      'The gilded frame feels strangely warm to the touch.'
    ]
  },
  {
    style: 'blackcat',
    titles: ['The Black Cat’s Vigil', 'Watcher at the Casement', 'Midnight Familiar', 'Two Amber Lamps in the Dark'],
    notes: [
      'Keepers say a black cat has patrolled these stone steps since 1842.',
      'Wherever it pauses to stare, a gale breaks before midnight.',
      'Follow it all the way to the lantern room, and you will know where to leap.'
    ]
  }
];

function addMuseumOilFinish(ctx, W, H, r) {
  ctx.save();
  // Painterly palette-knife impasto texture strokes
  for (let i = 0; i < 650; i++) {
    ctx.save();
    ctx.translate(r() * W, r() * H);
    ctx.rotate((r() - 0.5) * 1.8);
    ctx.fillStyle = r() < 0.5 ? 'rgba(255,244,218,0.032)' : 'rgba(0,0,0,0.048)';
    ctx.fillRect(-16, -2.5, 10 + r() * 34, 1.5 + r() * 4);
    ctx.restore();
  }
  // Fine canvas linen weave
  ctx.globalAlpha = 0.055;
  ctx.strokeStyle = '#fff5dc';
  for (let y = 0; y < H; y += 5) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.strokeStyle = '#000000';
  for (let x = 0; x < W; x += 5) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  // Rich chiaroscuro museum varnish vignette
  ctx.globalAlpha = 1;
  const vig = ctx.createRadialGradient(W * 0.5, H * 0.48, W * 0.24, W * 0.5, H * 0.5, W * 0.68);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(4,4,8,0.62)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

export function generateOilPainting(style, seed, maxAniso = 8) {
  const W = 768, H = 576;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const r = makeRng(seed);
  const hs = (r() - 0.5) * 28;

  if (style === 'galleon') {
    const sky = ctx.createLinearGradient(0, 0, W * 0.25, H * 0.66);
    sky.addColorStop(0, `hsl(${216 + hs}, 46%, 7%)`);
    sky.addColorStop(0.52, `hsl(${206 + hs}, 38%, 17%)`);
    sky.addColorStop(1, `hsl(${38 + hs}, 52%, 38%)`);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // Dramatic storm cloud billows
    for (let i = 0; i < 24; i++) {
      const gx = r() * W, gy = r() * H * 0.52, gr = 70 + r() * 190;
      const cg = ctx.createRadialGradient(gx, gy, 10, gx, gy, gr);
      cg.addColorStop(0, `hsla(${198 + hs}, 36%, ${24 + r() * 32}%, ${0.16 + r() * 0.24})`);
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(gx, gy, gr, 0, Math.PI * 2); ctx.fill();
    }
    const sunX = W * (0.28 + r() * 0.44), sunY = H * (0.24 + r() * 0.14);
    const sg = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 220);
    sg.addColorStop(0, 'rgba(255, 240, 198, 0.92)');
    sg.addColorStop(0.35, 'rgba(220, 178, 114, 0.36)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);

    // Listing three-masted galleon with rigging & billowing tattered sails
    const sx = W * (0.44 + (r() - 0.5) * 0.2), sy = H * 0.58;
    ctx.save(); ctx.translate(sx, sy); ctx.rotate((r() - 0.5) * 0.24 - 0.08);
    ctx.fillStyle = '#080b12';
    ctx.beginPath();
    ctx.moveTo(-102, 0); ctx.quadraticCurveTo(0, 42, 108, -10);
    ctx.lineTo(88, -36); ctx.lineTo(-88, -24); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#0c1018'; ctx.lineWidth = 5;
    [-52, 0, 50].forEach((mx, idx) => {
      const mh = idx === 1 ? 182 : 142;
      ctx.beginPath(); ctx.moveTo(mx, -18); ctx.lineTo(mx, -mh); ctx.stroke();
      // Yardarms
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(mx - 30, -mh * 0.72); ctx.lineTo(mx + 34, -mh * 0.68); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(mx - 36, -mh * 0.44); ctx.lineTo(mx + 38, -mh * 0.40); ctx.stroke();
      // Billowing moonlit sails
      ctx.fillStyle = `rgba(224, 210, 184, ${0.38 + idx * 0.09})`;
      ctx.beginPath();
      ctx.moveTo(mx - 24, -mh * 0.72);
      ctx.quadraticCurveTo(mx + 42, -mh * 0.52, mx - 18, -34);
      ctx.quadraticCurveTo(mx + 14, -mh * 0.52, mx - 24, -mh * 0.72);
      ctx.fill();
      ctx.lineWidth = 5;
    });
    // Warm glowing stern lantern
    const lg = ctx.createRadialGradient(-86, -24, 2, -86, -24, 28);
    lg.addColorStop(0, '#fff0a8'); lg.addColorStop(1, 'rgba(255,155,45,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(-86, -24, 28, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Towering translucent curling waves with sea-foam crests
    for (let layer = 0; layer < 6; layer++) {
      const baseY = H * (0.56 + layer * 0.085);
      ctx.fillStyle = `hsl(${194 + hs}, ${44 - layer * 4}%, ${19 - layer * 2.4}%)`;
      ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 14) {
        const y = baseY + Math.sin(x * 0.013 + layer * 1.8) * 32 - Math.cos(x * 0.032 - layer) * 16;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = `rgba(228, 238, 246, ${0.22 + layer * 0.09})`;
      ctx.lineWidth = 3.2 + layer * 0.7;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 12) {
        const y = baseY + Math.sin(x * 0.013 + layer * 1.8) * 31 - Math.cos(x * 0.032 - layer) * 15;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (style === 'leviathan') {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#070c18'); bg.addColorStop(0.45, `hsl(${18 + hs}, 56%, 22%)`); bg.addColorStop(0.56, '#061c26'); bg.addColorStop(1, '#02090e');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const mist = ctx.createRadialGradient(W * 0.5, H * 0.48, 12, W * 0.5, H * 0.48, 360);
    mist.addColorStop(0, 'rgba(248, 165, 92, 0.58)'); mist.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mist; ctx.fillRect(0, 0, W, H);
    for (let t = 0; t < 8; t++) {
      const tx = W * (0.12 + t * 0.11 + (r() - 0.5) * 0.05);
      const th = 190 + r() * 210;
      ctx.strokeStyle = t % 2 === 0 ? '#050b11' : '#0b1822';
      ctx.lineWidth = 34 - Math.abs(t - 3.5) * 3.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, H * 0.78);
      ctx.bezierCurveTo(tx + (r() - 0.5) * 165, H * 0.6 - th * 0.4, tx + (r() - 0.5) * 190, H * 0.55 - th * 0.8, tx + (r() - 0.5) * 120, H * 0.62 - th);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 188, 120, 0.28)'; ctx.lineWidth = 3.5; ctx.stroke();
    }
    [-64, 64].forEach(ex => {
      const eg = ctx.createRadialGradient(W * 0.5 + ex, H * 0.76, 3, W * 0.5 + ex, H * 0.76, 54);
      eg.addColorStop(0, '#a8ffef'); eg.addColorStop(0.35, 'rgba(40, 210, 182, 0.58)'); eg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(W * 0.5 + ex, H * 0.76, 54, 0, Math.PI * 2); ctx.fill();
    });
    for (let i = 0; i < 85; i++) {
      ctx.strokeStyle = `rgba(110, 210, 198, ${0.08 + r() * 0.18})`;
      ctx.lineWidth = 2 + r() * 3.5;
      const y = H * 0.55 + r() * H * 0.45, x = r() * W;
      ctx.beginPath(); ctx.moveTo(x - 75, y); ctx.quadraticCurveTo(x, y - 10, x + 75, y); ctx.stroke();
    }
  } else if (style === 'lighthouse') {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#060a14'); bg.addColorStop(0.58, '#162440'); bg.addColorStop(1, '#07121d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const lx = W * (0.38 + r() * 0.24), ly = H * 0.27;
    const beam = ctx.createLinearGradient(lx, ly, W, ly - 75);
    beam.addColorStop(0, 'rgba(255, 226, 140, 0.90)'); beam.addColorStop(1, 'rgba(255, 210, 120, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(W, ly - 155); ctx.lineTo(W, ly + 62); ctx.closePath(); ctx.fill();
    const beam2 = ctx.createLinearGradient(lx, ly, 0, ly + 42);
    beam2.addColorStop(0, 'rgba(255, 226, 140, 0.68)'); beam2.addColorStop(1, 'rgba(255, 210, 120, 0)');
    ctx.fillStyle = beam2;
    ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(0, ly - 70); ctx.lineTo(0, ly + 125); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#080b12';
    ctx.beginPath(); ctx.moveTo(lx - 210, H); ctx.lineTo(lx - 90, H * 0.65); ctx.lineTo(lx + 82, H * 0.63); ctx.lineTo(lx + 205, H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1b222e';
    ctx.beginPath(); ctx.moveTo(lx - 36, H * 0.68); ctx.lineTo(lx - 22, ly + 22); ctx.lineTo(lx + 22, ly + 22); ctx.lineTo(lx + 36, H * 0.68); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff0be'; ctx.fillRect(lx - 17, ly - 12, 34, 34);
    ctx.fillStyle = '#0d121a'; ctx.beginPath(); ctx.arc(lx, ly - 14, 21, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(218, 238, 255, 0.90)'; ctx.lineWidth = 3.2;
    let bx = r() < 0.5 ? W * 0.16 : W * 0.84, by = 0;
    ctx.beginPath(); ctx.moveTo(bx, by);
    for (let s = 0; s < 9; s++) { bx += (r() - 0.5) * 48; by += 38 + r() * 18; ctx.lineTo(bx, by); }
    ctx.stroke();
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = `rgba(215, 232, 245, ${0.14 + r() * 0.36})`;
      ctx.beginPath(); ctx.arc(lx + (r() - 0.5) * 320, H * 0.76 + r() * 115, 6 + r() * 20, 0, Math.PI * 2); ctx.fill();
    }
  } else if (style === 'portrait') {
    const bg = ctx.createRadialGradient(W * 0.58, H * 0.42, 30, W * 0.5, H * 0.5, W * 0.72);
    bg.addColorStop(0, '#442d18'); bg.addColorStop(0.55, '#15100c'); bg.addColorStop(1, '#060608');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const coat = ctx.createLinearGradient(W * 0.2, H * 0.6, W * 0.8, H);
    coat.addColorStop(0, '#3e2e10'); coat.addColorStop(0.45, '#c4942d'); coat.addColorStop(1, '#1a1208');
    ctx.fillStyle = coat;
    ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.96, 248, 205, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#0e0c0a';
    ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.24, 162, 50, -0.06, 0, Math.PI * 2); ctx.fill();
    const face = ctx.createRadialGradient(W * 0.57, H * 0.42, 16, W * 0.5, H * 0.45, 114);
    face.addColorStop(0, '#eab986'); face.addColorStop(0.55, '#8c5d3c'); face.addColorStop(1, '#1d120c');
    ctx.fillStyle = face;
    ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.45, 86, 108, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2d2825';
    ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.58, 82, 70, 0, 0, Math.PI); ctx.fill();
    for (let i = 0; i < 65; i++) {
      ctx.strokeStyle = `rgba(195,188,176,${0.12 + r() * 0.28})`; ctx.lineWidth = 2.2;
      const fx = W * 0.5 + (r() - 0.5) * 130;
      ctx.beginPath(); ctx.moveTo(fx, H * 0.53); ctx.lineTo(fx + (r() - 0.5) * 14, H * 0.68 + r() * 38); ctx.stroke();
    }
    ctx.fillStyle = '#0b0806';
    ctx.fillRect(W * 0.40, H * 0.39, 38, 17); ctx.fillRect(W * 0.54, H * 0.39, 38, 17);
    ctx.fillStyle = '#ffe092';
    ctx.beginPath(); ctx.arc(W * 0.45, H * 0.405, 4.5, 0, Math.PI * 2); ctx.arc(W * 0.59, H * 0.405, 4.5, 0, Math.PI * 2); ctx.fill();
    const lg = ctx.createRadialGradient(W * 0.76, H * 0.64, 8, W * 0.76, H * 0.64, 185);
    lg.addColorStop(0, 'rgba(255, 242, 186, 0.96)'); lg.addColorStop(0.32, 'rgba(248, 168, 56, 0.52)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H);
  } else if (style === 'celestial') {
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.5, 30, W * 0.5, H * 0.5, W * 0.68);
    bg.addColorStop(0, '#162848'); bg.addColorStop(1, '#070c18');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(235, 198, 114, 0.62)';
    [82, 162, 236, 258].forEach((rad, i) => {
      ctx.lineWidth = i === 2 ? 3.5 : 1.6;
      ctx.beginPath(); ctx.arc(W * 0.5, H * 0.5, rad, 0, Math.PI * 2); ctx.stroke();
    });
    for (let a = 0; a < 24; a++) {
      const ang = (a / 24) * Math.PI * 2;
      ctx.strokeStyle = a % 3 === 0 ? 'rgba(240,204,122,0.44)' : 'rgba(240,204,122,0.16)';
      ctx.beginPath(); ctx.moveTo(W * 0.5, H * 0.5); ctx.lineTo(W * 0.5 + Math.cos(ang) * 360, H * 0.5 + Math.sin(ang) * 360); ctx.stroke();
    }
    ctx.fillStyle = '#ecc672';
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      const len = a % 2 === 0 ? 172 : 102;
      ctx.beginPath();
      ctx.moveTo(W * 0.5 + Math.cos(ang) * len, H * 0.5 + Math.sin(ang) * len);
      ctx.lineTo(W * 0.5 + Math.cos(ang + 0.22) * 26, H * 0.5 + Math.sin(ang + 0.22) * 26);
      ctx.lineTo(W * 0.5 + Math.cos(ang - 0.22) * 26, H * 0.5 + Math.sin(ang - 0.22) * 26);
      ctx.closePath(); ctx.fill();
    }
    const pts = [];
    for (let i = 0; i < 130; i++) {
      const x = 36 + r() * (W - 72), y = 36 + r() * (H - 72);
      if (i < 20) pts.push([x, y]);
      ctx.fillStyle = `rgba(255, 242, 200, ${0.45 + r() * 0.55})`;
      ctx.beginPath(); ctx.arc(x, y, 1.2 + r() * 3.0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(240, 212, 148, 0.36)'; ctx.lineWidth = 1.4;
    for (let i = 1; i < pts.length; i++) {
      if (Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) < 220) {
        ctx.beginPath(); ctx.moveTo(pts[i - 1][0], pts[i - 1][1]); ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke();
      }
    }
  } else if (style === 'cathedral') {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0d3d42'); bg.addColorStop(0.55, '#08202a'); bg.addColorStop(1, '#02090f');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 7; i++) {
      const rx = W * (0.12 + i * 0.13);
      const rg = ctx.createLinearGradient(rx, 0, rx + 75, H * 0.88);
      rg.addColorStop(0, 'rgba(135, 250, 232, 0.26)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.moveTo(rx - 24, 0); ctx.lineTo(rx + 36, 0); ctx.lineTo(rx + 125, H); ctx.lineTo(rx - 18, H); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#061118';
    for (let i = 0; i < 5; i++) {
      const ax = 96 + i * 144;
      ctx.fillRect(ax - 18, H * 0.32, 36, H * 0.68);
      ctx.strokeStyle = '#12303a'; ctx.lineWidth = 12;
      ctx.beginPath(); ctx.arc(ax + 72, H * 0.44, 72, Math.PI, 0); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(145, 245, 224, 0.52)'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(W * 0.5, H * 0.36, 78, 0, Math.PI * 2); ctx.stroke();
    for (let k = 0; k < 12; k++) {
      const a = k * Math.PI / 6;
      ctx.beginPath(); ctx.moveTo(W * 0.5, H * 0.36); ctx.lineTo(W * 0.5 + Math.cos(a) * 78, H * 0.36 + Math.sin(a) * 78); ctx.stroke();
    }
  } else if (style === 'bloodmoon') {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#16060b'); bg.addColorStop(0.54, '#54121c'); bg.addColorStop(0.65, '#1d0811'); bg.addColorStop(1, '#07050b');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const mx = W * (0.42 + r() * 0.16), my = H * 0.33;
    const halo = ctx.createRadialGradient(mx, my, 52, mx, my, 260);
    halo.addColorStop(0, 'rgba(255, 96, 62, 0.92)'); halo.addColorStop(0.42, 'rgba(204, 34, 40, 0.38)'); halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#e5422e'; ctx.beginPath(); ctx.arc(mx, my, 78, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2d080d'; ctx.beginPath(); ctx.arc(mx + 15, my - 6, 68, 0, Math.PI * 2); ctx.fill();
    for (let y = H * 0.62; y < H; y += 6) {
      const spread = (y - H * 0.62) * 0.85 + 26;
      ctx.fillStyle = `rgba(242, 78, 52, ${0.46 * (1 - (y - H * 0.62) / (H * 0.42))})`;
      ctx.fillRect(mx - spread * 0.5 + (r() - 0.5) * 32, y, spread, 3.5);
    }
    ctx.fillStyle = '#07060a';
    [[0, 0.45, 180], [W * 0.72, 0.40, 240], [W * 0.24, 0.53, 110]].forEach(([x, top, w]) => {
      ctx.beginPath(); ctx.moveTo(x, H * 0.76); ctx.lineTo(x + w * 0.45, H * top); ctx.lineTo(x + w, H * 0.76); ctx.closePath(); ctx.fill();
    });
  } else {
    ctx.fillStyle = '#090b10'; ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(174, H * 0.82); ctx.lineTo(174, H * 0.36); ctx.arc(W * 0.5, H * 0.36, 210, Math.PI, 0); ctx.lineTo(594, H * 0.82); ctx.closePath();
    ctx.clip();
    const wSky = ctx.createLinearGradient(0, 0, 0, H * 0.82);
    wSky.addColorStop(0, '#0a1428'); wSky.addColorStop(0.65, '#20365a'); wSky.addColorStop(1, '#091624');
    ctx.fillStyle = wSky; ctx.fillRect(160, 0, 450, H);
    ctx.fillStyle = '#e0ecff'; ctx.beginPath(); ctx.arc(W * 0.62, H * 0.28, 34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#0c1018'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(W * 0.5, 0); ctx.lineTo(W * 0.5, H); ctx.moveTo(160, H * 0.48); ctx.lineTo(605, H * 0.48); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#1b2029'; ctx.fillRect(108, H * 0.78, W - 216, 48);
    ctx.fillStyle = '#040507';
    ctx.beginPath(); ctx.ellipse(W * 0.46, H * 0.66, 54, 84, 0.08, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(W * 0.47, H * 0.49, 40, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(W * 0.42, H * 0.46); ctx.lineTo(W * 0.40, H * 0.35); ctx.lineTo(W * 0.46, H * 0.43); ctx.fill();
    ctx.beginPath(); ctx.moveTo(W * 0.52, H * 0.46); ctx.lineTo(W * 0.54, H * 0.35); ctx.lineTo(W * 0.48, H * 0.43); ctx.fill();
    ctx.strokeStyle = '#040507'; ctx.lineWidth = 15; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(W * 0.40, H * 0.75); ctx.bezierCurveTo(W * 0.26, H * 0.76, W * 0.24, H * 0.58, W * 0.32, H * 0.54); ctx.stroke();
    ctx.fillStyle = '#fce46c';
    ctx.beginPath(); ctx.ellipse(W * 0.445, H * 0.49, 8.5, 4.8, 0.15, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(W * 0.495, H * 0.49, 8.5, 4.8, -0.15, 0, Math.PI * 2); ctx.fill();
    const cg = ctx.createRadialGradient(W * 0.67, H * 0.62, 6, W * 0.67, H * 0.62, 130);
    cg.addColorStop(0, 'rgba(255,224,125,0.88)'); cg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cg; ctx.fillRect(W * 0.4, H * 0.35, W * 0.55, H * 0.55);
    ctx.fillStyle = '#d8ccb2'; ctx.fillRect(W * 0.655, H * 0.66, 24, 72);
    ctx.fillStyle = '#fff3b2'; ctx.beginPath(); ctx.ellipse(W * 0.667, H * 0.64, 8, 17, 0, 0, Math.PI * 2); ctx.fill();
  }

  addMuseumOilFinish(ctx, W, H, r);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAniso;
  texture.needsUpdate = true;
  return { texture, dataUrl: canvas.toDataURL('image/jpeg', 0.92) };
}
