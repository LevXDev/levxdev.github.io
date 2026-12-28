import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/**
 * LevXDev WebGL Pro Max — High-Density Interactive 3D Particle Sculpture
 * Path A: Three.js r188 WebGL2 + GPU GLSL Particle Morphing + Studio PMREM IBL
 * Calibration: CINEMA_LEVEL=3 | SHADER_COMPLEXITY=3 | FPS_FLOOR=60
 */

const MOODS = {
  emerald: {
    bg: new THREE.Color(0x020405),
    coreA: new THREE.Color(0x059669),
    coreB: new THREE.Color(0x34d399),
    coreHot: new THREE.Color(0xd1fae5),
    ring: new THREE.Color(0x34d399),
    gridA: new THREE.Color(0x065f46),
    gridB: new THREE.Color(0x34d399),
    lightRim: new THREE.Color(0x34d399),
    lightBounce: new THREE.Color(0x10b981),
    particleA: new THREE.Color(0x34d399),
    particleB: new THREE.Color(0xe6fff5),
  },
  chrome: {
    bg: new THREE.Color(0x020307),
    coreA: new THREE.Color(0x2563eb),
    coreB: new THREE.Color(0x93c5fd),
    coreHot: new THREE.Color(0xf0f9ff),
    ring: new THREE.Color(0xbae6fd),
    gridA: new THREE.Color(0x1e3a8a),
    gridB: new THREE.Color(0x93c5fd),
    lightRim: new THREE.Color(0x93c5fd),
    lightBounce: new THREE.Color(0x3b82f6),
    particleA: new THREE.Color(0x93c5fd),
    particleB: new THREE.Color(0xf8fafc),
  },
  obsidian: {
    bg: new THREE.Color(0x020203),
    coreA: new THREE.Color(0x52525b),
    coreB: new THREE.Color(0xe4e4e7),
    coreHot: new THREE.Color(0xffffff),
    ring: new THREE.Color(0xf4f4f5),
    gridA: new THREE.Color(0x3f3f46),
    gridB: new THREE.Color(0xd4d4d8),
    lightRim: new THREE.Color(0xe4e4e7),
    lightBounce: new THREE.Color(0x71717a),
    particleA: new THREE.Color(0xd4d4d8),
    particleB: new THREE.Color(0xffffff),
  },
};

function initWebGLStage() {
  const canvas = document.getElementById('webgl-stage');
  if (!canvas) return null;

  const isMobile = window.matchMedia('(max-width: 900px)').matches;
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = reducedMotionQuery.matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isMobile,
      powerPreference: 'high-performance',
      alpha: false,
      stencil: false,
    });
  } catch {
    canvas.style.display = 'none';
    return null;
  }

  let maxDpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(maxDpr);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.24;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const activeBg = MOODS.emerald.bg.clone();
  scene.background = activeBg;
  const sceneFog = new THREE.FogExp2(activeBg.getHex(), 0.048);
  scene.fog = sceneFog;

  const camera = new THREE.PerspectiveCamera(
    isMobile ? 54 : 44,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.1,
    100
  );

  // Studio PMREM IBL via RoomEnvironment (zero external .hdr files, zero AmbientLight blowout)
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.9;

  // Directional Studio Key + Dynamic Accent Rim + Subtle Under-Bounce PointLight
  const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.8);
  keyLight.position.set(5.5, 7.5, 6.2);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x34d399, 2.7);
  rimLight.position.set(-6.5, 3.2, -5.0);
  scene.add(rimLight);

  const bounceLight = new THREE.PointLight(0x10b981, 1.5, 18, 1.6);
  bounceLight.position.set(0.0, -3.2, 2.4);
  scene.add(bounceLight);

  // ==================== SCROLL-SCRUBBED CATMULL-ROM CAMERA SPLINE ====================
  const camCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0.0, 1.15, isMobile ? 9.1 : 7.55),
      new THREE.Vector3(3.45, 1.58, isMobile ? 7.7 : 6.15),
      new THREE.Vector3(-3.65, 0.85, isMobile ? 7.0 : 5.7),
      new THREE.Vector3(2.2, 2.75, isMobile ? 6.5 : 5.1),
      new THREE.Vector3(0.0, 0.65, isMobile ? 6.7 : 5.4),
    ],
    false,
    'catmullrom',
    0.5
  );

  const lookCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0.0, 0.16, 0.0),
      new THREE.Vector3(-0.32, 0.18, 0.0),
      new THREE.Vector3(0.32, -0.14, 0.0),
      new THREE.Vector3(0.0, -0.25, 0.0),
      new THREE.Vector3(0.0, 0.16, 0.0),
    ],
    false,
    'catmullrom',
    0.5
  );

  // ==================== HERO PROCEDURAL PARTICLE SCULPTURE RIG ====================
  const heroRig = new THREE.Group();
  heroRig.position.set(0, isMobile ? 1.26 : 0.92, 0);
  scene.add(heroRig);

  // 1) HIGH-DENSITY MORPHING 3D DOT SCULPTURE (1 DRAW CALL — 9,200 DESKTOP / 3,600 MOBILE)
  const CORE_DOTS = isMobile ? 3600 : 9200;
  const posSphere = new Float32Array(CORE_DOTS * 3);
  const posTorus = new Float32Array(CORE_DOTS * 3);
  const posHelix = new Float32Array(CORE_DOTS * 3);
  const coreSeeds = new Float32Array(CORE_DOTS * 3);

  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < CORE_DOTS; i++) {
    const frac = (i + 0.5) / CORE_DOTS;
    const h = ((i * 0.61803398875) % 1);
    const h2 = ((i * 0.38196601125 + 0.27) % 1);

    // Target A (Hero): Concentric Fibonacci Crystal Sphere + Equatorial Energy Ribbon
    const yS = 1 - 2 * frac;
    const radAtY = Math.sqrt(Math.max(0, 1 - yS * yS));
    const thetaS = goldenAngle * i;
    // Layer 72% outer crisp shell, 20% inner core shell, 8% floating aura halo
    const shellR = i % 13 === 0
      ? 1.72 + h * 0.34
      : (i % 5 === 0 ? 0.88 + h * 0.14 : 1.38 + Math.sin(thetaS * 6.0) * 0.055);
    posSphere[i * 3] = Math.cos(thetaS) * radAtY * shellR;
    posSphere[i * 3 + 1] = yS * shellR;
    posSphere[i * 3 + 2] = Math.sin(thetaS) * radAtY * shellR;

    // Target B (Mid-Scroll): Satisfying Swirling Torus Vortex
    const uT = frac * Math.PI * 2 * 19.0;
    const vT = h * Math.PI * 2;
    const majorR = 1.65;
    const minorR = 0.44 + 0.16 * Math.sin(uT * 0.35);
    posTorus[i * 3] = (majorR + minorR * Math.cos(vT)) * Math.cos(uT);
    posTorus[i * 3 + 1] = minorR * Math.sin(vT) * 1.15;
    posTorus[i * 3 + 2] = (majorR + minorR * Math.cos(vT)) * Math.sin(uT);

    // Target C (Lower-Scroll): Double-Strand Galaxy / DNA Vortex Disc
    const arm = i % 3;
    const armAngle = frac * Math.PI * 10.0 + (arm * Math.PI * 2) / 3;
    const discR = 0.42 + Math.pow(frac, 0.72) * 2.25;
    const spread = (h2 - 0.5) * 0.36;
    posHelix[i * 3] = Math.cos(armAngle) * discR + spread * 0.4;
    posHelix[i * 3 + 1] = Math.sin(discR * 2.2) * 0.38 + spread;
    posHelix[i * 3 + 2] = Math.sin(armAngle) * discR + (h - 0.5) * 0.25;

    // Seeds: x = phase, y = size weight, z = hot-sparkle flag
    coreSeeds[i * 3] = h;
    coreSeeds[i * 3 + 1] = 0.65 + h2 * 1.35;
    coreSeeds[i * 3 + 2] = i % 9 === 0 ? 1.0 : (i % 3 === 0 ? 0.45 : 0.0);
  }

  const coreDotsGeo = new THREE.BufferGeometry();
  coreDotsGeo.setAttribute('position', new THREE.BufferAttribute(posSphere, 3));
  coreDotsGeo.setAttribute('aTorus', new THREE.BufferAttribute(posTorus, 3));
  coreDotsGeo.setAttribute('aHelix', new THREE.BufferAttribute(posHelix, 3));
  coreDotsGeo.setAttribute('aSeed', new THREE.BufferAttribute(coreSeeds, 3));

  const coreUniforms = {
    uTime: { value: 0 },
    uScroll: { value: 0 },
    uShock: { value: 0 },
    uMouseVel: { value: 0 },
    uMouse3D: { value: new THREE.Vector3(99, 99, 0) },
    uMouseActive: { value: 0 },
    uPixelRatio: { value: maxDpr },
    uColorA: { value: MOODS.emerald.coreA.clone() },
    uColorB: { value: MOODS.emerald.coreB.clone() },
    uColorHot: { value: MOODS.emerald.coreHot.clone() },
  };

  const coreDotsMat = new THREE.ShaderMaterial({
    uniforms: coreUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aTorus;
      attribute vec3 aHelix;
      attribute vec3 aSeed;

      uniform float uTime;
      uniform float uScroll;
      uniform float uShock;
      uniform float uMouseVel;
      uniform vec3 uMouse3D;
      uniform float uMouseActive;
      uniform float uPixelRatio;

      varying float vMix;
      varying float vSpark;
      varying float vHoverGlow;
      varying float vDepth;

      void main() {
        // Smooth 3-stage scroll morph: Fibonacci Sphere -> Torus Vortex -> Galaxy Disc
        float m1 = smoothstep(0.08, 0.48, uScroll);
        float m2 = smoothstep(0.55, 0.94, uScroll);
        vec3 basePos = mix(position, aTorus, m1);
        basePos = mix(basePos, aHelix, m2);

        // Organic harmonic breathing wave traveling across the dot surface
        float wave = sin(basePos.x * 2.6 + uTime * 1.35) * cos(basePos.y * 2.4 - uTime * 1.1) * sin(basePos.z * 2.5 + uTime * 0.9);
        float pulseRing = sin(length(basePos) * 4.2 - uTime * 2.4 + aSeed.x * 3.0);
        vec3 dir = normalize(basePos + vec3(0.0001));
        vec3 pos = basePos + dir * (wave * 0.115 + pulseRing * 0.025);

        // Satisfying spherical shockwave burst on click / Pulse
        float shockRipple = sin(length(basePos) * 3.8 - uTime * 7.0) * 0.14 + 0.86;
        pos += dir * (uShock * 0.92 * shockRipple * (0.65 + aSeed.x * 0.7));

        // Tactile GPU mouse-hover parting + swirl vortex right around cursor!
        vec3 toDot = pos - uMouse3D;
        float distM = length(toDot);
        float influence = smoothstep(1.95, 0.0, distM) * uMouseActive;
        if (influence > 0.001) {
          vec3 pushDir = normalize(toDot + vec3(0.0001));
          vec3 swirl = normalize(cross(pushDir, vec3(0.0, 0.0, 1.0)) + vec3(0.0001));
          float boost = 0.58 + min(uMouseVel, 1.8) * 0.34;
          pos += pushDir * (influence * influence * boost);
          pos += swirl * (influence * 0.28 * sin(uTime * 3.0 + aSeed.x * 6.28));
        }

        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPos;

        float baseSize = (10.5 + aSeed.y * 12.5 + aSeed.z * 9.0) * uPixelRatio;
        float sizeBoost = 1.0 + influence * 0.65 + uShock * 0.42;
        gl_PointSize = clamp((baseSize * sizeBoost) / max(-mvPos.z, 1.4), 1.6, 18.0);

        vMix = clamp(0.5 + wave * 0.5 + aSeed.x * 0.25, 0.0, 1.0);
        vSpark = aSeed.z;
        vHoverGlow = influence;
        vDepth = clamp((-mvPos.z - 2.5) / 10.0, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uShock;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform vec3 uColorHot;

      varying float vMix;
      varying float vSpark;
      varying float vHoverGlow;
      varying float vDepth;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;

        // Razor-crisp bright pinpoint core + soft luminous halo
        float core = smoothstep(0.5, 0.08, d);
        float pinpoint = pow(max(0.0, 1.0 - d * 2.0), 3.4);

        vec3 col = mix(uColorA, uColorB, vMix);
        col = mix(col, uColorHot, clamp(vSpark * 0.55 + pinpoint * 0.52 + vHoverGlow * 0.72 + uShock * 0.38, 0.0, 1.0));

        float alpha = (core * 0.68 + pinpoint * 0.55) * mix(1.0, 0.42, vDepth);
        gl_FragColor = vec4(col * (1.05 + vHoverGlow * 0.65 + uShock * 0.4), clamp(alpha, 0.0, 0.96));
      }
    `,
  });

  const coreDotsMesh = new THREE.Points(coreDotsGeo, coreDotsMat);
  heroRig.add(coreDotsMesh);

  // 2) PRECISION DOTTED ORBITAL RINGS (1 DRAW CALL — 2,800 DESKTOP / 1,200 MOBILE)
  const RING_DOTS = isMobile ? 1200 : 2800;
  const ringPositions = new Float32Array(RING_DOTS * 3);
  const ringMeta = new Float32Array(RING_DOTS * 3); // x = angle, y = ringIndex, z = size

  const ringSpecs = [
    { r: 1.96, tiltX: Math.PI * 0.36, tiltY: 0.22, spread: 0.045 },
    { r: 2.34, tiltX: -Math.PI * 0.28, tiltY: -0.4, spread: 0.055 },
    { r: 2.68, tiltX: Math.PI * 0.46, tiltY: -0.14, spread: 0.038 },
  ];
  const ringEuler = new THREE.Euler();
  const ringVec = new THREE.Vector3();

  for (let i = 0; i < RING_DOTS; i++) {
    const rIdx = i % 3;
    const spec = ringSpecs[rIdx];
    const t = Math.floor(i / 3) / Math.ceil(RING_DOTS / 3);
    const angle = t * Math.PI * 2;
    const jitterR = (((i * 0.7548776662) % 1) - 0.5) * spec.spread;
    const jitterZ = (((i * 0.5698402909) % 1) - 0.5) * spec.spread * 0.8;

    ringVec.set(
      Math.cos(angle) * (spec.r + jitterR),
      Math.sin(angle) * (spec.r + jitterR),
      jitterZ
    );
    ringEuler.set(spec.tiltX, spec.tiltY, 0);
    ringVec.applyEuler(ringEuler);

    ringPositions[i * 3] = ringVec.x;
    ringPositions[i * 3 + 1] = ringVec.y;
    ringPositions[i * 3 + 2] = ringVec.z;

    ringMeta[i * 3] = angle;
    ringMeta[i * 3 + 1] = rIdx;
    ringMeta[i * 3 + 2] = 0.75 + ((i * 0.61803398875) % 1) * 1.15;
  }

  const ringDotsGeo = new THREE.BufferGeometry();
  ringDotsGeo.setAttribute('position', new THREE.BufferAttribute(ringPositions, 3));
  ringDotsGeo.setAttribute('aMeta', new THREE.BufferAttribute(ringMeta, 3));

  const ringDotsUniforms = {
    uTime: { value: 0 },
    uShock: { value: 0 },
    uPixelRatio: { value: maxDpr },
    uColor: { value: MOODS.emerald.ring.clone() },
    uColorHot: { value: MOODS.emerald.coreHot.clone() },
  };

  const ringDotsMat = new THREE.ShaderMaterial({
    uniforms: ringDotsUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aMeta;
      uniform float uTime;
      uniform float uShock;
      uniform float uPixelRatio;
      varying float vPulse;

      void main() {
        float dirSign = mod(aMeta.y, 2.0) < 0.5 ? 1.0 : -1.0;
        float speed = 0.42 + aMeta.y * 0.14;
        float spin = uTime * speed * dirSign;

        // Subtle orbital spin around Y + shockwave radial bloom
        float c = cos(spin * 0.35);
        float s = sin(spin * 0.35);
        vec3 p = position;
        p.xz = mat2(c, -s, s, c) * p.xz;
        p *= 1.0 + uShock * (0.14 + aMeta.y * 0.04);

        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPos;

        // Traveling comet energy pulses racing around each dotted ring
        float wave = pow(0.5 + 0.5 * sin(aMeta.x * 2.0 - uTime * (2.2 + aMeta.y * 0.6) * dirSign), 5.0);
        vPulse = wave;

        float sz = (9.0 + aMeta.z * 7.0 + wave * 11.0) * uPixelRatio;
        gl_PointSize = clamp(sz / max(-mvPos.z, 1.5), 1.4, 15.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uShock;
      uniform vec3 uColor;
      uniform vec3 uColorHot;
      varying float vPulse;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float dotSoft = pow(max(0.0, 1.0 - d * 2.0), 2.1);
        vec3 col = mix(uColor, uColorHot, clamp(vPulse * 0.78 + uShock * 0.4, 0.0, 1.0));
        float alpha = dotSoft * (0.38 + vPulse * 0.62 + uShock * 0.25);
        gl_FragColor = vec4(col * (1.0 + vPulse * 0.55), clamp(alpha, 0.0, 0.98));
      }
    `,
  });
  const ringDotsMesh = new THREE.Points(ringDotsGeo, ringDotsMat);
  heroRig.add(ringDotsMesh);

  // 3) Hairline Brushed-Titanium Studio Gimbal Ring (PBR Specular Accent via RoomEnvironment IBL)
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xdbe2ec,
    metalness: 0.95,
    roughness: 0.16,
  });
  const gimbalGeo = new THREE.TorusGeometry(2.14, 0.012, 14, 110);
  const gimbalRing = new THREE.Mesh(gimbalGeo, metalMat);
  gimbalRing.rotation.set(Math.PI * 0.38, 0.18, 0);
  heroRig.add(gimbalRing);

  // 4) INSTANCED MICRO-CRYSTAL SWARM WITH SPRING PHYSICS (1 DRAW CALL — 120 DESKTOP / 52 MOBILE)
  const SWARM_COUNT = isMobile ? 52 : 120;
  const shardGeo = new THREE.OctahedronGeometry(0.042, 0);
  const shardMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.9,
    roughness: 0.2,
  });
  const swarmMesh = new THREE.InstancedMesh(shardGeo, shardMat, SWARM_COUNT);
  swarmMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const swarmData = new Array(SWARM_COUNT);
  const tmpObj = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  for (let i = 0; i < SWARM_COUNT; i++) {
    const t = i / SWARM_COUNT;
    const radius = 1.88 + (i % 9) * 0.19 + Math.sin(i * 1.9) * 0.16;
    const angle = t * Math.PI * 2 + (i % 5) * 0.32;
    const incl = ((i % 11) - 5) * 0.22;
    const speed = (0.14 + (i % 6) * 0.04) * (i % 2 === 0 ? 1 : -1);
    const scale = 0.45 + (i % 4) * 0.24;
    const bx = Math.cos(angle) * radius;
    const by = Math.sin(angle * 2.0) * Math.sin(incl) * 0.92;
    const bz = Math.sin(angle) * radius * Math.cos(incl);

    swarmData[i] = {
      radius,
      angle,
      incl,
      speed,
      scale,
      x: bx,
      y: by,
      z: bz,
      vx: 0,
      vy: 0,
      vz: 0,
      isAccent: i % 3 === 0,
    };

    tmpColor.setHex(i % 3 === 0 ? 0x34d399 : 0xe2e8f0);
    swarmMesh.setColorAt(i, tmpColor);

    tmpObj.position.set(bx, by, bz);
    tmpObj.scale.setScalar(scale);
    tmpObj.updateMatrix();
    swarmMesh.setMatrixAt(i, tmpObj.matrix);
  }
  if (swarmMesh.instanceColor) swarmMesh.instanceColor.needsUpdate = true;
  heroRig.add(swarmMesh);

  // 5) DOTTED TOPOGRAPHICAL WAVE OCEAN HORIZON (1 DRAW CALL — 6,400 DESKTOP / 1,764 MOBILE)
  const WAVE_GRID = isMobile ? 42 : 80;
  const WAVE_COUNT = WAVE_GRID * WAVE_GRID;
  const wavePositions = new Float32Array(WAVE_COUNT * 3);
  const waveSpan = 32;
  let wi = 0;
  for (let iz = 0; iz < WAVE_GRID; iz++) {
    for (let ix = 0; ix < WAVE_GRID; ix++) {
      const fx = (ix / (WAVE_GRID - 1) - 0.5) * waveSpan;
      const fz = (iz / (WAVE_GRID - 1) - 0.5) * waveSpan;
      wavePositions[wi * 3] = fx;
      wavePositions[wi * 3 + 1] = 0;
      wavePositions[wi * 3 + 2] = fz;
      wi++;
    }
  }

  const waveGeo = new THREE.BufferGeometry();
  waveGeo.setAttribute('position', new THREE.BufferAttribute(wavePositions, 3));

  const waveUniforms = {
    uTime: { value: 0 },
    uScroll: { value: 0 },
    uShock: { value: 0 },
    uPixelRatio: { value: maxDpr },
    uColorA: { value: MOODS.emerald.gridA.clone() },
    uColorB: { value: MOODS.emerald.gridB.clone() },
  };

  const waveMat = new THREE.ShaderMaterial({
    uniforms: waveUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uScroll;
      uniform float uShock;
      uniform float uPixelRatio;
      varying float vElev;
      varying float vFade;

      void main() {
        vec3 p = position;
        vec2 q = p.xz + vec2(0.0, uScroll * 4.5);
        float w1 = sin(q.x * 0.42 + uTime * 0.85) * cos(q.y * 0.36 - uTime * 0.62);
        float w2 = sin((q.x * 0.24 - q.y * 0.28) + uTime * 0.55) * 0.58;
        float r = length(p.xz);
        float shockRing = sin(r * 1.45 - uTime * 5.2) * exp(-r * 0.16) * uShock * 1.05;
        float elev = (w1 + w2) * 0.52 + shockRing;
        p.y += elev;

        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPos;

        vElev = clamp((elev + 0.85) / 1.7, 0.0, 1.0);
        vFade = smoothstep(16.0, 2.2, r);
        float sz = (8.5 + vElev * 9.5 + uShock * 4.0) * uPixelRatio;
        gl_PointSize = clamp(sz / max(-mvPos.z, 1.8), 1.3, 12.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uShock;
      varying float vElev;
      varying float vFade;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float soft = pow(max(0.0, 1.0 - d * 2.0), 2.0);
        vec3 col = mix(uColorA, uColorB, vElev);
        float alpha = soft * vFade * (0.28 + vElev * 0.55 + uShock * 0.25);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * (1.0 + vElev * 0.45), clamp(alpha, 0.0, 0.88));
      }
    `,
  });

  const waveDotsMesh = new THREE.Points(waveGeo, waveMat);
  waveDotsMesh.position.set(0, -2.18, 0);
  scene.add(waveDotsMesh);

  // 6) DEEP AMBIENT BOKEH STARFIELD (1 DRAW CALL — 1,400 DESKTOP / 500 MOBILE)
  const PARTICLE_COUNT = isMobile ? 500 : 1400;
  const particlePositions = new Float32Array(PARTICLE_COUNT * 3);
  const particleSeeds = new Float32Array(PARTICLE_COUNT * 3);

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const u = ((i * 0.61803398875) % 1);
    const v = ((i * 0.38196601125 + 0.13) % 1);
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const r = 4.4 + ((i * 1.3247179572) % 1) * 14.5;

    particlePositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    particlePositions[i * 3 + 1] = r * Math.cos(phi) * 0.68 + 0.4;
    particlePositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    particleSeeds[i * 3] = ((i * 0.7548776662) % 1);
    particleSeeds[i * 3 + 1] = 0.65 + ((i * 0.5698402909) % 1) * 1.6;
    particleSeeds[i * 3 + 2] = (i % 4 === 0) ? 1.0 : 0.0;
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  particleGeo.setAttribute('aSeed', new THREE.BufferAttribute(particleSeeds, 3));

  const particleUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: maxDpr },
    uShock: { value: 0 },
    uColorA: { value: MOODS.emerald.particleA.clone() },
    uColorB: { value: MOODS.emerald.particleB.clone() },
  };

  const particleMat = new THREE.ShaderMaterial({
    uniforms: particleUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uShock;
      varying float vMix;
      varying float vTwinkle;

      void main() {
        vec3 pos = position;
        float t = uTime * (0.16 + aSeed.x * 0.18);
        pos.y += sin(t + pos.x * 0.35) * 0.26;
        pos.x += cos(t * 0.8 + pos.z * 0.25) * 0.16;
        pos += normalize(pos + vec3(0.0001)) * (uShock * 0.52);

        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPos;
        float size = (aSeed.y * 12.5 + aSeed.z * 7.5) * uPixelRatio;
        gl_PointSize = clamp(size / max(-mvPos.z, 1.5), 1.4, 18.0);
        vMix = aSeed.z;
        vTwinkle = 0.45 + 0.55 * sin(uTime * (1.2 + aSeed.x * 2.0) + aSeed.x * 25.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying float vMix;
      varying float vTwinkle;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float soft = pow(1.0 - d * 2.0, 2.2);
        vec3 col = mix(uColorB, uColorA, vMix);
        gl_FragColor = vec4(col, soft * vTwinkle * 0.68);
      }
    `,
  });

  const particleField = new THREE.Points(particleGeo, particleMat);
  scene.add(particleField);

  // ==================== INTERACTION STATE (ZERO PER-FRAME ALLOCATIONS) ====================
  let currentMood = 'emerald';
  let targetMood = MOODS.emerald;
  let scrollTarget = 0;
  let scrollSmooth = 0;
  let pointerTargetX = 0;
  let pointerTargetY = 0;
  let pointerSmoothX = 0;
  let pointerSmoothY = 0;
  let pointerVel = 0;
  let pointerActiveTarget = 0;
  let pointerActiveSmooth = 0;
  let shockStrength = 0;

  const camTargetPos = new THREE.Vector3();
  const lookTargetPos = new THREE.Vector3();
  const camCurrentLook = new THREE.Vector3(0, 0.16, 0);
  const raycaster = new THREE.Raycaster();
  const pointerNdc2 = new THREE.Vector2();
  const interactPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const planeNormal = new THREE.Vector3();
  const hitWorld = new THREE.Vector3();
  const localMouse = new THREE.Vector3();
  const invRigMatrix = new THREE.Matrix4();

  const readScrollProgress = () => {
    const maxY = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    scrollTarget = Math.min(1, Math.max(0, window.scrollY / maxY));
  };
  readScrollProgress();
  scrollSmooth = scrollTarget;

  camCurve.getPointAt(scrollSmooth, camTargetPos);
  lookCurve.getPointAt(scrollSmooth, lookTargetPos);
  camera.position.copy(camTargetPos);
  camCurrentLook.copy(lookTargetPos);
  camera.lookAt(camCurrentLook);

  // ==================== EVENT LISTENERS ====================
  const onScroll = () => {
    readScrollProgress();
    if (reducedMotion) renderSingleFrame(0);
  };

  const onPointerMove = (e) => {
    const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
    const dx = nx - pointerTargetX;
    const dy = ny - pointerTargetY;
    pointerVel = Math.min(2.4, pointerVel + Math.hypot(dx, dy) * 4.2);
    pointerTargetX = nx;
    pointerTargetY = ny;
    pointerActiveTarget = 1;
  };

  const onPointerLeave = () => {
    pointerActiveTarget = 0;
  };

  const triggerPulse = (strength = 1.0) => {
    shockStrength = Math.min(1.65, Math.max(shockStrength, strength));
    for (let i = 0; i < SWARM_COUNT; i++) {
      const s = swarmData[i];
      const len = Math.max(0.01, Math.hypot(s.x, s.y, s.z));
      const kick = (2.8 + (i % 5) * 0.45) * strength;
      s.vx += (s.x / len) * kick;
      s.vy += (s.y / len) * kick + ((i % 2 === 0 ? 1 : -1) * 0.4);
      s.vz += (s.z / len) * kick;
    }
    if (reducedMotion) renderSingleFrame(0);
  };

  const onPointerDown = (e) => {
    if (e.target && e.target.closest && e.target.closest('a, button, input, .cmd-box, .lightbox-inner')) {
      return;
    }
    triggerPulse(0.95);
  };

  const onResize = () => {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    maxDpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(maxDpr);
    renderer.setSize(w, h, false);
    coreUniforms.uPixelRatio.value = maxDpr;
    ringDotsUniforms.uPixelRatio.value = maxDpr;
    waveUniforms.uPixelRatio.value = maxDpr;
    particleUniforms.uPixelRatio.value = maxDpr;
    camera.aspect = w / h;
    camera.fov = w <= 900 ? 54 : 44;
    camera.updateProjectionMatrix();
    readScrollProgress();
    if (reducedMotion) renderSingleFrame(0);
  };

  let rafId = 0;
  let contextLost = false;
  let disposed = false;
  let elapsed = 0;
  let lastNow = performance.now();
  let avgFrameMs = 16.6;
  let perfSampleCount = 0;
  let perfDegraded = false;

  const applyMoodImmediate = () => {
    activeBg.copy(targetMood.bg);
    sceneFog.color.copy(targetMood.bg);
    coreUniforms.uColorA.value.copy(targetMood.coreA);
    coreUniforms.uColorB.value.copy(targetMood.coreB);
    coreUniforms.uColorHot.value.copy(targetMood.coreHot);
    ringDotsUniforms.uColor.value.copy(targetMood.ring);
    ringDotsUniforms.uColorHot.value.copy(targetMood.coreHot);
    waveUniforms.uColorA.value.copy(targetMood.gridA);
    waveUniforms.uColorB.value.copy(targetMood.gridB);
    rimLight.color.copy(targetMood.lightRim);
    bounceLight.color.copy(targetMood.lightBounce);
    particleUniforms.uColorA.value.copy(targetMood.particleA);
    particleUniforms.uColorB.value.copy(targetMood.particleB);
  };

  const setMood = (name) => {
    if (!MOODS[name]) return currentMood;
    currentMood = name;
    targetMood = MOODS[name];
    for (let i = 0; i < SWARM_COUNT; i++) {
      if (swarmData[i].isAccent) {
        swarmMesh.setColorAt(i, targetMood.coreB);
      }
    }
    if (swarmMesh.instanceColor) swarmMesh.instanceColor.needsUpdate = true;
    triggerPulse(0.7);
    if (reducedMotion) {
      applyMoodImmediate();
      renderSingleFrame(0);
    }
    return currentMood;
  };

  const renderSingleFrame = (dt) => {
    if (disposed || contextLost) return;

    elapsed += dt;

    const colorLerp = dt > 0 ? Math.min(1, dt * 4.4) : 1;
    activeBg.lerp(targetMood.bg, colorLerp);
    sceneFog.color.copy(activeBg);
    coreUniforms.uColorA.value.lerp(targetMood.coreA, colorLerp);
    coreUniforms.uColorB.value.lerp(targetMood.coreB, colorLerp);
    coreUniforms.uColorHot.value.lerp(targetMood.coreHot, colorLerp);
    ringDotsUniforms.uColor.value.lerp(targetMood.ring, colorLerp);
    ringDotsUniforms.uColorHot.value.lerp(targetMood.coreHot, colorLerp);
    waveUniforms.uColorA.value.lerp(targetMood.gridA, colorLerp);
    waveUniforms.uColorB.value.lerp(targetMood.gridB, colorLerp);
    rimLight.color.lerp(targetMood.lightRim, colorLerp);
    bounceLight.color.lerp(targetMood.lightBounce, colorLerp);
    particleUniforms.uColorA.value.lerp(targetMood.particleA, colorLerp);
    particleUniforms.uColorB.value.lerp(targetMood.particleB, colorLerp);

    const damp = dt > 0 ? 1 - Math.exp(-6.8 * dt) : 1;
    scrollSmooth += (scrollTarget - scrollSmooth) * damp;
    pointerSmoothX += (pointerTargetX - pointerSmoothX) * damp;
    pointerSmoothY += (pointerTargetY - pointerSmoothY) * damp;
    pointerActiveSmooth += (pointerActiveTarget - pointerActiveSmooth) * damp;
    pointerVel *= Math.exp(-4.8 * dt);
    shockStrength *= Math.exp(-2.6 * dt);

    // Sculptural motion
    coreDotsMesh.rotation.y = elapsed * 0.22 + pointerSmoothX * 0.36;
    coreDotsMesh.rotation.x = Math.sin(elapsed * 0.32) * 0.16 - pointerSmoothY * 0.24;

    ringDotsMesh.rotation.y = -elapsed * 0.12 - pointerSmoothX * 0.18;
    ringDotsMesh.rotation.x = pointerSmoothY * 0.14;

    gimbalRing.rotation.z = elapsed * 0.34;
    gimbalRing.rotation.x = Math.PI * 0.38 + Math.sin(elapsed * 0.45) * 0.14 + pointerSmoothY * 0.2;

    heroRig.position.y = (window.innerWidth <= 900 ? 1.26 : 0.92) + Math.sin(elapsed * 0.85) * 0.11 - scrollSmooth * 0.36;
    heroRig.updateMatrixWorld(true);

    // Scroll spline camera + pointer parallax
    camCurve.getPointAt(scrollSmooth, camTargetPos);
    lookCurve.getPointAt(scrollSmooth, lookTargetPos);
    camTargetPos.x += pointerSmoothX * 0.56;
    camTargetPos.y += pointerSmoothY * 0.3;
    camera.position.lerp(camTargetPos, dt > 0 ? Math.min(1, dt * 6.0) : 1);
    camCurrentLook.lerp(lookTargetPos, dt > 0 ? Math.min(1, dt * 6.0) : 1);
    camera.lookAt(camCurrentLook);
    camera.updateMatrixWorld(true);

    // Accurate raycast onto camera-facing plane through heroRig center for GPU dot parting
    pointerNdc2.set(pointerSmoothX, pointerSmoothY);
    raycaster.setFromCamera(pointerNdc2, camera);
    camera.getWorldDirection(planeNormal).negate();
    interactPlane.setFromNormalAndCoplanarPoint(planeNormal, heroRig.position);
    if (raycaster.ray.intersectPlane(interactPlane, hitWorld)) {
      invRigMatrix.copy(coreDotsMesh.matrixWorld).invert();
      localMouse.copy(hitWorld).applyMatrix4(invRigMatrix);
      coreUniforms.uMouse3D.value.copy(localMouse);
    }

    // Update GPU shader uniforms
    coreUniforms.uTime.value = elapsed;
    coreUniforms.uScroll.value = scrollSmooth;
    coreUniforms.uShock.value = shockStrength;
    coreUniforms.uMouseVel.value = pointerVel;
    coreUniforms.uMouseActive.value = pointerActiveSmooth;

    ringDotsUniforms.uTime.value = elapsed;
    ringDotsUniforms.uShock.value = shockStrength;

    waveUniforms.uTime.value = elapsed;
    waveUniforms.uScroll.value = scrollSmooth;
    waveUniforms.uShock.value = shockStrength;

    particleUniforms.uTime.value = elapsed;
    particleUniforms.uShock.value = shockStrength;

    // Update spring-physics micro-crystal swarm (zero allocations)
    const stepDt = Math.min(dt || 0.016, 0.033);
    const stiffness = 14.5;
    const damping = Math.exp(-4.6 * stepDt);
    const hitLocalX = hitWorld.x - heroRig.position.x;
    const hitLocalY = hitWorld.y - heroRig.position.y;

    for (let i = 0; i < SWARM_COUNT; i++) {
      const s = swarmData[i];
      s.angle += s.speed * stepDt;

      const tx = Math.cos(s.angle) * s.radius;
      const ty = Math.sin(s.angle * 2.0) * Math.sin(s.incl) * 0.92;
      const tz = Math.sin(s.angle) * s.radius * Math.cos(s.incl);

      s.vx += (tx - s.x) * stiffness * stepDt;
      s.vy += (ty - s.y) * stiffness * stepDt;
      s.vz += (tz - s.z) * stiffness * stepDt;

      if (pointerActiveSmooth > 0.02) {
        const rx = s.x - hitLocalX;
        const ry = s.y - hitLocalY;
        const dSq = rx * rx + ry * ry;
        if (dSq < 2.6 && dSq > 0.0001) {
          const dist = Math.sqrt(dSq);
          const inv = (1.62 - dist) * 5.2 * pointerActiveSmooth * stepDt;
          s.vx += (rx / dist) * inv;
          s.vy += (ry / dist) * inv;
        }
      }

      s.vx *= damping;
      s.vy *= damping;
      s.vz *= damping;

      s.x += s.vx * stepDt;
      s.y += s.vy * stepDt;
      s.z += s.vz * stepDt;

      tmpObj.position.set(s.x, s.y, s.z);
      tmpObj.rotation.set(elapsed * 0.9 + i, elapsed * 0.7 + i * 0.5, 0);
      tmpObj.scale.setScalar(s.scale * (1.0 + shockStrength * 0.25));
      tmpObj.updateMatrix();
      swarmMesh.setMatrixAt(i, tmpObj.matrix);
    }
    swarmMesh.instanceMatrix.needsUpdate = true;

    particleField.rotation.y = elapsed * 0.022 + pointerSmoothX * 0.08;
    particleField.rotation.x = pointerSmoothY * 0.04;

    renderer.render(scene, camera);
  };

  const animate = (now) => {
    if (disposed || contextLost || reducedMotion) {
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(animate);

    const rawMs = now - lastNow;
    lastNow = now;
    const clampedDt = Math.min(Math.max(rawMs * 0.001, 0.001), 0.05);

    // Adaptive FPS_FLOOR guard: trim DPR / secondary dot counts cleanly on constrained GPUs
    if (!perfDegraded && rawMs > 0 && rawMs < 250) {
      avgFrameMs = avgFrameMs * 0.92 + rawMs * 0.08;
      perfSampleCount++;
      if (perfSampleCount > 45 && avgFrameMs > 28) {
        perfDegraded = true;
        maxDpr = 1;
        renderer.setPixelRatio(1);
        coreUniforms.uPixelRatio.value = 1;
        ringDotsUniforms.uPixelRatio.value = 1;
        waveUniforms.uPixelRatio.value = 1;
        particleUniforms.uPixelRatio.value = 1;
        coreDotsGeo.setDrawRange(0, Math.floor(CORE_DOTS * 0.65));
        particleGeo.setDrawRange(0, Math.floor(PARTICLE_COUNT * 0.5));
      }
    }

    renderSingleFrame(clampedDt);
  };

  const startLoop = () => {
    if (disposed || contextLost) return;
    if (reducedMotion) {
      renderSingleFrame(0);
      return;
    }
    if (!rafId) {
      lastNow = performance.now();
      rafId = requestAnimationFrame(animate);
    }
  };

  const onVisibilityChange = () => {
    if (document.hidden) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else {
      startLoop();
    }
  };

  const onContextLost = (e) => {
    e.preventDefault();
    contextLost = true;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const onContextRestored = () => {
    contextLost = false;
    startLoop();
  };

  const onReducedMotionChange = (e) => {
    reducedMotion = e.matches;
    if (reducedMotion) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      renderSingleFrame(0);
    } else {
      startLoop();
    }
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('mouseleave', onPointerLeave);
    window.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('resize', onResize);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    canvas.removeEventListener('webglcontextrestored', onContextRestored);
    if (reducedMotionQuery.removeEventListener) {
      reducedMotionQuery.removeEventListener('change', onReducedMotionChange);
    }

    coreDotsGeo.dispose();
    coreDotsMat.dispose();
    ringDotsGeo.dispose();
    ringDotsMat.dispose();
    gimbalGeo.dispose();
    metalMat.dispose();
    shardGeo.dispose();
    shardMat.dispose();
    swarmMesh.dispose();
    waveGeo.dispose();
    waveMat.dispose();
    particleGeo.dispose();
    particleMat.dispose();
    envRT.dispose();
    roomEnv.dispose();
    pmremGenerator.dispose();
    renderer.dispose();
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('mouseleave', onPointerLeave);
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  document.addEventListener('visibilitychange', onVisibilityChange);
  canvas.addEventListener('webglcontextlost', onContextLost, false);
  canvas.addEventListener('webglcontextrestored', onContextRestored, false);
  if (reducedMotionQuery.addEventListener) {
    reducedMotionQuery.addEventListener('change', onReducedMotionChange);
  }
  window.addEventListener('pagehide', dispose, { once: true });

  renderSingleFrame(0.016);
  canvas.classList.add('is-ready');
  startLoop();

  const api = {
    setMood,
    pulse: triggerPulse,
    dispose,
    getStats: () => ({
      ready: !disposed && !contextLost,
      mood: currentMood,
      totalDots: CORE_DOTS + RING_DOTS + WAVE_COUNT + PARTICLE_COUNT,
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      scrollProgress: Number(scrollSmooth.toFixed(3)),
      reducedMotion,
      dpr: renderer.getPixelRatio(),
    }),
  };

  window.__levWebGL = api;
  window.dispatchEvent(new CustomEvent('levwebgl:ready', { detail: api }));
  return api;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initWebGLStage, { once: true });
} else {
  initWebGLStage();
}
