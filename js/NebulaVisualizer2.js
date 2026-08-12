/**
 * NebulaVisualizer2.js
 * Enhanced copy of Nebula Glow Visualizer brought closer to iTunes translucent glowing orb design.
 * Retains exact particle blob colors and reflections while transforming the central orb
 * into a luminous glass sphere with a white-hot core, specular highlights, connector rays, and floating petals.
 */

const YELLOW_ORANGE_PALETTE = [
  { r: 255, g: 255, b: 240 }, // Sunlight White Heat
  { r: 255, g: 220, b: 90 },  // Radiant Gold
  { r: 255, g: 180, b: 40 },  // Solar Yellow-Orange
  { r: 255, g: 140, b: 20 },  // Warm Amber
  { r: 255, g: 110, b: 15 },  // Warm Tangerine
  { r: 240, g: 195, b: 70 },  // Warm Solar Glow
  { r: 255, g: 107, b: 157 }, // Warm Pink Accent
  { r: 240, g: 147, b: 251 }  // Soft Magenta Accent
];

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function rng(lo, hi) { return lo + Math.random() * (hi - lo); }

class BokehParticle {
  constructor(cx, cy, solarR) {
    this.reset(cx, cy, solarR, true);
  }

  reset(cx, cy, solarR, prewarm = false) {
    this.angle = rng(0, Math.PI * 2);
    this.baseDist = rng(solarR * 0.9, solarR * 3.8);
    this.dist = this.baseDist;

    this.radialSpeed = rng(0.15, 0.7);
    this.orbitSpeed = rng(-0.004, 0.004);

    this.life = prewarm ? rng(0.1, 1.0) : 1.0;
    this.maxLife = rng(4.0, 12.0);
    this.decay = 1 / (this.maxLife * 60);

    this.radius = rng(1.5, 6.5);
    this.color = YELLOW_ORANGE_PALETTE[Math.floor(Math.random() * YELLOW_ORANGE_PALETTE.length)];
    this.pulsePhase = rng(0, Math.PI * 2);
    this.pulseFreq = rng(2, 8);
    this.hasConnector = Math.random() < 0.65;
  }

  update(audioData, cx, cy, solarR, dt) {
    this.life -= this.decay;
    this.angle += this.orbitSpeed * (1 + audioData.midEnergy * 1.2);
    this.dist += this.radialSpeed * (1 + audioData.bassEnergy * 1.5);
    this.pulsePhase += this.pulseFreq * dt;

    if (this.life <= 0 || this.dist > Math.max(cx, cy) * 1.6) {
      this.reset(cx, cy, solarR);
    }
  }

  drawConnector(ctx, audioData, cx, cy, solarR) {
    if (!this.hasConnector || this.life <= 0) return;

    const px = cx + Math.cos(this.angle) * this.dist;
    const py = cy + Math.sin(this.angle) * this.dist;

    const ox = cx + Math.cos(this.angle) * (solarR * 0.90);
    const oy = cy + Math.sin(this.angle) * (solarR * 0.90);

    const pulse = 0.7 + 0.3 * Math.sin(this.pulsePhase);
    const alpha = this.life * pulse * (0.2 + audioData.energy * 0.4);
    const { r, g, b } = this.color;

    const grad = ctx.createLinearGradient(ox, oy, px, py);
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${alpha * 0.6})`);
    grad.addColorStop(0.6, `rgba(${r}, ${g}, ${b}, ${alpha * 0.25})`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(px, py);
    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.max(0.4, (this.radius * 0.22) * (1 + audioData.trebleEnergy * 0.5));
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  draw(ctx, audioData, cx, cy) {
    if (this.life <= 0) return;

    const x = cx + Math.cos(this.angle) * this.dist;
    const y = cy + Math.sin(this.angle) * this.dist;

    const pulse = 0.7 + 0.3 * Math.sin(this.pulsePhase);
    const alpha = this.life * pulse * (0.45 + audioData.energy * 0.5);
    const r = this.radius * pulse * (1 + audioData.trebleEnergy * 0.6);
    const { r: cr, g: cg, b: cb } = this.color;

    // Soft Gaussian Bokeh Orb
    const outerR = Math.max(2.0, r * 3.0);
    const grad = ctx.createRadialGradient(x, y, 0, x, y, outerR);
    grad.addColorStop(0, `rgba(255, 255, 255, ${alpha * 0.95})`);
    grad.addColorStop(0.35, `rgba(${cr}, ${cg}, ${cb}, ${alpha * 0.78})`);
    grad.addColorStop(0.70, `rgba(${cr}, ${cg}, ${cb}, ${alpha * 0.25})`);
    grad.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, outerR, 0, Math.PI * 2);
    ctx.fill();
  }
}

class RadialRayFilament {
  constructor(solarR) {
    this.reset(solarR);
  }

  reset(solarR) {
    this.angle = rng(0, Math.PI * 2);
    this.length = rng(solarR * 1.2, solarR * 3.6);
    this.width = rng(0.4, 1.8);
    this.speed = rng(0.001, 0.005);
    this.color = YELLOW_ORANGE_PALETTE[Math.floor(Math.random() * YELLOW_ORANGE_PALETTE.length)];
    this.opacity = rng(0.15, 0.45);
  }

  update(audioData, dt) {
    this.angle += this.speed * (1 + audioData.midEnergy);
  }

  draw(ctx, audioData, cx, cy, solarR) {
    const alpha = this.opacity * (0.5 + audioData.energy * 0.6);
    const len = this.length * (1 + audioData.bassEnergy * 0.4 + audioData.trebleEnergy * 0.3);

    const x1 = cx + Math.cos(this.angle) * (solarR * 0.85);
    const y1 = cy + Math.sin(this.angle) * (solarR * 0.85);
    const x2 = cx + Math.cos(this.angle) * len;
    const y2 = cy + Math.sin(this.angle) * len;

    const { r, g, b } = this.color;
    const grad = ctx.createLinearGradient(x1, y1, x2, y2);
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${alpha * 0.8})`);
    grad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${alpha * 0.4})`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = grad;
    ctx.lineWidth = this.width * (1 + audioData.midEnergy * 1.2);
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

class FloatingPetal {
  constructor(solarR) {
    this.reset(solarR);
  }

  reset(solarR) {
    this.angle = rng(0, Math.PI * 2);
    this.dist = rng(solarR * 1.2, solarR * 2.4);
    this.orbitSpeed = rng(0.001, 0.003) * (Math.random() < 0.5 ? 1 : -1);
    this.length = rng(20, 48);
    this.width = rng(8, 20);
    this.tilt = rng(-Math.PI / 4, Math.PI / 4);
    this.color = YELLOW_ORANGE_PALETTE[Math.floor(Math.random() * YELLOW_ORANGE_PALETTE.length)];
    this.opacity = rng(0.12, 0.30);
  }

  update(audioData, dt) {
    this.angle += this.orbitSpeed * (1 + audioData.midEnergy * 0.8);
  }

  draw(ctx, audioData, cx, cy) {
    const px = cx + Math.cos(this.angle) * this.dist;
    const py = cy + Math.sin(this.angle) * this.dist;

    const alpha = this.opacity * (0.6 + audioData.energy * 0.4);
    const { r, g, b } = this.color;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(this.angle + Math.PI / 2 + this.tilt);

    const halfL = (this.length * (1 + audioData.bassEnergy * 0.2)) / 2;
    const halfW = (this.width * (1 + audioData.midEnergy * 0.2)) / 2;

    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(1, halfL * 1.2));
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${alpha * 1.1})`);
    grad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${alpha * 0.5})`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -halfL);
    ctx.bezierCurveTo(halfW * 1.4, -halfL * 0.3, halfW * 1.1, halfL * 0.6, 0, halfL);
    ctx.bezierCurveTo(-halfW * 1.1, halfL * 0.6, -halfW * 1.4, -halfL * 0.3, 0, -halfL);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}

export class NebulaVisualizer2 {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.W = 1;
    this.H = 1;
    this.DPR = 1;
    this.cx = 0;
    this.cy = 0;
    this.time = 0;
    this.solarR = 70;

    this.particles = [];
    this.rays = [];
    this.petals = [];
    this.maxParticles = 220;
    this.maxRays = 120;
    this.maxPetals = 16;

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

    this.cx = this.W / 2;
    this.cy = this.H / 2;
    this.solarR = Math.min(this.W, this.H) * 0.11;

    this.initPools();
  }

  initPools() {
    this.particles = [];
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push(new BokehParticle(this.cx, this.cy, this.solarR));
    }

    this.rays = [];
    for (let i = 0; i < this.maxRays; i++) {
      this.rays.push(new RadialRayFilament(this.solarR));
    }

    this.petals = [];
    for (let i = 0; i < this.maxPetals; i++) {
      this.petals.push(new FloatingPetal(this.solarR));
    }
  }

  computeAudioEnergies(audioEngine) {
    if (!audioEngine) {
      return { energy: 0.1, bassEnergy: 0.1, midEnergy: 0.1, trebleEnergy: 0.1, level: 0.1 };
    }

    const spectrum = audioEngine.getSpectrum();
    const waveform = audioEngine.getWaveform();
    if (!spectrum || !spectrum.length) {
      return { energy: 0.1, bassEnergy: 0.1, midEnergy: 0.1, trebleEnergy: 0.1, level: 0.1 };
    }

    const len = spectrum.length;

    const bassEnd = Math.floor(len * 0.12);
    let sumBass = 0;
    for (let i = 0; i < bassEnd; i++) sumBass += spectrum[i];
    const bassEnergy = Math.min(1, (sumBass / (bassEnd || 1)) * 2.0);

    const midEnd = Math.floor(len * 0.50);
    let sumMid = 0;
    for (let i = bassEnd; i < midEnd; i++) sumMid += spectrum[i];
    const midEnergy = Math.min(1, (sumMid / (midEnd - bassEnd || 1)) * 2.0);

    let sumTreble = 0;
    for (let i = midEnd; i < len; i++) sumTreble += spectrum[i];
    const trebleEnergy = Math.min(1, (sumTreble / (len - midEnd || 1)) * 2.5);

    let rms = 0;
    if (waveform && waveform.length) {
      for (let i = 0; i < waveform.length; i++) {
        const v = waveform[i] - 0.5;
        rms += v * v;
      }
      rms = Math.sqrt(rms / waveform.length);
    }

    const energy = Math.min(1, bassEnergy * 0.45 + midEnergy * 0.35 + trebleEnergy * 0.20);

    return {
      energy,
      bassEnergy,
      midEnergy,
      trebleEnergy,
      level: clamp(rms * 2.2, 0, 1)
    };
  }

  drawBackground(audioData) {
    const ctx = this.ctx;

    // Deep Atmospheric Space Background
    ctx.fillStyle = '#060508';
    ctx.fillRect(0, 0, this.W, this.H);

    let bgGrad = ctx.createRadialGradient(this.cx, this.cy, 0, this.cx, this.cy, Math.max(this.W, this.H) * 0.75);
    bgGrad.addColorStop(0, 'rgba(35, 25, 18, 0.45)');
    bgGrad.addColorStop(0.4, 'rgba(22, 16, 12, 0.35)');
    bgGrad.addColorStop(0.8, 'rgba(10, 7, 6, 0.85)');
    bgGrad.addColorStop(1, 'rgba(4, 3, 4, 1)');

    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.W, this.H);
  }

  drawGlowingGlassOrb(audioData) {
    const ctx = this.ctx;
    const cx = this.cx;
    const cy = this.cy;
    const { energy, bassEnergy, level } = audioData;

    const R = this.solarR * (1 + bassEnergy * 0.12);

    // 1. Wide Radiant Outer Halo (Yellowish-Orange & Pink Glow)
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(cx, cy, R * 0.4, cx, cy, R * 2.6);
    halo.addColorStop(0, `rgba(255, 200, 120, ${0.22 + energy * 0.20})`);
    halo.addColorStop(0.4, `rgba(240, 120, 80, ${0.10 + energy * 0.12})`);
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 2.6, 0, Math.PI * 2);
    ctx.fill();

    // 2. Luminous Translucent Glass Body (Soft Depth Gradient)
    ctx.globalCompositeOperation = 'source-over';
    const glassGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    glassGrad.addColorStop(0, `rgba(255, 240, 220, ${0.20 + energy * 0.10})`);
    glassGrad.addColorStop(0.5, `rgba(80, 45, 55, ${0.50 + energy * 0.15})`);
    glassGrad.addColorStop(0.85, `rgba(25, 12, 20, ${0.80 + energy * 0.10})`);
    glassGrad.addColorStop(1, `rgba(10, 5, 10, 0.95)`);
    ctx.fillStyle = glassGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();

    // 3. Intense White-Hot Center Core
    ctx.globalCompositeOperation = 'lighter';
    const coreGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.65);
    coreGrad.addColorStop(0, `rgba(255, 255, 255, ${0.98 + energy * 0.02})`);
    coreGrad.addColorStop(0.3, `rgba(255, 230, 170, ${0.80 + energy * 0.15})`);
    coreGrad.addColorStop(0.6, `rgba(255, 150, 100, ${0.45 + energy * 0.20})`);
    coreGrad.addColorStop(1, 'rgba(255, 120, 100, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.65, 0, Math.PI * 2);
    ctx.fill();

    // 4. REAL-TIME BLURRY REFLECTIONS INSIDE GLASS SPHERE
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.96, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';

    const reflectionDimming = 0.45 + level * 0.55;

    // Real-time particle glint reflections
    for (const p of this.particles) {
      if (p.life <= 0) continue;

      const px = cx + Math.cos(p.angle) * p.dist;
      const py = cy + Math.sin(p.angle) * p.dist;

      const dx = px - cx;
      const dy = py - cy;
      const D = Math.sqrt(dx * dx + dy * dy) || 1e-4;

      if (D > R * 0.8) {
        const refRatio = Math.pow(R / D, 0.85);
        const refX = cx + (dx / D) * (R * refRatio * 0.85);
        const refY = cy + (dy / D) * (R * refRatio * 0.85);

        const pulse = 0.7 + 0.3 * Math.sin(p.pulsePhase);
        const refAlpha = p.life * pulse * reflectionDimming * 0.35 * (R / D);
        const refBlurRadius = Math.max(1.5, p.radius * refRatio * 2.8);
        const { r: cr, g: cg, b: cb } = p.color;

        const refGrad = ctx.createRadialGradient(refX, refY, 0, refX, refY, refBlurRadius);
        refGrad.addColorStop(0, `rgba(255, 255, 255, ${refAlpha * 0.9})`);
        refGrad.addColorStop(0.4, `rgba(${cr}, ${cg}, ${cb}, ${refAlpha * 0.6})`);
        refGrad.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);

        ctx.fillStyle = refGrad;
        ctx.beginPath();
        ctx.arc(refX, refY, refBlurRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Real-time ray reflections inside sphere boundary
    for (const r of this.rays) {
      const angle = r.angle;
      const refX1 = cx + Math.cos(angle) * (R * 0.3);
      const refY1 = cy + Math.sin(angle) * (R * 0.3);
      const refX2 = cx + Math.cos(angle) * (R * 0.9);
      const refY2 = cy + Math.sin(angle) * (R * 0.9);

      const refAlpha = r.opacity * reflectionDimming * 0.25;
      const { r: cr, g: cg, b: cb } = r.color;

      const rGrad = ctx.createLinearGradient(refX1, refY1, refX2, refY2);
      rGrad.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, 0)`);
      rGrad.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, ${refAlpha})`);

      ctx.beginPath();
      ctx.moveTo(refX1, refY1);
      ctx.lineTo(refX2, refY2);
      ctx.strokeStyle = rGrad;
      ctx.lineWidth = r.width * 1.5;
      ctx.stroke();
    }

    ctx.restore();

    // 5. Specular Highlights & Rim Highlight
    ctx.save();
    ctx.translate(cx - R * 0.28, cy - R * 0.28);
    ctx.rotate(-Math.PI / 4);
    const specGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(1, R * 0.35));
    specGrad.addColorStop(0, `rgba(255, 255, 255, ${0.75 + energy * 0.20})`);
    specGrad.addColorStop(0.4, `rgba(255, 240, 245, ${0.35 + energy * 0.15})`);
    specGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = specGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(1, R * 0.32), Math.max(1, R * 0.16), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Glass Rim Stroke Accent
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 220, 230, ${0.30 + energy * 0.30})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.globalCompositeOperation = 'source-over';
  }

  render(audioEngine, moodState, themeController, dt = 0.016) {
    this.time += dt;
    const audioData = this.computeAudioEnergies(audioEngine);
    const ctx = this.ctx;

    // 1. Atmospheric Space Background
    this.drawBackground(audioData);

    // 2. Additive Luminescence for Rays, Connectors, Petals & Bokeh Orbs
    ctx.globalCompositeOperation = 'lighter';

    // 360-Degree Radial Filament Rays
    for (const r of this.rays) {
      r.update(audioData, dt);
      r.draw(ctx, audioData, this.cx, this.cy, this.solarR);
    }

    // Connecting rays from orb to particles
    for (const p of this.particles) {
      p.drawConnector(ctx, audioData, this.cx, this.cy, this.solarR);
    }

    // Ethereal Floating Petals
    for (const petal of this.petals) {
      petal.update(audioData, dt);
      petal.draw(ctx, audioData, this.cx, this.cy);
    }

    // Soft Glowing Bokeh Particles
    for (const p of this.particles) {
      p.update(audioData, this.cx, this.cy, this.solarR, dt);
      p.draw(ctx, audioData, this.cx, this.cy);
    }

    // 3. Translucent Glowing Glass Orb with Core & Reflections
    this.drawGlowingGlassOrb(audioData);
  }
}
