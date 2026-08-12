/**
 * VisualizerRenderer.js
 * Three.js 3D WebGL Scene:
 *   1. Particle cloud  – physics-driven points with custom GLSL glow shader
 *   2. Frequency ring  – inner circular FFT bars
 *   3. Waveform ribbon – outer waveform ring
 *   4. Center orb      – pulsing 3D icosphere reacting to beat
 *   5. Bloom           – UnrealBloomPass post-processing
 */

import * as THREE from 'three';
import { EffectComposer }  from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass }      from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass }      from 'three/examples/jsm/postprocessing/OutputPass.js';

/* ── Custom GLSL Shaders ─────────────────────────────────────── */

const PARTICLE_VERT = /* glsl */`
  attribute float aLife;
  attribute float aSize;
  attribute vec3  aColor;

  varying float vLife;
  varying vec3  vColor;

  void main() {
    vLife  = aLife;
    vColor = aColor;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (400.0 / -mvPosition.z) * (0.3 + aLife * 0.7);
    gl_Position  = projectionMatrix * mvPosition;
  }
`;

const PARTICLE_FRAG = /* glsl */`
  varying float vLife;
  varying vec3  vColor;
  uniform float uAlpha;

  void main() {
    vec2  uv   = gl_PointCoord - 0.5;
    float dist = length(uv);
    if (dist > 0.5) discard;

    float alpha = smoothstep(0.5, 0.0, dist);
    float lifeFade = sin(vLife * 3.14159);
    gl_FragColor = vec4(vColor, alpha * lifeFade * uAlpha);
  }
`;

const FREQ_VERT = /* glsl */`
  attribute float aIntensity;
  varying float vIntensity;
  void main() {
    vIntensity  = aIntensity;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FREQ_FRAG = /* glsl */`
  uniform vec3  uColor;
  varying float vIntensity;
  void main() {
    gl_FragColor = vec4(uColor * (0.5 + vIntensity * 0.8), 0.9);
  }
`;

/* ── Constants ──────────────────────────────────────────────── */
const FREQ_BARS   = 128;
const FREQ_RADIUS = 1.5;
const WAVE_RADIUS = 2.2;
const WAVE_SEGS   = 256;

export class VisualizerRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this._time = 0;
    this._smoothedSpectrum = new Float32Array(FREQ_BARS);

    this._setupRenderer();
    this._setupScene();
    this._setupCamera();
    this._setupParticleCloud();
    this._setupFreqRing();
    this._setupWaveformRing();
    this._setupCenterOrb();
    this._setupBloom();
    this.handleResize();

    window.addEventListener('resize', () => this.handleResize());
  }

  _setupRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
  }

  _setupScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x000005);
  }

  _setupCamera() {
    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.01, 100);
    this.camera.position.set(0, 0, 5);
    this._camTargetX = 0;
    this._camTargetY = 0;
  }

  _setupParticleCloud() {
    this._particleCount = 5000;
    const geo = new THREE.BufferGeometry();

    const positions = new Float32Array(this._particleCount * 3);
    const colors    = new Float32Array(this._particleCount * 3);
    const sizes     = new Float32Array(this._particleCount);
    const lives     = new Float32Array(this._particleCount);

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aColor',   new THREE.BufferAttribute(colors,    3));
    geo.setAttribute('aSize',    new THREE.BufferAttribute(sizes,     1));
    geo.setAttribute('aLife',    new THREE.BufferAttribute(lives,     1));

    const mat = new THREE.ShaderMaterial({
      vertexShader:   PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      uniforms: {
        uAlpha: { value: 0.177 },
      },
      transparent:    true,
      depthWrite:     false,
      blending:       THREE.AdditiveBlending,
    });

    this.particleMesh = new THREE.Points(geo, mat);
    this.scene.add(this.particleMesh);

    this._pGeo = geo;
    this._pPositions = positions;
    this._pColors    = colors;
    this._pSizes     = sizes;
    this._pLives     = lives;
  }

  _setupFreqRing() {
    const vertCount = FREQ_BARS * 2;
    const positions   = new Float32Array(vertCount * 3);
    const intensities = new Float32Array(vertCount);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',   new THREE.BufferAttribute(positions,   3));
    geo.setAttribute('aIntensity', new THREE.BufferAttribute(intensities, 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader:   FREQ_VERT,
      fragmentShader: FREQ_FRAG,
      uniforms: { uColor: { value: new THREE.Vector3(0.3, 0.8, 1.0) } },
      transparent: true,
      depthWrite:  false,
      blending:    THREE.AdditiveBlending,
    });

    this.freqMesh = new THREE.LineSegments(geo, mat);
    this.scene.add(this.freqMesh);

    this._freqGeo         = geo;
    this._freqPositions   = positions;
    this._freqIntensities = intensities;
  }

  _setupWaveformRing() {
    const positions = new Float32Array(WAVE_SEGS * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setDrawRange(0, WAVE_SEGS);

    const mat = new THREE.LineBasicMaterial({
      color:       0x88ccff,
      transparent: true,
      opacity:     0.4,
      blending:    THREE.AdditiveBlending,
      depthWrite:  false,
    });

    this.waveMesh = new THREE.Line(geo, mat);
    this.scene.add(this.waveMesh);

    this._waveGeo       = geo;
    this._wavePositions = positions;
  }

  _setupCenterOrb() {
    // Black Hole Sphere (pitch dark core with clearcoat & specular reflectivity)
    const geo = new THREE.IcosahedronGeometry(0.28, 6);
    const mat = new THREE.MeshPhysicalMaterial({
      color:              0x000000,
      emissive:           0x000000,
      emissiveIntensity:  0.0,
      roughness:          0.06,
      metalness:          0.98,
      clearcoat:          1.0,
      clearcoatRoughness: 0.02,
      ior:                1.6,
      reflectivity:       1.0,
    });

    this.orbMesh = new THREE.Mesh(geo, mat);
    this.scene.add(this.orbMesh);

    // Specular Reflection Lights positioned outside the sphere
    // As the black sphere rotates, these lights produce sharp glinting reflections on its surface
    this.specLight1 = new THREE.PointLight(0x60a5fa, 1.8, 12);
    this.specLight1.position.set(2.8, 3.5, 4.0);
    this.scene.add(this.specLight1);

    this.specLight2 = new THREE.PointLight(0xc084fc, 1.5, 12);
    this.specLight2.position.set(-3.5, -2.5, 3.0);
    this.scene.add(this.specLight2);

    this.specLight3 = new THREE.PointLight(0x38bdf8, 1.2, 12);
    this.specLight3.position.set(0.0, -4.0, -2.5);
    this.scene.add(this.specLight3);

    const ambientLight = new THREE.AmbientLight(0x101525, 0.4);
    this.scene.add(ambientLight);

    // Accretion / Photon Glow Rings (thin outer aura framing the black hole event horizon)
    const ringGeo1 = new THREE.TorusGeometry(0.38, 0.006, 16, 120);
    const ringMat1 = new THREE.MeshBasicMaterial({
      color: 0x44aaff,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
    });
    this.accRing1 = new THREE.Mesh(ringGeo1, ringMat1);
    this.accRing1.rotation.x = Math.PI * 0.35;
    this.accRing1.rotation.y = Math.PI * 0.15;
    this.scene.add(this.accRing1);

    const ringGeo2 = new THREE.TorusGeometry(0.46, 0.004, 16, 120);
    const ringMat2 = new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
    });
    this.accRing2 = new THREE.Mesh(ringGeo2, ringMat2);
    this.accRing2.rotation.x = -Math.PI * 0.25;
    this.accRing2.rotation.y = -Math.PI * 0.30;
    this.scene.add(this.accRing2);
  }

  _setupBloom() {
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.35,
      0.30,
      0.85,
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
  }

  render(particles, audioEngine, moodState, theme, dt) {
    if (!moodState) return;

    this._time += dt;

    this._updateParticleCloud(particles, moodState, theme);
    this._updateFreqRing(audioEngine, theme);
    this._updateWaveformRing(audioEngine, theme);
    this._updateCenterOrb(moodState, theme);
    this._updateCamera(moodState, dt);
    this._updateBackground(moodState, theme);
    this._updateBloom(theme);

    this.composer.render();
  }

  _updateParticleCloud(particles, moodState, theme) {
    const { px, py, pz, life, size, hue, count } = particles;
    const pri = theme.getPrimaryRGB(moodState.energy);
    const sec = theme.getSecondaryRGB(moodState.energy);
    const acc = theme.getAccentRGB(moodState.energy);

    const renderCount = Math.min(count, this._particleCount);

    for (let i = 0; i < renderCount; i++) {
      const i3 = i * 3;
      this._pPositions[i3]     = px[i];
      this._pPositions[i3 + 1] = py[i];
      this._pPositions[i3 + 2] = pz[i];

      const t   = ((hue[i] % 120) / 120);
      const src = hue[i] < 120 ? pri : hue[i] < 240 ? sec : acc;
      const alt = hue[i] < 120 ? sec : hue[i] < 240 ? acc : pri;

      this._pColors[i3]     = lerp(src[0], alt[0], t);
      this._pColors[i3 + 1] = lerp(src[1], alt[1], t);
      this._pColors[i3 + 2] = lerp(src[2], alt[2], t);

      this._pSizes[i] = size[i] * (0.26 + moodState.energy * 0.16);
      this._pLives[i] = life[i];
    }

    this.particleMesh.material.uniforms.uAlpha.value = theme.particleAlpha;

    this._pGeo.attributes.position.needsUpdate = true;
    this._pGeo.attributes.aColor.needsUpdate   = true;
    this._pGeo.attributes.aSize.needsUpdate    = true;
    this._pGeo.attributes.aLife.needsUpdate    = true;
  }

  _updateFreqRing(audioEngine, theme) {
    const spectrum = audioEngine.getSpectrum();
    const step = Math.floor(spectrum.length / FREQ_BARS) || 1;
    const pri  = theme.getPrimaryRGB();

    this.freqMesh.material.uniforms.uColor.value.set(pri[0], pri[1], pri[2]);

    for (let i = 0; i < FREQ_BARS; i++) {
      const angle  = (i / FREQ_BARS) * Math.PI * 2;
      const rawInt = spectrum[i * step] ?? 0;

      // Temporal EMA filter on spectrum bars to stop jittering/flickering
      this._smoothedSpectrum[i] = lerp(this._smoothedSpectrum[i] || 0, rawInt, 0.22);
      const intensity = this._smoothedSpectrum[i];

      const innerR = FREQ_RADIUS;
      const outerR = FREQ_RADIUS + intensity * 1.1;

      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const vi2 = i * 2;

      this._freqPositions[vi2 * 3]     = cos * innerR;
      this._freqPositions[vi2 * 3 + 1] = sin * innerR;
      this._freqPositions[vi2 * 3 + 2] = 0;

      this._freqPositions[(vi2 + 1) * 3]     = cos * outerR;
      this._freqPositions[(vi2 + 1) * 3 + 1] = sin * outerR;
      this._freqPositions[(vi2 + 1) * 3 + 2] = 0;

      this._freqIntensities[vi2]     = intensity;
      this._freqIntensities[vi2 + 1] = intensity;
    }

    this._freqGeo.attributes.position.needsUpdate   = true;
    this._freqGeo.attributes.aIntensity.needsUpdate = true;
  }

  _updateWaveformRing(audioEngine, theme) {
    const waveform = audioEngine.getWaveform();
    const step = Math.floor(waveform.length / WAVE_SEGS) || 1;
    const sec  = theme.getSecondaryRGB();

    this.waveMesh.material.color.setRGB(sec[0], sec[1], sec[2]);

    for (let i = 0; i < WAVE_SEGS; i++) {
      const angle = (i / WAVE_SEGS) * Math.PI * 2;
      const w     = (waveform[i * step] ?? 0.5) - 0.5;
      const r     = WAVE_RADIUS + w * 0.6;

      this._wavePositions[i * 3]     = Math.cos(angle) * r;
      this._wavePositions[i * 3 + 1] = Math.sin(angle) * r;
      this._wavePositions[i * 3 + 2] = 0;
    }
    this._waveGeo.attributes.position.needsUpdate = true;
  }

  _updateCenterOrb(moodState, theme) {
    // Smooth pulsation via beat envelope decay
    const beatBonus = (moodState.beatEnvelope ?? 0) * 0.18 + moodState.energy * 0.20;
    const targetScale = 1.0 + beatBonus;

    this.orbMesh.scale.setScalar(lerp(this.orbMesh.scale.x, targetScale, 0.08));
    this.accRing1.scale.setScalar(lerp(this.accRing1.scale.x, targetScale * 1.05, 0.08));
    this.accRing2.scale.setScalar(lerp(this.accRing2.scale.x, targetScale * 1.15, 0.08));

    // Smoothly color photon rings according to theme
    const [r, g, b] = theme.getPrimaryRGB(moodState.energy);
    const [r2, g2, b2] = theme.getSecondaryRGB(moodState.energy);
    this.accRing1.material.color.setRGB(r, g, b);
    this.accRing2.material.color.setRGB(r2, g2, b2);

    // Smoothly tune specular reflection lights
    this.specLight1.color.setRGB(r, g, b);
    this.specLight2.color.setRGB(r2, g2, b2);
    this.specLight1.intensity = 1.5 + moodState.energy * 0.5;
    this.specLight2.intensity = 1.2 + moodState.energy * 0.4;

    // Slow multi-axis rotation to slide tiny specular reflections across the obsidian sphere
    this.orbMesh.rotation.x += 0.003 + moodState.speed * 0.005;
    this.orbMesh.rotation.y += 0.005 + moodState.speed * 0.007;

    this.accRing1.rotation.z += 0.004 + moodState.speed * 0.003;
    this.accRing2.rotation.z -= 0.003 + moodState.speed * 0.002;
  }

  _updateCamera(moodState, dt) {
    const t = this._time;
    this._camTargetX = Math.sin(t * 0.08) * 0.3;
    this._camTargetY = Math.cos(t * 0.05) * 0.2;

    this.camera.position.x = lerp(this.camera.position.x, this._camTargetX, 0.02);
    this.camera.position.y = lerp(this.camera.position.y, this._camTargetY, 0.02);
    this.camera.lookAt(0, 0, 0);
  }

  _updateBackground(moodState, theme) {
    const b = theme.bgBrightness ?? 0;
    this.scene.background.setRGB(b * 0.3, b * 0.3, b * 0.5);
  }

  _updateBloom(theme) {
    const targetStrength = Math.min(0.42, theme.bloomStrength);
    this.bloomPass.strength = lerp(this.bloomPass.strength, targetStrength, 0.04);
  }

  handleResize() {
    const w = window.innerWidth, h = window.innerHeight;
    if (this.camera && this.renderer && this.composer) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.composer.setSize(w, h);
    }
  }
}

function lerp(a, b, t) { return a + (b - a) * t; }
