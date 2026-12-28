import * as THREE from 'three';
import { LEVI_POINTS } from './levi-points.js';

/**
 * LevXDev WebGL Pro Max — Interactive 3D Levi Ackerman Star-Dot Constellation
 * Path A: Three.js r188 WebGL2 + Per-Particle Autonomous Drift & Spring-Damper Mouse Physics
 * Features:
 *  - 3,886 precision-sampled 3D stars forming Levi Ackerman (plus ambient cosmic dust)
 *  - Every single star moves independently (autonomous 3D harmonic float + individual twinkle)
 *  - Tactile real-time mouse physics (radial parting + cursor swipe wake + 3D pop + elastic spring return)
 *  - Click / Pulse triggers 3D supernova scatter & magnetic reform back into Levi
 *  - Smooth scroll morph: Levi 3D Constellation (Hero) <-> Astra Logarithmic Spiral Galaxy (Lower sections)
 */

const MOODS = {
  levi: {
    bg: new THREE.Color(0x030406),
    starWhite: new THREE.Color(0xffffff),
    dustWarm: new THREE.Color(0xf0b27a),
    dustCool: new THREE.Color(0x4adeb5),
  },
  astra: {
    bg: new THREE.Color(0x030406),
    starWhite: new THREE.Color(0xffffff),
    dustWarm: new THREE.Color(0xd98a4e),
    dustCool: new THREE.Color(0x9bc4f7),
  },
  chrome: {
    bg: new THREE.Color(0x020307),
    starWhite: new THREE.Color(0xffffff),
    dustWarm: new THREE.Color(0xcbd5e1),
    dustCool: new THREE.Color(0x93c5fd),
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
  renderer.toneMappingExposure = 1.2;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const activeBg = MOODS.levi.bg.clone();
  scene.background = activeBg;

  const camera = new THREE.PerspectiveCamera(
    isMobile ? 54 : 44,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.1,
    120
  );

  // ==================== SCROLL-SCRUBBED CATMULL-ROM CAMERA SPLINE ====================
  const camCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0.0, 0.22, 8.95),
      new THREE.Vector3(2.3, -1.8, 8.4),
      new THREE.Vector3(-3.2, -3.4, 7.6),
      new THREE.Vector3(2.6, 2.8, 7.8),
      new THREE.Vector3(0.0, 0.65, 8.4),
    ],
    false,
    'catmullrom',
    0.5
  );

  const lookCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0.0, 0.26, 0.0),
      new THREE.Vector3(-0.15, 0.14, 0.0),
      new THREE.Vector3(0.2, 0.0, 0.0),
      new THREE.Vector3(-0.1, 0.08, 0.0),
      new THREE.Vector3(0.0, 0.16, 0.0),
    ],
    false,
    'catmullrom',
    0.5
  );

  // ==================== DETERMINISTIC RNG ====================
  let seed = 90421;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const gauss = () => {
    const u = Math.max(1e-6, rand());
    const v = rand();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  };

  // ==================== BUILD LEVI 3D CONSTELLATION + SPIRAL MORPH TARGETS ====================
  const leviRig = new THREE.Group();
  leviRig.position.set(0, isMobile ? 0.92 : 0.34, 0);
  scene.add(leviRig);

  const rawCount = Math.floor(LEVI_POINTS.length / 6);
  const step = isMobile ? 2 : 1; // ~1,943 mobile / 3,886 desktop crisp Levi stars
  const leviCount = Math.ceil(rawCount / step);
  const ambientCount = isMobile ? 160 : 340;
  const TOTAL = leviCount + ambientCount;

  // Live dynamic position buffer (updated every frame by spring-damper physics)
  const positions = new Float32Array(TOTAL * 3);
  const energyAttr = new Float32Array(TOTAL); // Glow boost when scattered/excited by mouse

  // Target A: Levi 3D Constellation coordinates
  const homeLevi = new Float32Array(TOTAL * 3);
  // Target B: Astra Logarithmic Spiral Galaxy coordinates (scroll-morph destination!)
  const homeSpiral = new Float32Array(TOTAL * 3);
  // Per-particle velocities (spring-damper physics)
  const vel = new Float32Array(TOTAL * 3);
  // Per-particle autonomous drift parameters (phase, freq, amp)
  const driftPhase = new Float32Array(TOTAL);
  const driftFreq = new Float32Array(TOTAL);
  const driftAmp = new Float32Array(TOTAL);
  // Visual attributes for GLSL optical star PSF shader
  const metaA = new Float32Array(TOTAL * 3); // sizePx, brightness, colorRole (0=white, 1=warm, 2=cool)

  const maxTheta = Math.PI * 3.35;
  let outIdx = 0;

  // 1) Populate Levi 3D constellation stars
  for (let i = 0; i < rawCount; i += step) {
    const base = i * 6;
    const lx = LEVI_POINTS[base] * 0.001;
    const ly = LEVI_POINTS[base + 1] * 0.001;
    const lz = LEVI_POINTS[base + 2] * 0.001;
    const lSize = LEVI_POINTS[base + 3] * 0.01;
    const lBright = LEVI_POINTS[base + 4] * 0.01;
    const lRole = LEVI_POINTS[base + 5];

    homeLevi[outIdx * 3] = lx;
    homeLevi[outIdx * 3 + 1] = ly;
    homeLevi[outIdx * 3 + 2] = lz;

    // Start in gentle entrance gather around Levi silhouette
    positions[outIdx * 3] = lx;
    positions[outIdx * 3 + 1] = ly;
    positions[outIdx * 3 + 2] = lz;

    // Matching Astra spiral morph coordinate for this exact star
    const arm = outIdx % 2;
    const u = Math.pow(rand(), 0.76);
    const theta = 0.32 + u * maxTheta;
    const baseR = 0.14 + 0.36 * theta + 0.011 * theta * theta;
    const bw = 0.028 + baseR * 0.04;
    const r = Math.max(0.15, baseR + Math.max(-bw * 1.8, Math.min(bw * 1.8, gauss() * bw)));
    const ang = theta + arm * Math.PI + gauss() * 0.025;
    homeSpiral[outIdx * 3] = Math.cos(ang) * r;
    homeSpiral[outIdx * 3 + 1] = Math.sin(ang) * r;
    homeSpiral[outIdx * 3 + 2] = gauss() * (0.04 + baseR * 0.025);

    // Every single dot has unique autonomous float phase & fine facial-safe amplitude
    driftPhase[outIdx] = rand() * Math.PI * 2;
    driftFreq[outIdx] = 0.85 + rand() * 1.45;
    driftAmp[outIdx] = 0.015 + rand() * 0.026;

    // Laser-sharp optical starlight sizing so all 6,577 face details (eyes, nose, lips, bangs) pop crisply!
    metaA[outIdx * 3] = 0.96 + lSize * 0.88;
    metaA[outIdx * 3 + 1] = Math.min(1.28, lBright * 1.08);
    metaA[outIdx * 3 + 2] = lRole;
    outIdx++;
  }

  // 2) Populate subtle cosmic halo stardust floating softly around Levi
  for (let i = 0; i < ambientCount; i++) {
    const rad = 2.8 + rand() * 5.2;
    const ang = rand() * Math.PI * 2;
    const ax = Math.cos(ang) * rad * 1.25;
    const ay = Math.sin(ang) * rad * 0.85;
    const az = (rand() - 0.5) * 3.2 - 0.6;

    homeLevi[outIdx * 3] = ax;
    homeLevi[outIdx * 3 + 1] = ay;
    homeLevi[outIdx * 3 + 2] = az;

    positions[outIdx * 3] = ax;
    positions[outIdx * 3 + 1] = ay;
    positions[outIdx * 3 + 2] = az;

    homeSpiral[outIdx * 3] = ax * 1.15;
    homeSpiral[outIdx * 3 + 1] = ay * 1.15;
    homeSpiral[outIdx * 3 + 2] = az;

    driftPhase[outIdx] = rand() * Math.PI * 2;
    driftFreq[outIdx] = 0.35 + rand() * 0.75;
    driftAmp[outIdx] = 0.14 + rand() * 0.24;

    metaA[outIdx * 3] = 1.5 + Math.pow(rand(), 1.8) * 3.6;
    metaA[outIdx * 3 + 1] = 0.22 + rand() * 0.42;
    metaA[outIdx * 3 + 2] = rand() < 0.36 ? 2 : (rand() < 0.68 ? 1 : 0);
    outIdx++;
  }

  const starGeo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  const engAttr = new THREE.BufferAttribute(energyAttr, 1);
  engAttr.setUsage(THREE.DynamicDrawUsage);

  starGeo.setAttribute('position', posAttr);
  starGeo.setAttribute('aMetaA', new THREE.BufferAttribute(metaA, 3));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(driftPhase, 1));
  starGeo.setAttribute('aEnergy', engAttr);

  const starUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: maxDpr },
    uSizeScale: { value: isMobile ? 0.76 : 1.0 },
    uStarWhite: { value: MOODS.levi.starWhite.clone() },
    uDustWarm: { value: MOODS.levi.dustWarm.clone() },
    uDustCool: { value: MOODS.levi.dustCool.clone() },
  };

  const starMat = new THREE.ShaderMaterial({
    uniforms: starUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aMetaA; // sizePx, brightness, colorRole
      attribute float aPhase;
      attribute float aEnergy;

      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uSizeScale;

      varying float vBright;
      varying float vColorRole;
      varying float vEnergy;
      varying float vIsHero;

      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPos;

        float persp = 8.95 / max(-mvPos.z, 1.8);
        float twinkle = 0.8 + 0.2 * sin(uTime * (1.8 + fract(aPhase) * 2.6) + aPhase * 5.0);
        float ptSize = aMetaA.x * persp * uPixelRatio * uSizeScale * (1.0 + aEnergy * 0.75);
        gl_PointSize = clamp(ptSize, 1.25 * uPixelRatio, 13.0 * uPixelRatio);

        vBright = aMetaA.y * twinkle;
        vColorRole = aMetaA.z;
        vEnergy = aEnergy;
        vIsHero = smoothstep(3.2, 5.2, aMetaA.x);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uStarWhite;
      uniform vec3 uDustWarm;
      uniform vec3 uDustCool;

      varying float vBright;
      varying float vColorRole;
      varying float vEnergy;
      varying float vIsHero;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;

        // Laser-crisp optical pinpoint star PSF (high detail on eyes, hair & cravat!)
        float core = exp(-d * d * 34.0);
        float halo = pow(max(0.0, 1.0 - d * 2.0), mix(2.1, 2.55, vIsHero));
        float shape = core * 0.96 + halo * mix(0.32, 0.58, vIsHero);

        vec3 tint = uStarWhite;
        if (vColorRole > 1.5) {
          tint = mix(uDustCool, uStarWhite, core * 0.48);
        } else if (vColorRole > 0.5) {
          tint = mix(uDustWarm, uStarWhite, core * 0.42);
        }

        // Excited dots swept by mouse or Pulse flash luminous diamond-white!
        tint = mix(tint, uStarWhite, clamp(vEnergy * 0.82, 0.0, 1.0));

        float alpha = clamp(shape * (vBright + vEnergy * 0.58), 0.0, 1.0);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(tint * (1.04 + core * 0.48 + vEnergy * 0.7), alpha);
      }
    `,
  });

  const starMesh = new THREE.Points(starGeo, starMat);
  leviRig.add(starMesh);

  // ==================== INTERACTION & SPRING PHYSICS STATE (ZERO ALLOCATIONS) ====================
  let currentMood = 'levi';
  let targetMood = MOODS.levi;
  let scrollTarget = 0;
  let scrollSmooth = 0;
  let pointerTargetX = 0;
  let pointerTargetY = 0;
  let pointerSmoothX = 0;
  let pointerSmoothY = 0;
  let pointerActiveTarget = 0;
  let pointerActiveSmooth = 0;

  let prevHitX = 0;
  let prevHitY = 0;
  let hasPrevHit = false;

  const camTargetPos = new THREE.Vector3();
  const lookTargetPos = new THREE.Vector3();
  const camCurrentLook = new THREE.Vector3(0, 0.28, 0);
  const raycaster = new THREE.Raycaster();
  const pointerNdc2 = new THREE.Vector2();
  const rigPlane = new THREE.Plane();
  const rigNormal = new THREE.Vector3();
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
    pointerTargetX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    pointerTargetY = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
    pointerActiveTarget = 1;
  };

  const onPointerLeave = () => {
    pointerActiveTarget = 0;
    hasPrevHit = false;
  };

  // Click / Pulse: 3D supernova scatter of every Levi dot -> magnetic spring reform!
  const triggerPulse = (strength = 1.0) => {
    for (let i = 0; i < TOTAL; i++) {
      const i3 = i * 3;
      const px = positions[i3];
      const py = positions[i3 + 1];
      const pz = positions[i3 + 2];
      const dist = Math.max(0.15, Math.hypot(px, py, pz));
      const kick = (3.4 + (i % 7) * 0.55) * strength;
      // Radial explosion + subtle spiral swirl torque
      vel[i3] += ((px / dist) * kick) - (py / dist) * kick * 0.35;
      vel[i3 + 1] += ((py / dist) * kick) + (px / dist) * kick * 0.35;
      vel[i3 + 2] += ((pz / dist) * kick * 0.6) + (((i % 2 === 0 ? 1 : -1) * 1.4) * strength);
      energyAttr[i] = Math.min(1.4, energyAttr[i] + 0.95 * strength);
    }
    engAttr.needsUpdate = true;
    if (reducedMotion) renderSingleFrame(0);
  };

  const onPointerDown = (e) => {
    if (e.target && e.target.closest && e.target.closest('a, button, input, .cmd-box, .lightbox-inner, .levi-companion-btn, .levi-anim-canvas')) {
      return;
    }
    triggerPulse(0.95);
  };

  const onResize = () => {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    const narrow = w <= 900;
    maxDpr = perfDegraded ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(maxDpr);
    renderer.setSize(w, h, false);
    starUniforms.uPixelRatio.value = maxDpr;
    starUniforms.uSizeScale.value = narrow ? 0.76 : 1.0;
    camera.aspect = w / h;
    camera.fov = narrow ? 54 : 44;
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
    starUniforms.uStarWhite.value.copy(targetMood.starWhite);
    starUniforms.uDustWarm.value.copy(targetMood.dustWarm);
    starUniforms.uDustCool.value.copy(targetMood.dustCool);
  };

  const setMood = (name) => {
    if (!MOODS[name]) return currentMood;
    currentMood = name;
    targetMood = MOODS[name];
    triggerPulse(0.55);
    if (reducedMotion) {
      applyMoodImmediate();
      renderSingleFrame(0);
    }
    return currentMood;
  };

  const renderSingleFrame = (dt) => {
    if (disposed || contextLost) return;

    elapsed += dt;

    // Smooth mood color transitions
    const colorLerp = dt > 0 ? Math.min(1, dt * 4.5) : 1;
    activeBg.lerp(targetMood.bg, colorLerp);
    starUniforms.uStarWhite.value.lerp(targetMood.starWhite, colorLerp);
    starUniforms.uDustWarm.value.lerp(targetMood.dustWarm, colorLerp);
    starUniforms.uDustCool.value.lerp(targetMood.dustCool, colorLerp);

    // Critically damped scroll & pointer interpolation
    const damp = dt > 0 ? 1 - Math.exp(-6.8 * dt) : 1;
    scrollSmooth += (scrollTarget - scrollSmooth) * damp;
    pointerSmoothX += (pointerTargetX - pointerSmoothX) * damp;
    pointerSmoothY += (pointerTargetY - pointerSmoothY) * damp;
    pointerActiveSmooth += (pointerActiveTarget - pointerActiveSmooth) * damp;

    // Smooth morph factor: 0.0 on Hero (sharp Levi Portrait) -> 1.0 when scrolled down (Astra Spiral!)
    const morphRaw = Math.max(0, Math.min(1, (scrollSmooth - 0.09) / 0.34));
    const morph = morphRaw * morphRaw * (3 - 2 * morphRaw);

    // Gentle sculptural 3D tilt following pointer so Levi's star-face shows real depth parallax!
    const narrow = window.innerWidth <= 900;
    leviRig.position.y = (narrow ? 0.92 : 0.34) - scrollSmooth * 0.28;
    leviRig.rotation.y = pointerSmoothX * 0.24 * (1 - morph * 0.5) + Math.sin(elapsed * 0.38) * 0.045;
    leviRig.rotation.x = -pointerSmoothY * 0.16 * (1 - morph * 0.5) + Math.cos(elapsed * 0.31) * 0.025;
    leviRig.updateMatrixWorld(true);

    // Scroll camera spline + responsive mobile distance + gentle parallax
    camCurve.getPointAt(scrollSmooth, camTargetPos);
    lookCurve.getPointAt(scrollSmooth, lookTargetPos);
    if (narrow) camTargetPos.z += 3.8;
    camTargetPos.x += pointerSmoothX * 0.42;
    camTargetPos.y += pointerSmoothY * 0.26;
    camera.position.lerp(camTargetPos, dt > 0 ? Math.min(1, dt * 6.0) : 1);
    camCurrentLook.lerp(lookTargetPos, dt > 0 ? Math.min(1, dt * 6.0) : 1);
    camera.lookAt(camCurrentLook);
    camera.updateMatrixWorld(true);

    // Raycast pointer onto Levi's 3D focal plane for ultra-tactile dot parting & wake drag!
    let mouseValid = false;
    let mX = 999;
    let mY = 999;
    let mvX = 0;
    let mvY = 0;
    if (pointerActiveSmooth > 0.02) {
      pointerNdc2.set(pointerSmoothX, pointerSmoothY);
      raycaster.setFromCamera(pointerNdc2, camera);
      rigNormal.set(0, 0, 1).applyQuaternion(leviRig.quaternion).normalize();
      rigPlane.setFromNormalAndCoplanarPoint(rigNormal, leviRig.position);
      if (raycaster.ray.intersectPlane(rigPlane, hitWorld)) {
        invRigMatrix.copy(starMesh.matrixWorld).invert();
        localMouse.copy(hitWorld).applyMatrix4(invRigMatrix);
        mX = localMouse.x;
        mY = localMouse.y;
        mouseValid = true;
        if (hasPrevHit && dt > 0) {
          mvX = Math.max(-12, Math.min(12, (mX - prevHitX) / Math.max(0.012, dt)));
          mvY = Math.max(-12, Math.min(12, (mY - prevHitY) / Math.max(0.012, dt)));
        }
        prevHitX = mX;
        prevHitY = mY;
        hasPrevHit = true;
      }
    }

    // ==================== PER-PARTICLE AUTONOMOUS MOTION + SPRING PHYSICS ====================
    const stepDt = Math.min(dt || 0.016, 0.035);
    const springK = 22.0; // Snappy magnetic reform back into Levi's features
    const springDamp = Math.exp(-5.4 * stepDt);
    const energyDecay = Math.exp(-3.6 * stepDt);
    const interactRadius = 1.48;
    const interactRadiusSq = interactRadius * interactRadius;

    // Coherent gentle rotation of the spiral morph target when scrolled down
    const spiralSpin = -elapsed * 0.14;
    const spCos = Math.cos(spiralSpin);
    const spSin = Math.sin(spiralSpin);
    const oneMinusMorph = 1 - morph;

    for (let i = 0; i < TOTAL; i++) {
      const i3 = i * 3;

      // 1) Compute morphed base home coordinate (Levi Portrait <-> Astra Spiral)
      const lx = homeLevi[i3];
      const ly = homeLevi[i3 + 1];
      const lz = homeLevi[i3 + 2];

      let tx = lx;
      let ty = ly;
      let tz = lz;

      if (morph > 0.001) {
        const sx0 = homeSpiral[i3];
        const sy0 = homeSpiral[i3 + 1];
        const sz0 = homeSpiral[i3 + 2];
        const sx = sx0 * spCos - sy0 * spSin;
        const sy = sx0 * spSin + sy0 * spCos;
        tx = lx * oneMinusMorph + sx * morph;
        ty = ly * oneMinusMorph + sy * morph;
        tz = lz * oneMinusMorph + sz0 * morph;
      }

      // 2) Every single dot moves organically on its own (independent 3D harmonic float!)
      const ph = driftPhase[i];
      const fr = driftFreq[i];
      const amp = driftAmp[i];
      const t1 = elapsed * fr + ph;
      tx += Math.cos(t1) * amp;
      ty += Math.sin(t1 * 1.13 + ph * 0.7) * amp;
      tz += Math.sin(t1 * 0.82 - ph) * (amp * 1.6);

      if (reducedMotion) {
        positions[i3] = tx;
        positions[i3 + 1] = ty;
        positions[i3 + 2] = tz;
        energyAttr[i] = 0;
        continue;
      }

      let px = positions[i3];
      let py = positions[i3 + 1];
      let pz = positions[i3 + 2];

      let vx = vel[i3];
      let vy = vel[i3 + 1];
      let vz = vel[i3 + 2];

      // 3) Elastic spring pull toward this dot's living home spot
      vx += (tx - px) * springK * stepDt;
      vy += (ty - py) * springK * stepDt;
      vz += (tz - pz) * springK * stepDt;

      // 4) Tactile mouse hover force (radial parting + swirl wake + 3D forward lift!)
      let en = energyAttr[i] * energyDecay;
      if (mouseValid) {
        const dx = px - mX;
        const dy = py - mY;
        const dSq = dx * dx + dy * dy;
        if (dSq < interactRadiusSq && dSq > 0.0001) {
          const dist = Math.sqrt(dSq);
          const falloff = 1 - dist / interactRadius;
          const f2 = falloff * falloff * pointerActiveSmooth;
          const invD = 1 / dist;
          const push = f2 * 24.0 * stepDt;
          // Radial parting + subtle tangential swirl + cursor swipe wake!
          vx += dx * invD * push - dy * invD * (f2 * 7.5 * stepDt) + mvX * (f2 * 1.45 * stepDt);
          vy += dy * invD * push + dx * invD * (f2 * 7.5 * stepDt) + mvY * (f2 * 1.45 * stepDt);
          vz += f2 * 14.0 * stepDt;
          en = Math.min(1.25, en + f2 * 0.95);
        }
      }

      vx *= springDamp;
      vy *= springDamp;
      vz *= springDamp;

      px += vx * stepDt;
      py += vy * stepDt;
      pz += vz * stepDt;

      positions[i3] = px;
      positions[i3 + 1] = py;
      positions[i3 + 2] = pz;

      vel[i3] = vx;
      vel[i3 + 1] = vy;
      vel[i3 + 2] = vz;
      energyAttr[i] = en;
    }

    posAttr.needsUpdate = true;
    engAttr.needsUpdate = true;
    starUniforms.uTime.value = elapsed;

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
        starUniforms.uPixelRatio.value = 1;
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

    starGeo.dispose();
    starMat.dispose();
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
      leviStars: leviCount,
      totalStars: TOTAL,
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
