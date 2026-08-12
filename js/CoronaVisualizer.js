/**
 * CoronaVisualizer.js
 * 2D Canvas Audio Visualizer featuring procedural cosmic nebulae,
 * audio-reactive solar corona filaments with kinked circuit traces & glowing bulbs,
 * star core field, glass central sphere, and specular rim highlights.
 */

const DEFAULT_PALETTE = [
  [255, 119, 171],
  [255, 151, 89],
  [255, 222, 154],
  [244, 244, 226],
  [116, 226, 206],
  [133, 198, 255],
  [241, 129, 255]
];

function rand(a = 0, b = 1) { return a + Math.random() * (b - a); }
function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function rgba(c, a = 1) { return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`; }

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
    this.baseR = 72;

    this.nebula = [];
    this.filaments = [];
    this.coreStars = [];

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
    this.baseR = Math.min(this.W, this.H) * 0.12;

    this.buildScene();
  }

  buildNebula() {
    this.nebula.length = 0;
    for (let i = 0; i < 28; i++) {
      this.nebula.push({
        x: rand(-0.15, 1.15) * this.W,
        y: rand(-0.15, 1.15) * this.H,
        r: rand(0.14, 0.44) * Math.max(this.W, this.H),
        c: [
          rand(30, 90),
          rand(45, 95),
          rand(42, 80)
        ],
        a: rand(0.025, 0.09)
      });
    }
  }

  buildScene() {
    this.buildNebula();
    this.filaments = [];

    const N = Math.round(clamp(this.W / 5.1, 155, 260));
    for (let i = 0; i < N; i++) {
      const a = rand(0, Math.PI * 2);
      const len = rand(0.18, 0.47) * Math.min(this.W, this.H);
      const c = DEFAULT_PALETTE[(Math.random() * DEFAULT_PALETTE.length) | 0];
      const bend = rand(-1, 1);
      const kink = rand(0.42, 0.82);
      const bulbs = [];
      const bc = Math.random() < 0.72 ? 1 : 2;

      for (let j = 0; j < bc; j++) {
        bulbs.push({
          u: rand(0.55, 1.02),
          r: rand(1.4, 4.8),
          phase: rand(0, Math.PI * 2),
          c: DEFAULT_PALETTE[(Math.random() * DEFAULT_PALETTE.length) | 0]
        });
      }

      this.filaments.push({
        a, len, c, bend, kink,
        width: rand(0.35, 1.05),
        phase: rand(0, Math.PI * 2),
        speed: rand(0.6, 1.7),
        bin: (Math.random() * 640) | 0,
        bulbs,
        hook: Math.random() < 0.18
      });
    }

    this.coreStars = [];
    for (let i = 0; i < 170; i++) {
      const a = rand(0, Math.PI * 2);
      const rr = Math.sqrt(Math.random()) * this.baseR * 0.92;
      this.coreStars.push({
        a, rr,
        r: rand(0.5, 2.5),
        phase: rand(0, Math.PI * 2),
        c: DEFAULT_PALETTE[(Math.random() * DEFAULT_PALETTE.length) | 0]
      });
    }
  }

  computeBands(audioEngine) {
    if (!audioEngine) {
      return { bass: 0.06, lowmid: 0.06, mid: 0.06, high: 0.05, air: 0.04, level: 0.05 };
    }

    const spectrum = audioEngine.getSpectrum();
    const waveform = audioEngine.getWaveform();
    const sampleRate = audioEngine.ctx?.sampleRate || 44100;
    const nyquist = sampleRate / 2;
    const binHz = nyquist / (spectrum.length || 1);

    function band(lo, hi) {
      const s = Math.max(0, Math.floor(lo / binHz));
      const e = Math.min(spectrum.length - 1, Math.ceil(hi / binHz));
      let sum = 0, n = 0;
      for (let i = s; i <= e; i++) {
        sum += spectrum[i];
        n++;
      }
      return n ? sum / n : 0;
    }

    let rms = 0;
    for (let i = 0; i < waveform.length; i++) {
      const v = waveform[i] - 0.5;
      rms += v * v;
    }
    rms = Math.sqrt(rms / (waveform.length || 1));

    return {
      bass: band(30, 150),
      lowmid: band(150, 500),
      mid: band(500, 2500),
      high: band(2500, 8000),
      air: band(8000, 16000),
      level: clamp(rms * 2.5, 0, 1)
    };
  }

  filamentPoint(f, u, R, B) {
    const theta = f.a
      + Math.sin(this.time * f.speed + f.phase) * (0.003 + B.mid * 0.02)
      + f.bend * Math.sin(u * Math.PI) * (0.045 + B.mid * 0.11);

    const start = R * 0.88;
    let r = start + u * f.len * (0.82 + B.level * 0.26);

    let x = this.cx + Math.cos(theta) * r;
    let y = this.cy + Math.sin(theta) * r;

    if (u > f.kink) {
      const k = (u - f.kink) / (1 - f.kink);
      const tang = theta + Math.PI / 2;
      const offset = f.bend * k * (10 + 38 * B.mid);
      x += Math.cos(tang) * offset;
      y += Math.sin(tang) * offset;
    }
    return [x, y];
  }

  drawBackground(B) {
    const ctx = this.ctx;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#07090b';
    ctx.fillRect(0, 0, this.W, this.H);

    let g = ctx.createRadialGradient(this.cx, this.cy, 0, this.cx, this.cy, Math.max(this.W, this.H) * 0.95);
    g.addColorStop(0, 'rgba(40, 55, 68, 0.46)');
    g.addColorStop(0.32, 'rgba(25, 38, 47, 0.36)');
    g.addColorStop(0.72, 'rgba(11, 16, 22, 0.88)');
    g.addColorStop(1, 'rgba(4, 7, 10, 1)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.W, this.H);

    ctx.globalCompositeOperation = 'screen';
    for (const n of this.nebula) {
      const pulse = 1 + B.lowmid * 0.08 * Math.sin(this.time * 0.35 + n.x * 0.002);
      const rg = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r * pulse);
      rg.addColorStop(0, `rgba(${n.c[0]},${n.c[1]},${n.c[2]},${n.a})`);
      rg.addColorStop(0.55, `rgba(${n.c[0]},${n.c[1]},${n.c[2]},${n.a * 0.32})`);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r * pulse, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalCompositeOperation = 'source-over';
    const vg = ctx.createRadialGradient(this.W * 0.5, this.H * 0.5, Math.min(this.W, this.H) * 0.12, this.W * 0.5, this.H * 0.5, Math.max(this.W, this.H) * 0.72);
    vg.addColorStop(0.55, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.54)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, this.W, this.H);
  }

  drawFilaments(B, R, spectrum) {
    const ctx = this.ctx;
    ctx.globalCompositeOperation = 'lighter';

    for (const f of this.filaments) {
      let energy = 0.06;
      if (spectrum && spectrum.length) {
        const idx = Math.min(spectrum.length - 1, f.bin % spectrum.length);
        energy = spectrum[idx];
      }
      const alpha = 0.09 + energy * 0.28 + B.high * 0.09;

      const p0 = this.filamentPoint(f, 0, R, B);
      const p1 = this.filamentPoint(f, 0.34, R, B);
      const p2 = this.filamentPoint(f, 0.68, R, B);
      const p3 = this.filamentPoint(f, 1, R, B);

      ctx.beginPath();
      ctx.moveTo(p0[0], p0[1]);
      ctx.bezierCurveTo(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]);
      ctx.lineWidth = f.width + energy * 0.45;
      ctx.strokeStyle = rgba(f.c, alpha);
      ctx.shadowBlur = 5 + energy * 11;
      ctx.shadowColor = rgba(f.c, 0.55);
      ctx.stroke();

      if (f.hook) {
        const q0 = this.filamentPoint(f, 0.78, R, B);
        const q1 = this.filamentPoint(f, 1.03, R, B);
        ctx.beginPath();
        ctx.moveTo(q0[0], q0[1]);
        ctx.quadraticCurveTo(
          q1[0] + Math.cos(f.a + Math.PI / 2) * 20 * f.bend,
          q1[1] + Math.sin(f.a + Math.PI / 2) * 20 * f.bend,
          q1[0], q1[1]
        );
        ctx.lineWidth = 0.5;
        ctx.strokeStyle = rgba(f.c, alpha * 0.7);
        ctx.stroke();
      }

      for (const b of f.bulbs) {
        const p = this.filamentPoint(f, b.u, R, B);
        const pulse = 0.72 + 0.28 * Math.sin(this.time * 2.2 + b.phase);
        const rr = b.r * (0.75 + energy * 1.45 + B.high * 0.45) * pulse;
        const glow = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], rr * 5.2);
        glow.addColorStop(0, rgba(b.c, 0.95));
        glow.addColorStop(0.12, rgba(b.c, 0.9));
        glow.addColorStop(0.42, rgba(b.c, 0.26));
        glow.addColorStop(1, rgba(b.c, 0));
        ctx.fillStyle = glow;
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.arc(p[0], p[1], rr * 5.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255,255,245,0.8)';
        ctx.beginPath();
        ctx.arc(p[0], p[1], Math.max(0.45, rr * 0.24), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = 'source-over';
  }

  drawSphere(B, R) {
    const ctx = this.ctx;
    const cx = this.cx;
    const cy = this.cy;

    // Outer aura
    ctx.globalCompositeOperation = 'lighter';
    let glow = ctx.createRadialGradient(cx, cy, R * 0.5, cx, cy, R * 1.6);
    glow.addColorStop(0, 'rgba(255,146,150,0.08)');
    glow.addColorStop(0.52, 'rgba(255,123,141,0.12)');
    glow.addColorStop(0.76, 'rgba(255,200,148,0.035)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.6, 0, Math.PI * 2);
    ctx.fill();

    // Glass body
    ctx.globalCompositeOperation = 'source-over';
    const glass = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.38, R * 0.05, cx, cy, R);
    glass.addColorStop(0, 'rgba(255,246,225,0.22)');
    glass.addColorStop(0.22, 'rgba(255,160,151,0.08)');
    glass.addColorStop(0.58, 'rgba(93,42,54,0.20)');
    glass.addColorStop(0.88, 'rgba(29,13,18,0.28)');
    glass.addColorStop(1, 'rgba(255,181,159,0.18)');
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();

    // Inner star field clipped to sphere
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.94, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';

    for (const s of this.coreStars) {
      const spin = s.a + this.time * (0.018 + 0.045 * B.mid);
      const rr = s.rr * (0.96 + 0.05 * Math.sin(this.time * 0.8 + s.phase));
      const x = cx + Math.cos(spin) * rr;
      const y = cy + Math.sin(spin) * rr;
      const br = s.r * (0.7 + 0.55 * B.high + 0.3 * Math.sin(this.time * 2 + s.phase));
      const sg = ctx.createRadialGradient(x, y, 0, x, y, br * 4.2);
      sg.addColorStop(0, 'rgba(255,255,246,0.96)');
      sg.addColorStop(0.18, rgba(s.c, 0.82));
      sg.addColorStop(1, rgba(s.c, 0));
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(x, y, br * 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Warm internal haze
    const ig = ctx.createRadialGradient(cx - R * 0.18, cy - R * 0.14, R * 0.1, cx, cy, R * 0.95);
    ig.addColorStop(0, 'rgba(255,215,178,0.15)');
    ig.addColorStop(0.5, 'rgba(255,94,141,0.05)');
    ig.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ig;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    ctx.restore();

    // Bright center core light
    ctx.globalCompositeOperation = 'lighter';
    const coreY = cy + R * 0.05;
    const coreR = R * (0.21 + B.bass * 0.08);
    const cg = ctx.createRadialGradient(cx, coreY, 0, cx, coreY, coreR * 3.5);
    cg.addColorStop(0, 'rgba(255,255,245,1)');
    cg.addColorStop(0.12, 'rgba(255,242,203,0.95)');
    cg.addColorStop(0.36, 'rgba(255,188,151,0.44)');
    cg.addColorStop(0.68, 'rgba(255,113,164,0.10)');
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, coreY, coreR * 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Glass rim and specular sweep
    ctx.globalCompositeOperation = 'source-over';
    const rim = ctx.createRadialGradient(cx, cy, R * 0.72, cx, cy, R * 1.02);
    rim.addColorStop(0, 'rgba(255,255,255,0)');
    rim.addColorStop(0.80, 'rgba(255,178,164,0.02)');
    rim.addColorStop(0.95, 'rgba(255,223,194,0.16)');
    rim.addColorStop(1, 'rgba(255,255,255,0.42)');
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.02, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx - R * 0.09, cy - R * 0.08, R * 0.78, Math.PI * 1.03, Math.PI * 1.57);
    ctx.lineWidth = R * 0.08;
    ctx.strokeStyle = 'rgba(255,235,213,0.13)';
    ctx.shadowBlur = R * 0.12;
    ctx.shadowColor = 'rgba(255,185,158,0.45)';
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = 'source-over';
  }

  render(audioEngine, moodState, themeController, dt = 0.016) {
    this.time += dt;
    const B = this.computeBands(audioEngine);
    const spectrum = audioEngine ? audioEngine.getSpectrum() : null;

    const breath = Math.sin(this.time * 0.85) * 0.008;
    const R = this.baseR * (1 + breath + B.bass * 0.13 + B.level * 0.035);

    this.drawBackground(B);
    this.drawFilaments(B, R, spectrum);
    this.drawSphere(B, R);
  }
}
