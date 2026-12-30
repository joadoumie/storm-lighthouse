import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { loadStormAssets } from './textures.js';
import { loadMuseumPaintings } from './paintings.js';
import { buildStormWorld, TOWER, stairHeightAt, oceanWaveHeight } from './world.js';
import { StormAudio } from './audio.js';

// ============================================================================
// 1. RENDERER, SCENE, FALLBACK ENV MAP & SELECTIVE BLOOM POST-PROCESSING
// ============================================================================
const appCanvas = document.getElementById('appCanvas');
const fxCanvas  = document.getElementById('fxCanvas');
const fxCtx     = fxCanvas.getContext('2d');

const renderer = new THREE.WebGLRenderer({
  canvas: appCanvas,
  antialias: true,
  powerPreference: 'high-performance',
});
const glCtx = renderer.getContext();
const dbgExt = glCtx ? glCtx.getExtension('WEBGL_debug_renderer_info') : null;
const glRendererStr = dbgExt ? String(glCtx.getParameter(dbgExt.UNMASKED_RENDERER_WEBGL) || '') : '';
const isSoftwareGL = /SwiftShader|llvmpipe|Software|Mesa Offscreen/i.test(glRendererStr);
const isMobile = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || ('ontouchstart' in window);
renderer.setPixelRatio(isSoftwareGL ? 1 : Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = !isSoftwareGL;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x050a14, 0.011);

const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 440);
scene.add(camera);

function createFallbackEnvMap() {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0a1426);
  const moonSphere = new THREE.Mesh(
    new THREE.SphereGeometry(4, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0x769cd4 })
  );
  moonSphere.position.set(-14, 18, -10);
  const warmSphere = new THREE.Mesh(
    new THREE.SphereGeometry(3, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xdca052 })
  );
  warmSphere.position.set(10, 4, 10);
  envScene.add(moonSphere, warmSphere);
  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}
scene.environment = createFallbackEnvMap();
scene.environmentIntensity = 0.82;

// Post-processing Composer with strictly selective UnrealBloomPass (zero haze or glare washout)
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.24,
  0.36,
  1.14  // high threshold: only bright lantern flames, Fresnel bullseye, cat eyes & relics bloom
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// ============================================================================
// 2. MOODY GOTHIC CHIAROSCURO LIGHTING & POOLED DYNAMIC SCONCE LIGHTS
// ============================================================================
const hemiLight = new THREE.HemisphereLight(0x3a5a8c, 0x0e0d12, 0.50);
scene.add(hemiLight);

// Primary cool moonlight sculpting the exterior stone tower & wet basalt cliffs
const moonLight = new THREE.DirectionalLight(0x8db8f0, 1.85);
moonLight.position.set(-42, 54, 34);
moonLight.castShadow = false;
scene.add(moonLight);

// Subtle opposite moon-sky bounce fill so coastal cliff silhouettes & tower masonry read clearly
const moonRim = new THREE.DirectionalLight(0x5274a8, 0.72);
moonRim.position.set(44, 24, -36);
scene.add(moonRim);

// Handheld Player Storm Lantern: 1-pass forward SpotLight shadow + warm omnidirectional fill
const playerLight = new THREE.PointLight(0xffad4e, 6.4, 11.5, 1.5);
camera.add(playerLight);
playerLight.position.set(-0.08, 0.14, -0.24);

const playerSpot = new THREE.SpotLight(0xffb95c, 15.5, 18.0, Math.PI * 0.44, 0.72, 1.45);
playerSpot.castShadow = !isSoftwareGL;
playerSpot.shadow.mapSize.set(512, 512);
playerSpot.shadow.bias = -0.0012;
playerSpot.position.set(-0.06, 0.12, -0.22);
playerSpot.target.position.set(0, -0.15, -5.0);
camera.add(playerSpot);
camera.add(playerSpot.target);

// 4 Pooled Dynamic Point Lights smoothly assigned to nearest sconces, candles & open chests
const lightPool = [];
for (let i = 0; i < 4; i++) {
  const pl = new THREE.PointLight(0xffa040, 0, 12.0, 1.55);
  scene.add(pl);
  lightPool.push(pl);
}

// ============================================================================
// 3. GAME STATE, PLAYER PHYSICS & UI
// ============================================================================
const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
const audio = new StormAudio();

let pbr = null;
let loadedArts = null;
let world = null;
let worldSeed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
let assetsReady = false;

const STATE = {
  mode: 'TITLE', // 'TITLE' | 'PLAYING' | 'FALLING' | 'SPLASH' | 'IN_OCEAN'
  time: 0,
  runStartTime: 0,
  fresnelAngle: 0.45,
  lightning: 0,
  lightningDir: new THREE.Vector3(-0.6, 0.45, -0.6),
  nextLightning: 3.4,
  lanternOn: true,
  artModalOpen: false,
  splashTimer: 0,
  endShown: false,
  toastTimer: 0,
  boxesOpened: 0,
  artViewed: 0,
};

const PLAYER = {
  x: 0.0, y: TOWER.groundY, z: -2.85,
  vx: 0, vy: 0, vz: 0,
  yaw: -Math.PI * 0.25, pitch: 0.04,
  eyeHeight: 1.66,
  unwrappedTheta: -0.5 * Math.PI,
  zone: 'GROUND', // 'GROUND' | 'STAIRS' | 'TOP_IN' | 'TOP_OUT'
  grounded: true,
  bobPhase: 0,
  stepDist: 0,
  target: null,
};

// DOM References
const elHud       = document.getElementById('hud');
const elTitle     = document.getElementById('titleOverlay');
const elStartBtn  = document.getElementById('startBtn');
const elLoadWrap  = document.getElementById('loadBarWrap');
const elLoadFill  = document.getElementById('loadBarFill');
const elEnd       = document.getElementById('endOverlay');
const elPrompt    = document.getElementById('promptBox');
const elPromptTxt = document.getElementById('promptText');
const elReticle   = document.getElementById('reticle');
const elToast     = document.getElementById('toast');
const elToastT    = document.getElementById('toastTitle');
const elToastD    = document.getElementById('toastDesc');
const elObj       = document.getElementById('objectiveBanner');
const elArtModal  = document.getElementById('artModal');
const elTUse      = document.getElementById('tUse');
const elTJump     = document.getElementById('tJump');
const elJoyBase   = document.getElementById('joystickBase');
const elJoyKnob   = document.getElementById('joystickKnob');

function showToast(title, desc, duration = 4.8) {
  elToastT.textContent = title;
  elToastD.textContent = desc;
  elToast.classList.add('visible');
  STATE.toastTimer = duration;
}

function updateHudCounters() {
  if (!world) return;
  document.getElementById('hudBoxes').textContent = `${STATE.boxesOpened}/${world.boxes.length}`;
  document.getElementById('hudArt').textContent = `${STATE.artViewed}/${world.paintings.length}`;
}

function resetPlayer() {
  PLAYER.x = 0.0; PLAYER.y = TOWER.groundY; PLAYER.z = -2.85;
  PLAYER.vx = 0; PLAYER.vy = 0; PLAYER.vz = 0;
  PLAYER.yaw = -Math.PI * 0.25; PLAYER.pitch = 0.04;
  PLAYER.unwrappedTheta = -0.5 * Math.PI;
  PLAYER.zone = 'GROUND';
  PLAYER.grounded = true;
  PLAYER.bobPhase = 0;
  PLAYER.stepDist = 0;
  PLAYER.target = null;
  STATE.boxesOpened = 0;
  STATE.artViewed = 0;
  STATE.endShown = false;
  STATE.splashTimer = 0;
  STATE.runStartTime = STATE.time;
  updateHudCounters();
}

function startGame() {
  if (!assetsReady || !world) return;
  audio.init();
  resetPlayer();
  STATE.mode = 'PLAYING';
  elTitle.classList.add('hidden');
  elEnd.classList.remove('visible');
  elHud.classList.add('visible');
  world.handLantern.visible = STATE.lanternOn;
  showToast('Blackreef Lighthouse', 'The storm hammers the granite tower. Follow the black cat up the spiral staircase to the Lantern Room.', 5.2);
  if (!isMobile) {
    try { appCanvas.requestPointerLock(); } catch (_) {}
  }
}

function restartNewRun() {
  if (!assetsReady || !pbr || !loadedArts) return;
  if (world) {
    scene.remove(world.worldGroup);
    camera.remove(world.handLantern);
  }
  worldSeed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  world = buildStormWorld(scene, pbr, loadedArts, worldSeed);
  camera.add(world.handLantern);
  startGame();
}

elStartBtn.addEventListener('click', startGame);
document.getElementById('replayBtn').addEventListener('click', restartNewRun);
document.getElementById('btnReset').addEventListener('click', restartNewRun);
document.getElementById('watchStormBtn').addEventListener('click', () => elEnd.classList.remove('visible'));
document.getElementById('btnLantern').addEventListener('click', () => {
  STATE.lanternOn = !STATE.lanternOn;
  document.getElementById('btnLantern').textContent = `Lantern: ${STATE.lanternOn ? 'On' : 'Off'}`;
  if (world) world.handLantern.visible = STATE.lanternOn && STATE.mode === 'PLAYING';
});
document.getElementById('btnAudio').addEventListener('click', () => {
  audio.init();
  const muted = audio.toggleMute();
  document.getElementById('btnAudio').textContent = `Audio: ${muted ? 'Off' : 'On'}`;
});
document.getElementById('closeArtBtn').addEventListener('click', closeArtModal);

function closeArtModal() {
  STATE.artModalOpen = false;
  elArtModal.classList.remove('visible');
}

// ============================================================================
// 4. DESKTOP + MULTI-TOUCH MOBILE CONTROLS
// ============================================================================
const KEYS = {};
const JOY = { id: null, x: 0, y: 0 };
const LOOK_TOUCH = { id: null, x: 0, y: 0 };
let isPointerLocked = false;
let isDragging = false;
let lastMouseX = 0, lastMouseY = 0;

elPrompt.addEventListener('click', () => tryInteract());
elPrompt.addEventListener('touchstart', (e) => { e.preventDefault(); tryInteract(); }, { passive: false });

if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
  document.getElementById('touchControls').classList.add('touch-visible');
  const updateJoy = (touch) => {
    const rect = elJoyBase.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5, cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.38;
    let dx = touch.clientX - cx, dy = touch.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
    elJoyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    JOY.x = dx / maxR;
    JOY.y = -dy / maxR;
  };
  elJoyBase.addEventListener('touchstart', (e) => {
    e.preventDefault(); audio.init();
    if (JOY.id === null && e.changedTouches.length) {
      JOY.id = e.changedTouches[0].identifier;
      updateJoy(e.changedTouches[0]);
    }
  }, { passive: false });
  elJoyBase.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) if (t.identifier === JOY.id) updateJoy(t);
  }, { passive: false });
  const endJoy = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === JOY.id) {
        JOY.id = null; JOY.x = 0; JOY.y = 0;
        elJoyKnob.style.transform = 'translate(-50%, -50%)';
      }
    }
  };
  elJoyBase.addEventListener('touchend', endJoy);
  elJoyBase.addEventListener('touchcancel', endJoy);
  elTUse.addEventListener('touchstart', (e) => { e.preventDefault(); audio.init(); tryInteract(); }, { passive: false });
  elTJump.addEventListener('touchstart', (e) => { e.preventDefault(); audio.init(); tryJump(); }, { passive: false });
}

document.addEventListener('pointerlockchange', () => {
  isPointerLocked = (document.pointerLockElement === appCanvas);
});
appCanvas.addEventListener('mousedown', (e) => {
  if (STATE.mode === 'TITLE' || STATE.artModalOpen) return;
  audio.init();
  if (!isPointerLocked && e.button === 0) {
    isDragging = true; lastMouseX = e.clientX; lastMouseY = e.clientY;
    try { appCanvas.requestPointerLock(); } catch (_) {}
  } else if (isPointerLocked && e.button === 0) {
    tryInteract();
  }
});
window.addEventListener('mouseup', () => { isDragging = false; });
window.addEventListener('mousemove', (e) => {
  if (STATE.artModalOpen || STATE.mode === 'TITLE') return;
  if (isPointerLocked) {
    PLAYER.yaw -= e.movementX * 0.0024;
    PLAYER.pitch = Math.max(-1.42, Math.min(1.42, PLAYER.pitch - e.movementY * 0.0024));
  } else if (isDragging) {
    const dx = e.clientX - lastMouseX, dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX; lastMouseY = e.clientY;
    PLAYER.yaw -= dx * 0.0045;
    PLAYER.pitch = Math.max(-1.42, Math.min(1.42, PLAYER.pitch - dy * 0.0045));
  }
});

appCanvas.addEventListener('touchstart', (e) => {
  if (STATE.mode === 'TITLE' || STATE.artModalOpen) return;
  audio.init();
  for (const t of e.changedTouches) {
    if (LOOK_TOUCH.id === null && t.identifier !== JOY.id) {
      LOOK_TOUCH.id = t.identifier;
      LOOK_TOUCH.x = t.clientX; LOOK_TOUCH.y = t.clientY;
      break;
    }
  }
}, { passive: true });
appCanvas.addEventListener('touchmove', (e) => {
  if (STATE.artModalOpen || LOOK_TOUCH.id === null) return;
  for (const t of e.changedTouches) {
    if (t.identifier === LOOK_TOUCH.id) {
      const dx = t.clientX - LOOK_TOUCH.x, dy = t.clientY - LOOK_TOUCH.y;
      LOOK_TOUCH.x = t.clientX; LOOK_TOUCH.y = t.clientY;
      PLAYER.yaw -= dx * 0.0056;
      PLAYER.pitch = Math.max(-1.42, Math.min(1.42, PLAYER.pitch - dy * 0.0056));
    }
  }
}, { passive: true });
const endLook = (e) => {
  for (const t of e.changedTouches) if (t.identifier === LOOK_TOUCH.id) LOOK_TOUCH.id = null;
};
appCanvas.addEventListener('touchend', endLook);
appCanvas.addEventListener('touchcancel', endLook);

window.addEventListener('keydown', (e) => {
  KEYS[e.code] = true;
  if (STATE.mode === 'TITLE' && (e.code === 'Enter' || e.code === 'Space')) { startGame(); return; }
  if (e.code === 'KeyE' || e.code === 'KeyF') {
    if (STATE.artModalOpen) closeArtModal();
    else tryInteract();
  }
  if (e.code === 'Escape' && STATE.artModalOpen) closeArtModal();
  if (e.code === 'Space' && !STATE.artModalOpen) { e.preventDefault(); tryJump(); }
  if (e.code === 'KeyL') document.getElementById('btnLantern').click();
  if (e.code === 'KeyM') document.getElementById('btnAudio').click();
});
window.addEventListener('keyup', (e) => { KEYS[e.code] = false; });

function tryJump() {
  if (STATE.mode !== 'PLAYING') return;
  if (PLAYER.zone === 'TOP_OUT') { triggerOceanLeap(); return; }
  if (PLAYER.grounded) { PLAYER.vy = 4.9; PLAYER.grounded = false; }
}

function triggerOceanLeap() {
  if (STATE.mode === 'FALLING' || STATE.mode === 'SPLASH' || STATE.mode === 'IN_OCEAN') return;
  STATE.mode = 'FALLING';
  if (world) world.handLantern.visible = false;
  const r = Math.hypot(PLAYER.x, PLAYER.z) || 1;
  const outX = PLAYER.x / r, outZ = PLAYER.z / r;
  const lookX = -Math.sin(PLAYER.yaw), lookZ = -Math.cos(PLAYER.yaw);
  let dirX = outX * 0.78 + lookX * 0.22;
  let dirZ = outZ * 0.78 + lookZ * 0.22;
  const dl = Math.hypot(dirX, dirZ) || 1;
  dirX /= dl; dirZ /= dl;
  PLAYER.vx = dirX * 6.8;
  PLAYER.vz = dirZ * 6.8;
  PLAYER.vy = 3.2;
  PLAYER.grounded = false;
  showToast('THE LEAP', 'The storm gale screams past as the dark ocean rushes up to meet you...', 2.6);
  elObj.textContent = 'Plunging into the Stormy Sea';
  elObj.classList.add('urgent');
}

function tryInteract() {
  if (STATE.mode !== 'PLAYING' || !PLAYER.target || !world) return;
  const t = PLAYER.target;
  if (t.kind === 'box') {
    const b = t.obj;
    if (!b.open) {
      b.open = true;
      b.relicMesh.visible = true;
      STATE.boxesOpened++;
      updateHudCounters();
      audio.boxOpen();
      showToast(`Found: ${b.relic.name}`, b.relic.note, 5.2);
    }
  } else if (t.kind === 'painting') {
    const art = t.obj;
    if (!art.inspected) {
      art.inspected = true;
      STATE.artViewed++;
      updateHudCounters();
    }
    document.getElementById('artPreviewImg').src = art.file;
    document.getElementById('artModalTitle').textContent = art.title;
    const artistEl = document.getElementById('artModalArtist');
    if (artistEl) artistEl.textContent = art.artist;
    document.getElementById('artModalDesc').textContent = art.note;
    STATE.artModalOpen = true;
    elArtModal.classList.add('visible');
    if (isPointerLocked) try { document.exitPointerLock(); } catch (_) {}
  } else if (t.kind === 'cat') {
    world.cat.pettedCount++;
    audio.cat(true);
    showToast('The Black Cat Purrs', 'Its velvet coat is bone-dry despite the tempest. Luminous amber eyes urge you upward.', 4.4);
  }
}

// ============================================================================
// 5. 2D SCREEN-SPACE STORM LENS FX (RAINDROPS, BUBBLES, VIGNETTE)
// ============================================================================
const droplets = [];
const bubbles = [];
function spawnSplashBubbles() {
  for (let i = 0; i < 52; i++) {
    bubbles.push({
      x: Math.random() * fxCanvas.width,
      y: fxCanvas.height * (0.45 + Math.random() * 0.6),
      r: 3 + Math.random() * 14,
      vy: 90 + Math.random() * 220,
      life: 1.0,
    });
  }
}

function renderScreenFx(dt, isUnderwater) {
  if (fxCanvas.width !== window.innerWidth || fxCanvas.height !== window.innerHeight) {
    fxCanvas.width = window.innerWidth; fxCanvas.height = window.innerHeight;
  }
  const w = fxCanvas.width, h = fxCanvas.height;
  fxCtx.clearRect(0, 0, w, h);

  const vig = fxCtx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.34, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, isUnderwater ? 'rgba(2, 22, 32, 0.74)' : 'rgba(2, 4, 10, 0.54)');
  fxCtx.fillStyle = vig;
  fxCtx.fillRect(0, 0, w, h);

  const outside = (PLAYER.zone === 'TOP_OUT' || STATE.mode === 'FALLING' || STATE.mode === 'IN_OCEAN');
  if (outside && !isUnderwater && droplets.length < 36 && Math.random() < 0.45) {
    droplets.push({ x: Math.random() * w, y: Math.random() * h * 0.75, r: 2.2 + Math.random() * 4.2, vy: 28 + Math.random() * 75, a: 0.55 });
  }
  for (let i = droplets.length - 1; i >= 0; i--) {
    const d = droplets[i];
    d.y += d.vy * dt; d.a -= dt * 0.22;
    if (d.a <= 0 || d.y > h + 10) { droplets.splice(i, 1); continue; }
    fxCtx.beginPath(); fxCtx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    fxCtx.fillStyle = `rgba(175, 212, 248, ${d.a * 0.24})`; fxCtx.fill();
    fxCtx.strokeStyle = `rgba(225, 244, 255, ${d.a * 0.46})`; fxCtx.lineWidth = 1; fxCtx.stroke();
  }
  if (isUnderwater) {
    fxCtx.fillStyle = 'rgba(6, 52, 68, 0.44)';
    fxCtx.fillRect(0, 0, w, h);
  }
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    b.y -= b.vy * dt; b.x += Math.sin(STATE.time * 6 + i) * 28 * dt; b.life -= dt * 0.52;
    if (b.life <= 0) { bubbles.splice(i, 1); continue; }
    fxCtx.beginPath(); fxCtx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    fxCtx.strokeStyle = `rgba(198, 246, 255, ${b.life * 0.58})`; fxCtx.lineWidth = 1.5; fxCtx.stroke();
  }
}

// ============================================================================
// 6. SIMULATION & ANIMATION LOOP
// ============================================================================
function updateInteractionTarget() {
  const eyeX = PLAYER.x, eyeY = PLAYER.y + PLAYER.eyeHeight, eyeZ = PLAYER.z;
  const cp = Math.cos(PLAYER.pitch);
  const lx = -Math.sin(PLAYER.yaw) * cp, ly = Math.sin(PLAYER.pitch), lz = -Math.cos(PLAYER.yaw) * cp;

  let best = null, bestScore = 0;

  for (const b of world.boxes) {
    if (b.open) continue;
    const dx = b.x - eyeX, dy = (b.y + 0.42) - eyeY, dz = b.z - eyeZ;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 3.6) {
      const dot = (dx * lx + dy * ly + dz * lz) / (dist || 1);
      if (dot > 0.87 && dot > bestScore) {
        bestScore = dot;
        best = { kind: 'box', obj: b, label: `Open ${b.style === 'chest' ? 'Sea Chest' : 'Cargo Crate'}` };
      }
    }
  }
  for (const p of world.paintings) {
    const dx = p.x - eyeX, dy = p.y - eyeY, dz = p.z - eyeZ;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 4.6) {
      const dot = (dx * lx + dy * ly + dz * lz) / (dist || 1);
      if (dot > 0.89 && dot > bestScore) {
        bestScore = dot;
        best = { kind: 'painting', obj: p, label: `Inspect "${p.title}"` };
      }
    }
    p.mat.emissiveIntensity = (best && best.obj === p) ? 0.52 : 0.26;
  }
  const cat = world.cat;
  {
    const dx = cat.x - eyeX, dy = (cat.y + 0.36) - eyeY, dz = cat.z - eyeZ;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 3.8) {
      const dot = (dx * lx + dy * ly + dz * lz) / (dist || 1);
      if (dot > 0.86 && dot > bestScore) {
        bestScore = dot;
        best = { kind: 'cat', obj: cat, label: 'Pet the Black Cat' };
      }
    }
  }

  PLAYER.target = best;
  if (best) {
    elReticle.classList.add('active');
    elPromptTxt.textContent = best.label;
    elPrompt.classList.add('visible');
    elTUse.classList.add('lit');
    elTUse.textContent = best.kind === 'painting' ? 'Inspect' : best.kind === 'cat' ? 'Pet' : 'Open';
  } else {
    elReticle.classList.remove('active');
    elPrompt.classList.remove('visible');
    elTUse.classList.remove('lit');
    elTUse.textContent = 'Open';
  }
  const leapReady = PLAYER.zone === 'TOP_OUT';
  elTJump.classList.toggle('lit', leapReady);
  elTJump.textContent = leapReady ? 'Leap!' : 'Jump';
}

function updateSimulation(dt) {
  if (!world) return;
  STATE.time += dt;
  STATE.fresnelAngle += dt * 0.42;

  if (STATE.toastTimer > 0) {
    STATE.toastTimer -= dt;
    if (STATE.toastTimer <= 0) elToast.classList.remove('visible');
  }

  // Lightning & Thunder storm bursts
  STATE.nextLightning -= dt;
  if (STATE.nextLightning <= 0) {
    STATE.lightning = 1.0;
    STATE.nextLightning = 5.5 + Math.random() * 9.0;
    const az = Math.random() * Math.PI * 2;
    STATE.lightningDir.set(Math.cos(az), 0.42 + Math.random() * 0.25, Math.sin(az)).normalize();
    const bp = world.boltGeo.attributes.position;
    let bx = Math.cos(az) * 145, by = 96, bz = Math.sin(az) * 145;
    for (let i = 0; i < 12; i++) {
      bp.setXYZ(i, bx, by, bz);
      bx += (Math.random() - 0.5) * 16; by -= 8.5; bz += (Math.random() - 0.5) * 16;
    }
    bp.needsUpdate = true;
    const delayMs = 350 + Math.random() * 1100;
    const str = 0.65 + Math.random() * 0.55;
    setTimeout(() => audio.thunder(str), delayMs);
  } else {
    STATE.lightning = Math.max(0, STATE.lightning - dt * 2.15);
  }
  world.boltMat.opacity = STATE.lightning > 0.35 ? STATE.lightning : 0;

  // Update Shaders, Fresnel Optic, Clockwork Gears & Rain-Streaked Glass
  world.fresnelGroup.rotation.y = STATE.fresnelAngle;
  world.clockGear.rotation.y = -STATE.fresnelAngle * 1.4;
  world.skyUniforms.uTime.value = STATE.time;
  world.skyUniforms.uLightning.value = STATE.lightning;
  world.skyUniforms.uLightningDir.value.copy(STATE.lightningDir);
  world.oceanUniforms.uTime.value = STATE.time;
  world.oceanUniforms.uLightning.value = STATE.lightning;
  world.oceanUniforms.uBeamDir.value.set(Math.sin(STATE.fresnelAngle), -0.07, Math.cos(STATE.fresnelAngle)).normalize();
  world.beamUniforms.uTime.value = STATE.time;
  world.shaftUniforms.uTime.value = STATE.time;
  world.shaftUniforms.uLightning.value = STATE.lightning;
  if (pbr && pbr.rainGlassNormal) {
    pbr.rainGlassNormal.offset.y = (STATE.time * 0.14) % 1;
  }

  // Dynamic storm moonlight & lightning flash
  moonLight.intensity = 1.55 + STATE.lightning * 4.8;
  hemiLight.intensity = 0.42 + STATE.lightning * 1.5;

  // Drift atmospheric dust motes inside tower stairwell
  const mp = world.moteGeo.attributes.position.array;
  for (let i = 0; i < world.moteSeeds.length; i++) {
    const ms = world.moteSeeds[i];
    const a = ms.a + Math.sin(STATE.time * ms.spd + ms.phase) * 0.14;
    const y = ms.y + Math.cos(STATE.time * ms.spd * 1.3 + ms.phase) * 0.28;
    mp[i * 3]     = Math.cos(a) * ms.rad;
    mp[i * 3 + 1] = y;
    mp[i * 3 + 2] = Math.sin(a) * ms.rad;
  }
  world.moteGeo.attributes.position.needsUpdate = true;

  // Update strictly exterior falling rain streaks
  const rp = world.rainGeo.attributes.position.array;
  const windX = 5.6, windZ = -3.8;
  for (let i = 0; i < world.rainSeeds.length; i++) {
    const rs = world.rainSeeds[i];
    rs.y -= rs.spd * dt; rs.x += windX * dt; rs.z += windZ * dt;
    if (rs.y < -1.0) {
      rs.y = 44.0 + Math.random() * 5.0;
      const a = Math.random() * Math.PI * 2;
      const rad = 6.2 + Math.random() * 36.0;
      rs.x = Math.cos(a) * rad; rs.z = Math.sin(a) * rad;
    }
    const inside = (rs.x * rs.x + rs.z * rs.z < 6.8 * 6.8 && rs.y < TOWER.topY + 6.0);
    const o = i * 6;
    if (inside) {
      rp[o] = rp[o + 3] = 0; rp[o + 1] = rp[o + 4] = -100; rp[o + 2] = rp[o + 5] = 0;
    } else {
      rp[o] = rs.x; rp[o + 1] = rs.y; rp[o + 2] = rs.z;
      rp[o + 3] = rs.x - windX * 0.036; rp[o + 4] = rs.y + rs.len; rp[o + 5] = rs.z - windZ * 0.036;
    }
  }
  world.rainGeo.attributes.position.needsUpdate = true;
  world.rainMat.opacity = 0.30 + STATE.lightning * 0.38;

  // Animate opened sculpted GLTF treasure chests & crates + levitating relics
  for (const b of world.boxes) {
    if (b.open) {
      if (b.openAnim < 1) b.openAnim = Math.min(1, b.openAnim + dt * 2.2);
      const ease = 1 - Math.pow(1 - b.openAnim, 3);
      if (b.lidPivot) b.lidPivot.rotation.x = -ease * (b.style === 'chest' ? 1.72 : 1.62);
      if (b.lockNode && b.style === 'chest') b.lockNode.rotation.x = -ease * 0.45;
      b.relicMesh.position.y = b.h * 0.55 + ease * 0.50 + Math.sin(STATE.time * 3.1 + b.id) * 0.05;
      b.relicMesh.rotation.y = STATE.time * 1.45 + b.id;
      const sc = 0.25 + 0.75 * ease;
      b.relicMesh.scale.setScalar(sc);
      b.glowSprite.material.opacity = 0.22 * ease * (0.9 + 0.1 * Math.sin(STATE.time * 5 + b.id));
    }
  }

  // Flicker sculpted wall lanterns (subtle draft sway!) & Keeper's desk candles
  for (const s of world.sconces) {
    if (!s.flame) continue;
    const fl = 0.90 + Math.sin(STATE.time * 10.5 + s.phase) * 0.12 + Math.sin(STATE.time * 19.0 + s.phase) * 0.05;
    s.halo.scale.setScalar(1.12 * fl);
    s.flame.scale.set(0.75, 1.65 * fl, 0.75);
    if (s.lanternGroup) {
      s.lanternGroup.rotation.z = Math.sin(STATE.time * 1.7 + s.phase) * 0.045;
    }
  }
  for (const cf of world.candleFlames) {
    const fl = 0.90 + Math.sin(STATE.time * 12.0 + cf.phase) * 0.12;
    cf.flame.scale.set(0.75, 1.8 * fl, 0.75);
    cf.halo.scale.setScalar(0.42 * fl);
  }

  // Animate Dual-Pose Sculpted Black Cat AI
  const cat = world.cat;
  const distToCat = Math.hypot(PLAYER.x - cat.x, PLAYER.y - cat.y, PLAYER.z - cat.z);
  if (STATE.mode === 'PLAYING' && !cat.moving && !cat.qaFreeze && distToCat < 4.5 && cat.wpIndex < cat.waypoints.length - 1) {
    cat.wpIndex++;
    cat.moving = true;
    cat.encounters++;
    if (STATE.time - cat.lastMeowTime > 3.5) {
      cat.lastMeowTime = STATE.time;
      audio.cat(false);
      if (cat.encounters === 1) {
        showToast('A Black Cat Appears', 'Luminous amber eyes catch your lantern before it pads swiftly up the spiral stairs.', 4.8);
      }
    }
  }
  if (cat.moving) {
    const targetTheta = cat.waypoints[cat.wpIndex];
    cat.theta += dt * 1.15;
    cat.walkPhase += dt * 12.5;
    if (cat.theta >= targetTheta) { cat.theta = targetTheta; cat.moving = false; }
    cat.syncPos();
    cat.yaw = -cat.theta;
  } else {
    cat.yaw = Math.atan2(PLAYER.x - cat.x, PLAYER.z - cat.z);
    cat.walkPhase *= 0.85;
  }
  // Toggle cleanly between sculpted seated cat (idle/watching) and smooth spline-lofted prowling cat (walking)
  cat.rig.sitGroup.visible = !cat.moving;
  cat.rig.walkGroup.visible = cat.moving;
  cat.rig.root.rotation.y = cat.yaw;
  if (cat.moving) {
    const stride = Math.sin(cat.walkPhase);
    cat.rig.root.position.y = cat.y + Math.abs(stride) * 0.045;
    cat.rig.head.rotation.x = -0.05;
    cat.rig.legs.forEach(({ pivot, phaseSign }) => {
      pivot.rotation.x = stride * 0.56 * phaseSign;
    });
    cat.rig.tailSegments.forEach((seg, idx) => {
      seg.rotation.z = Math.sin(STATE.time * 3.4 - idx * 0.52) * 0.22;
      if (idx > 0) seg.rotation.x = 0.13;
    });
  } else {
    cat.rig.root.position.y = cat.y;
    const breathe = 1.0 + Math.sin(STATE.time * 2.2) * 0.015;
    cat.rig.sitGroup.scale.set(1.0, breathe, 1.0);
  }

  // Player Movement & Spiral Physics
  if (STATE.mode === 'PLAYING' && !STATE.artModalOpen) {
    if (KEYS['ArrowLeft'] || KEYS['KeyQ']) PLAYER.yaw += dt * 2.45;
    if (KEYS['ArrowRight']) PLAYER.yaw -= dt * 2.45;

    let fwd = JOY.y, strafe = JOY.x;
    if (KEYS['KeyW'] || KEYS['ArrowUp']) fwd += 1;
    if (KEYS['KeyS'] || KEYS['ArrowDown']) fwd -= 1;
    if (KEYS['KeyD']) strafe += 1;
    if (KEYS['KeyA']) strafe -= 1;

    const mag = Math.hypot(fwd, strafe);
    const speed = (KEYS['ShiftLeft'] || KEYS['ShiftRight'] ? 5.6 : 3.9);
    if (mag > 0.05) {
      const scale = mag > 1 ? 1 / mag : 1;
      fwd *= scale; strafe *= scale;
      const fx = -Math.sin(PLAYER.yaw), fz = -Math.cos(PLAYER.yaw);
      const rx = Math.cos(PLAYER.yaw), rz = -Math.sin(PLAYER.yaw);
      PLAYER.vx = (fx * fwd + rx * strafe) * speed;
      PLAYER.vz = (fz * fwd + rz * strafe) * speed;
    } else {
      PLAYER.vx *= 0.72; PLAYER.vz *= 0.72;
    }

    const oldX = PLAYER.x, oldZ = PLAYER.z;
    const oldAng = Math.atan2(oldZ, oldX);
    PLAYER.x += PLAYER.vx * dt;
    PLAYER.z += PLAYER.vz * dt;
    const newAng = Math.atan2(PLAYER.z, PLAYER.x);
    const dAng = Math.atan2(Math.sin(newAng - oldAng), Math.cos(newAng - oldAng));
    let r = Math.hypot(PLAYER.x, PLAYER.z);

    if (PLAYER.zone === 'GROUND') {
      if (r < TOWER.coreR + 0.44) { const s = (TOWER.coreR + 0.44) / (r || 1); PLAYER.x *= s; PLAYER.z *= s; }
      if (r > TOWER.innerR - 0.44) { const s = (TOWER.innerR - 0.44) / r; PLAYER.x *= s; PLAYER.z *= s; }
      const aNorm = Math.atan2(PLAYER.z, PLAYER.x);
      if (aNorm > 0.02 && aNorm < 0.65 && oldAng <= 0.15) {
        PLAYER.zone = 'STAIRS'; PLAYER.unwrappedTheta = aNorm;
      }
    } else if (PLAYER.zone === 'STAIRS') {
      PLAYER.unwrappedTheta += dAng;
      if (PLAYER.unwrappedTheta < 0.0) {
        PLAYER.unwrappedTheta = 0.0; PLAYER.zone = 'GROUND';
      } else if (PLAYER.unwrappedTheta >= TOWER.maxTheta - 0.12) {
        PLAYER.unwrappedTheta = TOWER.maxTheta; PLAYER.zone = 'TOP_IN';
        showToast('The Lantern Room', 'The colossal Fresnel lens turns overhead. Step out the storm door onto the exterior gallery!', 5.2);
      }
      if (r < TOWER.coreR + 0.44) { const s = (TOWER.coreR + 0.44) / (r || 1); PLAYER.x *= s; PLAYER.z *= s; }
      if (r > TOWER.innerR - 0.44) { const s = (TOWER.innerR - 0.44) / r; PLAYER.x *= s; PLAYER.z *= s; }
    } else if (PLAYER.zone === 'TOP_IN') {
      if (r < 1.68) { const s = 1.68 / (r || 1); PLAYER.x *= s; PLAYER.z *= s; r = 1.68; }
      const ang = Math.atan2(PLAYER.z, PLAYER.x);
      const inDoor = Math.abs(ang) < 0.25;
      if (r > TOWER.innerR - 0.35) {
        if (inDoor) {
          if (r > TOWER.innerR + 0.25) {
            PLAYER.zone = 'TOP_OUT';
            showToast('The Storm Gallery — 28 Meters Up', 'Step off the open breach or press SPACE / LEAP anywhere along the railing to plunge into the ocean!', 6.0);
          }
        } else {
          const s = (TOWER.innerR - 0.35) / r; PLAYER.x *= s; PLAYER.z *= s;
        }
      }
      if (Math.abs(Math.atan2(Math.sin(ang - Math.PI), Math.cos(ang - Math.PI))) < 0.25 && dAng < -0.005) {
        PLAYER.zone = 'STAIRS'; PLAYER.unwrappedTheta = TOWER.maxTheta - 0.16;
      }
    } else if (PLAYER.zone === 'TOP_OUT') {
      const ang = Math.atan2(PLAYER.z, PLAYER.x);
      const inDoor = Math.abs(ang) < 0.25;
      const inLeapGap = Math.abs(ang) < 0.28;
      if (r < TOWER.innerR + 0.25) {
        if (inDoor) { if (r < TOWER.innerR - 0.15) PLAYER.zone = 'TOP_IN'; }
        else { const s = (TOWER.innerR + 0.25) / r; PLAYER.x *= s; PLAYER.z *= s; r = TOWER.innerR + 0.25; }
      }
      if (r > 6.30) {
        if (inLeapGap) triggerOceanLeap();
        else { const s = 6.30 / r; PLAYER.x *= s; PLAYER.z *= s; }
      }
    }

    const floorY = (PLAYER.zone === 'GROUND') ? TOWER.groundY
      : (PLAYER.zone === 'STAIRS') ? stairHeightAt(PLAYER.unwrappedTheta)
      : TOWER.topY;
    if (!PLAYER.grounded) {
      PLAYER.vy -= 14.5 * dt;
      PLAYER.y += PLAYER.vy * dt;
      if (PLAYER.y <= floorY) { PLAYER.y = floorY; PLAYER.vy = 0; PLAYER.grounded = true; }
    } else {
      PLAYER.y += (floorY - PLAYER.y) * Math.min(1, dt * 22);
    }

    const horizSpeed = Math.hypot(PLAYER.x - oldX, PLAYER.z - oldZ) / Math.max(dt, 1e-4);
    if (PLAYER.grounded && horizSpeed > 0.4) {
      PLAYER.bobPhase += dt * horizSpeed * 2.45;
      PLAYER.stepDist += horizSpeed * dt;
      if (PLAYER.stepDist > 1.75) { PLAYER.stepDist = 0; audio.footstep(PLAYER.zone === 'TOP_OUT'); }
    }

    updateInteractionTarget();
    document.getElementById('hudElev').textContent = `${PLAYER.y.toFixed(1)}m`;
    if (PLAYER.zone === 'TOP_OUT') {
      elObj.textContent = 'Step Off the Breach or Press SPACE / LEAP to Jump!';
      elObj.classList.add('urgent');
    } else if (PLAYER.zone === 'TOP_IN') {
      elObj.textContent = 'Exit Through the Open Storm Door to the Outer Gallery';
      elObj.classList.add('urgent');
    } else {
      elObj.textContent = 'Ascend the Spiral Staircase to the Summit';
      elObj.classList.remove('urgent');
    }
  } else if (STATE.mode === 'FALLING') {
    PLAYER.vy -= 11.8 * dt;
    PLAYER.x += PLAYER.vx * dt; PLAYER.y += PLAYER.vy * dt; PLAYER.z += PLAYER.vz * dt;
    PLAYER.vx *= (1 - 0.14 * dt); PLAYER.vz *= (1 - 0.14 * dt);
    document.getElementById('hudElev').textContent = `${Math.max(0, PLAYER.y).toFixed(1)}m`;
    const wH = oceanWaveHeight(PLAYER.x, PLAYER.z, STATE.time);
    if (PLAYER.y <= wH) {
      STATE.mode = 'SPLASH'; STATE.splashTimer = 0; PLAYER.vy = -6.8;
      audio.splash(); spawnSplashBubbles();
    }
  } else if (STATE.mode === 'SPLASH' || STATE.mode === 'IN_OCEAN') {
    STATE.splashTimer += dt;
    const wH = oceanWaveHeight(PLAYER.x, PLAYER.z, STATE.time);
    if (STATE.mode === 'SPLASH') {
      PLAYER.vy += (wH - 0.9 - PLAYER.y) * 5.2 * dt;
      PLAYER.vy *= (1 - 2.6 * dt);
      PLAYER.y += PLAYER.vy * dt;
      if (STATE.splashTimer > 1.55) STATE.mode = 'IN_OCEAN';
    } else {
      PLAYER.y += (wH - 0.92 - PLAYER.y) * Math.min(1, dt * 4.5);
      const wantYaw = Math.atan2(PLAYER.x, PLAYER.z);
      const dYaw = Math.atan2(Math.sin(wantYaw - PLAYER.yaw), Math.cos(wantYaw - PLAYER.yaw));
      if (!isDragging && !isPointerLocked && LOOK_TOUCH.id === null) {
        PLAYER.yaw += dYaw * dt * 0.95;
        PLAYER.pitch += (0.48 - PLAYER.pitch) * dt * 0.95;
      }
      if (STATE.splashTimer > 3.6 && !STATE.endShown) {
        STATE.endShown = true;
        if (isPointerLocked) try { document.exitPointerLock(); } catch (_) {}
        const elapsed = Math.max(1, Math.round(STATE.time - STATE.runStartTime));
        document.getElementById('statBoxes').textContent = `${STATE.boxesOpened} / ${world.boxes.length}`;
        document.getElementById('statArt').textContent = `${STATE.artViewed} / ${world.paintings.length}`;
        document.getElementById('statCat').textContent = `${world.cat.encounters + world.cat.pettedCount}`;
        document.getElementById('statTime').textContent = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`;
        elEnd.classList.add('visible');
      }
    }
    document.getElementById('hudElev').textContent = '0.0m (Sea)';
    elObj.textContent = 'Floating in the Stormy Sea';
    elObj.classList.remove('urgent');
  }

  // Camera Transform & Handheld Sculpted Lantern Sway
  if (STATE.mode === 'TITLE') {
    const a = STATE.time * 0.11 + 0.55;
    camera.position.set(Math.cos(a) * 31.5, 18.0 + Math.sin(STATE.time * 0.24) * 2.5, Math.sin(a) * 31.5);
    camera.lookAt(0, 16.5, 0);
    world.handLantern.visible = false;
    playerLight.intensity = 0;
    playerSpot.intensity = 0;
  } else {
    const bob = (STATE.mode === 'PLAYING' && PLAYER.grounded) ? Math.sin(PLAYER.bobPhase) * 0.052 : 0;
    camera.position.set(PLAYER.x, PLAYER.y + PLAYER.eyeHeight + bob, PLAYER.z);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = PLAYER.yaw;
    camera.rotation.x = PLAYER.pitch;
    camera.rotation.z = 0;
    const wantFov = STATE.mode === 'FALLING' ? 84 : 68;
    if (Math.abs(camera.fov - wantFov) > 0.1) {
      camera.fov += (wantFov - camera.fov) * Math.min(1, dt * 6);
      camera.updateProjectionMatrix();
    }
    const fl = 1.0 + Math.sin(STATE.time * 13.0) * 0.06 + Math.sin(STATE.time * 24.0) * 0.04;
    const showL = STATE.mode === 'PLAYING' && STATE.lanternOn;
    world.handLantern.visible = showL;
    playerLight.intensity = showL ? 6.4 * fl : 0;
    playerSpot.intensity = showL ? 15.5 * fl : 0;
    playerSpot.castShadow = !isSoftwareGL && showL && PLAYER.zone !== 'TOP_OUT';
    if (showL) {
      const swayX = Math.sin(PLAYER.bobPhase * 0.5) * 0.020;
      const swayY = Math.cos(PLAYER.bobPhase) * 0.016;
      world.handLantern.position.set(0.34 + swayX, -0.26 + swayY, -0.54);
      world.handLantern.rotation.z = 0.05 - swayX * 2.2;
      world.hlHalo.scale.setScalar(0.20 * fl);
    }
  }
  world.skyDome.position.copy(camera.position);

  // Zone + Vertical Floor Culling (keeps mobile & browser FPS silky smooth!)
  const showInterior = (STATE.mode === 'PLAYING' && PLAYER.zone !== 'TOP_OUT');
  world.interiorGroup.visible = showInterior;
  if (showInterior) {
    const camY = camera.position.y;
    for (const b of world.boxes) b.grp.visible = Math.abs(b.y - camY) < 9.5;
    for (const s of world.sconces) if (s.group) s.group.visible = Math.abs(s.y - camY) < 10.5;
    for (const p of world.paintings) if (p.group) p.group.visible = Math.abs(p.y - camY) < 10.5;
  }

  // Hide center interaction reticle when not actively walking/exploring (no stray dot in ocean view!)
  elReticle.style.display = (STATE.mode === 'PLAYING' && !STATE.artModalOpen) ? 'block' : 'none';

  // Assign 4 pooled dynamic PointLights to nearest flickering sconces, desk candles & open chests
  const cands = [];
  if (showInterior) {
    for (const s of world.sconces) {
      const d = Math.hypot(s.x - camera.position.x, s.y - camera.position.y, s.z - camera.position.z);
      if (d > 14.0) continue;
      const fl = 0.92 + Math.sin(STATE.time * 9.5 + s.phase) * 0.12;
      cands.push({
        d, x: s.x, y: s.y, z: s.z,
        color: s.isDesk ? 0xffb85e : 0xffa442,
        inten: (s.isDesk ? 4.0 : 12.5) * fl,
        dist: s.isDesk ? 6.2 : 11.5,
      });
    }
    for (const b of world.boxes) {
      if (b.open) {
        const d = Math.hypot(b.x - camera.position.x, b.y - camera.position.y, b.z - camera.position.z);
        if (d > 14.0) continue;
        const colHex = new THREE.Color(...b.glowCol).getHex();
        cands.push({ d, x: b.x, y: b.y + 0.9, z: b.z, color: colHex, inten: 3.0 * b.openAnim, dist: 5.2 });
      }
    }
  }
  cands.sort((a, b) => a.d - b.d);
  for (let i = 0; i < lightPool.length; i++) {
    const pl = lightPool[i];
    if (i < cands.length) {
      const c = cands[i];
      pl.position.set(c.x, c.y, c.z);
      pl.color.setHex(c.color);
      pl.intensity = c.inten;
      pl.distance = c.dist;
    } else {
      pl.intensity = 0;
    }
  }

  const isUnderwater = (STATE.mode === 'SPLASH' || STATE.mode === 'IN_OCEAN') &&
                       (camera.position.y < oceanWaveHeight(camera.position.x, camera.position.z, STATE.time) + 0.05);
  world.oceanUniforms.uUnderwater.value = isUnderwater ? 1.0 : 0.0;
  scene.fog.color.setHex(isUnderwater ? 0x052834 : (STATE.lightning > 0.25 ? 0x26344c : 0x050a14));
  scene.fog.density = isUnderwater ? 0.085 : 0.011;

  const elevFrac = Math.max(0, Math.min(1, (PLAYER.y - TOWER.groundY) / (TOWER.topY - TOWER.groundY)));
  const isOutside = (PLAYER.zone === 'TOP_OUT' || STATE.mode === 'FALLING' || STATE.mode === 'SPLASH' || STATE.mode === 'IN_OCEAN');
  audio.tick(elevFrac, isOutside, STATE.mode === 'FALLING', isUnderwater);
  renderScreenFx(dt, isUnderwater);
}

// ============================================================================
// 7. ASYNC BOOTSTRAP (PHOTOSCANNED PBR + HDRI + GLTF + 14 MUSEUM MASTERWORKS)
// ============================================================================
function applyQaPreset(qa) {
  if (!qa || !world) return;
  const lookFromTo = (px, py, pz, tx, ty, tz, zone = 'GROUND', theta = 0) => {
    const dx = tx - px, dy = ty - (py + PLAYER.eyeHeight), dz = tz - pz;
    const yaw = Math.atan2(-dx, -dz);
    const pitch = Math.atan2(dy, Math.hypot(dx, dz));
    window.__STORM_DEBUG.teleport(px, py, pz, yaw, pitch, zone, theta);
  };
  if (qa === 'ground') {
    lookFromTo(-0.3, TOWER.groundY, -2.0, -3.2, TOWER.groundY + 1.08, -0.8, 'GROUND', 0);
  } else if (qa === 'cat') {
    const c = world.cat;
    c.moving = false;
    c.qaFreeze = true;
    const cx = c.x, cy = c.y, cz = c.z;
    const px = cx - 0.85, pz = cz - 0.98;
    lookFromTo(px, cy - 0.96, pz, cx, cy + 0.30, cz, 'GROUND', 0);
  } else if (qa === 'art') {
    const p = world.paintings[2];
    const stepY = stairHeightAt(p.theta);
    const pr = Math.hypot(p.x, p.z) || 1;
    const px = (p.x / pr) * (pr - 2.35), pz = (p.z / pr) * (pr - 2.35);
    lookFromTo(px, stepY, pz, p.x, p.y, p.z, 'STAIRS', p.theta);
  } else if (qa === 'chest') {
    window.__STORM_DEBUG.openBox(0);
    const b = world.boxes[0];
    const br = Math.hypot(b.x, b.z) || 1;
    const px = (b.x / br) * (br - 1.75), pz = (b.z / br) * (br - 1.75);
    lookFromTo(px, b.y - 0.42, pz, b.x, b.y + 0.56, b.z, 'GROUND', 0);
  } else if (qa === 'top') {
    // Open exterior gallery clear of lantern glass panels, looking cleanly at Fresnel optic & ocean breach
    lookFromTo(5.65, TOWER.topY, -2.25, 1.4, TOWER.topY + 1.9, 1.8, 'TOP_OUT', TOWER.maxTheta);
  } else if (qa === 'ocean') {
    window.__STORM_DEBUG.triggerOceanView();
  }
}

const activeQaMode = new URLSearchParams(window.location.search).get('qa');
let qaRenderedFrames = 0;

async function boot() {
  try {
    const [assets, arts] = await Promise.all([
      loadStormAssets(renderer, maxAniso, (frac) => {
        if (elLoadFill) elLoadFill.style.width = `${Math.max(8, Math.round(frac * 92))}%`;
      }),
      loadMuseumPaintings(maxAniso),
    ]);
    pbr = assets;
    loadedArts = arts;

    if (pbr.envMap) {
      scene.environment = pbr.envMap;
      scene.environmentIntensity = 0.86;
    }
    world = buildStormWorld(scene, pbr, loadedArts, worldSeed);
    camera.add(world.handLantern);
    assetsReady = true;

    if (elLoadFill) elLoadFill.style.width = '100%';
    if (elLoadWrap) elLoadWrap.style.opacity = '0';
    elStartBtn.disabled = false;
    elStartBtn.textContent = 'Enter the Lighthouse';
    updateHudCounters();

    if (activeQaMode) applyQaPreset(activeQaMode);
  } catch (err) {
    console.error('Failed to load storm lighthouse assets:', err);
    elStartBtn.textContent = 'Asset Load Error — Reload';
  }
}

// Lightweight scene inspection hook for automated visual QA
window.__STORM_DEBUG = {
  isReady: () => assetsReady,
  getWorld: () => world,
  getState: () => ({ mode: STATE.mode, player: { ...PLAYER }, boxes: world ? world.boxes.length : 0, art: world ? world.paintings.length : 0 }),
  enter: () => startGame(),
  teleport: (x, y, z, yaw, pitch, zone = 'STAIRS', theta = 0) => {
    STATE.mode = 'PLAYING';
    elTitle.classList.add('hidden');
    elEnd.classList.remove('visible');
    elHud.classList.add('visible');
    PLAYER.x = x; PLAYER.y = y; PLAYER.z = z;
    PLAYER.yaw = yaw; PLAYER.pitch = pitch;
    PLAYER.zone = zone; PLAYER.unwrappedTheta = theta;
    PLAYER.vx = PLAYER.vy = PLAYER.vz = 0; PLAYER.grounded = true;
    STATE.toastTimer = 0; elToast.classList.remove('visible');
  },
  openBox: (idx) => {
    if (!world || !world.boxes[idx]) return;
    const b = world.boxes[idx];
    if (!b.open) {
      b.open = true; b.openAnim = 1; b.relicMesh.visible = true;
      STATE.boxesOpened++;
      updateHudCounters();
    }
  },
  setCatPose: (moving) => {
    if (!world) return;
    world.cat.moving = !!moving;
  },
  triggerOceanView: () => {
    STATE.mode = 'IN_OCEAN';
    STATE.splashTimer = 2.0;
    STATE.endShown = false;
    elTitle.classList.add('hidden');
    elEnd.classList.remove('visible');
    elHud.classList.add('visible');
    PLAYER.x = 30.5; PLAYER.z = 3.5; PLAYER.y = -0.6;
    PLAYER.yaw = Math.atan2(PLAYER.x, PLAYER.z);
    PLAYER.pitch = 0.48;
    if (world) world.handLantern.visible = false;
  },
};

window.addEventListener('resize', () => {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.setSize(w, h);
});

let lastNow = performance.now();
function animate(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  updateSimulation(dt);
  composer.render();
  if (activeQaMode && assetsReady) {
    qaRenderedFrames++;
    if (qaRenderedFrames >= 6) return; // settle cleanly after 6 full frames for deterministic QA capture
  }
  if (isSoftwareGL) {
    setTimeout(() => requestAnimationFrame(animate), 90);
  } else {
    requestAnimationFrame(animate);
  }
}
requestAnimationFrame(animate);
boot();
