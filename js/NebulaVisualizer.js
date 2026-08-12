/**
 * NebulaVisualizer.js
 * 2D Canvas Audio Visualizer featuring warm nebula clouds,
 * audio-reactive sparkle particles, linear light beams, and multi-layered glowing glass sphere.
 * (All demo oscillators completely removed; audio driven directly via AudioEngine)
 */

const COLORS = [
  { r: 255, g: 107, b: 157 }, // pink
  { r: 254, g: 202, b: 87 },  // gold
  { r: 255, g: 159, b: 67 },  // orange
  { r: 255, g: 236, b: 153 }, // soft yellow
  { r: 255, g: 192, b: 203 }, // light pink
  { r: 240, g: 147, b: 251 }, // magenta
  { r: 200, g: 240, b: 255 }, // ice blue
];

class Particle {
  constructor(cx, cy) {
    this.reset(cx, cy);
    this.life = Math.random(); // pre-warm
  }

  reset(cx, cy) {
    const angle = Math.random() * Math.PI * 2;
    const spread = Math.random() * 0.3 + 0.02;
    this.x = cx;
    this.y = cy;
    this.vx = Math.cos(angle) * spread;
    this.vy = Math.sin(angle) * spread;
    this.life = 1;
    this.decay = Math.random() * 0.003 + 0.001;
    this.size = Math.random() * 3 + 1;
    this.color = COLORS[Math.floor(Math.random() * COLORS.length)];
    this.distance = 0;
    this.maxDist = Math.random() * 300 + 150;
    this.wobble = Math.random() * Math.PI * 2;
    this.wobbleSpeed = Math.random() * 0.05 + 0.02;
    this.brightness = Math.random() * 0.5 + 0.5;
  }

  update(energy, cx, cy) {
    const speedMult = 1 + energy * 3;
    this.x += this.vx * speedMult;
    this.y += this.vy * speedMult;
    this.distance += Math.sqrt(this.vx * this.vx + this.vy * this.vy) * speedMult;

    this.wobble += this.wobbleSpeed;
    this.x += Math.sin(this.wobble) * 0.5;
    this.y += Math.cos(this.wobble) * 0.5;

    this.life -= this.decay;
    this.size *= 0.995;

    if (this.life <= 0 || this.distance > this.maxDist || this.size < 0.3) {
      this.reset(cx, cy);
      this.life = 0;
    }
  }

  draw(ctx, energy) {
    if (this.life <= 0) return;
    const alpha = this.life * this.brightness * (0.6 + energy * 0.4);
    const { r, g, b } = this.color;

    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size * (1 + energy), 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${r},${g},${b},${alpha})`;
    ctx.fill();
  }
}

class Beam {
  constructor() {
    this.reset();
    this.life = Math.random() * (this.maxLife || 0.5);
  }

  reset() {
    this.angle = Math.random() * Math.PI * 2;
    this.width = Math.random() * 2 + 0.5;
    this.length = Math.random() * 200 + 100;
    this.life = Math.random() * 0.5 + 0.5;
    this.maxLife = this.life;
    this.decay = Math.random() * 0.005 + 0.002;
    this.color = COLORS[Math.floor(Math.random() * COLORS.length)];
    this.curvature = (Math.random() - 0.5) * 0.02;
  }

  update(energy) {
    this.life -= this.decay;
    this.angle += this.curvature * (1 + energy);
    if (this.life <= 0) {
      this.reset();
      this.life = 0;
    }
  }

  draw(ctx, energy, cx, cy) {
    if (this.life <= 0) return;
    const alpha = (this.life / this.maxLife) * 0.15 * (0.5 + energy);
    const len = this.length * (1 + energy * 2);

    const x2 = cx + Math.cos(this.angle) * len;
    const y2 = cy + Math.sin(this.angle) * len;

    const grad = ctx.createLinearGradient(cx, cy, x2, y2);
    const { r, g, b } = this.color;

    grad.addColorStop(0, `rgba(${r},${g},${b},${alpha})`);
    grad.addColorStop(0.5, `rgba(${r},${g},${b},${alpha * 0.5})`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = grad;
    ctx.lineWidth = this.width * (1 + energy * 2);
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

export class NebulaVisualizer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.W = 1;
    this.H = 1;
    this.DPR = 1;
    this.cx = 0;
    this.cy = 0;
    this.time = 0;

    this.particles = [];
    this.beams = [];
    this.maxParticles = 400;
    this.maxBeams = 60;

    this.handleResize();
    window.addEventListener('resize', () => this.handleResize());

    this.initPools();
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
  }

  initPools() {
    this.particles = [];
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push(new Particle(this.cx, this.cy));
    }

    this.beams = [];
    for (let i = 0; i < this.maxBeams; i++) {
      this.beams.push(new Beam());
    }
  }

  computeAudioEnergies(audioEngine) {
    if (!audioEngine) return { energy: 0.1, bassEnergy: 0.1 };

    const spectrum = audioEngine.getSpectrum();
    if (!spectrum || !spectrum.length) return { energy: 0.1, bassEnergy: 0.1 };

    const start = Math.floor(spectrum.length * 0.15);
    const end = Math.floor(spectrum.length * 0.75);
    let sumMid = 0;
    for (let i = start; i < end; i++) {
      sumMid += spectrum[i];
    }
    const energy = Math.min(1, (sumMid / (end - start)) * 2.2);

    const bassEnd = Math.floor(spectrum.length * 0.12);
    let sumBass = 0;
    for (let i = 0; i < bassEnd; i++) {
      sumBass += spectrum[i];
    }
    const bassEnergy = Math.min(1, (sumBass / (bassEnd || 1)) * 2.0);

    return { energy, bassEnergy };
  }

  drawNebulaClouds(energy) {
    const ctx = this.ctx;
    const time = this.time * 0.2;
    for (let i = 0; i < 5; i++) {
      const nx = this.cx + Math.sin(time + i * 1.5) * 150;
      const ny = this.cy + Math.cos(time * 0.7 + i * 2) * 100;
      const nr = 200 + Math.sin(time * 0.5 + i) * 50;

      const grad = ctx.createRadialGradient(nx, ny, 0, nx, ny, nr);
      const alpha = 0.015 + energy * 0.02;
      grad.addColorStop(0, `rgba(100, 50, 150, ${alpha})`);
      grad.addColorStop(0.5, `rgba(150, 80, 120, ${alpha * 0.5})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.W, this.H);
    }
  }

  drawSphere(energy, bassEnergy) {
    const ctx = this.ctx;
    const cx = this.cx;
    const cy = this.cy;
    const baseRadius = Math.min(this.W, this.H) * 0.08 + bassEnergy * 25;

    // Outer corona glow
    const coronaGrad = ctx.createRadialGradient(cx, cy, baseRadius * 0.5, cx, cy, baseRadius * 4);
    coronaGrad.addColorStop(0, `rgba(255, 200, 150, ${0.1 + energy * 0.15})`);
    coronaGrad.addColorStop(0.3, `rgba(255, 150, 200, ${0.05 + energy * 0.08})`);
    coronaGrad.addColorStop(1, 'rgba(255, 100, 150, 0)');

    ctx.fillStyle = coronaGrad;
    ctx.fillRect(0, 0, this.W, this.H);

    // Transparent glass sphere shell
    for (let i = 3; i >= 0; i--) {
      const r = baseRadius + i * 8;
      const alpha = 0.03 + (3 - i) * 0.02;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 220, 200, ${alpha + energy * 0.05})`;
      ctx.fill();
    }

    // Inner bright core
    const coreGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, baseRadius * 0.6);
    coreGrad.addColorStop(0, `rgba(255, 255, 240, ${0.9 + energy * 0.1})`);
    coreGrad.addColorStop(0.4, `rgba(255, 220, 180, ${0.5 + energy * 0.2})`);
    coreGrad.addColorStop(1, 'rgba(255, 180, 150, 0)');

    ctx.beginPath();
    ctx.arc(cx, cy, baseRadius * 0.8, 0, Math.PI * 2);
    ctx.fillStyle = coreGrad;
    ctx.fill();

    // Glass surface reflection highlight
    ctx.beginPath();
    ctx.ellipse(cx - baseRadius * 0.25, cy - baseRadius * 0.25, baseRadius * 0.2, baseRadius * 0.12, -Math.PI / 4, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 255, 255, ${0.3 + energy * 0.2})`;
    ctx.fill();

    // Rim light
    ctx.beginPath();
    ctx.arc(cx, cy, baseRadius + 2, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 200, 220, ${0.2 + energy * 0.3})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  render(audioEngine, moodState, themeController, dt = 0.016) {
    this.time += dt;
    const { energy, bassEnergy } = this.computeAudioEnergies(audioEngine);
    const ctx = this.ctx;

    // Clear with fade for trails
    ctx.fillStyle = 'rgba(10, 10, 15, 0.25)';
    ctx.fillRect(0, 0, this.W, this.H);

    // Additive blending for light effects
    ctx.globalCompositeOperation = 'lighter';

    this.drawNebulaClouds(energy);

    // Draw beams
    for (const b of this.beams) {
      b.update(energy);
      b.draw(ctx, energy, this.cx, this.cy);
    }

    // Draw particles
    for (const p of this.particles) {
      p.update(energy, this.cx, this.cy);
      p.draw(ctx, energy);
    }

    // Draw central sphere
    this.drawSphere(energy, bassEnergy);

    ctx.globalCompositeOperation = 'source-over';
  }
}
