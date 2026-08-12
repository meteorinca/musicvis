/**
 * VisualizerRenderer.js
 * Three.js WebGL Scene:
 *   1. Relativistic particle cloud – slow, hypnotic GLSL glow points
 *   2. Accretion wave ring – smooth circular FFT frequency wave
 *   3. Waveform ribbon – outer harmonic wave
 *   4. Event Horizon core – obsidian black hole sphere with physical Fresnel reflection
 *   5. Bloom – subtle UnrealBloomPass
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
    gl_PointSize = aSize * (340.0 / -mvPosition.z) * (0.4 + aLife * 0.6);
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

    float gaussianAlpha = exp(-dist * dist * 10.0);
    float lifeFade = sin(vLife * 3.14159);
    gl_FragColor = vec4(vColor, gaussianAlpha * lifeFade * uAlpha);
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
    gl_FragColor = vec4(uColor * (0.5 + vIntensity * 0.7), 0.65);
  }
`;

/* ── Constants ──────────────────────────────────────────────── */
const FREQ_BARS   = 128;
const FREQ_RADIUS = 1.4;
const WAVE_RADIUS = 2.1;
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
    this._setupCubeCamera();
    this._setupFreqRing();
    this._setupWaveformRing();
    this._setupOrbitGroup();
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
    this._particleCount = 3500;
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
        uAlpha: { value: 0.16 },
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

  _setupCubeCamera() {
    this.cubeRenderTarget = new THREE.WebGLCubeRenderTarget(128, {
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    });
    this.cubeCamera = new THREE.CubeCamera(0.1, 50, this.cubeRenderTarget);
    this.scene.add(this.cubeCamera);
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
      opacity:     0.35,
      blending:    THREE.AdditiveBlending,
      depthWrite:  false,
    });

    this.waveMesh = new THREE.Line(geo, mat);

    this._waveGeo       = geo;
    this._wavePositions = positions;
  }

  _setupOrbitGroup() {
    this.orbitGroup = new THREE.Group();
    this.orbitGroup.add(this.freqMesh);
    this.orbitGroup.add(this.waveMesh);

    // Tilt accretion orbit disk at a sleek 3D perspective angle
    this.orbitGroup.rotation.x = Math.PI * 0.38; // ~68 degrees tilt
    this.orbitGroup.rotation.y = 0.20;
    this.orbitGroup.rotation.z = -0.15;

    this.scene.add(this.orbitGroup);
  }

  _setupCenterOrb() {
    const geo = new THREE.IcosahedronGeometry(0.32, 6);

    // Pure obsidian pitch-black hole sphere with real-time blurry reflection & NO specular highlights
    const mat = new THREE.MeshPhysicalMaterial({
      color:              0x000000,
      emissive:           0x000000,
      roughness:          0.22, // Soft blurriness matching Nebula Glow
      metalness:          0.0,
      clearcoat:          0.0,
      envMap:             this.cubeRenderTarget.texture,
      envMapIntensity:    2.0,
    });

    this.orbMesh = new THREE.Mesh(geo, mat);
    this.scene.add(this.orbMesh);

    // Soft Ambient Outer Corona Halo Sprite behind orb
    const haloCanvas = document.createElement('canvas');
    haloCanvas.width = 256;
    haloCanvas.height = 256;
    const hctx = haloCanvas.getContext('2d');
    const grad = hctx.createRadialGradient(128, 128, 25, 128, 128, 128);
    grad.addColorStop(0, 'rgba(100, 180, 255, 0.40)');
    grad.addColorStop(0.5, 'rgba(40, 90, 200, 0.12)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    hctx.fillStyle = grad;
    hctx.fillRect(0, 0, 256, 256);

    const haloTexture = new THREE.CanvasTexture(haloCanvas);
    const haloMat = new THREE.SpriteMaterial({
      map: haloTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.haloSprite = new THREE.Sprite(haloMat);
    this.haloSprite.scale.set(1.8, 1.8, 1.0);
    this.scene.add(this.haloSprite);
  }

  _setupBloom() {
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.32,
      0.30,
      0.85,
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
  }

  _updateCubeMap() {
    if (!this.orbMesh || !this.cubeCamera) return;
    this.orbMesh.visible = false;
    this.haloSprite.visible = false;
    this.cubeCamera.position.copy(this.orbMesh.position);
    this.cubeCamera.update(this.renderer, this.scene);
    this.orbMesh.visible = true;
    this.haloSprite.visible = true;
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

    // Update real-time blurry surface reflection cube map
    this._updateCubeMap();

    this.composer.render();
  }

  _updateParticleCloud(particles, moodState, theme) {
    const { px, py, pz, life, size, hue, doppler, count } = particles;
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

      let r = lerp(src[0], alt[0], t);
      let g = lerp(src[1], alt[1], t);
      let b = lerp(src[2], alt[2], t);

      const dop = doppler[i] || 0;
      if (dop > 0) {
        b = Math.min(1.0, b + dop * 0.25);
      } else if (dop < 0) {
        r = Math.min(1.0, r - dop * 0.25);
      }

      this._pColors[i3]     = r;
      this._pColors[i3 + 1] = g;
      this._pColors[i3 + 2] = b;

      this._pSizes[i] = size[i] * (0.24 + moodState.energy * 0.14);
      this._pLives[i] = life[i];
    }

    this.particleMesh.material.uniforms.uAlpha.value = theme.particleAlpha * 0.95;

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

      this._smoothedSpectrum[i] = lerp(this._smoothedSpectrum[i] || 0, rawInt, 0.18);
      const intensity = this._smoothedSpectrum[i];

      const innerR = FREQ_RADIUS;
      const outerR = FREQ_RADIUS + intensity * 0.9;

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
      const r     = WAVE_RADIUS + w * 0.5;

      this._wavePositions[i * 3]     = Math.cos(angle) * r;
      this._wavePositions[i * 3 + 1] = Math.sin(angle) * r;
      this._wavePositions[i * 3 + 2] = 0;
    }
    this._waveGeo.attributes.position.needsUpdate = true;
  }

  _updateCenterOrb(moodState, theme) {
    const beatBonus = (moodState.beatEnvelope ?? 0) * 0.12 + moodState.energy * 0.14;
    const targetScale = 1.0 + beatBonus;

    this.orbMesh.scale.setScalar(lerp(this.orbMesh.scale.x, targetScale, 0.06));

    // Pulse outer halo sprite with beat & scale
    this.haloSprite.scale.setScalar(1.6 + targetScale * 0.3);

    // Slowly rotate the tilted accretion orbit disk
    if (this.orbitGroup) {
      this.orbitGroup.rotation.z += 0.0015 + moodState.speed * 0.002;
    }
  }

  _updateCamera(moodState, dt) {
    const t = this._time;
    this._camTargetX = Math.sin(t * 0.05) * 0.2;
    this._camTargetY = Math.cos(t * 0.03) * 0.15;

    this.camera.position.x = lerp(this.camera.position.x, this._camTargetX, 0.015);
    this.camera.position.y = lerp(this.camera.position.y, this._camTargetY, 0.015);
    this.camera.lookAt(0, 0, 0);
  }

  _updateBackground(moodState, theme) {
    const b = theme.bgBrightness ?? 0;
    this.scene.background.setRGB(b * 0.2, b * 0.2, b * 0.4);
  }

  _updateBloom(theme) {
    const targetStrength = Math.min(0.35, theme.bloomStrength);
    this.bloomPass.strength = lerp(this.bloomPass.strength, targetStrength, 0.03);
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
