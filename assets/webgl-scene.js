import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/**
 * LevXDev WebGL Pro Max Interactive 3D Stage
 * Path A: Three.js r188 WebGL2 + Procedural GLSL Shaders + Studio PMREM IBL
 * Calibration: CINEMA_LEVEL=3 | SHADER_COMPLEXITY=3 | FPS_FLOOR=60
 */

const MOODS = {
  emerald: {
    bg: new THREE.Color(0x020405),
    coreA: new THREE.Color(0x040b0a),
    coreB: new THREE.Color(0x0e4f3f),
    rim: new THREE.Color(0x34d399),
    wire: new THREE.Color(0x6ee7b7),
    ring: new THREE.Color(0x34d399),
    grid: new THREE.Color(0x10b981),
    lightRim: new THREE.Color(0x34d399),
    lightBounce: new THREE.Color(0x10b981),
    particleA: new THREE.Color(0x34d399),
    particleB: new THREE.Color(0xe2f7ef),
  },
  chrome: {
    bg: new THREE.Color(0x020307),
    coreA: new THREE.Color(0x070a12),
    coreB: new THREE.Color(0x283c5e),
    rim: new THREE.Color(0x93c5fd),
    wire: new THREE.Color(0xdbeafe),
    ring: new THREE.Color(0xbae6fd),
    grid: new THREE.Color(0x60a5fa),
    lightRim: new THREE.Color(0x93c5fd),
    lightBounce: new THREE.Color(0x3b82f6),
    particleA: new THREE.Color(0x93c5fd),
    particleB: new THREE.Color(0xf8fafc),
  },
  obsidian: {
    bg: new THREE.Color(0x020203),
    coreA: new THREE.Color(0x050506),
    coreB: new THREE.Color(0x26262a),
    rim: new THREE.Color(0xf4f4f5),
    wire: new THREE.Color(0xd4d4d8),
    ring: new THREE.Color(0xe4e4e7),
    grid: new THREE.Color(0xa1a1aa),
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
  const sceneFog = new THREE.FogExp2(activeBg.getHex(), 0.052);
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
  scene.environmentIntensity = 0.88;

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
      new THREE.Vector3(0.0, 1.18, isMobile ? 9.1 : 7.55),
      new THREE.Vector3(3.35, 1.62, isMobile ? 7.7 : 6.25),
      new THREE.Vector3(-3.6, 0.82, isMobile ? 7.0 : 5.75),
      new THREE.Vector3(2.25, 2.75, isMobile ? 6.5 : 5.15),
      new THREE.Vector3(0.0, 0.68, isMobile ? 6.7 : 5.45),
    ],
    false,
    'catmullrom',
    0.5
  );

  const lookCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0.0, 0.16, 0.0),
      new THREE.Vector3(-0.35, 0.18, 0.0),
      new THREE.Vector3(0.32, -0.14, 0.0),
      new THREE.Vector3(0.0, -0.28, 0.0),
      new THREE.Vector3(0.0, 0.18, 0.0),
    ],
    false,
    'catmullrom',
    0.5
  );

  // ==================== HERO PROCEDURAL SCULPTURE RIG ====================
  const heroRig = new THREE.Group();
  heroRig.position.set(0, isMobile ? 1.28 : 0.94, 0);
  scene.add(heroRig);

  // 1) Inner Kinetic Obsidian-Emerald Fresnel Core (Custom GLSL ShaderMaterial)
  const coreGeo = new THREE.IcosahedronGeometry(1.04, 4);
  const coreUniforms = {
    uTime: { value: 0 },
    uShock: { value: 0 },
    uMouseVel: { value: 0 },
    uColorA: { value: MOODS.emerald.coreA.clone() },
    uColorB: { value: MOODS.emerald.coreB.clone() },
    uRimColor: { value: MOODS.emerald.rim.clone() },
  };

  const coreMat = new THREE.ShaderMaterial({
    uniforms: coreUniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uShock;
      uniform float uMouseVel;
      varying vec3 vNormalW;
      varying vec3 vPosW;
      varying float vDisp;

      float waveField(vec3 p, float t) {
        float w1 = sin(p.x * 2.8 + t * 1.15) * cos(p.y * 2.6 - t * 0.95) * sin(p.z * 2.7 + t * 0.8);
        float w2 = sin(p.x * 5.4 - t * 1.7 + p.y * 4.2) * 0.42;
        return w1 * 0.68 + w2 * 0.32;
      }

      void main() {
        float n = waveField(position, uTime);
        float amp = 0.105 + uShock * 0.16 + min(uMouseVel, 1.5) * 0.032;
        vec3 displaced = position + normal * (n * amp);
        vDisp = n;
        vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
        vPosW = worldPos.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uShock;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform vec3 uRimColor;
      varying vec3 vNormalW;
      varying vec3 vPosW;
      varying float vDisp;

      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vPosW);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.55);

        // Directional studio specular highlight
        vec3 L1 = normalize(vec3(5.5, 7.5, 6.2));
        vec3 H1 = normalize(L1 + V);
        float spec = pow(max(dot(N, H1), 0.0), 42.0);

        // Subtle thin-film iridescence along view angle
        vec3 irid = 0.5 + 0.5 * cos(6.28318 * (ndotv * 0.72 + vDisp * 0.25 + vec3(0.0, 0.22, 0.45) + uTime * 0.06));
        vec3 base = mix(uColorA, uColorB, smoothstep(-0.55, 0.65, vDisp) * 0.82 + 0.18);
        vec3 col = base + irid * fresnel * 0.26 + uRimColor * (fresnel * (1.25 + uShock * 1.15));
        col += vec3(0.95, 0.98, 1.0) * spec * 0.55;

        // Subtle energy contour pulse
        float contour = smoothstep(0.90, 0.98, abs(sin((vDisp * 8.0 - uTime * 1.4))));
        col += uRimColor * contour * (0.28 + uShock * 0.55);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  heroRig.add(coreMesh);

  // 2) Outer Refractive Crystal Geodesic Cage (MeshPhysicalMaterial + Crisp Edge Wireframe)
  const cageGeo = new THREE.IcosahedronGeometry(1.44, 0);
  const cageMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.06,
    roughness: 0.09,
    transmission: 0.78,
    thickness: 1.25,
    ior: 1.52,
    iridescence: 0.88,
    iridescenceIOR: 1.35,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const cageMesh = new THREE.Mesh(cageGeo, cageMat);
  heroRig.add(cageMesh);

  const cageEdgesGeo = new THREE.EdgesGeometry(cageGeo);
  const cageEdgesMat = new THREE.LineBasicMaterial({
    color: MOODS.emerald.wire.clone(),
    transparent: true,
    opacity: 0.34,
  });
  const cageEdges = new THREE.LineSegments(cageEdgesGeo, cageEdgesMat);
  cageMesh.add(cageEdges);

  // 3) Twin Machined Anodized Titanium Gyroscopic Rings + GLSL Telemetry Scan Halo
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.95,
    roughness: 0.19,
  });

  const ringInnerGeo = new THREE.TorusGeometry(1.94, 0.032, 18, 96);
  const ringInner = new THREE.Mesh(ringInnerGeo, metalMat);
  ringInner.rotation.set(Math.PI * 0.36, 0.24, 0);
  heroRig.add(ringInner);

  const ringOuterGeo = new THREE.TorusGeometry(2.44, 0.02, 16, 96);
  const ringOuter = new THREE.Mesh(ringOuterGeo, metalMat);
  ringOuter.rotation.set(-Math.PI * 0.28, -0.42, 0.3);
  heroRig.add(ringOuter);

  const haloGeo = new THREE.TorusGeometry(2.19, 0.011, 12, 96);
  const haloUniforms = {
    uTime: { value: 0 },
    uShock: { value: 0 },
    uColor: { value: MOODS.emerald.ring.clone() },
  };
  const haloMat = new THREE.ShaderMaterial({
    uniforms: haloUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uShock;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float arc1 = pow(0.5 + 0.5 * sin(vUv.x * 6.28318 - uTime * 2.1), 5.0);
        float arc2 = pow(0.5 + 0.5 * sin(vUv.x * 6.28318 * 2.0 + uTime * 1.4), 7.0) * 0.55;
        float glow = 0.22 + arc1 * 1.15 + arc2 + uShock * 0.85;
        gl_FragColor = vec4(uColor * glow, clamp(glow * 0.78, 0.16, 1.0));
      }
    `,
  });
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.rotation.set(Math.PI * 0.44, -0.18, 0.15);
  heroRig.add(haloMesh);

  // ==================== INSTANCED ORBITAL SWARM WITH SPRING PHYSICS (1 DRAW CALL) ====================
  const SWARM_COUNT = isMobile ? 36 : 72;
  const shardGeo = new THREE.OctahedronGeometry(0.064, 0);
  const shardMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.88,
    roughness: 0.22,
  });
  const swarmMesh = new THREE.InstancedMesh(shardGeo, shardMat, SWARM_COUNT);
  swarmMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const swarmData = new Array(SWARM_COUNT);
  const tmpObj = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  for (let i = 0; i < SWARM_COUNT; i++) {
    const t = i / SWARM_COUNT;
    const radius = 2.05 + (i % 7) * 0.24 + Math.sin(i * 1.7) * 0.14;
    const angle = t * Math.PI * 2 + (i % 3) * 0.4;
    const incl = ((i % 9) - 4) * 0.24;
    const speed = (0.16 + (i % 5) * 0.045) * (i % 2 === 0 ? 1 : -1);
    const scale = 0.55 + (i % 4) * 0.28;
    const bx = Math.cos(angle) * radius;
    const by = Math.sin(angle * 2.0) * Math.sin(incl) * 0.95;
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

    tmpColor.setHex(i % 3 === 0 ? 0x34d399 : 0xcbd5e1);
    swarmMesh.setColorAt(i, tmpColor);

    tmpObj.position.set(bx, by, bz);
    tmpObj.scale.setScalar(scale);
    tmpObj.updateMatrix();
    swarmMesh.setMatrixAt(i, tmpObj.matrix);
  }
  if (swarmMesh.instanceColor) swarmMesh.instanceColor.needsUpdate = true;
  heroRig.add(swarmMesh);

  // ==================== PROCEDURAL KINETIC HORIZON WAVE FIELD (1 DRAW CALL) ====================
  const terrainSegs = isMobile ? 42 : 76;
  const terrainGeo = new THREE.PlaneGeometry(36, 36, terrainSegs, terrainSegs);
  terrainGeo.rotateX(-Math.PI * 0.5);

  const terrainUniforms = {
    uTime: { value: 0 },
    uScroll: { value: 0 },
    uShock: { value: 0 },
    uGridColor: { value: MOODS.emerald.grid.clone() },
  };

  const terrainMat = new THREE.ShaderMaterial({
    uniforms: terrainUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uScroll;
      uniform float uShock;
      varying vec3 vWorldPos;
      varying float vElev;

      float ridge(vec2 p, float t) {
        float a = sin(p.x * 0.34 + t * 0.65) * cos(p.y * 0.30 - t * 0.48);
        float b = sin((p.x * 0.18 - p.y * 0.24) + t * 0.42) * 0.65;
        float r = length(p);
        float shockWave = sin(r * 1.4 - t * 4.5) * exp(-r * 0.18) * uShock * 0.85;
        return (a + b) * 0.56 + shockWave;
      }

      void main() {
        vec3 pos = position;
        float e = ridge(pos.xz + vec2(0.0, uScroll * 4.5), uTime);
        pos.y += e;
        vElev = e;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uGridColor;
      uniform float uShock;
      varying vec3 vWorldPos;
      varying float vElev;

      void main() {
        // Crisp anti-aliased topographical grid + elevation contour lines
        vec2 coord = vWorldPos.xz * 0.65;
        vec2 grid = abs(fract(coord - 0.5) - 0.5) / max(fwidth(coord), vec2(0.001));
        float line = 1.0 - min(min(grid.x, grid.y), 1.0);

        float cVal = vElev * 4.2;
        float contour = 1.0 - min(abs(fract(cVal - 0.5) - 0.5) / max(fwidth(cVal), 0.002), 1.0);

        float dist = length(vWorldPos.xz);
        float radialFade = smoothstep(17.5, 2.4, dist);
        float intensity = (line * 0.46 + contour * 0.58) * radialFade;

        vec3 col = mix(vec3(0.45, 0.52, 0.58), uGridColor, 0.75 + uShock * 0.25);
        float alpha = clamp(intensity * (0.68 + uShock * 0.35), 0.0, 0.86);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * (1.05 + contour * 0.52), alpha);
      }
    `,
  });

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.position.set(0, -2.18, 0);
  scene.add(terrainMesh);

  // ==================== GPU ATMOSPHERIC PARTICLE FIELD (1 DRAW CALL) ====================
  const PARTICLE_COUNT = isMobile ? 520 : 1500;
  const particlePositions = new Float32Array(PARTICLE_COUNT * 3);
  const particleSeeds = new Float32Array(PARTICLE_COUNT * 3);

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    // Deterministic Fibonacci-like spherical distribution (zero external randomness spikes)
    const u = ((i * 0.61803398875) % 1);
    const v = ((i * 0.38196601125 + 0.13) % 1);
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const r = 4.2 + ((i * 1.3247179572) % 1) * 14.5;

    particlePositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    particlePositions[i * 3 + 1] = r * Math.cos(phi) * 0.68 + 0.4;
    particlePositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    particleSeeds[i * 3] = ((i * 0.7548776662) % 1);
    particleSeeds[i * 3 + 1] = 0.7 + ((i * 0.5698402909) % 1) * 1.8;
    particleSeeds[i * 3 + 2] = (i % 5 === 0) ? 1.0 : 0.0;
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
        pos.y += sin(t + pos.x * 0.35) * 0.28;
        pos.x += cos(t * 0.8 + pos.z * 0.25) * 0.18;
        pos += normalize(pos + vec3(0.0001)) * (uShock * 0.55);

        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPos;
        float size = (aSeed.y * 14.0 + aSeed.z * 8.0) * uPixelRatio;
        gl_PointSize = clamp(size / max(-mvPos.z, 1.5), 1.5, 22.0);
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
        gl_FragColor = vec4(col, soft * vTwinkle * 0.72);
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
  let shockStrength = 0;

  const camTargetPos = new THREE.Vector3();
  const lookTargetPos = new THREE.Vector3();
  const camCurrentLook = new THREE.Vector3(0, 0.05, 0);
  const pointerWorld = new THREE.Vector3();
  const pointerNdc = new THREE.Vector3();
  const shardColorTmp = new THREE.Color();

  const readScrollProgress = () => {
    const maxY = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    scrollTarget = Math.min(1, Math.max(0, window.scrollY / maxY));
  };
  readScrollProgress();
  scrollSmooth = scrollTarget;

  // Snap camera immediately to starting spline pose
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
    pointerVel = Math.min(2.2, pointerVel + Math.hypot(dx, dy) * 3.8);
    pointerTargetX = nx;
    pointerTargetY = ny;
  };

  const triggerPulse = (strength = 1.0) => {
    shockStrength = Math.min(1.6, Math.max(shockStrength, strength));
    // Radial kinetic kick to all orbital shards
    for (let i = 0; i < SWARM_COUNT; i++) {
      const s = swarmData[i];
      const len = Math.max(0.01, Math.hypot(s.x, s.y, s.z));
      const kick = (2.6 + (i % 5) * 0.45) * strength;
      s.vx += (s.x / len) * kick;
      s.vy += (s.y / len) * kick + ((i % 2 === 0 ? 1 : -1) * 0.4);
      s.vz += (s.z / len) * kick;
    }
    if (reducedMotion) renderSingleFrame(0);
  };

  const onPointerDown = (e) => {
    // Allow interactive shockwave when clicking non-control areas
    if (e.target && e.target.closest && e.target.closest('a, button, input, .cmd-box, .lightbox-inner')) {
      return;
    }
    triggerPulse(0.92);
  };

  const onResize = () => {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    maxDpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(maxDpr);
    renderer.setSize(w, h, false);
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

  const setMood = (name) => {
    if (!MOODS[name]) return currentMood;
    currentMood = name;
    targetMood = MOODS[name];
    // Update accent shard tint cleanly
    for (let i = 0; i < SWARM_COUNT; i++) {
      if (swarmData[i].isAccent) {
        swarmMesh.setColorAt(i, targetMood.rim);
      }
    }
    if (swarmMesh.instanceColor) swarmMesh.instanceColor.needsUpdate = true;
    triggerPulse(0.65);
    if (reducedMotion) {
      applyMoodImmediate();
      renderSingleFrame(0);
    }
    return currentMood;
  };

  const applyMoodImmediate = () => {
    activeBg.copy(targetMood.bg);
    sceneFog.color.copy(targetMood.bg);
    coreUniforms.uColorA.value.copy(targetMood.coreA);
    coreUniforms.uColorB.value.copy(targetMood.coreB);
    coreUniforms.uRimColor.value.copy(targetMood.rim);
    cageEdgesMat.color.copy(targetMood.wire);
    haloUniforms.uColor.value.copy(targetMood.ring);
    terrainUniforms.uGridColor.value.copy(targetMood.grid);
    rimLight.color.copy(targetMood.lightRim);
    bounceLight.color.copy(targetMood.lightBounce);
    particleUniforms.uColorA.value.copy(targetMood.particleA);
    particleUniforms.uColorB.value.copy(targetMood.particleB);
  };

  const renderSingleFrame = (dt) => {
    if (disposed || contextLost) return;

    elapsed += dt;

    // Smooth color transitions across active mood
    const colorLerp = dt > 0 ? Math.min(1, dt * 4.2) : 1;
    activeBg.lerp(targetMood.bg, colorLerp);
    sceneFog.color.copy(activeBg);
    coreUniforms.uColorA.value.lerp(targetMood.coreA, colorLerp);
    coreUniforms.uColorB.value.lerp(targetMood.coreB, colorLerp);
    coreUniforms.uRimColor.value.lerp(targetMood.rim, colorLerp);
    cageEdgesMat.color.lerp(targetMood.wire, colorLerp);
    haloUniforms.uColor.value.lerp(targetMood.ring, colorLerp);
    terrainUniforms.uGridColor.value.lerp(targetMood.grid, colorLerp);
    rimLight.color.lerp(targetMood.lightRim, colorLerp);
    bounceLight.color.lerp(targetMood.lightBounce, colorLerp);
    particleUniforms.uColorA.value.lerp(targetMood.particleA, colorLerp);
    particleUniforms.uColorB.value.lerp(targetMood.particleB, colorLerp);

    // Critically damped scroll & pointer interpolation
    const damp = dt > 0 ? 1 - Math.exp(-6.5 * dt) : 1;
    scrollSmooth += (scrollTarget - scrollSmooth) * damp;
    pointerSmoothX += (pointerTargetX - pointerSmoothX) * damp;
    pointerSmoothY += (pointerTargetY - pointerSmoothY) * damp;
    pointerVel *= Math.exp(-5.0 * dt);
    shockStrength *= Math.exp(-2.8 * dt);

    // Update shader uniforms
    coreUniforms.uTime.value = elapsed;
    coreUniforms.uShock.value = shockStrength;
    coreUniforms.uMouseVel.value = pointerVel;

    haloUniforms.uTime.value = elapsed;
    haloUniforms.uShock.value = shockStrength;

    terrainUniforms.uTime.value = elapsed;
    terrainUniforms.uScroll.value = scrollSmooth;
    terrainUniforms.uShock.value = shockStrength;

    particleUniforms.uTime.value = elapsed;
    particleUniforms.uShock.value = shockStrength;

    // Sculptural motion (hero core, crystal cage, gyroscopic rings)
    coreMesh.rotation.y = elapsed * 0.24 + pointerSmoothX * 0.45;
    coreMesh.rotation.x = Math.sin(elapsed * 0.35) * 0.18 - pointerSmoothY * 0.28;

    cageMesh.rotation.y = -elapsed * 0.14 - pointerSmoothX * 0.25;
    cageMesh.rotation.z = elapsed * 0.09;
    const pulseScale = 1.0 + shockStrength * 0.085;
    cageMesh.scale.setScalar(pulseScale);

    ringInner.rotation.z = elapsed * 0.36;
    ringInner.rotation.x = Math.PI * 0.36 + Math.sin(elapsed * 0.5) * 0.14 + pointerSmoothY * 0.22;

    ringOuter.rotation.z = -elapsed * 0.24;
    ringOuter.rotation.y = -0.42 + Math.cos(elapsed * 0.4) * 0.16 + pointerSmoothX * 0.24;

    haloMesh.rotation.z = elapsed * 0.52;

    // Subtle float of entire rig
    heroRig.position.y = (window.innerWidth <= 900 ? 1.28 : 0.94) + Math.sin(elapsed * 0.85) * 0.12 - scrollSmooth * 0.38;

    // Scroll spline camera + pointer parallax
    camCurve.getPointAt(scrollSmooth, camTargetPos);
    lookCurve.getPointAt(scrollSmooth, lookTargetPos);

    camTargetPos.x += pointerSmoothX * 0.58;
    camTargetPos.y += pointerSmoothY * 0.32;
    camera.position.lerp(camTargetPos, dt > 0 ? Math.min(1, dt * 6.0) : 1);
    camCurrentLook.lerp(lookTargetPos, dt > 0 ? Math.min(1, dt * 6.0) : 1);
    camera.lookAt(camCurrentLook);

    // Project pointer into local heroRig plane for shard spring repulsion
    pointerNdc.set(pointerSmoothX, pointerSmoothY, 0.45).unproject(camera);
    pointerWorld.copy(pointerNdc).sub(heroRig.position);

    // Update orbital instanced swarm with spring-damper physics (zero allocations)
    const stepDt = Math.min(dt || 0.016, 0.033);
    const stiffness = 14.0;
    const damping = Math.exp(-4.6 * stepDt);

    for (let i = 0; i < SWARM_COUNT; i++) {
      const s = swarmData[i];
      s.angle += s.speed * stepDt;

      const tx = Math.cos(s.angle) * s.radius;
      const ty = Math.sin(s.angle * 2.0) * Math.sin(s.incl) * 0.95;
      const tz = Math.sin(s.angle) * s.radius * Math.cos(s.incl);

      // Spring pull toward orbital home
      s.vx += (tx - s.x) * stiffness * stepDt;
      s.vy += (ty - s.y) * stiffness * stepDt;
      s.vz += (tz - s.z) * stiffness * stepDt;

      // Soft cursor repulsion field
      const rx = s.x - pointerWorld.x * 0.85;
      const ry = s.y - pointerWorld.y * 0.85;
      const dSq = rx * rx + ry * ry;
      if (dSq < 2.25 && dSq > 0.0001) {
        const inv = (1.5 - Math.sqrt(dSq)) * 4.5 * stepDt;
        s.vx += (rx / Math.sqrt(dSq)) * inv;
        s.vy += (ry / Math.sqrt(dSq)) * inv;
      }

      s.vx *= damping;
      s.vy *= damping;
      s.vz *= damping;

      s.x += s.vx * stepDt;
      s.y += s.vy * stepDt;
      s.z += s.vz * stepDt;

      tmpObj.position.set(s.x, s.y, s.z);
      tmpObj.rotation.set(elapsed * 0.9 + i, elapsed * 0.7 + i * 0.5, 0);
      tmpObj.scale.setScalar(s.scale * (1.0 + shockStrength * 0.22));
      tmpObj.updateMatrix();
      swarmMesh.setMatrixAt(i, tmpObj.matrix);
    }
    swarmMesh.instanceMatrix.needsUpdate = true;

    // Gentle parallax drift of ambient particle field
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

    // Adaptive FPS_FLOOR guard: trim DPR / points gracefully on constrained GPUs
    if (!perfDegraded && rawMs > 0 && rawMs < 250) {
      avgFrameMs = avgFrameMs * 0.92 + rawMs * 0.08;
      perfSampleCount++;
      if (perfSampleCount > 45 && avgFrameMs > 28) {
        perfDegraded = true;
        maxDpr = 1;
        renderer.setPixelRatio(1);
        particleUniforms.uPixelRatio.value = 1;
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
    window.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('resize', onResize);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    canvas.removeEventListener('webglcontextrestored', onContextRestored);
    if (reducedMotionQuery.removeEventListener) {
      reducedMotionQuery.removeEventListener('change', onReducedMotionChange);
    }

    coreGeo.dispose();
    coreMat.dispose();
    cageGeo.dispose();
    cageMat.dispose();
    cageEdgesGeo.dispose();
    cageEdgesMat.dispose();
    ringInnerGeo.dispose();
    ringOuterGeo.dispose();
    metalMat.dispose();
    haloGeo.dispose();
    haloMat.dispose();
    shardGeo.dispose();
    shardMat.dispose();
    swarmMesh.dispose();
    terrainGeo.dispose();
    terrainMat.dispose();
    particleGeo.dispose();
    particleMat.dispose();
    envRT.dispose();
    roomEnv.dispose();
    pmremGenerator.dispose();
    renderer.dispose();
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  document.addEventListener('visibilitychange', onVisibilityChange);
  canvas.addEventListener('webglcontextlost', onContextLost, false);
  canvas.addEventListener('webglcontextrestored', onContextRestored, false);
  if (reducedMotionQuery.addEventListener) {
    reducedMotionQuery.addEventListener('change', onReducedMotionChange);
  }
  window.addEventListener('pagehide', dispose, { once: true });

  // Fade canvas smoothly in once first frame draws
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
