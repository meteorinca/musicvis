/**
 * BlackHoleLaceVisualizer.js
 * Visualizer featuring:
 *   - Luminous obsidian dark blob spheres with smooth non-overlapping orbits
 *   - Silk-smooth gravitational attraction & repulsion (never overlap, zero jiggle)
 *   - Hair-thin lace-like waving tentacle filaments from kimiblackholevis
 *   - Pure, glare-free obsidian cores (glare highlight & orange dots removed)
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
/*  LACE TENTACLE — segmented hair-thin waving filament               */
/*  Grown from the surface of each black hole                         */
/* ------------------------------------------------------------------ */
class LaceTentacle {
    constructor(solarR) {
        this.solarR = solarR;
        this.angle = lRng(0, Math.PI * 2);
        this.numSegs = 6 + Math.floor(lRng(0, 8));
        this.segLen = lRng(16, 40);
        this.noiseOff = lRng(0, 1000);
        this.speed = lRng(0.8, 2.2);
        this.baseWidth = lRng(0.4, 1.2);
        this.brightness = lRng(0.4, 0.9);
        this.color = LACE_PALETTE[Math.floor(lRng(0, LACE_PALETTE.length))];
        this.segments = new Array(this.numSegs).fill(null).map(() => ({ x: 0, y: 0 }));
        this.angleSpeed = lRng(0.001, 0.003) * (Math.random() > 0.5 ? 1 : -1);
    }

    update(cx, cy, radius, time, audioData, dt) {
        // Slow constant angle drift around the black hole
        this.angle += this.angleSpeed * dt * 60;

        // Base point on sphere surface
        const bx = cx + Math.cos(this.angle) * radius;
        const by = cy + Math.sin(this.angle) * radius * 0.90;
        this.segments[0] = { x: bx, y: by };

        let x = bx, y = by;
        let dir = this.angle;

        const lenMult = 1.0 + audioData.bassEnergy * 2.0 + audioData.energy * 0.4;
        const chaos = 0.04 + audioData.trebleEnergy * 0.20;

        for (let i = 1; i < this.numSegs; i++) {
            const t = i / this.numSegs;
            const l = this.segLen * lenMult * (1 - t * 0.15);

            const wave = Math.sin(time * this.speed + i * 0.6 + this.noiseOff)
                * (3 + audioData.midEnergy * 15) * t;
            const jitter = (Math.random() - 0.5) * audioData.trebleEnergy * 4 * t;

            dir += Math.sin(time * 0.6 + this.noiseOff + i * 0.4) * chaos;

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
        const alpha = this.brightness * (0.25 + audioData.energy * 0.50);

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
        ctx.lineWidth = this.baseWidth * (0.6 + audioData.bassEnergy * 1.4);
        ctx.lineCap = 'round';
        ctx.stroke();
    }
}

/* ------------------------------------------------------------------ */
/*  BLACK HOLE CLASS                                                  */
/* ------------------------------------------------------------------ */
class LaceBlackHole {
    constructor(cx, cy, radius, numTentacles, orbitParams) {
        this.x = cx;
        this.y = cy;
        this.baseX = cx;
        this.baseY = cy;
        this.offsetX = 0;
        this.offsetY = 0;
        this.radius = radius;
        this.orbitParams = orbitParams;

        this.tentacles = [];
        for (let i = 0; i < numTentacles; i++) {
            this.tentacles.push(new LaceTentacle(radius));
        }

        // Smooth spring scale for gentle beat pulse (controlled size)
        this.scale           = 1.0;
        this.scaleVel        = 0.0;
        this.targetScale     = 1.0;
        this.springStiffness = 120;
        this.springDamping   = 14;
    }

    // Smooth deterministic orbit — NOT affected by audio music energy (zero jiggle)
    updatePosition(time, cx, cy, minDim) {
        const p = this.orbitParams;
        // Constant, steady orbital velocity
        const angle = p.speed * time + p.phase;
        const orbitA = minDim * p.aScale;
        const orbitB = minDim * p.bScale;
        const rawX = orbitA * Math.cos(angle);
        const rawY = orbitB * Math.sin(angle);
        const cosT = Math.cos(p.tilt);
        const sinT = Math.sin(p.tilt);

        this.baseX = cx + (rawX * cosT - rawY * sinT);
        this.baseY = cy + (rawX * sinT + rawY * cosT);
    }

    update(audioData, time, dt) {
        // Subtle spring pulse on bass
        const bassPulse = audioData.bassEnergy > 0.25
            ? Math.pow((audioData.bassEnergy - 0.25) / 0.75, 1.4) * 0.22
            : 0;
        this.targetScale = 1.0 + bassPulse;

        const springForce  = (this.targetScale - this.scale) * this.springStiffness;
        const dampingForce = -this.scaleVel * this.springDamping;
        this.scaleVel += (springForce + dampingForce) * dt;
        this.scale    += this.scaleVel * dt;

        const currentR = this.radius * this.scale;

        for (const t of this.tentacles) {
            t.update(this.x, this.y, currentR, time, audioData, dt);
        }
    }

    drawTentacles(ctx, audioData) {
        for (const t of this.tentacles) {
            t.draw(ctx, audioData);
        }
    }

    drawHalo(ctx, audioData) {
        const cx = this.x, cy = this.y;
        const R = this.radius * this.scale;
        const { energy } = audioData;
        ctx.globalCompositeOperation = 'lighter';
        const halo = ctx.createRadialGradient(cx, cy, R * 0.5, cx, cy, R * 2.4);
        halo.addColorStop(0, `rgba(255, 190, 90, ${0.14 + energy * 0.12})`);
        halo.addColorStop(0.4, `rgba(240, 130, 40, ${0.06 + energy * 0.08})`);
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, R * 2.4, 0, Math.PI * 2);
        ctx.fill();
    }

    drawCore(ctx, audioData) {
        const cx = this.x, cy = this.y;
        const R = this.radius * this.scale;
        const { level } = audioData;

        // Pure pitch-black void core
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.fill();

        // Subtle tentacle lace reflection ghosts inside orb (glare/white spots removed!)
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, R * 0.97, 0, Math.PI * 2);
        ctx.clip();
        ctx.globalCompositeOperation = 'lighter';

        const reflectionDimming = 0.35 + level * 0.45;
        for (const t of this.tentacles) {
            if (t.segments.length < 2) continue;
            const angle = t.angle;
            const refX1 = cx + Math.cos(angle) * (R * 0.25);
            const refY1 = cy + Math.sin(angle) * (R * 0.25);
            const refX2 = cx + Math.cos(angle) * (R * 0.85);
            const refY2 = cy + Math.sin(angle) * (R * 0.85);
            const refAlpha = t.brightness * reflectionDimming * 0.15;
            const { r, g, b } = t.color;
            const rGrad = ctx.createLinearGradient(refX1, refY1, refX2, refY2);
            rGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
            rGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, ${refAlpha})`);
            ctx.beginPath();
            ctx.moveTo(refX1, refY1);
            ctx.lineTo(refX2, refY2);
            ctx.strokeStyle = rGrad;
            ctx.lineWidth = t.baseWidth * 1.1;
            ctx.stroke();
        }
        ctx.restore();

        // Clean, delicate rim outline (no bright white glare dot)
        ctx.globalCompositeOperation = 'lighter';
        const rimAlpha = 0.15 + audioData.energy * 0.20;
        ctx.strokeStyle = `rgba(255, 220, 160, ${rimAlpha})`;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.stroke();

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
        // Smooth non-overlapping orbits: tuned speeds & orbital radii
        this.blackHoles = [
            new LaceBlackHole(this.cx, this.cy, baseR * 1.30, 60, {
                aScale: 0.16, bScale: 0.10, speed: 0.16, phase: 0, tilt: 0.3
            }),
            new LaceBlackHole(this.cx, this.cy, baseR * 0.95, 45, {
                aScale: 0.28, bScale: 0.18, speed: 0.11, phase: 2.09, tilt: -0.4
            }),
            new LaceBlackHole(this.cx, this.cy, baseR * 0.75, 35, {
                aScale: 0.38, bScale: 0.24, speed: -0.07, phase: 4.18, tilt: 0.75
            })
        ];
    }

    // Smooth attraction & non-overlapping repulsion dynamics
    updateMutualForces(dt) {
        const bhs = this.blackHoles;
        const forces = bhs.map(() => ({ fx: 0, fy: 0 }));

        for (let i = 0; i < bhs.length; i++) {
            for (let j = i + 1; j < bhs.length; j++) {
                const b1 = bhs[i];
                const b2 = bhs[j];
                const dx = b2.x - b1.x;
                const dy = b2.y - b1.y;
                const dist = Math.sqrt(dx * dx + dy * dy) || 1e-4;
                const minDist = (b1.radius * b1.scale + b2.radius * b2.scale) * 1.45;
                const attractDist = minDist * 2.2;

                const nx = dx / dist;
                const ny = dy / dist;

                if (dist < minDist) {
                    // Strong smooth push apart so spheres NEVER overlap
                    const repulse = ((minDist - dist) / minDist) * 80;
                    forces[i].fx -= nx * repulse;
                    forces[i].fy -= ny * repulse;
                    forces[j].fx += nx * repulse;
                    forces[j].fy += ny * repulse;
                } else if (dist < attractDist) {
                    // Slight soft gravitational attraction when nearing each other
                    const pull = Math.sin(((dist - minDist) / (attractDist - minDist)) * Math.PI) * 4.0;
                    forces[i].fx += nx * pull;
                    forces[i].fy += ny * pull;
                    forces[j].fx -= nx * pull;
                    forces[j].fy -= ny * pull;
                }
            }
        }

        // Exponentially smooth (lerp) position offsets for 100% fluid, non-jiggly motion
        for (let i = 0; i < bhs.length; i++) {
            const bh = bhs[i];
            const targetOffsetX = forces[i].fx;
            const targetOffsetY = forces[i].fy;

            bh.offsetX += (targetOffsetX - bh.offsetX) * 0.08;
            bh.offsetY += (targetOffsetY - bh.offsetY) * 0.08;

            bh.x = bh.baseX + bh.offsetX;
            bh.y = bh.baseY + bh.offsetY;
        }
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

        // 2. Update base orbital positions (smooth deterministic time, independent of music energy)
        for (let i = 0; i < this.blackHoles.length; i++) {
            this.blackHoles[i].updatePosition(this.time, this.cx, this.cy, minDim);
        }

        // 3. Smooth mutual attraction & non-overlapping repulsion forces
        this.updateMutualForces(dt);

        // 4. Update tentacle physics & spring scale
        for (const bh of this.blackHoles) {
            bh.update(audioData, this.time, dt);
        }

        // 5. Draw outer corona halos
        for (const bh of this.blackHoles) {
            bh.drawHalo(ctx, audioData);
        }

        // 6. Draw inter-black-hole cosmic string energy filaments
        this.drawInterConnectors(ctx, audioData);

        // 7. Draw lace tentacles
        for (const bh of this.blackHoles) {
            bh.drawTentacles(ctx, audioData);
        }

        // 8. Draw pitch-black obsidian cores ON TOP of everything
        for (const bh of this.blackHoles) {
            bh.drawCore(ctx, audioData);
        }
    }
}
