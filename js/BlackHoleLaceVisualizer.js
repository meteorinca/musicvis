/**
 * BlackHoleLaceVisualizer.js
 * Hybrid visualizer combining:
 *   - Three luminous obsidian glass spheres from MultiBlackHoleVisualizer
 *     (orbital physics, spring-bounce, glint reflections, halos, bokeh particles)
 *   - Lace-like tentacle filaments from kimiblackholevis
 *     (hair-thin segmented waving tendrils growing from each black hole surface)
 *   - Sparkle cross-flare tips at tentacle ends
 */

const LACE_PALETTE = [
    { r: 255, g: 255, b: 240 },   // warm white
    { r: 255, g: 220, b: 90  },   // golden
    { r: 255, g: 180, b: 40  },   // amber
    { r: 255, g: 140, b: 20  },   // orange
    { r: 255, g: 110, b: 15  },   // deep orange
    { r: 240, g: 195, b: 70  },   // yellow-gold
    { r: 255, g: 107, b: 157 },   // rose
    { r: 240, g: 147, b: 251 }    // violet
];

function lClamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function lRng(lo, hi) { return lo + Math.random() * (hi - lo); }

/* ------------------------------------------------------------------ */
/*  BOKEH PARTICLE — orbiting glowing dot                             */
/* ------------------------------------------------------------------ */
class BokehParticle {
    constructor(cx, cy, solarR) {
        this.reset(cx, cy, solarR, true);
    }

    reset(cx, cy, solarR, prewarm = false) {
        this.angle = lRng(0, Math.PI * 2);
        this.dist = solarR * lRng(1.3, 3.8);
        this.speed = lRng(0.003, 0.012) * (Math.random() > 0.5 ? 1 : -1);
        this.radius = lRng(1.5, 6.0);
        this.life = prewarm ? lRng(0.2, 1.0) : 1.0;
        this.maxLife = lRng(3.0, 9.0);
        this.decay = 1 / (this.maxLife * 60);
        this.color = LACE_PALETTE[Math.floor(lRng(0, LACE_PALETTE.length))];
        this.pulsePhase = lRng(0, Math.PI * 2);
        this.pulseSpeed = lRng(0.02, 0.08);
    }

    update(audioData, cx, cy, solarR, dt) {
        const speedMult = dt * 60;
        this.life -= this.decay * speedMult;
        this.pulsePhase += this.pulseSpeed * speedMult;
        this.angle += this.speed * (1 + audioData.midEnergy * 0.8) * speedMult;
        this.dist += (audioData.bassEnergy * 0.18 - 0.01) * speedMult;
        if (this.dist < solarR * 0.85) this.dist = solarR * 0.85;
        if (this.dist > solarR * 4.8) this.dist = solarR * 4.8;
        if (this.life <= 0) this.reset(cx, cy, solarR, false);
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
/*  FLOATING PETAL — soft orbital leaf shape                          */
/* ------------------------------------------------------------------ */
class FloatingPetal {
    constructor(solarR) {
        this.reset(solarR);
    }

    reset(solarR) {
        this.angle = lRng(0, Math.PI * 2);
        this.dist = solarR * lRng(1.3, 2.6);
        this.size = lRng(4, 10);
        this.opacity = lRng(0.15, 0.4);
        this.speed = lRng(0.002, 0.006) * (Math.random() > 0.5 ? 1 : -1);
        this.rotation = lRng(0, Math.PI * 2);
        this.rotationSpeed = lRng(-0.03, 0.03);
        this.color = LACE_PALETTE[Math.floor(lRng(0, LACE_PALETTE.length))];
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
/*  LACE TENTACLE — segmented hair-thin waving filament               */
/*  Grown from the surface of each black hole, inspired by kimi's     */
/*  iTunes-style tentacle system but tinted with the warm palette.    */
/* ------------------------------------------------------------------ */
class LaceTentacle {
    constructor(solarR) {
        this.solarR = solarR;
        this.angle = lRng(0, Math.PI * 2);
        this.numSegs = 5 + Math.floor(lRng(0, 9));
        this.segLen = lRng(14, 38);
        this.noiseOff = lRng(0, 1000);
        this.speed = lRng(0.6, 2.4);
        this.wiggleFreq = lRng(2, 6);
        this.baseWidth = lRng(0.3, 1.1);
        this.brightness = lRng(0.35, 0.9);
        this.color = LACE_PALETTE[Math.floor(lRng(0, LACE_PALETTE.length))];
        this.hasSparkle = Math.random() < 0.18;
        this.segments = new Array(this.numSegs).fill(null).map(() => ({ x: 0, y: 0 }));
        // Gentle drift so each tentacle slowly rotates around its black hole
        this.angleSpeed = lRng(0.0008, 0.003) * (Math.random() > 0.5 ? 1 : -1);
    }

    update(cx, cy, radius, time, audioData, dt) {
        // Drift angle
        this.angle += this.angleSpeed * (1 + audioData.midEnergy * 0.6) * dt * 60;

        // Base point on sphere surface with slight vertical squash for depth
        const bx = cx + Math.cos(this.angle) * radius;
        const by = cy + Math.sin(this.angle) * radius * 0.88;
        this.segments[0] = { x: bx, y: by };

        let x = bx, y = by;
        let dir = this.angle;

        const lenMult = 1.0 + audioData.bassEnergy * 2.2 + audioData.energy * 0.4;
        const chaos = 0.04 + audioData.trebleEnergy * 0.22;

        for (let i = 1; i < this.numSegs; i++) {
            const t = i / this.numSegs;
            const l = this.segLen * lenMult * (1 - t * 0.18);

            const wave = Math.sin(time * this.speed + i * 0.6 + this.noiseOff)
                * (3 + audioData.midEnergy * 16) * t;
            const jitter = (Math.random() - 0.5) * audioData.trebleEnergy * 5 * t;

            dir += Math.sin(time * 0.65 + this.noiseOff + i * 0.4) * chaos;

            const px = -Math.sin(dir);
            const py = Math.cos(dir);

            x += Math.cos(dir) * l + px * wave + px * jitter;
            y += Math.sin(dir) * l + py * wave + py * jitter;

            this.segments[i] = { x, y };
        }
    }

    draw(ctx, audioData) {
        if (this.segments.length < 2) return;

        const { r, g, b } = this.color;
        const alpha = this.brightness * (0.22 + audioData.energy * 0.48);

        ctx.globalCompositeOperation = 'lighter';
        ctx.beginPath();
        ctx.moveTo(this.segments[0].x, this.segments[0].y);

        for (let i = 1; i < this.segments.length - 1; i++) {
            const xc = (this.segments[i].x + this.segments[i + 1].x) * 0.5;
            const yc = (this.segments[i].y + this.segments[i + 1].y) * 0.5;
            ctx.quadraticCurveTo(this.segments[i].x, this.segments[i].y, xc, yc);
        }
        const last = this.segments[this.segments.length - 1];
        ctx.lineTo(last.x, last.y);

        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
        ctx.lineWidth = this.baseWidth * (0.5 + audioData.bassEnergy * 1.5);
        ctx.lineCap = 'round';
        ctx.stroke();

        // Sparkle cross-flare tip on select tentacles
        if (this.hasSparkle && this.segments.length > 3) {
            const tip = this.segments[this.segments.length - 1];
            const tipAlpha = audioData.trebleEnergy * this.brightness;
            if (tipAlpha > 0.25) {
                const sz = 1.0 + audioData.trebleEnergy * 2.0;
                const grad = ctx.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, sz * 4);
                grad.addColorStop(0, `rgba(255, 255, 255, ${tipAlpha})`);
                grad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${tipAlpha * 0.4})`);
                grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

                ctx.save();
                ctx.translate(tip.x, tip.y);
                ctx.rotate(audioData.energy * Math.PI);
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.ellipse(0, 0, sz * 4, sz * 0.5, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.beginPath();
                ctx.ellipse(0, 0, sz * 0.5, sz * 4, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
        }
    }
}

/* ------------------------------------------------------------------ */
/*  BLACK HOLE CLASS                                                  */
/* ------------------------------------------------------------------ */
class LaceBlackHole {
    constructor(cx, cy, radius, numParticles, numTentacles, numPetals, orbitParams) {
        this.x = cx;
        this.y = cy;
        this.radius = radius;
        this.orbitParams = orbitParams;

        this.particles = [];
        for (let i = 0; i < numParticles; i++) {
            this.particles.push(new BokehParticle(cx, cy, radius));
        }

        this.tentacles = [];
        for (let i = 0; i < numTentacles; i++) {
            this.tentacles.push(new LaceTentacle(radius));
        }

        this.petals = [];
        for (let i = 0; i < numPetals; i++) {
            this.petals.push(new FloatingPetal(radius));
        }

        // Spring-elastic scale for bass-beat bounce
        this.scale           = 1.0;
        this.scaleVel        = 0.0;
        this.targetScale     = 1.0;
        this.springStiffness = 150 + Math.random() * 40;
        this.springDamping   = 11  + Math.random() * 3;
    }

    updatePosition(time, cx, cy, minDim, audioData) {
        const p = this.orbitParams;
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

    applyMutualRepulsion(allBlackHoles, index) {
        const myR = this.radius;
        for (let i = 0; i < allBlackHoles.length; i++) {
            if (i === index) continue;
            const other = allBlackHoles[i];
            const dx = other.x - this.x;
            const dy = other.y - this.y;
            const dist = Math.sqrt(dx * dx + dy * dy) || 1e-4;
            const minDist = (myR + other.radius) * 1.8;
            if (dist < minDist) {
                const force = ((minDist - dist) / minDist) * 0.8;
                this.x -= (dx / dist) * force;
                this.y -= (dy / dist) * force;
            }
        }
    }

    update(audioData, time, dt) {
        // Spring bass bounce
        const bassPulse = audioData.bassEnergy > 0.20
            ? Math.pow((audioData.bassEnergy - 0.20) / 0.80, 1.3) * 0.32
            : 0;
        this.targetScale = 1.0 + bassPulse;

        const springForce  = (this.targetScale - this.scale) * this.springStiffness;
        const dampingForce = -this.scaleVel * this.springDamping;
        this.scaleVel += (springForce + dampingForce) * dt;
        this.scale    += this.scaleVel * dt;

        const currentR = this.radius * this.scale;

        for (const p of this.particles) p.update(audioData, this.x, this.y, currentR, dt);
        for (const t of this.tentacles) t.update(this.x, this.y, currentR, time, audioData, dt);
        for (const p of this.petals)   p.update(audioData, dt);
    }

    drawEmitters(ctx, audioData) {
        const currentR = this.radius * this.scale;

        // Lace tentacles (rendered behind bokeh particles)
        for (const t of this.tentacles) {
            t.draw(ctx, audioData);
        }

        // Particle connectors (thin lines from sphere surface to particle)
        ctx.globalCompositeOperation = 'lighter';
        for (const p of this.particles) {
            p.drawConnector(ctx, audioData, this.x, this.y, currentR);
        }

        // Petals
        for (const petal of this.petals) {
            petal.draw(ctx, audioData, this.x, this.y);
        }

        // Bokeh particle blobs
        for (const p of this.particles) {
            p.draw(ctx, audioData, this.x, this.y);
        }
    }

    drawHalo(ctx, audioData) {
        const cx = this.x, cy = this.y;
        const R = this.radius * this.scale;
        const { energy } = audioData;
        ctx.globalCompositeOperation = 'lighter';
        const halo = ctx.createRadialGradient(cx, cy, R * 0.5, cx, cy, R * 2.5);
        halo.addColorStop(0, `rgba(255, 190, 90, ${0.16 + energy * 0.16})`);
        halo.addColorStop(0.4, `rgba(240, 130, 40, ${0.08 + energy * 0.10})`);
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, R * 2.5, 0, Math.PI * 2);
        ctx.fill();
    }

    drawCore(ctx, audioData) {
        const cx = this.x, cy = this.y;
        const R = this.radius * this.scale;
        const { level } = audioData;

        // Pitch-black void core
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.fill();

        // Interior reflections (clipped inside orb)
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, R * 0.97, 0, Math.PI * 2);
        ctx.clip();
        ctx.globalCompositeOperation = 'lighter';

        const reflectionDimming = 0.45 + level * 0.55;

        // Particle glint reflections near the rim
        for (const p of this.particles) {
            if (p.life <= 0) continue;
            const px = cx + Math.cos(p.angle) * p.dist;
            const py = cy + Math.sin(p.angle) * p.dist;
            const dx = px - cx, dy = py - cy;
            const D = Math.sqrt(dx * dx + dy * dy) || 1e-4;
            if (D > R * 0.8) {
                const refRatio = Math.pow(R / D, 0.85);
                const refX = cx + (dx / D) * (R * refRatio * 0.85);
                const refY = cy + (dy / D) * (R * refRatio * 0.85);
                const pulse = 0.7 + 0.3 * Math.sin(p.pulsePhase);
                const refAlpha = p.life * pulse * reflectionDimming * 0.35 * (R / D);
                const refBlurR = Math.max(1.5, p.radius * refRatio * 2.8);
                const { r: cr, g: cg, b: cb } = p.color;
                const refGrad = ctx.createRadialGradient(refX, refY, 0, refX, refY, refBlurR);
                refGrad.addColorStop(0, `rgba(255, 255, 255, ${refAlpha * 0.9})`);
                refGrad.addColorStop(0.4, `rgba(${cr}, ${cg}, ${cb}, ${refAlpha * 0.6})`);
                refGrad.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);
                ctx.fillStyle = refGrad;
                ctx.beginPath();
                ctx.arc(refX, refY, refBlurR, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // Tentacle lace reflection ghosts inside the orb surface
        for (const t of this.tentacles) {
            if (t.segments.length < 2) continue;
            // Reflect the base segment angle as a faint arc inside the orb
            const angle = t.angle;
            const refX1 = cx + Math.cos(angle) * (R * 0.25);
            const refY1 = cy + Math.sin(angle) * (R * 0.25);
            const refX2 = cx + Math.cos(angle) * (R * 0.80);
            const refY2 = cy + Math.sin(angle) * (R * 0.80);
            const refAlpha = t.brightness * reflectionDimming * 0.18 * (0.4 + audioData.energy * 0.6);
            const { r, g, b } = t.color;
            const rGrad = ctx.createLinearGradient(refX1, refY1, refX2, refY2);
            rGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
            rGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, ${refAlpha})`);
            ctx.beginPath();
            ctx.moveTo(refX1, refY1);
            ctx.lineTo(refX2, refY2);
            ctx.strokeStyle = rGrad;
            ctx.lineWidth = t.baseWidth * 1.2;
            ctx.stroke();
        }

        ctx.restore();

        // Bright rim ring for the obsidian glass look
        ctx.globalCompositeOperation = 'lighter';
        const rimAlpha = 0.18 + audioData.energy * 0.30;
        ctx.strokeStyle = `rgba(255, 220, 160, ${rimAlpha})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.stroke();

        // Top-left specular highlight
        const spec = ctx.createRadialGradient(
            cx - R * 0.32, cy - R * 0.32, 0,
            cx - R * 0.32, cy - R * 0.32, R * 0.40
        );
        spec.addColorStop(0, `rgba(255, 255, 255, ${0.55 + audioData.trebleEnergy * 0.25})`);
        spec.addColorStop(0.5, `rgba(255, 255, 255, ${0.12 + audioData.energy * 0.12})`);
        spec.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = spec;
        ctx.beginPath();
        ctx.arc(cx - R * 0.32, cy - R * 0.32, R * 0.40, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalCompositeOperation = 'source-over';
    }
}

/* ------------------------------------------------------------------ */
/*  MAIN VISUALIZER                                                   */
/* ------------------------------------------------------------------ */
export class BlackHoleLaceVisualizer {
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
        this.canvas.width  = Math.round(this.W * this.DPR);
        this.canvas.height = Math.round(this.H * this.DPR);
        this.canvas.style.width  = `${this.W}px`;
        this.canvas.style.height = `${this.H}px`;
        this.ctx.setTransform(this.DPR, 0, 0, this.DPR, 0, 0);
        this.cx = this.W / 2;
        this.cy = this.H / 2;
        this.initBlackHoles();
    }

    initBlackHoles() {
        const baseR = Math.min(this.W, this.H) * 0.085;
        // Three black holes: large, medium, small — tentacle counts tuned for lace density
        this.blackHoles = [
            new LaceBlackHole(this.cx, this.cy, baseR * 1.35, 90, 55, 8, {
                aScale: 0.16, bScale: 0.10, speed: 0.18, phase: 0, tilt: 0.3
            }),
            new LaceBlackHole(this.cx, this.cy, baseR * 0.95, 70, 42, 6, {
                aScale: 0.28, bScale: 0.18, speed: 0.11, phase: 2.09, tilt: -0.4
            }),
            new LaceBlackHole(this.cx, this.cy, baseR * 0.75, 55, 32, 5, {
                aScale: 0.36, bScale: 0.22, speed: -0.07, phase: 4.18, tilt: 0.75
            })
        ];
    }

    computeAudioEnergies(audioEngine) {
        if (!audioEngine) {
            return { energy: 0.5, bassEnergy: 0.4, midEnergy: 0.3, trebleEnergy: 0.2, level: 0.5, beat: 0 };
        }
        const spectrum = audioEngine.getSpectrum ? audioEngine.getSpectrum() : null;
        const waveform = audioEngine.getWaveform ? audioEngine.getWaveform() : null;
        if (!spectrum || spectrum.length === 0) {
            return { energy: 0.5, bassEnergy: 0.4, midEnergy: 0.3, trebleEnergy: 0.2, level: 0.5, beat: 0 };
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
        const level  = lClamp(rms * 2.2, 0, 1);
        const beat   = bassEnergy > 0.7 ? 1 : 0;

        return { energy, bassEnergy, midEnergy, trebleEnergy, level, beat };
    }

    drawBackground(audioData) {
        const ctx = this.ctx;
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#060508';
        ctx.fillRect(0, 0, this.W, this.H);

        const bgGrad = ctx.createRadialGradient(this.cx, this.cy, 0, this.cx, this.cy, Math.max(this.W, this.H) * 0.75);
        bgGrad.addColorStop(0, 'rgba(35, 25, 18, 0.35)');
        bgGrad.addColorStop(0.4, 'rgba(22, 16, 12, 0.30)');
        bgGrad.addColorStop(0.8, 'rgba(10, 7, 6, 0.80)');
        bgGrad.addColorStop(1, 'rgba(4, 3, 4, 1)');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, this.W, this.H);

        // Ambient glow per black hole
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
                const bh1 = bhs[i], bh2 = bhs[j];
                const dx = bh2.x - bh1.x;
                const dy = bh2.y - bh1.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < 1) continue;

                const alpha = (0.12 + audioData.energy * 0.18) * Math.min(1, 350 / dist);
                const grad = ctx.createLinearGradient(bh1.x, bh1.y, bh2.x, bh2.y);
                grad.addColorStop(0, `rgba(255, 210, 110, ${alpha})`);
                grad.addColorStop(0.5, `rgba(255, 150, 50, ${alpha * 0.35})`);
                grad.addColorStop(1, `rgba(255, 210, 110, ${alpha})`);

                const midX = (bh1.x + bh2.x) / 2;
                const midY = (bh1.y + bh2.y) / 2;
                const perpX = -(dy / dist);
                const perpY = (dx / dist);
                const wave = Math.sin(this.time * 2.5 + i * 2 + j) * (5 + audioData.midEnergy * 16);

                ctx.beginPath();
                ctx.moveTo(bh1.x, bh1.y);
                ctx.quadraticCurveTo(midX + perpX * wave, midY + perpY * wave, bh2.x, bh2.y);
                ctx.strokeStyle = grad;
                ctx.lineWidth = Math.max(0.5, (1.6 + audioData.bassEnergy * 2.2) * Math.min(1, 300 / dist));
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

        // 1. Deep space background
        this.drawBackground(audioData);

        // 2. Update orbital positions
        for (let i = 0; i < this.blackHoles.length; i++) {
            this.blackHoles[i].updatePosition(this.time, this.cx, this.cy, minDim, audioData);
        }

        // 3. Soft mutual repulsion
        for (let i = 0; i < this.blackHoles.length; i++) {
            this.blackHoles[i].applyMutualRepulsion(this.blackHoles, i);
        }

        // 4. Update all emitters
        for (const bh of this.blackHoles) {
            bh.update(audioData, this.time, dt);
        }

        // 5. Draw outer corona halos (behind everything else)
        for (const bh of this.blackHoles) {
            bh.drawHalo(ctx, audioData);
        }

        // 6. Inter-black-hole cosmic string filaments
        this.drawInterConnectors(ctx, audioData);

        // 7. Draw lace tentacles, bokeh particles, petals
        for (const bh of this.blackHoles) {
            bh.drawEmitters(ctx, audioData);
        }

        // 8. Draw obsidian cores ON TOP of everything
        for (const bh of this.blackHoles) {
            bh.drawCore(ctx, audioData);
        }
    }
}
