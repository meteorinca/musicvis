/**
 * CoronaVisualizer.js
 * iTunes-Style Corona Cosmic Visualizer with FFT-Driven Music Reactive Lines.
 * Features a completely dark black ball with zero border highlights,
 * real-time FFT-driven radial plasma lines that shoot in & out amazingly with the music,
 * and real-time mirrored surface reflections.
 */

const CORONA_PALETTE = [
  [255, 120, 160], // Soft Magenta Pink
  [255, 180, 100], // Warm Solar Amber
  [120, 200, 255], // Celestial Blue
  [220, 130, 240], // Coronal Violet
  [255, 245, 220], // Soft White Heat
  [140, 230, 180]  // Emerald Glow
];

function rand(a = 0, b = 1) { return a + Math.random() * (b - a); }
function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function rgba(c, a = 1) { return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`; }

class PlasmaFilament {
  constructor(index, totalCount, solarR) {
    this.index = index;
    this.totalCount = totalCount;
    this.reset(solarR);
  }

  reset(solarR) {
    // Distribute 360 degrees evenly around the sphere with slight jitter
    this.baseAngle = (this.index / this.totalCount) * Math.PI * 2;
    this.angle = this.baseAngle;

    this.baseLen = rand(0.2, 0.5) * solarR;
    this.currentLen = this.baseLen;
    this.width = rand(0.6, 1.8);
    this.speed = rand(0.4, 1.2);
    this.phase = rand(0, Math.PI * 2);
    this.color = CORONA_PALETTE[Math.floor(Math.random() * CORONA_PALETTE.length)];
    this.nodeRadius = rand(1.8, 5.0);
  }

  draw(ctx, cx, cy, solarR, spectrum, audioBands, time) {
    // Map filament directly to corresponding FFT frequency bin
    let fftVal = 0;
    if (spectrum && spectrum.length) {
      const binIdx = Math.floor((this.index / this.totalCount) * (spectrum.length * 0.65));
      fftVal = spectrum[binIdx] ?? 0;
    }

    // Smooth temporal lerp for fluid in/out extension dynamics
    const targetLen = this.baseLen + fftVal * solarR * 3.8 + audioBands.bass * solarR * 0.8;
    this.currentLen += (targetLen - this.currentLen) * 0.25;

    const pulse = 0.6 + 0.4 * Math.sin(time * this.speed + this.phase);
    const alpha = clamp(0.18 + fftVal * 0.65 + audioBands.level * 0.20, 0, 1) * pulse;

    const r1 = solarR * 0.90;
    const r2 = solarR + this.currentLen;

    const x1 = cx + Math.cos(this.angle) * r1;
    const y1 = cy + Math.sin(this.angle) * r1;
    const x2 = cx + Math.cos(this.angle) * r2;
    const y2 = cy + Math.sin(this.angle) * r2;

    // FFT Music-Driven Radial Filament Line
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineWidth = this.width + fftVal * 2.8;
    ctx.strokeStyle = rgba(this.color, alpha);
    ctx.stroke();

    // Soft Plasma Bokeh Node at Tip (surges out with FFT magnitude)
    const nodeR = (this.nodeRadius + fftVal * 4.5) * pulse;
    const nGrad = ctx.createRadialGradient(x2, y2, 0, x2, y2, nodeR * 2.8);
    nGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    nGrad.addColorStop(0.35, rgba(this.color, alpha * 0.85));
    nGrad.addColorStop(1, rgba(this.color, 0));

    ctx.fillStyle = nGrad;
    ctx.beginPath();
    ctx.arc(x2, y2, nodeR * 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

export class CoronaVisualizer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.time = 0;
    this.W = 1;
    this.H = 1;
    this.DPR = 1;
    this.cx = 0;
    this.cy = 0;
    this.solarR = 75;

    this.filaments = [];

    this.handleResize();
    window.addEventListener('resize', () => this.handleResize());
  }

  handleResize() {
    this.DPR = Math.min(window.devicePixelRatio || 1, 2);
    this.W = window.innerWidth;
    this.H = window.innerHeight;

    this.canvas.width = Math.round(this.W * this.DPR);
    this.canvas.height = Math.round(this.H * this.DPR);
    this.canvas.style.width = `${this.W}px`;
    this.canvas.style.height = `${this.H}px`;

    this.ctx.setTransform(this.DPR, 0, 0, this.DPR, 0, 0);

    this.cx = this.W * 0.5;
    this.cy = this.H * 0.5;
    this.solarR = Math.min(this.W, this.H) * 0.12;

    this.buildScene();
  }

  buildScene() {
    this.filaments = [];
    const count = Math.round(clamp(this.W / 10, 90, 150));
    for (let i = 0; i < count; i++) {
      this.filaments.push(new PlasmaFilament(i, count, this.solarR));
    }
  }

  computeBands(audioEngine) {
    if (!audioEngine) {
      return { bass: 0.05, lowmid: 0.05, mid: 0.05, high: 0.05, level: 0.05 };
    }

    const spectrum = audioEngine.getSpectrum();
    const waveform = audioEngine.getWaveform();
    const len = spectrum.length || 1;

    let bass = 0, mid = 0, high = 0;
    const bEnd = Math.floor(len * 0.12);
    const mEnd = Math.floor(len * 0.50);

    for (let i = 0; i < bEnd; i++) bass += spectrum[i];
    for (let i = bEnd; i < mEnd; i++) mid += spectrum[i];
    for (let i = mEnd; i < len; i++) high += spectrum[i];

    let rms = 0;
    for (let i = 0; i < waveform.length; i++) {
      const v = waveform[i] - 0.5;
      rms += v * v;
    }
    rms = Math.sqrt(rms / (waveform.length || 1));

    return {
      bass: clamp((bass / (bEnd || 1)) * 2.0, 0, 1),
      mid: clamp((mid / (mEnd - bEnd || 1)) * 2.0, 0, 1),
      high: clamp((high / (len - mEnd || 1)) * 2.5, 0, 1),
      level: clamp(rms * 2.2, 0, 1)
    };
  }

  drawBackground(B) {
    const ctx = this.ctx;
    ctx.globalCompositeOperation = 'source-over';

    ctx.fillStyle = '#05070a';
    ctx.fillRect(0, 0, this.W, this.H);

    let g = ctx.createRadialGradient(this.cx, this.cy, 0, this.cx, this.cy, Math.max(this.W, this.H) * 0.80);
    g.addColorStop(0, 'rgba(25, 30, 35, 0.45)');
    g.addColorStop(0.4, 'rgba(15, 20, 25, 0.35)');
    g.addColorStop(0.8, 'rgba(6, 9, 12, 0.85)');
    g.addColorStop(1, 'rgba(3, 4, 6, 1)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.W, this.H);
  }

  drawDarkObsidianOrb(B, R, spectrum) {
    const ctx = this.ctx;
    const cx = this.cx;
    const cy = this.cy;

    // 1. Soft Outer Aura
    ctx.globalCompositeOperation = 'lighter';
    let aura = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 2.5);
    aura.addColorStop(0, `rgba(255, 160, 200, ${0.18 + B.bass * 0.15})`);
    aura.addColorStop(0.4, `rgba(180, 130, 240, ${0.08 + B.mid * 0.10})`);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 2.5, 0, Math.PI * 2);
    ctx.fill();

    // 2. Pure Pitch Dark Black Hole Orb (COMPLETELY BLACK - NO BORDER HIGHLIGHT STROKE)
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();

    // 3. REAL-TIME BLURRY SURFACE REFLECTIONS (NO STATIC BORDER)
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.97, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';

    const reflectionDimming = 0.5 + B.level * 0.5;

    // Render real-time plasma ray line reflections inside sphere boundary
    for (const f of this.filaments) {
      const angle = f.angle;
      const refX1 = cx + Math.cos(angle) * (R * 0.3);
      const refY1 = cy + Math.sin(angle) * (R * 0.3);
      const refX2 = cx + Math.cos(angle) * (R * 0.9);
      const refY2 = cy + Math.sin(angle) * (R * 0.9);

      const refAlpha = reflectionDimming * 0.22 * clamp(f.currentLen / (R * 0.5), 0.2, 1.0);
      const rGrad = ctx.createLinearGradient(refX1, refY1, refX2, refY2);
      rGrad.addColorStop(0, rgba(f.color, 0));
      rGrad.addColorStop(1, rgba(f.color, refAlpha));

      ctx.beginPath();
      ctx.moveTo(refX1, refY1);
      ctx.lineTo(refX2, refY2);
      ctx.strokeStyle = rGrad;
      ctx.lineWidth = f.width * 1.5;
      ctx.stroke();
    }

    // Render real-time plasma node glint reflections inside sphere boundary
    for (const f of this.filaments) {
      const tipDist = R + f.currentLen;
      const px = cx + Math.cos(f.angle) * tipDist;
      const py = cy + Math.sin(f.angle) * tipDist;

      const dx = px - cx;
      const dy = py - cy;
      const D = Math.sqrt(dx * dx + dy * dy) || 1e-4;

      if (D > R * 0.8) {
        const refRatio = Math.pow(R / D, 0.85);
        const refX = cx + (dx / D) * (R * refRatio * 0.85);
        const refY = cy + (dy / D) * (R * refRatio * 0.85);

        const refAlpha = reflectionDimming * 0.35 * (R / D);
        const refBlurRadius = Math.max(1.5, f.nodeRadius * refRatio * 2.5);

        const refGrad = ctx.createRadialGradient(refX, refY, 0, refX, refY, refBlurRadius);
        refGrad.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
        refGrad.addColorStop(0.4, rgba(f.color, refAlpha * 0.7));
        refGrad.addColorStop(1, rgba(f.color, 0));

        ctx.fillStyle = refGrad;
        ctx.beginPath();
        ctx.arc(refX, refY, refBlurRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
  }

  render(audioEngine, moodState, themeController, dt = 0.016) {
    this.time += dt;
    const B = this.computeBands(audioEngine);
    const spectrum = audioEngine ? audioEngine.getSpectrum() : null;

    const breath = Math.sin(this.time * 0.8) * 0.005;
    const R = this.solarR * (1 + breath + B.bass * 0.12 + B.level * 0.03);

    this.drawBackground(B);

    ctx_globalComposite(this.ctx, 'lighter');
    for (const f of this.filaments) {
      f.draw(this.ctx, this.cx, this.cy, R, spectrum, B, this.time);
    }

    // Completely Dark Black Hole Orb (NO BORDER HIGHLIGHT)
    this.drawDarkObsidianOrb(B, R, spectrum);
  }
}

function ctx_globalComposite(ctx, mode) {
  ctx.globalCompositeOperation = mode;
}
