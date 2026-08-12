/**
 * NebulaVisualizer4.js
 * Multi-Black-Hole edition. Three luminous glass spheres orbit in a 
 * pseudo-gravitational dance, each with its own particle field, 
 * radial filaments, floating petals, and real-time reflective surface.
 */

const YELLOW_ORANGE_PALETTE = [
    { r: 255, g: 255, b: 240 },
    { r: 255, g: 220, b: 90 },
    { r: 255, g: 180, b: 40 },
    { r: 255, g: 140, b: 20 },
    { r: 255, g: 110, b: 15 },
    { r: 240, g: 195, b: 70 },
    { r: 255, g: 107, b: 157 },
    { r: 240, g: 147, b: 251 }
];

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function rng(lo, hi) { return lo + Math.random() * (hi - lo); }

/* ------------------------------------------------------------------ */
/*  BOKEH PARTICLE  (unchanged logic, accepts parent position)         */
/* ------------------------------------------------------------------ */
class BokehParticle {
    constructor(cx, cy, solarR) {
        this.reset(cx, cy, solarR, true);
    }

    reset(cx, cy, solarR, prewarm = false) {
        const orbitRadius = solarR * rng(1.5, 3.6);
        this.angle = rng(0, Math.PI * 2);
        this.dist = orbitRadius;
        this.speed = rng(0.0002, 0.0009);
        this.radius = rng(1.5, 6.0);
        this.life = prewarm ? rng(0.3, 1.0) : rng(0.4, 1.0);
        this.maxLife = this.life;
        this.decay = rng(0.0008, 0.003);
        this.color = YELLOW_ORANGE_PALETTE[Math.floor(rng(0, YELLOW_ORANGE_PALETTE.length))];
        this.pulsePhase = rng(0, Math.PI * 2);
        this.pulseSpeed = rng(0.002, 0.02);
        this.spawnX = cx;
        this.spawnY = cy;
    }

    update(audioData, cx, cy, solarR, dt) {
        this.pulsePhase += this.pulseSpeed * 0.016;
        this.life -= this.decay * 0.016;

        if (this.life <= 0) {
            this.reset(cx, cy, solarR, false);
            // Immediately respawn near the current parent center
            const respawnRadius = solarR * rng(1.2, 2.0);
            this.dist = respawnRadius;
            this.life = rng(0.6, 1.0);
            this.maxLife = this.life;
        }

        // Spiral drift towards the current parent center (cx, cy)
        const gravPull = 0.0001;
        const dx = cx - (this.spawnX + Math.cos(this.angle) * this.dist);
        const dy = cy - (this.spawnY + Math.sin(this.angle) * this.dist);
        const distToCenter = Math.sqrt(dx * dx + dy * dy) || 1e-4;
        const gravX = (dx / distToCenter) * gravPull;
        const gravY = (dy / distToCenter) * gravPull;

        this.angle += this.speed * 0.016;
        // Slight outward push from audio bass
        this.dist += (audioData.bassEnergy * 0.08 - 0.005) * 0.016;
        if (this.dist < solarR * 0.8) this.dist = solarR * 0.8;
        if (this.dist > solarR * 5.0) this.dist = solarR * 5.0;

        // Store spawn position as the base, but effectively we recompute each frame relative to cx,cy
        // Actually we'll use a simpler approach: just orbit around cx,cy directly.
        // The above is a bit complicated; we simplify by using cx,cy as the anchor.
        this._orbitCx = cx;
        this._orbitCy = cy;
    }

    draw(ctx, audioData, cx, cy) {
        if (this.life <= 0) return;
        const x = cx + Math.cos(this.angle) * this.dist;
        const y = cy + Math.sin(this.angle) * this.dist;
        const alpha = this.life * 0.8;
        const pulse = 0.7 + 0.3 * Math.sin(this.pulsePhase);

        const grad = ctx.createRadialGradient(x, y, 0, x, y, this.radius * 4);
        grad.addColorStop(0, `rgba(255, 255, 255, ${alpha * pulse})`);
        grad.addColorStop(0.4, `rgba(${this.color.r}, ${this.color.g}, ${this.color.b}, ${alpha * 0.7})`);
        grad.addColorStop(1, `rgba(${this.color.r}, ${this.color.g}, ${this.color.b}, 0)`);

        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, this.radius * 4, 0, Math.PI * 2);
        ctx.fill();

        // Core dot
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, this.radius * 0.4, 0, Math.PI * 2);
        ctx.fill();
    }

    drawConnector(ctx, audioData, cx, cy, solarR) {
        if (this.life <= 0) return;
        const x = cx + Math.cos(this.angle) * this.dist;
        const y = cy + Math.sin(this.angle) * this.dist;
        const dx = cx - x;
        const dy = cy - y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const alpha = this.life * 0.2;

        const grad = ctx.createLinearGradient(cx, cy, x, y);
        grad.addColorStop(0, `rgba(${this.color.r}, ${this.color.g}, ${this.color.b}, 0)`);
        grad.addColorStop(0.7, `rgba(${this.color.r}, ${this.color.g}, ${this.color.b}, ${alpha * 0.3})`);
        grad.addColorStop(1, `rgba(${this.color.r}, ${this.color.g}, ${this.color.b}, ${alpha})`);

        ctx.globalCompositeOperation = 'lighter';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(x, y);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1;
        ctx.stroke();
    }
}

/* ------------------------------------------------------------------ */
/*  RADIAL RAY FILAMENT                                                */
/* ------------------------------------------------------------------ */
class RadialRayFilament {
    constructor(solarR) {
        this.reset(solarR);
    }

    reset(solarR) {
        this.angle = rng(0, Math.PI * 2);
        this.length = solarR * rng(0.8, 2.2);
        this.width = rng(0.5, 2.0);
        this.opacity = rng(0.05, 0.25);
        this.speed = rng(0.0002, 0.001) * (Math.random() > 0.5 ? 1 : -1);
        this.color = YELLOW_ORANGE_PALETTE[Math.floor(rng(0, YELLOW_ORANGE_PALETTE.length))];
        this.flickerPhase = rng(0, Math.PI * 2);
        this.flickerSpeed = rng(0.002, 0.02);
    }

    update(audioData, dt) {
        this.angle += this.speed * 0.016;
        this.flickerPhase += this.flickerSpeed * 0.016;
        const flicker = 0.6 + 0.4 * Math.sin(this.flickerPhase);
        this.opacity = clamp(this.opacity, 0.02, 0.35);
    }

    draw(ctx, audioData, cx, cy, solarR) {
        const R = solarR;
        const start = R * 0.3;
        const end = R * (0.8 + this.length * 0.5);
        const dx = Math.cos(this.angle);
        const dy = Math.sin(this.angle);
        const alpha = this.opacity * (0.7 + audioData.energy * 0.3);

        const grad = ctx.createLinearGradient(
            cx + dx * start, cy + dy * start,
            cx + dx * end, cy + dy * end
        );
        grad.addColorStop(0, `rgba(${this.color.r}, ${this.color.g}, ${this.color.b}, 0)`);
        grad.addColorStop(0.5, `rgba(${this.color.r}, ${this.color.g}, ${this.color.b}, ${alpha})`);
        grad.addColorStop(1, `rgba(${this.color.r}, ${this.color.g}, ${this.color.b}, 0)`);

        ctx.globalCompositeOperation = 'lighter';
        ctx.beginPath();
        ctx.moveTo(cx + dx * start, cy + dy * start);
        ctx.lineTo(cx + dx * end, cy + dy * end);
        ctx.strokeStyle = grad;
        ctx.lineWidth = this.width;
        ctx.lineCap = 'round';
        ctx.stroke();
    }
}

/* ------------------------------------------------------------------ */
/*  FLOATING PETAL                                                     */
/* ------------------------------------------------------------------ */
class FloatingPetal {
    constructor(solarR) {
        this.reset(solarR);
    }

    reset(solarR) {
        this.angle = rng(0, Math.PI * 2);
        this.dist = solarR * rng(1.4, 3.0);
        this.size = rng(3, 8);
        this.opacity = rng(0.15, 0.5);
        this.speed = rng(0.0003, 0.001) * (Math.random() > 0.5 ? 1 : -1);
        this.rotation = rng(0, Math.PI * 2);
        this.rotationSpeed = rng(-0.02, 0.02);
        this.color = YELLOW_ORANGE_PALETTE[Math.floor(rng(0, YELLOW_ORANGE_PALETTE.length))];
        this.pulsePhase = rng(0, Math.PI * 2);
        this.pulseSpeed = rng(0.002, 0.02);
    }

    update(audioData, dt) {
        this.angle += this.speed * 0.016;
        this.rotation += this.rotationSpeed * 0.016;
        this.pulsePhase += this.pulseSpeed * 0.016;
        const pulse = 0.6 + 0.4 * Math.sin(this.pulsePhase);
        this.opacity = clamp(this.opacity, 0.1, 0.7);
    }

    draw(ctx, audioData, cx, cy) {
        const x = cx + Math.cos(this.angle) * this.dist;
        const y = cy + Math.sin(this.angle) * this.dist;
        const alpha = this.opacity * (0.5 + audioData.midEnergy * 0.5);
        const pulse = 0.8 + 0.2 * Math.sin(this.pulsePhase);

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(this.rotation);
        ctx.globalCompositeOperation = 'lighter';

        const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, this.size * 2);
        grad.addColorStop(0, `rgba(${this.color.r}, ${this.color.g}, ${this.color.b}, ${alpha * pulse})`);
        grad.addColorStop(1, `rgba(${this.color.r}, ${this.color.g}, ${this.color.b}, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(0, 0, this.size * 1.5, this.size * 0.8, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}

/* ------------------------------------------------------------------ */
/*  BLACK HOLE CLASS (encapsulates one orb + its emitters)             */
/* ------------------------------------------------------------------ */
class BlackHole {
    constructor(cx, cy, radius, maxParticles, maxRays, maxPetals, orbitParams) {
        this.x = cx;
        this.y = cy;
        this.radius = radius;
        this.orbitParams = orbitParams;

        this.particles = [];
        for (let i = 0; i < maxParticles; i++) {
            this.particles.push(new BokehParticle(cx, cy, radius));
        }

        this.rays = [];
        for (let i = 0; i < maxRays; i++) {
            this.rays.push(new RadialRayFilament(radius));
        }

        this.petals = [];
        for (let i = 0; i < maxPetals; i++) {
            this.petals.push(new FloatingPetal(radius));
        }
    }

    resetPools(cx, cy) {
        for (const p of this.particles) p.reset(cx, cy, this.radius, true);
        for (const r of this.rays) r.reset(this.radius);
        for (const p of this.petals) p.reset(this.radius);
    }

    // Move along elliptical orbit relative to (cx, cy)
    updatePosition(time, cx, cy) {
        const p = this.orbitParams;
        this.x = cx + p.a * Math.cos(p.speed * time + p.phase);
        this.y = cy + p.b * Math.sin(p.speed * time + p.phase) * Math.cos(p.tilt);
    }

    // Soft repulsion to avoid ugly overlaps
    applyMutualRepulsion(allBlackHoles, index) {
        for (let i = 0; i < allBlackHoles.length; i++) {
            if (i === index) continue;
            const other = allBlackHoles[i];
            const dx = other.x - this.x;
            const dy = other.y - this.y;
            const dist = Math.sqrt(dx * dx + dy * dy) || 1e-4;
            const minDist = (this.radius + other.radius) * 2.5;

            if (dist < minDist) {
                const force = ((minDist - dist) / minDist) * 1.5;
                const fx = (dx / dist) * force;
                const fy = (dy / dist) * force;
                this.x -= fx;
                this.y -= fy;
            }
        }
    }

    // Update all emitters relative to this black hole's current position
    update(audioData, dt) {
        for (const p of this.particles) p.update(audioData, this.x, this.y, this.radius, dt);
        for (const r of this.rays) r.update(audioData, dt);
        for (const p of this.petals) p.update(audioData, dt);
    }

    // Draw all additive emitters (rays, connectors, petals, particles)
    drawEmitters(ctx, audioData) {
        ctx.globalCompositeOperation = 'lighter';

        for (const r of this.rays) {
            r.draw(ctx, audioData, this.x, this.y, this.radius);
        }

        for (const p of this.particles) {
            p.drawConnector(ctx, audioData, this.x, this.y, this.radius);
        }

        for (const petal of this.petals) {
            petal.draw(ctx, audioData, this.x, this.y);
        }

        for (const p of this.particles) {
            p.draw(ctx, audioData, this.x, this.y);
        }
    }

    // Draw the dark orb with corona and real‑time reflections of the whole scene
    drawOrb(ctx, audioData, allBlackHoles, level) {
        const cx = this.x;
        const cy = this.y;
        const R = this.radius * (1 + audioData.bassEnergy * 0.12);
        const { energy } = audioData;

        // 1. Soft Ambient Outer Corona Halo
        ctx.globalCompositeOperation = 'lighter';
        const halo = ctx.createRadialGradient(cx, cy, R * 0.5, cx, cy, R * 2.4);
        halo.addColorStop(0, `rgba(255, 190, 90, ${0.16 + energy * 0.16})`);
        halo.addColorStop(0.4, `rgba(240, 130, 40, ${0.08 + energy * 0.10})`);
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, R * 2.4, 0, Math.PI * 2);
        ctx.fill();

        // 2. Pure Pitch Dark Black Hole Orb
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.fill();

        // 3. REAL-TIME BLURRY SURFACE REFLECTIONS
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, R * 0.97, 0, Math.PI * 2);
        ctx.clip();
        ctx.globalCompositeOperation = 'lighter';

        const reflectionDimming = 0.45 + level * 0.55;

        // ---- Reflect ALL particles from ALL black holes ----
        for (const bh of allBlackHoles) {
            for (const p of bh.particles) {
                if (p.life <= 0) continue;

                // Compute particle's global position
                const px = bh.x + Math.cos(p.angle) * p.dist;
                const py = bh.y + Math.sin(p.angle) * p.dist;

                const dx = px - cx;
                const dy = py - cy;
                const D = Math.sqrt(dx * dx + dy * dy) || 1e-4;

                if (D > R * 0.3) {
                    const refRatio = Math.pow(R / D, 0.85);
                    const refX = cx + (dx / D) * (R * refRatio * 0.85);
                    const refY = cy + (dy / D) * (R * refRatio * 0.85);

                    const pulse = 0.7 + 0.3 * Math.sin(p.pulsePhase);
                    const refAlpha = p.life * pulse * reflectionDimming * 0.35 * Math.min(1, R / D);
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

            // ---- Reflect petals (only from all BHs, but rays we only reflect from self) ----
            for (const petal of bh.petals) {
                const px = bh.x + Math.cos(petal.angle) * petal.dist;
                const py = bh.y + Math.sin(petal.angle) * petal.dist;
                const dx = px - cx;
                const dy = py - cy;
                const D = Math.sqrt(dx * dx + dy * dy) || 1e-4;

                if (D > R * 0.3) {
                    const refRatio = Math.pow(R / D, 0.85);
                    const refX = cx + (dx / D) * (R * refRatio * 0.80);
                    const refY = cy + (dy / D) * (R * refRatio * 0.80);

                    const refAlpha = petal.opacity * reflectionDimming * 0.30 * Math.min(1, R / D);
                    const { r: cr, g: cg, b: cb } = petal.color;
                    const refBlurR = Math.max(2.0, (petal.size * 0.2) * refRatio);

                    const refGrad = ctx.createRadialGradient(refX, refY, 0, refX, refY, refBlurR);
                    refGrad.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, ${refAlpha * 0.8})`);
                    refGrad.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);

                    ctx.fillStyle = refGrad;
                    ctx.beginPath();
                    ctx.arc(refX, refY, refBlurR, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }

        // ---- Reflect own rays (only the current black hole's rays, to avoid confusion) ----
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
            ctx.lineCap = 'round';
            ctx.stroke();
        }

        // ---- Reflect OTHER black holes as dark spheres with faint coronas ----
        for (const other of allBlackHoles) {
            if (other === this) continue;

            const dx = other.x - cx;
            const dy = other.y - cy;
            const D = Math.sqrt(dx * dx + dy * dy) || 1e-4;

            if (D > R * 0.5) {
                const refRatio = Math.pow(R / D, 0.9);
                const refX = cx + (dx / D) * (R * refRatio * 0.75);
                const refY = cy + (dy / D) * (R * refRatio * 0.75);
                const otherR = other.radius * refRatio * 0.7;

                // Dark orb reflection
                ctx.globalCompositeOperation = 'source-over';
                ctx.fillStyle = '#000000';
                ctx.beginPath();
                ctx.arc(refX, refY, otherR, 0, Math.PI * 2);
                ctx.fill();

                // Faint corona reflection
                ctx.globalCompositeOperation = 'lighter';
                const refHalo = ctx.createRadialGradient(refX, refY, otherR * 0.5, refX, refY, otherR * 2.5);
                refHalo.addColorStop(0, `rgba(255, 170, 70, ${0.12 * refRatio * reflectionDimming})`);
                refHalo.addColorStop(0.5, `rgba(240, 120, 30, ${0.06 * refRatio * reflectionDimming})`);
                refHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
                ctx.fillStyle = refHalo;
                ctx.beginPath();
                ctx.arc(refX, refY, otherR * 2.5, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        ctx.restore();
        ctx.globalCompositeOperation = 'source-over';
    }
}

/* ------------------------------------------------------------------ */
/*  MAIN VISUALIZER  (modified to manage multiple black holes)          */
/* ------------------------------------------------------------------ */
export class MultiBlackHoleVisualizer {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d', { alpha: false });
        this.W = 1;
        this.H = 1;
        this.DPR = 1;
        this.cx = 0;
        this.cy = 0;
        this.time = 0;

        this.blackHoles = [];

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

        this.initBlackHoles();
    }

    initBlackHoles() {
        const baseR = Math.min(this.W, this.H) * 0.09;

        // Three black holes with different sizes and orbital parameters
        this.blackHoles = [
            new BlackHole(this.cx, this.cy, baseR * 1.3, 160, 90, 10, {
                a: 45, b: 30, speed: 0.00035, phase: 0, tilt: 0
            }),
            new BlackHole(this.cx, this.cy, baseR * 0.9, 130, 70, 8, {
                a: 130, b: 90, speed: 0.00022, phase: 2.1, tilt: 0.35
            }),
            new BlackHole(this.cx, this.cy, baseR * 0.7, 100, 50, 6, {
                a: 200, b: 140, speed: 0.00016, phase: 4.2, tilt: -0.25
            })
        ];
    }

    computeAudioEnergies(audioEngine) {
        if (!audioEngine) {
            return {
                energy: 0.5, bassEnergy: 0.4, midEnergy: 0.3, trebleEnergy: 0.2,
                level: 0.5, beat: 0
            };
        }
        const spectrum = audioEngine.getSpectrum ? audioEngine.getSpectrum() : null;
        const waveform = audioEngine.getWaveform ? audioEngine.getWaveform() : null;
        if (!spectrum || spectrum.length === 0) {
            return {
                energy: 0.5, bassEnergy: 0.4, midEnergy: 0.3, trebleEnergy: 0.2,
                level: 0.5, beat: 0
            };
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
        const level = clamp(rms * 2.2, 0, 1);
        const beat = bassEnergy > 0.7 ? 1 : 0;

        return { energy, bassEnergy, midEnergy, trebleEnergy, level, beat };
    }

    drawBackground(audioData) {
        const ctx = this.ctx;
        // Deep space background
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#060508';
        ctx.fillRect(0, 0, this.W, this.H);

        // Central radial gradient (still anchors the scene)
        let bgGrad = ctx.createRadialGradient(this.cx, this.cy, 0, this.cx, this.cy, Math.max(this.W, this.H) * 0.75);
        bgGrad.addColorStop(0, 'rgba(35, 25, 18, 0.35)');
        bgGrad.addColorStop(0.4, 'rgba(22, 16, 12, 0.30)');
        bgGrad.addColorStop(0.8, 'rgba(10, 7, 6, 0.80)');
        bgGrad.addColorStop(1, 'rgba(4, 3, 4, 1)');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, this.W, this.H);

        // Subtle glow at each black hole position
        ctx.globalCompositeOperation = 'lighter';
        for (const bh of this.blackHoles) {
            const glow = ctx.createRadialGradient(bh.x, bh.y, 0, bh.x, bh.y, bh.radius * 4);
            glow.addColorStop(0, 'rgba(30, 20, 10, 0.15)');
            glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(bh.x, bh.y, bh.radius * 4, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalCompositeOperation = 'source-over';
    }

    drawInterConnectors(ctx, audioData) {
        ctx.globalCompositeOperation = 'lighter';
        const bhs = this.blackHoles;

        for (let i = 0; i < bhs.length; i++) {
            for (let j = i + 1; j < bhs.length; j++) {
                const bh1 = bhs[i];
                const bh2 = bhs[j];
                const dx = bh2.x - bh1.x;
                const dy = bh2.y - bh1.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < 1) continue;

                const alpha = (0.12 + audioData.energy * 0.15) * Math.min(1, 300 / dist);
                const grad = ctx.createLinearGradient(bh1.x, bh1.y, bh2.x, bh2.y);
                grad.addColorStop(0, `rgba(255, 200, 100, ${alpha})`);
                grad.addColorStop(0.5, `rgba(255, 160, 60, ${alpha * 0.4})`);
                grad.addColorStop(1, `rgba(255, 200, 100, ${alpha})`);

                // Wavy perturbation (cosmic string)
                const midX = (bh1.x + bh2.x) / 2;
                const midY = (bh1.y + bh2.y) / 2;
                const perpX = -(dy / dist);
                const perpY = (dx / dist);
                const wave = Math.sin(this.time * 2 + i * 2 + j) * (5 + audioData.midEnergy * 15);

                ctx.beginPath();
                ctx.moveTo(bh1.x, bh1.y);
                ctx.quadraticCurveTo(midX + perpX * wave, midY + perpY * wave, bh2.x, bh2.y);
                ctx.strokeStyle = grad;
                ctx.lineWidth = Math.max(0.5, (1.5 + audioData.bassEnergy * 2) * Math.min(1, 250 / dist));
                ctx.lineCap = 'round';
                ctx.stroke();
            }
        }
    }

    render(audioEngine, moodState, themeController, dt = 0.016) {
        this.time += dt;
        const audioData = this.computeAudioEnergies(audioEngine);
        const ctx = this.ctx;

        // 1. Atmospheric Space Background
        this.drawBackground(audioData);

        // 2. Update black hole positions (orbital dance)
        for (let i = 0; i < this.blackHoles.length; i++) {
            this.blackHoles[i].updatePosition(this.time, this.cx, this.cy);
        }

        // 3. Soft mutual repulsion to prevent ugly overlap
        for (let i = 0; i < this.blackHoles.length; i++) {
            this.blackHoles[i].applyMutualRepulsion(this.blackHoles, i);
        }

        // 4. Update all emitters
        for (const bh of this.blackHoles) {
            bh.update(audioData, dt);
        }

        // 5. Cosmic filaments connecting black holes
        this.drawInterConnectors(ctx, audioData);

        // 6. Additive Luminescence for all emitters
        for (const bh of this.blackHoles) {
            bh.drawEmitters(ctx, audioData);
        }

        // 7. Draw all black hole orbs with real-time reflections
        for (const bh of this.blackHoles) {
            bh.drawOrb(ctx, audioData, this.blackHoles, audioData.level);
        }
    }
}