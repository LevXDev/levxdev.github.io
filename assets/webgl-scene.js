import * as THREE from 'three';

/**
 * LevXDev WebGL Pro Max — Astra-Inspired Logarithmic Spiral Star Galaxy
 * Path A: Three.js r188 WebGL2 + Pure GPU GLSL Procedural Starlight Shaders
 * Calibration: CINEMA_LEVEL=3 | SHADER_COMPLEXITY=3 | FPS_FLOOR=60
 */

const MOODS = {
  astra: {
    bg: new THREE.Color(0x030406),
    starWhite: new THREE.Color(0xffffff),
    dustWarm: new THREE.Color(0xd98a4e),
    dustCool: new THREE.Color(0x9bc4f7),
    coreGlow: new THREE.Color(0xf4f8ff),
  },
  emerald: {
    bg: new THREE.Color(0x020405),
    starWhite: new THREE.Color(0xf0fdf8),
    dustWarm: new THREE.Color(0x34d399),
    dustCool: new THREE.Color(0x6ee7b7),
    coreGlow: new THREE.Color(0xd1fae5),
  },
  chrome: {
    bg: new THREE.Color(0x020307),
    starWhite: new THREE.Color(0xffffff),
    dustWarm: new THREE.Color(0x94a3b8),
    dustCool: new THREE.Color(0x93c5fd),
    coreGlow: new THREE.Color(0xe0f2fe),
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
      antialias: true,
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
  renderer.toneMappingExposure = 1.18;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const activeBg = MOODS.astra.bg.clone();
  scene.background = activeBg;

  const camera = new THREE.PerspectiveCamera(
    isMobile ? 54 : 46,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.1,
    120
  );

  // ==================== SCROLL-SCRUBBED CATMULL-ROM CAMERA SPLINE ====================
  // Starts nearly face-on with delicate cosmic tilt (iconic Astra spiral view),
  // then glides cinematically across and around the 3D star spiral on scroll.
  const camCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0.0, 0.35, isMobile ? 11.8 : 9.6),
      new THREE.Vector3(2.8, -3.6, isMobile ? 9.8 : 8.0),
      new THREE.Vector3(-4.0, -4.4, isMobile ? 8.6 : 6.8),
      new THREE.Vector3(3.4, 3.6, isMobile ? 8.8 : 7.2),
      new THREE.Vector3(0.0, 0.9, isMobile ? 9.8 : 8.0),
    ],
    false,
    'catmullrom',
    0.5
  );

  const lookCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0.0, 0.52, 0.0),
      new THREE.Vector3(-0.2, 0.2, 0.0),
      new THREE.Vector3(0.25, -0.05, 0.0),
      new THREE.Vector3(-0.15, 0.05, 0.0),
      new THREE.Vector3(0.0, 0.22, 0.0),
    ],
    false,
    'catmullrom',
    0.5
  );

  // ==================== DETERMINISTIC PSEUDO-RANDOM (SILKY & REPRODUCIBLE) ====================
  let seed = 133742;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const gauss = () => {
    const u = Math.max(1e-6, rand());
    const v = rand();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  };

  // ==================== ASTRA LOGARITHMIC SPIRAL GALAXY RIG ====================
  const galaxyRig = new THREE.Group();
  galaxyRig.position.set(0, isMobile ? 1.56 : 1.48, 0);
  // Minimal 3D tilt on hero so sweeping arms & wide pitch-black lanes read unmistakably crisp
  galaxyRig.rotation.set(-0.08, 0.03, 0.35);
  scene.add(galaxyRig);

  // Crisp, tightly focused spiral ribbons with wide pitch-black lanes between arms
  const ARM_STARS = isMobile ? 1800 : 3800;
  const CORE_STARS = isMobile ? 60 : 95;
  const BG_STARS = isMobile ? 12 : 20;
  const TOTAL_STARS = ARM_STARS + CORE_STARS + BG_STARS;

  const positions = new Float32Array(TOTAL_STARS * 3);
  const metaA = new Float32Array(TOTAL_STARS * 3); // x: sizePx, y: brightness, z: colorRole (0=white, 1=warm amber, 2=cool blue)
  const metaB = new Float32Array(TOTAL_STARS * 3); // x: twinklePhase, y: armWaveOffset, z: radialDist

  let idx = 0;

  // 1) BRIGHT COMPACT WHITE NUCLEUS CLUSTER (clean tight overlapping glowing white stars!)
  for (let i = 0; i < CORE_STARS; i++) {
    const isHeart = i < 16;
    const r = isHeart ? Math.abs(gauss()) * 0.05 : Math.abs(gauss()) * 0.16;
    const theta = rand() * Math.PI * 2;
    const z = gauss() * (isHeart ? 0.02 : 0.05);

    positions[idx * 3] = Math.cos(theta) * r;
    positions[idx * 3 + 1] = Math.sin(theta) * r;
    positions[idx * 3 + 2] = z;

    const sz = isHeart ? (10.5 + rand() * 8.5) : (2.6 + rand() * 4.4);
    metaA[idx * 3] = sz;
    metaA[idx * 3 + 1] = isHeart ? (1.1 + rand() * 0.2) : (0.68 + rand() * 0.35);
    metaA[idx * 3 + 2] = (!isHeart && rand() < 0.16) ? 1.0 : 0.0;

    metaB[idx * 3] = rand() * Math.PI * 2;
    metaB[idx * 3 + 1] = 0.0;
    metaB[idx * 3 + 2] = r;
    idx++;
  }

  // 2) TWO WIDE, RAZOR-CRISP SWEEPING SPIRAL RIBBONS (~1.65 majestic turns, wide dark rivers between arms!)
  const maxTheta = Math.PI * 3.35;

  for (let i = 0; i < ARM_STARS; i++) {
    const armIdx = i % 2;
    const armOffset = armIdx * Math.PI;

    // Even visual density from tight inner curl out to wide sweeping arms
    const u = Math.pow(rand(), 0.76);
    const theta = 0.32 + u * maxTheta;
    // Wide pitch (~1.25 unit separation between neighboring turns) for iconic black lanes
    const baseR = 0.14 + 0.36 * theta + 0.011 * theta * theta;

    // 3 authentic star tiers:
    //  - 7.5% bright hero white pearls tracing the exact spine of each spiral ribbon
    //  - 20% crisp medium white stars tightly aligned to the ribbon
    //  - 72.5% ultra-fine copper-amber, ice-blue & silver stardust closely hugging the ribbon
    const tierRoll = rand();
    let sizePx;
    let bright;
    let colorRole; // 0 = white, 1 = warm copper/amber, 2 = cool ice-blue
    let bandWidth;

    if (tierRoll < 0.075) {
      sizePx = 8.4 + Math.pow(rand(), 1.45) * 8.6;
      bright = 1.0 + rand() * 0.22;
      colorRole = rand() < 0.1 ? 2.0 : 0.0;
      bandWidth = 0.018 + baseR * 0.022;
    } else if (tierRoll < 0.275) {
      sizePx = 4.2 + rand() * 3.6;
      bright = 0.78 + rand() * 0.26;
      colorRole = rand() < 0.16 ? 1.0 : (rand() < 0.26 ? 2.0 : 0.0);
      bandWidth = 0.025 + baseR * 0.032;
    } else {
      sizePx = 1.6 + Math.pow(rand(), 1.35) * 2.4;
      bright = 0.42 + rand() * 0.48;
      const colRoll = rand();
      colorRole = colRoll < 0.48 ? 1.0 : (colRoll < 0.74 ? 2.0 : 0.0);
      bandWidth = 0.032 + baseR * 0.044;
    }

    // Razor-clean ribbon containment — guarantees dramatic empty pitch-black space between arms!
    const radialJitter = Math.max(-bandWidth * 1.85, Math.min(bandWidth * 1.85, gauss() * bandWidth));
    const angleJitter = gauss() * 0.022;
    const r = Math.max(0.16, baseR + radialJitter);
    const finalAngle = theta + armOffset + angleJitter;

    const z = gauss() * (0.03 + baseR * 0.022);

    positions[idx * 3] = Math.cos(finalAngle) * r;
    positions[idx * 3 + 1] = Math.sin(finalAngle) * r;
    positions[idx * 3 + 2] = z;

    metaA[idx * 3] = sizePx;
    metaA[idx * 3 + 1] = bright;
    metaA[idx * 3 + 2] = colorRole;

    metaB[idx * 3] = rand() * Math.PI * 2;
    metaB[idx * 3 + 1] = theta;
    metaB[idx * 3 + 2] = r;
    idx++;
  }

  // 3) ULTRA-SPARSE QUIET DEEP-SPACE SPECKS (keeps black void dramatic & clean)
  for (let i = 0; i < BG_STARS; i++) {
    const radius = 4.8 + rand() * 9.0;
    const theta = rand() * Math.PI * 2;
    const z = (rand() - 0.5) * 4.0 - 2.0;
    positions[idx * 3] = Math.cos(theta) * radius;
    positions[idx * 3 + 1] = Math.sin(theta) * radius;
    positions[idx * 3 + 2] = z;

    metaA[idx * 3] = 1.3 + rand() * 1.8;
    metaA[idx * 3 + 1] = 0.14 + rand() * 0.24;
    metaA[idx * 3 + 2] = rand() < 0.35 ? 2.0 : (rand() < 0.55 ? 1.0 : 0.0);

    metaB[idx * 3] = rand() * Math.PI * 2;
    metaB[idx * 3 + 1] = 0.0;
    metaB[idx * 3 + 2] = radius;
    idx++;
  }

  const galaxyGeo = new THREE.BufferGeometry();
  galaxyGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  galaxyGeo.setAttribute('aMetaA', new THREE.BufferAttribute(metaA, 3));
  galaxyGeo.setAttribute('aMetaB', new THREE.BufferAttribute(metaB, 3));

  const galaxyUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: maxDpr },
    uShock: { value: 0 },
    uShockRadius: { value: 0 },
    uMouse3D: { value: new THREE.Vector3(99, 99, 0) },
    uMouseActive: { value: 0 },
    uMouseVel: { value: 0 },
    uStarWhite: { value: MOODS.astra.starWhite.clone() },
    uDustWarm: { value: MOODS.astra.dustWarm.clone() },
    uDustCool: { value: MOODS.astra.dustCool.clone() },
  };

  const galaxyMat = new THREE.ShaderMaterial({
    uniforms: galaxyUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aMetaA; // sizePx, brightness, colorRole
      attribute vec3 aMetaB; // twinklePhase, orbitSpeed, radialDist

      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uShock;
      uniform float uShockRadius;
      uniform vec3 uMouse3D;
      uniform float uMouseActive;
      uniform float uMouseVel;

      varying float vBright;
      varying float vColorRole;
      varying float vIsHero;
      varying float vBoost;

      void main() {
        // Coherent graceful spiral rotation (keeps spiral ribbons razor-sharp forever!)
        float spin = -uTime * 0.11;
        float cs = cos(spin);
        float sn = sin(spin);
        vec3 p = position;
        p.xy = mat2(cs, -sn, sn, cs) * p.xy;

        // Subtle traveling shimmer breathing along each spiral arm
        p.z += sin(uTime * 0.7 + aMetaB.y * 1.2 + aMetaB.x) * 0.055;

        // Luminous radial shockwave ripple emanating smoothly from center nucleus on click / Pulse
        float ringDist = abs(aMetaB.z - uShockRadius);
        float waveBand = exp(-ringDist * ringDist * 1.4) * uShock;
        if (waveBand > 0.002) {
          vec2 outDir = normalize(p.xy + vec2(0.0001));
          p.xy += outDir * (waveBand * 0.42);
          p.z += waveBand * 0.36;
        }

        // Silky gravitational cursor drift — nearby stars gently swirl & brighten like cosmic dust
        vec3 toStar = p - uMouse3D;
        float dM = length(toStar.xy);
        float cursorInf = smoothstep(2.15, 0.0, dM) * uMouseActive;
        if (cursorInf > 0.001) {
          vec2 push = normalize(toStar.xy + vec2(0.0001));
          vec2 tangent = vec2(-push.y, push.x);
          float strength = 0.28 + min(uMouseVel, 2.0) * 0.24;
          p.xy += push * (cursorInf * cursorInf * strength);
          p.xy += tangent * (cursorInf * 0.22);
          p.z += cursorInf * 0.25;
        }

        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPos;

        // Perspective-scaled crisp star point size
        float persp = 9.4 / max(-mvPos.z, 1.8);
        float boost = cursorInf * 0.55 + waveBand * 0.75;
        float ptSize = aMetaA.x * persp * uPixelRatio * (1.0 + boost * 0.55);
        gl_PointSize = clamp(ptSize, 1.25 * uPixelRatio, 26.0 * uPixelRatio);

        // Subtle organic star scintillation (twinkle)
        float twinkle = 0.78 + 0.22 * sin(uTime * (1.4 + fract(aMetaB.x) * 2.2) + aMetaB.x * 7.0);
        vBright = aMetaA.y * twinkle;
        vColorRole = aMetaA.z;
        vIsHero = smoothstep(5.2, 10.5, aMetaA.x);
        vBoost = boost;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uStarWhite;
      uniform vec3 uDustWarm;
      uniform vec3 uDustCool;

      varying float vBright;
      varying float vColorRole;
      varying float vIsHero;
      varying float vBoost;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;

        // Authentic optical star PSF: razor-bright pinpoint center + soft circular bloom halo
        float core = exp(-d * d * 24.0);
        float halo = pow(max(0.0, 1.0 - d * 2.0), mix(1.85, 2.35, vIsHero));
        float shape = core * 0.92 + halo * mix(0.45, 0.78, vIsHero);

        vec3 tint = uStarWhite;
        if (vColorRole > 1.5) {
          tint = mix(uDustCool, uStarWhite, core * 0.65);
        } else if (vColorRole > 0.5) {
          tint = mix(uDustWarm, uStarWhite, core * 0.52);
        }

        // Brighten cleanly toward white under cursor hover or pulse wave
        tint = mix(tint, uStarWhite, clamp(vBoost * 0.65, 0.0, 1.0));

        float alpha = clamp(shape * (vBright + vBoost * 0.45), 0.0, 1.0);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(tint * (1.0 + core * 0.55 + vBoost * 0.5), alpha);
      }
    `,
  });

  const galaxyMesh = new THREE.Points(galaxyGeo, galaxyMat);
  galaxyRig.add(galaxyMesh);

  // ==================== INTERACTION STATE (ZERO PER-FRAME ALLOCATIONS) ====================
  let currentMood = 'astra';
  let targetMood = MOODS.astra;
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
  let shockRadius = 0;

  const camTargetPos = new THREE.Vector3();
  const lookTargetPos = new THREE.Vector3();
  const camCurrentLook = new THREE.Vector3(0, 0.22, 0);
  const raycaster = new THREE.Raycaster();
  const pointerNdc2 = new THREE.Vector2();
  const galaxyPlane = new THREE.Plane();
  const galaxyNormal = new THREE.Vector3();
  const hitWorld = new THREE.Vector3();
  const localMouse = new THREE.Vector3();
  const invGalaxyMatrix = new THREE.Matrix4();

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
    pointerVel = Math.min(2.4, pointerVel + Math.hypot(dx, dy) * 4.5);
    pointerTargetX = nx;
    pointerTargetY = ny;
    pointerActiveTarget = 1;
  };

  const onPointerLeave = () => {
    pointerActiveTarget = 0;
  };

  const triggerPulse = (strength = 1.0) => {
    shockStrength = Math.min(1.5, Math.max(shockStrength, strength));
    shockRadius = 0.05;
    if (reducedMotion) renderSingleFrame(0);
  };

  const onPointerDown = (e) => {
    if (e.target && e.target.closest && e.target.closest('a, button, input, .cmd-box, .lightbox-inner')) {
      return;
    }
    triggerPulse(1.0);
  };

  const onResize = () => {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    maxDpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(maxDpr);
    renderer.setSize(w, h, false);
    galaxyUniforms.uPixelRatio.value = maxDpr;
    camera.aspect = w / h;
    camera.fov = w <= 900 ? 54 : 46;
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
    galaxyUniforms.uStarWhite.value.copy(targetMood.starWhite);
    galaxyUniforms.uDustWarm.value.copy(targetMood.dustWarm);
    galaxyUniforms.uDustCool.value.copy(targetMood.dustCool);
  };

  const setMood = (name) => {
    if (!MOODS[name]) return currentMood;
    currentMood = name;
    targetMood = MOODS[name];
    triggerPulse(0.85);
    if (reducedMotion) {
      applyMoodImmediate();
      renderSingleFrame(0);
    }
    return currentMood;
  };

  const renderSingleFrame = (dt) => {
    if (disposed || contextLost) return;

    elapsed += dt;

    // Smooth palette transitions across Astra / Emerald / Chrome moods
    const colorLerp = dt > 0 ? Math.min(1, dt * 4.5) : 1;
    activeBg.lerp(targetMood.bg, colorLerp);
    galaxyUniforms.uStarWhite.value.lerp(targetMood.starWhite, colorLerp);
    galaxyUniforms.uDustWarm.value.lerp(targetMood.dustWarm, colorLerp);
    galaxyUniforms.uDustCool.value.lerp(targetMood.dustCool, colorLerp);

    // Critically damped scroll & pointer interpolation
    const damp = dt > 0 ? 1 - Math.exp(-6.5 * dt) : 1;
    scrollSmooth += (scrollTarget - scrollSmooth) * damp;
    pointerSmoothX += (pointerTargetX - pointerSmoothX) * damp;
    pointerSmoothY += (pointerTargetY - pointerSmoothY) * damp;
    pointerActiveSmooth += (pointerActiveTarget - pointerActiveSmooth) * damp;
    pointerVel *= Math.exp(-4.8 * dt);

    // Expanding radial starlight shockwave pulse
    if (shockStrength > 0.004) {
      shockRadius += dt * 4.8;
      shockStrength *= Math.exp(-1.55 * dt);
    } else {
      shockStrength = 0;
    }

    // Subtle organic 3D tilt of galaxy rig following mouse perspective
    galaxyRig.position.y = (window.innerWidth <= 900 ? 1.56 : 1.48) - scrollSmooth * 0.45;
    galaxyRig.rotation.x = -0.08 + pointerSmoothY * 0.14 + Math.sin(elapsed * 0.25) * 0.025;
    galaxyRig.rotation.y = 0.03 + pointerSmoothX * 0.18;
    galaxyRig.updateMatrixWorld(true);

    // Smooth scroll camera spline + gentle mouse parallax
    camCurve.getPointAt(scrollSmooth, camTargetPos);
    lookCurve.getPointAt(scrollSmooth, lookTargetPos);
    camTargetPos.x += pointerSmoothX * 0.52;
    camTargetPos.y += pointerSmoothY * 0.34;
    camera.position.lerp(camTargetPos, dt > 0 ? Math.min(1, dt * 5.8) : 1);
    camCurrentLook.lerp(lookTargetPos, dt > 0 ? Math.min(1, dt * 5.8) : 1);
    camera.lookAt(camCurrentLook);
    camera.updateMatrixWorld(true);

    // Raycast mouse onto tilted spiral plane for silky gravitational swirl under cursor
    pointerNdc2.set(pointerSmoothX, pointerSmoothY);
    raycaster.setFromCamera(pointerNdc2, camera);
    galaxyNormal.set(0, 0, 1).applyQuaternion(galaxyRig.quaternion).normalize();
    galaxyPlane.setFromNormalAndCoplanarPoint(galaxyNormal, galaxyRig.position);
    if (raycaster.ray.intersectPlane(galaxyPlane, hitWorld)) {
      invGalaxyMatrix.copy(galaxyMesh.matrixWorld).invert();
      localMouse.copy(hitWorld).applyMatrix4(invGalaxyMatrix);
      galaxyUniforms.uMouse3D.value.copy(localMouse);
    }

    galaxyUniforms.uTime.value = elapsed;
    galaxyUniforms.uShock.value = shockStrength;
    galaxyUniforms.uShockRadius.value = shockRadius;
    galaxyUniforms.uMouseActive.value = pointerActiveSmooth;
    galaxyUniforms.uMouseVel.value = pointerVel;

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

    if (!perfDegraded && rawMs > 0 && rawMs < 250) {
      avgFrameMs = avgFrameMs * 0.92 + rawMs * 0.08;
      perfSampleCount++;
      if (perfSampleCount > 45 && avgFrameMs > 28) {
        perfDegraded = true;
        maxDpr = 1;
        renderer.setPixelRatio(1);
        galaxyUniforms.uPixelRatio.value = 1;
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

    galaxyGeo.dispose();
    galaxyMat.dispose();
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
      totalStars: TOTAL_STARS,
      drawCalls: renderer.info.render.calls,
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
