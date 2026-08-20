/**
 * main.js – Entry Point
 * Bootstraps all visualizer subsystems, multi-visualizer switching, UI listeners, and animation loop.
 */

import { AudioEngine }        from './AudioEngine.js';
import { MoodAnalyzer }       from './MoodAnalyzer.js';
import { ParticleSystem }     from './ParticleSystem.js';
import { ThemeController }    from './ThemeController.js';
import { VisualizerRenderer } from './VisualizerRenderer.js';
import { CoronaVisualizer }   from './CoronaVisualizer.js';
import { NebulaVisualizer }   from './NebulaVisualizer.js';
import { NebulaVisualizer2 }  from './NebulaVisualizer2.js';
import { MultiBlackHoleVisualizer }  from './MultiBlackHoleVisualizer.js';
import { MultiNebulaGlowVisualizer } from './MultiNebulaGlowVisualizer.js';
import { BlackHoleLaceVisualizer }   from './BlackHoleLaceVisualizer.js';

/* ── DOM Elements ────────────────────────────────────────────── */
const canvas3D     = document.getElementById('visualizer-canvas-3d');
const canvas2D     = document.getElementById('visualizer-canvas-2d');
const vizSelect    = document.getElementById('vizSelect');
const startScreen  = document.getElementById('start-screen');
const hud          = document.getElementById('hud');
const hudToggle    = document.getElementById('hud-toggle');
const hudMood      = document.getElementById('mood-value');
const hudBpm       = document.getElementById('bpm-value');
const energyBar    = document.getElementById('energy-bar');
const btnMic       = document.getElementById('btn-mic');
const btnFile      = document.getElementById('btn-file');
const fileInput    = document.getElementById('file-input');
const topFileInput = document.getElementById('topFileInput');
const playBtn      = document.getElementById('playBtn');
const songSelect   = document.getElementById('songSelect');
const volumeInput  = document.getElementById('volume');
const statusEl     = document.getElementById('status');
const startHint    = document.getElementById('start-hint');
const miniViz      = document.getElementById('miniViz');

/* ── Subsystems ──────────────────────────────────────────────── */
const audio      = new AudioEngine();
const mood       = new MoodAnalyzer();
const particles  = new ParticleSystem(3500);
const theme      = new ThemeController();

// Visualizer Engines
const renderer3D = new VisualizerRenderer(canvas3D);
const coronaViz  = new CoronaVisualizer(canvas2D);
const nebulaViz  = new NebulaVisualizer(canvas2D);
const nebulaViz2 = new NebulaVisualizer2(canvas2D);
const multiBlackHoleViz  = new MultiBlackHoleVisualizer(canvas2D);
const multiNebulaGlowViz = new MultiNebulaGlowVisualizer(canvas2D);
const blackHoleLaceViz   = new BlackHoleLaceVisualizer(canvas2D);

/* ── State ───────────────────────────────────────────────────── */
let running       = false;
let isPlaying     = false;
let lastTime      = performance.now();
let moodState     = null;
let hudExpanded   = false;
let activeVizMode = vizSelect?.value || 'black-hole';

/* ── Visualizer Mode Switcher ────────────────────────────────── */
function setVisualizerMode(mode) {
  activeVizMode = mode;
  if (mode === 'black-hole') {
    canvas3D?.classList.add('active');
    canvas2D?.classList.remove('active');
    renderer3D.handleResize();
  } else {
    canvas2D?.classList.add('active');
    canvas3D?.classList.remove('active');
    if (mode === 'corona') coronaViz.handleResize();
    if (mode === 'nebula') nebulaViz.handleResize();
    if (mode === 'nebula2') nebulaViz2.handleResize();
    if (mode === 'multi-black-hole')   multiBlackHoleViz.handleResize();
    if (mode === 'multi-nebula-glow')  multiNebulaGlowViz.handleResize();
    if (mode === 'black-hole-lace')    blackHoleLaceViz.handleResize();
  }
}

vizSelect?.addEventListener('change', (e) => {
  setVisualizerMode(e.target.value);
});

window.addEventListener('resize', () => {
  renderer3D.handleResize();
  coronaViz.handleResize();
  nebulaViz.handleResize();
  nebulaViz2.handleResize();
  multiBlackHoleViz.handleResize();
  multiNebulaGlowViz.handleResize();
  blackHoleLaceViz.handleResize();
});

/* ── Mini Viz Bars Setup ────────────────────────────────────── */
const miniBars = [];
if (miniViz) {
  for (let i = 0; i < 12; i++) {
    const b = document.createElement('div');
    b.className = 'bar';
    miniViz.appendChild(b);
    miniBars.push(b);
  }
}

function updateMiniViz(audioEngine) {
  if (!miniBars.length) return;
  const spectrum = audioEngine.getSpectrum();
  const len = spectrum.length;
  for (let i = 0; i < miniBars.length; i++) {
    const idx = Math.floor((i / miniBars.length) * (len * 0.5));
    const v = spectrum[idx] || 0;
    miniBars[i].style.height = Math.max(3, v * 24) + 'px';
    miniBars[i].style.opacity = (0.4 + v * 0.6).toFixed(2);
  }
}

/* ── HUD Logic ───────────────────────────────────────────────── */
function setHudExpanded(expanded) {
  hudExpanded = expanded;
  hud.classList.toggle('expanded', expanded);
  hudToggle?.setAttribute('aria-expanded', String(expanded));
}

hudToggle?.addEventListener('click', () => {
  setHudExpanded(!hudExpanded);
});

/* ── Feature Callback ────────────────────────────────────────── */
audio.onFeatures((features) => {
  mood.update(features, audio);
});

/* ── Main Animation Loop ─────────────────────────────────────── */
function loop(now) {
  if (!running) return;

  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  // Compute current mood state
  moodState = mood.getMoodState(audio);
  moodState._targetHue = theme.targetHue;

  // Update subsystems
  theme.update(moodState);
  particles.update(dt, moodState, audio.getBands(), audio.getSpectrum());

  // Render active visualizer mode
  if (activeVizMode === 'black-hole') {
    renderer3D.render(particles, audio, moodState, theme, dt);
  } else if (activeVizMode === 'corona') {
    coronaViz.render(audio, moodState, theme, dt);
  } else if (activeVizMode === 'nebula') {
    nebulaViz.render(audio, moodState, theme, dt);
  } else if (activeVizMode === 'nebula2') {
    nebulaViz2.render(audio, moodState, theme, dt);
  } else if (activeVizMode === 'multi-black-hole') {
    multiBlackHoleViz.render(audio, moodState, theme, dt);
  } else if (activeVizMode === 'black-hole-lace') {
    blackHoleLaceViz.render(audio, moodState, theme, dt);
  } else if (activeVizMode === 'multi-nebula-glow') {
    multiNebulaGlowViz.render(audio, moodState, theme, dt);
  }

  // Update HUD & mini viz
  updateHUD(moodState);
  updateMiniViz(audio);

  requestAnimationFrame(loop);
}

/* ── HUD Updates ─────────────────────────────────────────────── */
function updateHUD(state) {
  if (!hudMood || !hudBpm || !energyBar) return;

  const moodName = state.mood.charAt(0).toUpperCase() + state.mood.slice(1);
  if (hudMood.textContent !== moodName) {
    hudMood.textContent = moodName;
  }
  hudMood.style.color = theme.getMoodCSSColor();

  const bpmStr = audio.bpm > 0 ? String(audio.bpm) : '—';
  if (hudBpm.textContent !== bpmStr) hudBpm.textContent = bpmStr;

  energyBar.style.width = `${(state.energy * 100).toFixed(1)}%`;
  const [r, g, b] = theme.getPrimaryRGB(state.energy);
  const [r2, g2, b2] = theme.getSecondaryRGB();
  energyBar.style.background =
    `linear-gradient(90deg, rgb(${r*255|0},${g*255|0},${b*255|0}), rgb(${r2*255|0},${g2*255|0},${b2*255|0}))`;
}

/* ── Start Visualizer ────────────────────────────────────────── */
function startVisualizer() {
  running  = true;
  lastTime = performance.now();

  startScreen?.classList.add('hidden');
  hud?.classList.add('visible');
  setHudExpanded(false);

  setVisualizerMode(activeVizMode);

  requestAnimationFrame(loop);
}

function setPlayingState(playing) {
  isPlaying = playing;
  if (playBtn) playBtn.textContent = playing ? 'Pause' : 'Play';
}

/* ── Controls & Audio Load Handlers ──────────────────────────── */

// Microphone Start
btnMic?.addEventListener('click', async () => {
  audio.primeContext();
  btnMic.textContent = 'Connecting…';
  try {
    await audio.startMic();
    if (statusEl) statusEl.textContent = 'Microphone active — capturing system audio';
    setPlayingState(true);
    startVisualizer();
  } catch (err) {
    btnMic.textContent = err.message;
    if (statusEl) statusEl.textContent = `Mic Error: ${err.message}`;
    setTimeout(() => { btnMic.textContent = 'Microphone'; }, 3000);
  }
});

// File Loader helper
async function loadAudioFile(file) {
  if (!file) return;
  audio.primeContext();
  if (startHint) startHint.textContent = `Loading “${file.name}”…`;
  if (statusEl) statusEl.textContent = `Loaded: ${file.name}`;
  try {
    await audio.startFile(file);
    setPlayingState(true);
    startVisualizer();
  } catch (err) {
    if (startHint) startHint.textContent = err.message;
    if (statusEl) statusEl.textContent = `Playback error: ${err.message}`;
  }
}

// Start screen file input click & change
btnFile?.addEventListener('click', () => audio.primeContext());
fileInput?.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (file) loadAudioFile(file);
});

// Top bar file input change
topFileInput?.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (file) loadAudioFile(file);
});

// Top bar song selector dropdown
songSelect?.addEventListener('change', async (e) => {
  const val = e.target.value;
  if (!val) return;
  audio.primeContext();
  if (statusEl) statusEl.textContent = `Loading track: ${val}`;
  try {
    await audio.startFile(val);
    setPlayingState(true);
    startVisualizer();
  } catch (err) {
    if (statusEl) statusEl.textContent = `Error loading ${val}: ${err.message}`;
  }
});

// Play / Pause button
playBtn?.addEventListener('click', () => {
  audio.primeContext();
  if (audio.audioElement) {
    if (audio.audioElement.paused) {
      audio.audioElement.play().then(() => setPlayingState(true)).catch(e => {
        if (statusEl) statusEl.textContent = 'Playback error: ' + e.message;
      });
    } else {
      audio.audioElement.pause();
      setPlayingState(false);
    }
  } else {
    if (!running) {
      startVisualizer();
    } else {
      setPlayingState(!isPlaying);
    }
  }
});

// Volume control
volumeInput?.addEventListener('input', (e) => {
  const val = parseFloat(e.target.value) / 100;
  if (audio.audioElement) {
    audio.audioElement.volume = val;
  }
});

// Keyboard spacebar shortcut
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && e.target.tagName !== 'INPUT' && e.target.tagName !== 'SELECT') {
    e.preventDefault();
    playBtn?.click();
  }
});

// Drag and drop audio file support
document.addEventListener('dragover', (e) => e.preventDefault());
document.addEventListener('drop', (e) => {
  e.preventDefault();
  const file = e.dataTransfer?.files?.[0];
  if (file && file.type.startsWith('audio/')) {
    loadAudioFile(file);
  }
});
