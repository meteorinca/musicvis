/**
 * MultiBlackHoleVisualizer.js
 * Multi-Black-Hole edition. Three luminous obsidian glass spheres orbit in a 
 * smooth, pseudo-gravitational dance with real-time gravitational lensing,
 * mutual spherical reflections, radial filaments, and glowing particle fields.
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
/*  BOKEH PARTICLE                                                    */
/* ------------------------------------------------------------------ */
class BokehParticle {
    constructor(cx, cy, solarR) {
        this.reset(cx, cy, solarR, true);
    }

    reset(cx, cy, solarR, prewarm = false) {
        this.angle = rng(0, Math.PI * 2);
        this.dist = solarR * rng(1.3, 3.8);
        this.speed = rng(0.003, 0.012) * (Math.random() > 0.5 ? 1 : -1);
        this.radius = rng(1.5, 6.0);
        this.life = prewarm ? rng(0.2, 1.0) : 1.0;
        this.maxLife = rng(3.0, 9.0);
        this.decay = 1 / (this.maxLife * 60);
        this.color = YELLOW_ORANGE_PALETTE[Math.floor(rng(0, YELLOW_ORANGE_PALETTE.length))];
        this.pulsePhase = rng(0, Math.PI * 2);
        this.pulseSpeed = rng(0.02, 0.08);
    }

    update(audioData, cx, cy, solarR, dt) {
        const speedMult = dt * 60;
        this.life -= this.decay * speedMult;
        this.pulsePhase += this.pulseSpeed * speedMult;

        this.angle += this.speed * (1 + audioData.midEnergy * 0.8) * speedMult;
        this.dist += (audioData.bassEnergy * 0.18 - 0.01) * speedMult;

        if (this.dist < solarR * 0.85) this.dist = solarR * 0.85;
        if (this.dist > solarR * 4.8) this.dist = solarR * 4.8;

        if (this.life <= 0) {
            this.reset(cx, cy, solarR, false);
        }
    }

    draw(ctx, audioData, cx, cy) {
        if (this.life <= 0) return;
        const x = cx + Math.cos(this.angle) * this.dist;
        const y = cy + Math.sin(this.angle) * this.dist;
        const pulse = 0.7 + 0.3 * Math.sin(this.pulsePhase);
        const alpha = this.life * pulse * (0.5 + audioData.energy * 0.5);
        const r = this.radius * pulse * (1 + audioData.trebleEnergy * 0.5);

        const outerR = Math.max(2.0, r * 3.5);
        const grad = ctx.createRadialGradient(x, y, 0, x, y, outerR);
        grad.addColorStop(0, `rgba(255, 255, 255, ${alpha * 0.95})`);
        grad.addColorStop(0.35, `rgba(${this.color.r}, ${this.color.g}, ${this.color.b}, ${alpha * 0.75})`);
        grad.addColorStop(0.70, `rgba(${this.color.r}, ${this.color.g}, ${this.color.b}, ${alpha * 0.25})`);
        grad.addColorStop(1, `rgba(${this.color.r}, ${this.color.g}, ${this.color.b}, 0)`);

        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, outerR, 0, Math.PI * 2);
        ctx.fill();
    }

    drawConnector(ctx, audioData, cx, cy, solarR) {
        if (this.life <= 0) return;
        const x = cx + Math.cos(this.angle) * this.dist;
        const y = cy + Math.sin(this.angle) * this.dist;
        const ox = cx + Math.cos(this.angle) * (solarR * 0.9);
        const oy = cy + Math.sin(this.angle) * (solarR * 0.9);

        const pulse = 0.7 + 0.3 * Math.sin(this.pulsePhase);
        const alpha = this.life * pulse * (0.15 + audioData.energy * 0.35);

        const grad = ctx.createLinearGradient(ox, oy, x, y);
        grad.addColorStop(0, `rgba(${this.color.r}, ${this.color.g}, ${this.color.b}, ${alpha * 0.6})`);
        grad.addColorStop(0.7, `rgba(${this.color.r}, ${this.color.g}, ${this.color.b}, ${alpha * 0.2})`);
        grad.addColorStop(1, `rgba(${this.color.r}, ${this.color.g}, ${this.color.b}, 0)`);

        ctx.globalCompositeOperation = 'lighter';
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(x, y);
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(0.4, (this.radius * 0.2) * (1 + audioData.trebleEnergy * 0.5));
        ctx.stroke();
    }
}

/* ------------------------------------------------------------------ */
/*  RADIAL RAY FILAMENT                                               */
/* ------------------------------------------------------------------ */
class RadialRayFilament {
    constructor(solarR) {
        this.reset(solarR);
    }

    reset(solarR) {
        this.angle = rng(0, Math.PI * 2);
        this.length = solarR * rng(1.0, 2.8);
        this.width = rng(0.5, 2.0);
        this.opacity = rng(0.1, 0.35);
        this.speed = rng(0.002, 0.008) * (Math.random() > 0.5 ? 1 : -1);
        this.color = YELLOW_ORANGE_PALETTE[Math.floor(rng(0, YELLOW_ORANGE_PALETTE.length))];
    }

    update(audioData, dt) {
        this.angle += this.speed * (1 + audioData.midEnergy * 0.8) * dt * 60;
    }

    draw(ctx, audioData, cx, cy, solarR) {
        const start = solarR * 0.85;
        const end = solarR * 0.85 + this.length * (1 + audioData.bassEnergy * 0.3);
        const dx = Math.cos(this.angle);
        const dy = Math.sin(this.angle);
        const alpha = this.opacity * (0.6 + audioData.energy * 0.4);

        const grad = ctx.createLinearGradient(
            cx + dx * start, cy + dy * start,
            cx + dx * end, cy + dy * end
        );
        grad.addColorStop(0, `rgba(${this.color.r}, ${this.color.g}, ${this.color.b}, ${alpha * 0.8})`);
        grad.addColorStop(0.5, `rgba(${this.color.r}, ${this.color.g}, ${this.color.b}, ${alpha * 0.3})`);
        grad.addColorStop(1, `rgba(${this.color.r}, ${this.color.g}, ${this.color.b}, 0)`);

        ctx.globalCompositeOperation = 'lighter';
        ctx.beginPath();
        ctx.moveTo(cx + dx * start, cy + dy * start);
        ctx.lineTo(cx + dx * end, cy + dy * end);
        ctx.strokeStyle = grad;
        ctx.lineWidth = this.width * (1 + audioData.midEnergy * 0.8);
        ctx.lineCap = 'round';
        ctx.stroke();
    }
}

/* ------------------------------------------------------------------ */
/*  FLOATING PETAL                                                    */
/* ------------------------------------------------------------------ */
class FloatingPetal {
    constructor(solarR) {
        this.reset(solarR);
    }

    reset(solarR) {
        this.angle = rng(0, Math.PI * 2);
        this.dist = solarR * rng(1.3, 2.6);
        this.size = rng(4, 10);
        this.opacity = rng(0.15, 0.4);
        this.speed = rng(0.002, 0.006) * (Math.random() > 0.5 ? 1 : -1);
        this.rotation = rng(0, Math.PI * 2);
        this.rotationSpeed = rng(-0.03, 0.03);
        this.color = YELLOW_ORANGE_PALETTE[Math.floor(rng(0, YELLOW_ORANGE_PALETTE.length))];
    }

    update(audioData, dt) {
        this.angle += this.speed * (1 + audioData.midEnergy * 0.5) * dt * 60;
        this.rotation += this.rotationSpeed * dt * 60;
    }

    draw(ctx, audioData, cx, cy) {
        const x = cx + Math.cos(this.angle) * this.dist;
        const y = cy + Math.sin(this.angle) * this.dist;
        const alpha = this.opacity * (0.6 + audioData.energy * 0.4);
        const { r, g, b } = this.color;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(this.rotation);
        ctx.globalCompositeOperation = 'lighter';

        const halfL = (this.size * 2.5 * (1 + audioData.bassEnergy * 0.2)) / 2;
        const halfW = (this.size * 1.0 * (1 + audioData.midEnergy * 0.2)) / 2;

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

/* ------------------------------------------------------------------ */
/*  BLACK HOLE CLASS                                                  */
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

    // Move along smooth, graceful elliptical orbit relative to screen center (cx, cy)
    updatePosition(time, cx, cy, minDim, audioData) {
        const p = this.orbitParams;

        // Smooth orbital motion speed (rad/s)
        const currentSpeed = p.speed * (1 + audioData.energy * 0.2);
        const angle = currentSpeed * time + p.phase;

        const orbitA = minDim * p.aScale;
        const orbitB = minDim * p.bScale;

        const rawX = orbitA * Math.cos(angle);
        const rawY = orbitB * Math.sin(angle);

        const cosT = Math.cos(p.tilt);
        const sinT = Math.sin(p.tilt);

        this.x = cx + (rawX * cosT - rawY * sinT);
        this.y = cy + (rawX * sinT + rawY * cosT);
    }

    // Soft repulsion to prevent complete overlap
    applyMutualRepulsion(allBlackHoles, index) {
        for (let i = 0; i < allBlackHoles.length; i++) {
            if (i === index) continue;
            const other = allBlackHoles[i];
            const dx = other.x - this.x;
            const dy = other.y - this.y;
            const dist = Math.sqrt(dx * dx + dy * dy) || 1e-4;
            const minDist = (this.radius + other.radius) * 1.8;

            if (dist < minDist) {
                const force = ((minDist - dist) / minDist) * 0.8;
                const fx = (dx / dist) * force;
                const fy = (dy / dist) * force;
                this.x -= fx;
                this.y -= fy;
            }
        }
    }

    update(audioData, dt) {
        for (const p of this.particles) p.update(audioData, this.x, this.y, this.radius, dt);
        for (const r of this.rays) r.update(audioData, dt);
        for (const p of this.petals) p.update(audioData, dt);
    }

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

    // Draw the obsidian orb with physical Fresnel glow & accurate gravitational lensing reflections
    drawOrb(ctx, audioData, allBlackHoles) {
        const cx = this.x;
        const cy = this.y;
        const R = this.radius * (1 + audioData.bassEnergy * 0.12);
        const { energy, level } = audioData;

        // 1. Outer Radiant Corona
        ctx.globalCompositeOperation = 'lighter';
        const halo = ctx.createRadialGradient(cx, cy, R * 0.5, cx, cy, R * 2.5);
        halo.addColorStop(0, `rgba(255, 190, 90, ${0.18 + energy * 0.18})`);
        halo.addColorStop(0.4, `rgba(240, 130, 40, ${0.09 + energy * 0.12})`);
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, R * 2.5, 0, Math.PI * 2);
        ctx.fill();

        // 2. Pure Pitch Dark Black Hole Core
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.fill();

        // 3. ACCURATE SPHERICAL LENSING & SURFACING REFLECTIONS INSIDE THE OBSIDIAN SPHERE
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, R * 0.97, 0, Math.PI * 2);
        ctx.clip();

        const reflectionDimming = 0.5 + level * 0.5;

        // A. Reflect ALL Particles from ALL Black Holes onto this Orb's curved surface
        ctx.globalCompositeOperation = 'lighter';
        for (const bh of allBlackHoles) {
            for (const p of bh.particles) {
                if (p.life <= 0) continue;

                // Particle's global position
                const px = bh.x + Math.cos(p.angle) * p.dist;
                const py = bh.y + Math.sin(p.angle) * p.dist;

                const dx = px - cx;
                const dy = py - cy;
                const D = Math.sqrt(dx * dx + dy * dy) || 1e-4;

                if (D > R * 0.2) {
                    // Spherical mapping formula
                    const refDist = R * Math.pow(R / D, 0.65) * 0.85;
                    const refX = cx + (dx / D) * refDist;
                    const refY = cy + (dy / D) * refDist;

                    const pulse = 0.7 + 0.3 * Math.sin(p.pulsePhase);
                    const refAlpha = p.life * pulse * reflectionDimming * 0.40 * Math.min(1, R / D);
                    const refBlurR = Math.max(1.5, p.radius * (R / D) * 2.5);
                    const { r: cr, g: cg, b: cb } = p.color;

                    const refGrad = ctx.createRadialGradient(refX, refY, 0, refX, refY, refBlurR);
                    refGrad.addColorStop(0, `rgba(255, 255, 255, ${refAlpha * 0.95})`);
                    refGrad.addColorStop(0.35, `rgba(${cr}, ${cg}, ${cb}, ${refAlpha * 0.65})`);
                    refGrad.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);

                    ctx.fillStyle = refGrad;
                    ctx.beginPath();
                    ctx.arc(refX, refY, refBlurR, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            // B. Reflect Petals from ALL Black Holes
            for (const petal of bh.petals) {
                const px = bh.x + Math.cos(petal.angle) * petal.dist;
                const py = bh.y + Math.sin(petal.angle) * petal.dist;
                const dx = px - cx;
                const dy = py - cy;
                const D = Math.sqrt(dx * dx + dy * dy) || 1e-4;

                if (D > R * 0.2) {
                    const refDist = R * Math.pow(R / D, 0.65) * 0.80;
                    const refX = cx + (dx / D) * refDist;
                    const refY = cy + (dy / D) * refDist;

                    const refAlpha = petal.opacity * reflectionDimming * 0.35 * Math.min(1, R / D);
                    const { r: cr, g: cg, b: cb } = petal.color;
                    const refBlurR = Math.max(2.0, (petal.size * 0.25) * (R / D));

                    const refGrad = ctx.createRadialGradient(refX, refY, 0, refX, refY, refBlurR);
                    refGrad.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, ${refAlpha * 0.8})`);
                    refGrad.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);

                    ctx.fillStyle = refGrad;
                    ctx.beginPath();
                    ctx.arc(refX, refY, refBlurR, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            // C. Reflect Rays from ALL Black Holes
            for (const r of bh.rays) {
                const rStart = bh.radius * 0.85;
                const rEnd = bh.radius * 0.85 + r.length;
                const rx1 = bh.x + Math.cos(r.angle) * rStart;
                const ry1 = bh.y + Math.sin(r.angle) * rStart;
                const rx2 = bh.x + Math.cos(r.angle) * rEnd;
                const ry2 = bh.y + Math.sin(r.angle) * rEnd;

                // Midpoint distance
                const rmidX = (rx1 + rx2) / 2;
                const rmidY = (ry1 + ry2) / 2;
                const dx = rmidX - cx;
                const dy = rmidY - cy;
                const D = Math.sqrt(dx * dx + dy * dy) || 1e-4;

                if (D > R * 0.2) {
                    const refRatio = R / D;
                    const mx1 = cx + ((rx1 - cx) / Math.sqrt((rx1-cx)**2 + (ry1-cy)**2 || 1)) * (R * Math.pow(refRatio, 0.65) * 0.85);
                    const my1 = cy + ((ry1 - cy) / Math.sqrt((rx1-cx)**2 + (ry1-cy)**2 || 1)) * (R * Math.pow(refRatio, 0.65) * 0.85);
                    const mx2 = cx + ((rx2 - cx) / Math.sqrt((rx2-cx)**2 + (ry2-cy)**2 || 1)) * (R * Math.pow(refRatio, 0.65) * 0.85);
                    const my2 = cy + ((ry2 - cy) / Math.sqrt((rx2-cx)**2 + (ry2-cy)**2 || 1)) * (R * Math.pow(refRatio, 0.65) * 0.85);

                    const refAlpha = r.opacity * reflectionDimming * 0.30 * Math.min(1, refRatio);
                    const { r: cr, g: cg, b: cb } = r.color;

                    const rGrad = ctx.createLinearGradient(mx1, my1, mx2, my2);
                    rGrad.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, 0)`);
                    rGrad.addColorStop(0.5, `rgba(${cr}, ${cg}, ${cb}, ${refAlpha})`);
                    rGrad.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);

                    ctx.beginPath();
                    ctx.moveTo(mx1, my1);
                    ctx.lineTo(mx2, my2);
                    ctx.strokeStyle = rGrad;
                    ctx.lineWidth = Math.max(0.5, r.width * refRatio * 1.5);
                    ctx.stroke();
                }
            }
        }

        // D. ACCURATELY REFLECT OTHER BLACK HOLE ORBS AS LENSED SPHERES & PHOTON RINGS
        for (const other of allBlackHoles) {
            if (other === this) continue;

            const dx = other.x - cx;
            const dy = other.y - cy;
            const D = Math.sqrt(dx * dx + dy * dy) || 1e-4;

            if (D > R * 0.3) {
                const refRatio = Math.pow(R / D, 0.7);
                const refDist = R * refRatio * 0.78;
                const refX = cx + (dx / D) * refDist;
                const refY = cy + (dy / D) * refDist;
                const otherR = other.radius * refRatio * 0.65;

                // Lensed dark orb reflection
                ctx.globalCompositeOperation = 'source-over';
                ctx.fillStyle = '#000000';
                ctx.beginPath();
                ctx.arc(refX, refY, otherR, 0, Math.PI * 2);
                ctx.fill();

                // Lensed radiant corona arc reflection facing direction of other BH
                ctx.globalCompositeOperation = 'lighter';
                const refHalo = ctx.createRadialGradient(refX, refY, otherR * 0.4, refX, refY, otherR * 2.8);
                refHalo.addColorStop(0, `rgba(255, 200, 100, ${0.25 * refRatio * reflectionDimming})`);
                refHalo.addColorStop(0.5, `rgba(240, 130, 40, ${0.12 * refRatio * reflectionDimming})`);
                refHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
                ctx.fillStyle = refHalo;
                ctx.beginPath();
                ctx.arc(refX, refY, otherR * 2.8, 0, Math.PI * 2);
                ctx.fill();

                // Bright Gravitational Photon Arc Reflection along the rim edge facing other BH
                const angleToOther = Math.atan2(dy, dx);
                const arcX = cx + Math.cos(angleToOther) * (R * 0.94);
                const arcY = cy + Math.sin(angleToOther) * (R * 0.94);
                const arcAlpha = Math.min(0.6, (150 / D) * (0.3 + energy * 0.4));

                const arcGrad = ctx.createRadialGradient(arcX, arcY, 0, arcX, arcY, R * 0.35);
                arcGrad.addColorStop(0, `rgba(255, 240, 200, ${arcAlpha})`);
                arcGrad.addColorStop(0.5, `rgba(255, 160, 50, ${arcAlpha * 0.5})`);
                arcGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

                ctx.fillStyle = arcGrad;
                ctx.beginPath();
                ctx.arc(arcX, arcY, R * 0.35, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // E. Glass Surface Fresnel Rim Polish Highlight
        ctx.globalCompositeOperation = 'lighter';
        const fresnelGrad = ctx.createRadialGradient(cx, cy, R * 0.85, cx, cy, R * 0.97);
        fresnelGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        fresnelGrad.addColorStop(0.7, 'rgba(255, 220, 160, 0.08)');
        fresnelGrad.addColorStop(1, 'rgba(255, 255, 255, 0.22)');

        ctx.fillStyle = fresnelGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, R * 0.97, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
        ctx.globalCompositeOperation = 'source-over';
    }
}

/* ------------------------------------------------------------------ */
/*  MAIN VISUALIZER                                                   */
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
        const baseR = Math.min(this.W, this.H) * 0.085;

        // Three black holes with different sizes, radii, and smooth orbital parameters (in rad/s)
        this.blackHoles = [
            new BlackHole(this.cx, this.cy, baseR * 1.35, 170, 95, 12, {
                aScale: 0.16, bScale: 0.10, speed: 0.18, phase: 0, tilt: 0.3
            }),
            new BlackHole(this.cx, this.cy, baseR * 0.95, 140, 75, 9, {
                aScale: 0.28, bScale: 0.18, speed: 0.11, phase: 2.09, tilt: -0.4
            }),
            new BlackHole(this.cx, this.cy, baseR * 0.75, 110, 55, 7, {
                aScale: 0.36, bScale: 0.22, speed: -0.07, phase: 4.18, tilt: 0.75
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
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#060508';
        ctx.fillRect(0, 0, this.W, this.H);

        let bgGrad = ctx.createRadialGradient(this.cx, this.cy, 0, this.cx, this.cy, Math.max(this.W, this.H) * 0.75);
        bgGrad.addColorStop(0, 'rgba(35, 25, 18, 0.35)');
        bgGrad.addColorStop(0.4, 'rgba(22, 16, 12, 0.30)');
        bgGrad.addColorStop(0.8, 'rgba(10, 7, 6, 0.80)');
        bgGrad.addColorStop(1, 'rgba(4, 3, 4, 1)');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, this.W, this.H);

        // Soft ambient glow at each black hole center
        ctx.globalCompositeOperation = 'lighter';
        for (const bh of this.blackHoles) {
            const glow = ctx.createRadialGradient(bh.x, bh.y, 0, bh.x, bh.y, bh.radius * 4.5);
            glow.addColorStop(0, `rgba(35, 22, 12, ${0.15 + audioData.energy * 0.1})`);
            glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(bh.x, bh.y, bh.radius * 4.5, 0, Math.PI * 2);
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

                const alpha = (0.15 + audioData.energy * 0.20) * Math.min(1, 350 / dist);
                const grad = ctx.createLinearGradient(bh1.x, bh1.y, bh2.x, bh2.y);
                grad.addColorStop(0, `rgba(255, 210, 110, ${alpha})`);
                grad.addColorStop(0.5, `rgba(255, 150, 50, ${alpha * 0.4})`);
                grad.addColorStop(1, `rgba(255, 210, 110, ${alpha})`);

                const midX = (bh1.x + bh2.x) / 2;
                const midY = (bh1.y + bh2.y) / 2;
                const perpX = -(dy / dist);
                const perpY = (dx / dist);
                const wave = Math.sin(this.time * 2.5 + i * 2 + j) * (6 + audioData.midEnergy * 18);

                ctx.beginPath();
                ctx.moveTo(bh1.x, bh1.y);
                ctx.quadraticCurveTo(midX + perpX * wave, midY + perpY * wave, bh2.x, bh2.y);
                ctx.strokeStyle = grad;
                ctx.lineWidth = Math.max(0.5, (1.8 + audioData.bassEnergy * 2.5) * Math.min(1, 300 / dist));
                ctx.lineCap = 'round';
                ctx.stroke();
            }
        }
    }

    render(audioEngine, moodState, themeController, dt = 0.016) {
        this.time += dt;
        const audioData = this.computeAudioEnergies(audioEngine);
        const ctx = this.ctx;
        const minDim = Math.min(this.W, this.H);

        // 1. Deep Space Background
        this.drawBackground(audioData);

        // 2. Update orbital positions (smooth cosmic dance)
        for (let i = 0; i < this.blackHoles.length; i++) {
            this.blackHoles[i].updatePosition(this.time, this.cx, this.cy, minDim, audioData);
        }

        // 3. Apply soft mutual repulsion
        for (let i = 0; i < this.blackHoles.length; i++) {
            this.blackHoles[i].applyMutualRepulsion(this.blackHoles, i);
        }

        // 4. Update all emitters (particles, rays, petals)
        for (const bh of this.blackHoles) {
            bh.update(audioData, dt);
        }

        // 5. Inter-black-hole cosmic string energy filaments
        this.drawInterConnectors(ctx, audioData);

        // 6. Draw all particle fields & filaments
        for (const bh of this.blackHoles) {
            bh.drawEmitters(ctx, audioData);
        }

        // 7. Draw all obsidian orbs with real-time gravitational lensing & spherical reflections
        for (const bh of this.blackHoles) {
            bh.drawOrb(ctx, audioData, this.blackHoles);
        }
    }
}