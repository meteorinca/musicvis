/**
 * MultiNebulaGlowVisualizer.js
 *
 * Three pitch-black obsidian black holes drifting in a slow, hypnotic three-body
 * gravitational dance. Each orb is surrounded by rich nebula-glow particle fields,
 * radial filament rays, and floating petals that react to music. The orbs are
 * COMPLETELY BLACK — no cartoon rim highlights, no specular dots, no glassy borders.
 * Only blurry, audio-reactive reflections of nearby particles dance inside the abyss.
 *
 * Orbital motion is very slow (three-body-inspired chaos) and the entire scene
 * breathes and pulses with the music.
 */

/* ------------------------------------------------------------------ */
/*  COLOR PALETTE  —  same warm golden nebula as NebulaGlow           */
/* ------------------------------------------------------------------ */
const NEBULA_PALETTE = [
  { r: 255, g: 255, b: 240 }, // Sunlight White Heat
  { r: 255, g: 220, b:  90 }, // Radiant Gold
  { r: 255, g: 180, b:  40 }, // Solar Yellow-Orange
  { r: 255, g: 140, b:  20 }, // Warm Amber
  { r: 255, g: 110, b:  15 }, // Warm Tangerine
  { r: 240, g: 195, b:  70 }, // Warm Solar Glow
  { r: 255, g: 107, b: 157 }, // Warm Pink Accent
  { r: 240, g: 147, b: 251 }, // Soft Magenta Accent
];

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function rng(lo, hi)       { return lo + Math.random() * (hi - lo); }
function randColor()       { return NEBULA_PALETTE[Math.floor(Math.random() * NEBULA_PALETTE.length)]; }

/* ------------------------------------------------------------------ */
/*  BOKEH PARTICLE                                                     */
/* ------------------------------------------------------------------ */
class BokehParticle {
  constructor(cx, cy, solarR) { this.reset(cx, cy, solarR, true); }

  reset(cx, cy, solarR, prewarm = false) {
    this.angle       = rng(0, Math.PI * 2);
    this.baseDist    = rng(solarR * 0.9, solarR * 4.2);
    this.dist        = this.baseDist;
    this.radialSpeed = rng(0.10, 0.55);
    this.orbitSpeed  = rng(-0.003, 0.003);
    this.life        = prewarm ? rng(0.1, 1.0) : 1.0;
    this.maxLife     = rng(5.0, 14.0);
    this.decay       = 1 / (this.maxLife * 60);
    this.radius      = rng(1.5, 7.0);
    this.color       = randColor();
    this.pulsePhase  = rng(0, Math.PI * 2);
    this.pulseFreq   = rng(1.5, 6.0);
    this.hasConnector = Math.random() < 0.60;
  }

  update(audioData, cx, cy, solarR, dt) {
    this.life        -= this.decay;
    this.angle       += this.orbitSpeed * (1 + audioData.midEnergy * 1.2);
    this.dist        += this.radialSpeed * (1 + audioData.bassEnergy * 1.5);
    this.pulsePhase  += this.pulseFreq * dt;
    if (this.life <= 0 || this.dist > Math.max(cx, cy) * 1.8) {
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
    const alpha = this.life * pulse * (0.15 + audioData.energy * 0.35);
    const { r, g, b } = this.color;
    const grad = ctx.createLinearGradient(ox, oy, px, py);
    grad.addColorStop(0,   `rgba(${r},${g},${b},${alpha * 0.6})`);
    grad.addColorStop(0.6, `rgba(${r},${g},${b},${alpha * 0.22})`);
    grad.addColorStop(1,   `rgba(${r},${g},${b},0)`);
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(px, py);
    ctx.strokeStyle = grad;
    ctx.lineWidth   = Math.max(0.4, (this.radius * 0.20) * (1 + audioData.trebleEnergy * 0.5));
    ctx.lineCap     = 'round';
    ctx.stroke();
  }

  draw(ctx, audioData, cx, cy) {
    if (this.life <= 0) return;
    const x = cx + Math.cos(this.angle) * this.dist;
    const y = cy + Math.sin(this.angle) * this.dist;
    const pulse  = 0.7 + 0.3 * Math.sin(this.pulsePhase);
    const alpha  = this.life * pulse * (0.45 + audioData.energy * 0.50);
    const r      = this.radius * pulse * (1 + audioData.trebleEnergy * 0.6);
    const { r: cr, g: cg, b: cb } = this.color;
    const outerR = Math.max(2.0, r * 3.0);
    const grad   = ctx.createRadialGradient(x, y, 0, x, y, outerR);
    grad.addColorStop(0,    `rgba(255,255,255,${alpha * 0.95})`);
    grad.addColorStop(0.35, `rgba(${cr},${cg},${cb},${alpha * 0.78})`);
    grad.addColorStop(0.70, `rgba(${cr},${cg},${cb},${alpha * 0.22})`);
    grad.addColorStop(1,    `rgba(${cr},${cg},${cb},0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, outerR, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* ------------------------------------------------------------------ */
/*  RADIAL RAY FILAMENT                                                */
/* ------------------------------------------------------------------ */
class RadialRayFilament {
  constructor(solarR) { this.reset(solarR); }

  reset(solarR) {
    this.angle   = rng(0, Math.PI * 2);
    this.length  = rng(solarR * 1.0, solarR * 3.6);
    this.width   = rng(0.4, 1.8);
    this.speed   = rng(0.0005, 0.003) * (Math.random() < 0.5 ? 1 : -1);
    this.color   = randColor();
    this.opacity = rng(0.10, 0.40);
  }

  update(audioData, dt) {
    this.angle += this.speed * (1 + audioData.midEnergy);
  }

  draw(ctx, audioData, cx, cy, solarR) {
    const alpha = this.opacity * (0.5 + audioData.energy * 0.6);
    const len   = this.length * (1 + audioData.bassEnergy * 0.4 + audioData.trebleEnergy * 0.25);
    const x1 = cx + Math.cos(this.angle) * (solarR * 0.85);
    const y1 = cy + Math.sin(this.angle) * (solarR * 0.85);
    const x2 = cx + Math.cos(this.angle) * len;
    const y2 = cy + Math.sin(this.angle) * len;
    const { r, g, b } = this.color;
    const grad = ctx.createLinearGradient(x1, y1, x2, y2);
    grad.addColorStop(0,   `rgba(${r},${g},${b},${alpha * 0.8})`);
    grad.addColorStop(0.5, `rgba(${r},${g},${b},${alpha * 0.35})`);
    grad.addColorStop(1,   `rgba(${r},${g},${b},0)`);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = grad;
    ctx.lineWidth   = this.width * (1 + audioData.midEnergy * 1.1);
    ctx.lineCap     = 'round';
    ctx.stroke();
  }
}

/* ------------------------------------------------------------------ */
/*  FLOATING PETAL                                                     */
/* ------------------------------------------------------------------ */
class FloatingPetal {
  constructor(solarR) { this.reset(solarR); }

  reset(solarR) {
    this.angle       = rng(0, Math.PI * 2);
    this.dist        = rng(solarR * 1.2, solarR * 2.6);
    this.orbitSpeed  = rng(0.0005, 0.002) * (Math.random() < 0.5 ? 1 : -1);
    this.length      = rng(18, 52);
    this.width       = rng(7, 22);
    this.tilt        = rng(-Math.PI / 4, Math.PI / 4);
    this.color       = randColor();
    this.opacity     = rng(0.10, 0.28);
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
    const halfW = (this.width  * (1 + audioData.midEnergy  * 0.2)) / 2;
    const grad  = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(1, halfL * 1.2));
    grad.addColorStop(0,   `rgba(${r},${g},${b},${alpha * 1.1})`);
    grad.addColorStop(0.5, `rgba(${r},${g},${b},${alpha * 0.5})`);
    grad.addColorStop(1,   `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -halfL);
    ctx.bezierCurveTo( halfW * 1.4, -halfL * 0.3,  halfW * 1.1, halfL * 0.6, 0, halfL);
    ctx.bezierCurveTo(-halfW * 1.1,  halfL * 0.6, -halfW * 1.4, -halfL * 0.3, 0, -halfL);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

/* ------------------------------------------------------------------ */
/*  SINGLE NEBULA BLACK HOLE NODE                                      */
/* ------------------------------------------------------------------ */
class NebulaBlackHole {
  /**
   * @param {number} cx      initial x
   * @param {number} cy      initial y
   * @param {number} radius  orb radius
   * @param {object} orbit   { aScale, bScale, speed, phase, tilt }
   */
  constructor(cx, cy, radius, orbit) {
    this.x      = cx;
    this.y      = cy;
    this.radius = radius;
    this.orbit  = orbit;

    // Richer particle/ray/petal counts than MultiBlackHole — pure nebula feel
    const N_particles = 200;
    const N_rays      = 130;
    const N_petals    = 18;

    this.particles = Array.from({ length: N_particles }, () => new BokehParticle(cx, cy, radius));
    this.rays      = Array.from({ length: N_rays      }, () => new RadialRayFilament(radius));
    this.petals    = Array.from({ length: N_petals    }, () => new FloatingPetal(radius));
  }

  /* ---------- Three-body-inspired slow orbital motion ------------ */
  updatePosition(time, cx, cy, minDim, audioData) {
    const { aScale, bScale, speed, phase, tilt } = this.orbit;
    const angle  = speed * time + phase;
    const orbitA = minDim * aScale;
    const orbitB = minDim * bScale;
    const rawX   = orbitA * Math.cos(angle);
    const rawY   = orbitB * Math.sin(angle * 1.0);  // pure ellipse
    const cosT   = Math.cos(tilt);
    const sinT   = Math.sin(tilt);
    this.x = cx + rawX * cosT - rawY * sinT;
    this.y = cy + rawX * sinT + rawY * cosT;
  }

  /* ---------- Soft repulsion to prevent complete overlap ---------- */
  applyRepulsion(others, idx) {
    for (let i = 0; i < others.length; i++) {
      if (i === idx) continue;
      const o   = others[i];
      const dx  = o.x - this.x;
      const dy  = o.y - this.y;
      const d   = Math.sqrt(dx * dx + dy * dy) || 1e-4;
      const min = (this.radius + o.radius) * 2.0;
      if (d < min) {
        const push = ((min - d) / min) * 0.6;
        this.x -= (dx / d) * push;
        this.y -= (dy / d) * push;
      }
    }
  }

  update(audioData, dt) {
    for (const p of this.particles) p.update(audioData, this.x, this.y, this.radius, dt);
    for (const r of this.rays)      r.update(audioData, dt);
    for (const p of this.petals)    p.update(audioData, dt);
  }

  /* ---------- Draw particle fields (additive) -------------------- */
  drawEmitters(ctx, audioData) {
    ctx.globalCompositeOperation = 'lighter';
    for (const r of this.rays)   r.draw(ctx, audioData, this.x, this.y, this.radius);
    for (const p of this.particles) p.drawConnector(ctx, audioData, this.x, this.y, this.radius);
    for (const p of this.petals) p.draw(ctx, audioData, this.x, this.y);
    for (const p of this.particles) p.draw(ctx, audioData, this.x, this.y);
  }

  /**
   * Draw the PITCH-BLACK obsidian orb.
   * - Zero cartoon highlights / rim strokes / specular dots
   * - Soft outer corona halo (additive)
   * - Completely BLACK filled circle
   * - Interior: blurry reflections of ALL surrounding particles from ALL holes
   * - No Fresnel rim highlight (that's what made the old one look cartoon)
   */
  drawOrb(ctx, audioData, allHoles) {
    const cx  = this.x;
    const cy  = this.y;
    const R   = this.radius * (1 + audioData.bassEnergy * 0.10);
    const { energy, level } = audioData;

    /* 1. Soft diffuse corona halo — additive, very subtle */
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(cx, cy, R * 0.4, cx, cy, R * 2.6);
    halo.addColorStop(0,   `rgba(255,190, 80,${0.13 + energy * 0.13})`);
    halo.addColorStop(0.35,`rgba(240,120, 30,${0.06 + energy * 0.09})`);
    halo.addColorStop(0.7, `rgba( 60, 20,  8,${0.03})`);
    halo.addColorStop(1,   'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 2.6, 0, Math.PI * 2);
    ctx.fill();

    /* 2. Absolute pitch-black orb core — no stroke, no border, no highlight */
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();

    /* 3. Clip to orb interior and paint blurry reflections from all particle sources */
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.97, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';

    const dimming = 0.40 + level * 0.55;

    for (const hole of allHoles) {
      /* A. Particle reflections */
      for (const p of hole.particles) {
        if (p.life <= 0) continue;
        const px = hole.x + Math.cos(p.angle) * p.dist;
        const py = hole.y + Math.sin(p.angle) * p.dist;
        const dx = px - cx;
        const dy = py - cy;
        const D  = Math.sqrt(dx * dx + dy * dy) || 1e-4;
        if (D > R * 0.15) {
          const refRatio  = Math.pow(R / D, 0.80);
          const refDist   = R * refRatio * 0.86;
          const refX      = cx + (dx / D) * refDist;
          const refY      = cy + (dy / D) * refDist;
          const pulse     = 0.7 + 0.3 * Math.sin(p.pulsePhase);
          const refAlpha  = p.life * pulse * dimming * 0.38 * Math.min(1, R / D);
          const refBlurR  = Math.max(1.5, p.radius * refRatio * 2.6);
          const { r: cr, g: cg, b: cb } = p.color;
          const rg = ctx.createRadialGradient(refX, refY, 0, refX, refY, refBlurR);
          rg.addColorStop(0,    `rgba(255,255,255,${refAlpha * 0.92})`);
          rg.addColorStop(0.38, `rgba(${cr},${cg},${cb},${refAlpha * 0.62})`);
          rg.addColorStop(1,    `rgba(${cr},${cg},${cb},0)`);
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(refX, refY, refBlurR, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      /* B. Petal reflections */
      for (const petal of hole.petals) {
        const px = hole.x + Math.cos(petal.angle) * petal.dist;
        const py = hole.y + Math.sin(petal.angle) * petal.dist;
        const dx = px - cx;
        const dy = py - cy;
        const D  = Math.sqrt(dx * dx + dy * dy) || 1e-4;
        if (D > R * 0.15) {
          const refRatio  = Math.pow(R / D, 0.80);
          const refDist   = R * refRatio * 0.80;
          const refX      = cx + (dx / D) * refDist;
          const refY      = cy + (dy / D) * refDist;
          const refAlpha  = petal.opacity * dimming * 0.30 * Math.min(1, R / D);
          const { r: cr, g: cg, b: cb } = petal.color;
          const refBlurR  = Math.max(2, (petal.length * 0.18) * refRatio);
          const rg = ctx.createRadialGradient(refX, refY, 0, refX, refY, refBlurR);
          rg.addColorStop(0, `rgba(${cr},${cg},${cb},${refAlpha * 0.8})`);
          rg.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(refX, refY, refBlurR, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      /* C. Ray filament reflections */
      for (const ray of hole.rays) {
        const rStart = hole.radius * 0.85;
        const rEnd   = hole.radius * 0.85 + ray.length;
        const midX   = hole.x + Math.cos(ray.angle) * ((rStart + rEnd) / 2);
        const midY   = hole.y + Math.sin(ray.angle) * ((rStart + rEnd) / 2);
        const dx = midX - cx;
        const dy = midY - cy;
        const D  = Math.sqrt(dx * dx + dy * dy) || 1e-4;
        if (D > R * 0.15) {
          const refRatio = Math.pow(R / D, 0.80);
          const mapPt = (wx, wy) => {
            const ddx = wx - cx;
            const ddy = wy - cy;
            const dd  = Math.sqrt(ddx * ddx + ddy * ddy) || 1e-4;
            const r2  = R * Math.pow(R / dd, 0.80) * 0.86;
            return { x: cx + (ddx / dd) * r2, y: cy + (ddy / dd) * r2 };
          };
          const p1 = mapPt(hole.x + Math.cos(ray.angle) * rStart, hole.y + Math.sin(ray.angle) * rStart);
          const p2 = mapPt(hole.x + Math.cos(ray.angle) * rEnd,   hole.y + Math.sin(ray.angle) * rEnd);
          const refAlpha = ray.opacity * dimming * 0.28 * Math.min(1, refRatio);
          const { r: cr, g: cg, b: cb } = ray.color;
          const rg = ctx.createLinearGradient(p1.x, p1.y, p2.x, p2.y);
          rg.addColorStop(0,   `rgba(${cr},${cg},${cb},0)`);
          rg.addColorStop(0.5, `rgba(${cr},${cg},${cb},${refAlpha})`);
          rg.addColorStop(1,   `rgba(${cr},${cg},${cb},0)`);
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.strokeStyle = rg;
          ctx.lineWidth   = Math.max(0.5, ray.width * refRatio * 1.5);
          ctx.stroke();
        }
      }

      /* D. Reflect other orbs as lensed dark spheres — NO highlights on the reflection itself */
      if (hole !== this) {
        const dx = hole.x - cx;
        const dy = hole.y - cy;
        const D  = Math.sqrt(dx * dx + dy * dy) || 1e-4;
        if (D > R * 0.25) {
          const refRatio  = Math.pow(R / D, 0.70);
          const refDist   = R * refRatio * 0.78;
          const refX      = cx + (dx / D) * refDist;
          const refY      = cy + (dy / D) * refDist;
          const otherR    = hole.radius * refRatio * 0.60;

          // Lensed dark blob
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = '#000000';
          ctx.beginPath();
          ctx.arc(refX, refY, otherR, 0, Math.PI * 2);
          ctx.fill();

          // Tiny warm photon ring at the rim facing the other hole
          ctx.globalCompositeOperation = 'lighter';
          const refCorona = ctx.createRadialGradient(refX, refY, otherR * 0.5, refX, refY, otherR * 2.4);
          refCorona.addColorStop(0,   `rgba(255,200, 90,${0.18 * refRatio * dimming})`);
          refCorona.addColorStop(0.5, `rgba(240,120, 30,${0.08 * refRatio * dimming})`);
          refCorona.addColorStop(1,   'rgba(0,0,0,0)');
          ctx.fillStyle = refCorona;
          ctx.beginPath();
          ctx.arc(refX, refY, otherR * 2.4, 0, Math.PI * 2);
          ctx.fill();

          // Photon arc brightening on side facing other hole
          const angleToOther = Math.atan2(dy, dx);
          const arcX   = cx + Math.cos(angleToOther) * (R * 0.92);
          const arcY   = cy + Math.sin(angleToOther) * (R * 0.92);
          const arcAlpha = Math.min(0.45, (120 / D) * (0.25 + energy * 0.35));
          const arcG   = ctx.createRadialGradient(arcX, arcY, 0, arcX, arcY, R * 0.30);
          arcG.addColorStop(0,   `rgba(255,240,190,${arcAlpha})`);
          arcG.addColorStop(0.5, `rgba(255,150, 40,${arcAlpha * 0.4})`);
          arcG.addColorStop(1,   'rgba(0,0,0,0)');
          ctx.fillStyle = arcG;
          ctx.beginPath();
          ctx.arc(arcX, arcY, R * 0.30, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
  }
}

/* ------------------------------------------------------------------ */
/*  MAIN VISUALIZER                                                    */
/* ------------------------------------------------------------------ */
export class MultiNebulaGlowVisualizer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx    = canvas.getContext('2d', { alpha: false });
    this.W  = 1;
    this.H  = 1;
    this.DPR = 1;
    this.cx = 0;
    this.cy = 0;
    this.time = 0;
    this.holes = [];

    this.handleResize();
    window.addEventListener('resize', () => this.handleResize());
  }

  handleResize() {
    this.DPR = Math.min(window.devicePixelRatio || 1, 2);
    this.W   = window.innerWidth;
    this.H   = window.innerHeight;
    this.canvas.width  = Math.round(this.W * this.DPR);
    this.canvas.height = Math.round(this.H * this.DPR);
    this.canvas.style.width  = `${this.W}px`;
    this.canvas.style.height = `${this.H}px`;
    this.ctx.setTransform(this.DPR, 0, 0, this.DPR, 0, 0);
    this.cx = this.W / 2;
    this.cy = this.H / 2;
    this.initHoles();
  }

  initHoles() {
    const baseR = Math.min(this.W, this.H) * 0.095;

    /*
     * Three-body-inspired orbits:
     *  - Very slow angular speeds (3x–5x slower than MultiBlackHole)
     *  - Different ellipse axes, tilts, and phase offsets
     *  - Slightly incommensurable periods → slow drifting chaos
     */
    this.holes = [
      new NebulaBlackHole(this.cx, this.cy, baseR * 1.30, {
        aScale: 0.155, bScale: 0.095, speed:  0.055, phase: 0.00,  tilt:  0.28,
      }),
      new NebulaBlackHole(this.cx, this.cy, baseR * 0.90, {
        aScale: 0.265, bScale: 0.165, speed:  0.037, phase: 2.09,  tilt: -0.52,
      }),
      new NebulaBlackHole(this.cx, this.cy, baseR * 0.72, {
        aScale: 0.340, bScale: 0.210, speed: -0.023, phase: 4.18,  tilt:  0.80,
      }),
    ];
  }

  computeAudioEnergies(audioEngine) {
    if (!audioEngine) {
      return { energy: 0.10, bassEnergy: 0.10, midEnergy: 0.10, trebleEnergy: 0.10, level: 0.10 };
    }
    const spectrum = audioEngine.getSpectrum ? audioEngine.getSpectrum() : null;
    const waveform = audioEngine.getWaveform ? audioEngine.getWaveform() : null;
    if (!spectrum || !spectrum.length) {
      return { energy: 0.10, bassEnergy: 0.10, midEnergy: 0.10, trebleEnergy: 0.10, level: 0.10 };
    }
    const len     = spectrum.length;
    const bassEnd = Math.floor(len * 0.12);
    let sumBass   = 0;
    for (let i = 0; i < bassEnd; i++) sumBass += spectrum[i];
    const bassEnergy = Math.min(1, (sumBass / (bassEnd || 1)) * 2.0);

    const midEnd = Math.floor(len * 0.50);
    let sumMid   = 0;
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
    return { energy, bassEnergy, midEnergy, trebleEnergy, level: clamp(rms * 2.2, 0, 1) };
  }

  drawBackground(audioData) {
    const ctx = this.ctx;
    ctx.globalCompositeOperation = 'source-over';

    /* Deep atmospheric space — warm dark */
    ctx.fillStyle = '#06050A';
    ctx.fillRect(0, 0, this.W, this.H);

    const bgGrad = ctx.createRadialGradient(this.cx, this.cy, 0, this.cx, this.cy, Math.max(this.W, this.H) * 0.80);
    bgGrad.addColorStop(0,   'rgba(28, 18, 14, 0.55)');
    bgGrad.addColorStop(0.4, 'rgba(16, 11,  9, 0.40)');
    bgGrad.addColorStop(0.8, 'rgba( 8,  5,  5, 0.85)');
    bgGrad.addColorStop(1,   'rgba( 3,  2,  4, 1.00)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.W, this.H);

    /* Faint warm ambient bloom at each hole's position */
    ctx.globalCompositeOperation = 'lighter';
    for (const hole of this.holes) {
      const g = ctx.createRadialGradient(hole.x, hole.y, 0, hole.x, hole.y, hole.radius * 5.5);
      g.addColorStop(0,   `rgba(28,16, 8,${0.12 + audioData.energy * 0.10})`);
      g.addColorStop(0.6, `rgba(10, 5, 3,${0.05})`);
      g.addColorStop(1,   'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(hole.x, hole.y, hole.radius * 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  /* Thin curved gravitational tidal filaments between holes */
  drawTidalConnectors(ctx, audioData) {
    ctx.globalCompositeOperation = 'lighter';
    const hs = this.holes;
    for (let i = 0; i < hs.length; i++) {
      for (let j = i + 1; j < hs.length; j++) {
        const a = hs[i];
        const b = hs[j];
        const dx   = b.x - a.x;
        const dy   = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const alpha = (0.10 + audioData.energy * 0.15) * Math.min(1, 280 / dist);
        const grad  = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
        grad.addColorStop(0,   `rgba(255,210,100,${alpha})`);
        grad.addColorStop(0.5, `rgba(255,140, 40,${alpha * 0.35})`);
        grad.addColorStop(1,   `rgba(255,210,100,${alpha})`);
        const midX  = (a.x + b.x) / 2;
        const midY  = (a.y + b.y) / 2;
        const perpX = -(dy / dist);
        const perpY =  (dx / dist);
        const wave  = Math.sin(this.time * 1.8 + i * 2.3 + j) * (5 + audioData.midEnergy * 14);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(midX + perpX * wave, midY + perpY * wave, b.x, b.y);
        ctx.strokeStyle = grad;
        ctx.lineWidth   = Math.max(0.4, (1.4 + audioData.bassEnergy * 2.0) * Math.min(1, 250 / dist));
        ctx.lineCap     = 'round';
        ctx.stroke();
      }
    }
  }

  render(audioEngine, moodState, themeController, dt = 0.016) {
    this.time += dt;
    const audioData = this.computeAudioEnergies(audioEngine);
    const ctx       = this.ctx;
    const minDim    = Math.min(this.W, this.H);

    /* 1. Deep space background */
    this.drawBackground(audioData);

    /* 2. Update orbital positions — slow three-body dance */
    for (let i = 0; i < this.holes.length; i++) {
      this.holes[i].updatePosition(this.time, this.cx, this.cy, minDim, audioData);
    }

    /* 3. Soft mutual repulsion — keep orbs from eating each other */
    for (let i = 0; i < this.holes.length; i++) {
      this.holes[i].applyRepulsion(this.holes, i);
    }

    /* 4. Update all particle emitters */
    for (const hole of this.holes) hole.update(audioData, dt);

    /* 5. Tidal connector filaments */
    this.drawTidalConnectors(ctx, audioData);

    /* 6. Particle fields — rays, connectors, petals, bokeh */
    ctx.globalCompositeOperation = 'lighter';
    for (const hole of this.holes) hole.drawEmitters(ctx, audioData);

    /* 7. Pitch-black obsidian orbs with interior reflections */
    for (const hole of this.holes) hole.drawOrb(ctx, audioData, this.holes);
  }
}
