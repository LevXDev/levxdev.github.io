/**
 * LevXDev Pixel Levi Frame-by-Frame Animator
 * Crisp retro pixel-art animation on 240x208 canvas (4px pixel grid, zero smoothing)
 * Built directly over mini-levi.png so face/hair/cloak remain 100% faithful.
 *
 * States:
 *  - coding : alternating tapping hands, live scrolling Rust code + blinking cursor, occasional eye blinks, rising coffee steam
 *  - coffee : pauses typing, lifts steaming white coffee mug to mouth, happy half-closed eyes, 2 gentle sips, sets mug back on saucer
 *  - sleepy : drooping heavy eyelids, head bobbing down, sudden micro-jolt fighting sleep, then peaceful closed eyes + floating pixel Zzz + sleep bubble
 *
 * Interactive:
 *  - Hover while sleepy -> instant '!' wake-up jolt into coffee/coding!
 *  - Hover while coding -> Turbo Rust typing speed + code sparks!
 *  - Click -> cycles state (coding -> coffee -> sleepy) + triggers subtle WebGL pulse
 */
(() => {
  const BASE_W = 240;
  const BASE_H = 208;
  const P = 4; // Crisp 4px pixel unit matching levi-coding.png aesthetic

  const STATES = ['coding', 'coffee', 'sleepy'];
  const STATE_DURATION = {
    coding: 6.4,
    coffee: 5.4,
    sleepy: 6.8,
  };
  const STATE_META = {
    coding: { tag: 'CODING', quote: 'Compiling pure Rust. 0 MB bloat.' },
    coffee: { tag: 'COFFEE', quote: 'Coffee break. Keep your RAM clean.' },
    sleepy: { tag: 'SLEEPY', quote: 'Zzz... 7.8 MB idle...' },
  };

  // 5x5 bitmap pixel glyphs for Z, z, !, and mini sparkle
  const GLYPH_Z_BIG = [
    '11111',
    '00010',
    '00100',
    '01000',
    '11111',
  ];
  const GLYPH_Z_SM = [
    '1111',
    '0010',
    '0100',
    '1111',
  ];
  const GLYPH_BANG = [
    '0110',
    '0110',
    '0110',
    '0000',
    '0110',
  ];

  // Crisp syntax-highlighted code lines for laptop screen
  const CODE_PATTERNS = [
    [{ x: 0, w: 6, c: '#34d399' }, { x: 7, w: 4, c: '#e2e8f0' }, { x: 12, w: 3, c: '#60a5fa' }],
    [{ x: 2, w: 4, c: '#e2e8f0' }, { x: 7, w: 7, c: '#34d399' }],
    [{ x: 0, w: 4, c: '#fbbf24' }, { x: 5, w: 5, c: '#e2e8f0' }, { x: 11, w: 4, c: '#34d399' }],
    [{ x: 2, w: 5, c: '#34d399' }, { x: 8, w: 3, c: '#60a5fa' }, { x: 12, w: 3, c: '#e2e8f0' }],
    [{ x: 1, w: 6, c: '#e2e8f0' }, { x: 8, w: 5, c: '#fbbf24' }],
    [{ x: 0, w: 3, c: '#60a5fa' }, { x: 4, w: 8, c: '#34d399' }, { x: 13, w: 2, c: '#e2e8f0' }],
    [{ x: 2, w: 5, c: '#e2e8f0' }, { x: 8, w: 4, c: '#34d399' }],
    [{ x: 0, w: 7, c: '#34d399' }, { x: 8, w: 5, c: '#60a5fa' }],
  ];

  // Helper: draw crisp pixel block at pixel coordinates (no anti-aliasing)
  function px(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function drawGlyph(ctx, rows, x, y, scale, color, outline) {
    if (outline) {
      ctx.fillStyle = outline;
      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < rows[r].length; c++) {
          if (rows[r][c] === '1') {
            ctx.fillRect(Math.round(x + c * scale - 2), Math.round(y + r * scale), scale + 4, scale);
            ctx.fillRect(Math.round(x + c * scale), Math.round(y + r * scale - 2), scale, scale + 4);
          }
        }
      }
    }
    ctx.fillStyle = color;
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < rows[r].length; c++) {
        if (rows[r][c] === '1') {
          ctx.fillRect(Math.round(x + c * scale), Math.round(y + r * scale), scale, scale);
        }
      }
    }
  }

  function drawDesk(ctx) {
    // Clean dark obsidian desk slab at bottom matching levi-coding.png
    px(ctx, 16, 188, 208, 4, '#3a4150');
    px(ctx, 16, 192, 208, 10, '#12151c');
    px(ctx, 16, 188, 208, 2, '#5a6478');
    px(ctx, 14, 190, 2, 12, '#07080b');
    px(ctx, 224, 190, 2, 12, '#07080b');
    px(ctx, 16, 202, 208, 2, '#07080b');
  }

  function drawLaptop(ctx, state, stateTime, isTurbo) {
    const lx = 36;
    const ly = 114;
    // Outer black outline & dark aluminum bezel
    px(ctx, lx + 4, ly, 112, 4, '#090b10');
    px(ctx, lx, ly + 4, 120, 62, '#090b10');
    px(ctx, lx + 4, ly + 4, 112, 58, '#4d5669');
    px(ctx, lx + 8, ly + 8, 104, 50, '#2a3140');
    // Screen inner black display
    px(ctx, lx + 12, ly + 12, 96, 42, '#0b0f16');

    // Screen content based on state
    if (state === 'coding') {
      const scrollSpeed = isTurbo ? 6.5 : 2.6;
      const tick = Math.floor(stateTime * scrollSpeed);
      const visibleLines = 5;
      for (let row = 0; row < visibleLines; row++) {
        const pat = CODE_PATTERNS[(tick + row) % CODE_PATTERNS.length];
        const sy = ly + 16 + row * 7;
        for (let k = 0; k < pat.length; k++) {
          const seg = pat[k];
          // Reveal bottom line progressively like typing
          let segW = seg.w * 5;
          if (row === visibleLines - 1) {
            const subProg = (stateTime * scrollSpeed) % 1;
            const maxX = Math.floor(subProg * 86);
            const sxLocal = seg.x * 5;
            if (sxLocal > maxX) continue;
            segW = Math.min(segW, Math.max(4, maxX - sxLocal));
          }
          px(ctx, lx + 16 + seg.x * 5, sy, segW, 4, seg.c);
        }
      }
      // Blinking emerald cursor block on active coding line
      if (Math.floor(stateTime * (isTurbo ? 8 : 4)) % 2 === 0) {
        const subProg = (stateTime * scrollSpeed) % 1;
        const curX = lx + 16 + Math.min(82, Math.floor(subProg * 84));
        px(ctx, curX, ly + 16 + 4 * 7, 5, 5, '#34d399');
      }
      // Subtle emerald screen glow along top lip
      ctx.fillStyle = isTurbo ? 'rgba(52, 211, 153, 0.14)' : 'rgba(52, 211, 153, 0.06)';
      ctx.fillRect(lx + 12, ly + 12, 96, 42);
    } else if (state === 'coffee') {
      // Static calm Rust code waiting cleanly while Levi sips coffee
      for (let row = 0; row < 4; row++) {
        const pat = CODE_PATTERNS[row];
        const sy = ly + 16 + row * 7;
        for (let k = 0; k < pat.length; k++) {
          px(ctx, lx + 16 + pat[k].x * 5, sy, pat[k].w * 5, 4, pat[k].c);
        }
      }
      if (Math.floor(stateTime * 2) % 2 === 0) {
        px(ctx, lx + 16, ly + 44, 5, 4, '#34d399');
      }
    } else {
      // Sleepy state: dimmed screen saver / idle terminal prompt
      for (let row = 0; row < 3; row++) {
        const pat = CODE_PATTERNS[row];
        const sy = ly + 16 + row * 7;
        ctx.globalAlpha = 0.35;
        for (let k = 0; k < pat.length; k++) {
          px(ctx, lx + 16 + pat[k].x * 5, sy, pat[k].w * 5, 4, pat[k].c);
        }
      }
      ctx.globalAlpha = 1;
      if (Math.floor(stateTime * 1.4) % 2 === 0) {
        px(ctx, lx + 18, ly + 40, 6, 4, '#60a5fa');
      }
    }

    // Laptop base hinge + front deck
    px(ctx, lx - 4, ly + 64, 128, 12, '#090b10');
    px(ctx, lx, ly + 66, 120, 6, '#596378');
    px(ctx, lx + 4, ly + 72, 112, 2, '#2d3444');
  }

  function drawSaucer(ctx, x, y) {
    // Crisp white pixel saucer sitting on desk
    px(ctx, x - 4, y + 28, 52, 4, '#090b10');
    px(ctx, x, y + 32, 44, 4, '#090b10');
    px(ctx, x, y + 28, 44, 4, '#e5ebf2');
    px(ctx, x + 4, y + 32, 36, 2, '#9aa8ba');
  }

  function drawCoffeeCup(ctx, x, y, showSteam, time, heldByHand) {
    // Rising 4-frame crisp pixel steam curls above cup
    if (showSteam) {
      const f = Math.floor(time * 4.2) % 4;
      const wisps = [
        { ox: 12, oy: -8 - f * 3, shift: (f % 2 === 0 ? 0 : 3) },
        { ox: 26, oy: -6 - ((f + 2) % 4) * 3, shift: (f % 2 === 0 ? 3 : 0) },
      ];
      for (let i = 0; i < wisps.length; i++) {
        const w = wisps[i];
        ctx.globalAlpha = 0.72;
        px(ctx, x + w.ox + w.shift, y + w.oy, 4, 4, '#cbd5e1');
        ctx.globalAlpha = 0.45;
        px(ctx, x + w.ox + (3 - w.shift), y + w.oy - 5, 4, 4, '#94a3b8');
      }
      ctx.globalAlpha = 1;
    }

    // Mug handle (right side)
    px(ctx, x + 38, y + 6, 10, 14, '#090b10');
    px(ctx, x + 38, y + 10, 6, 6, '#dbe3ed');
    px(ctx, x + 38, y + 12, 3, 3, '#0b0e14');

    // Mug body outline & porcelain fill
    px(ctx, x, y, 40, 28, '#090b10');
    px(ctx, x + 4, y + 4, 32, 22, '#eef3f8');
    // Shading on bottom-right of ceramic cup
    px(ctx, x + 16, y + 14, 16, 8, '#b4c0cf');
    px(ctx, x + 8, y + 22, 24, 4, '#cbd5e1');
    // Dark espresso/coffee surface line near top
    px(ctx, x + 8, y + 6, 24, 4, '#4c2c19');

    // When Levi lifts the cup, draw his chibi pixel hand gripping the top rim (iconic Levi grip!)
    if (heldByHand) {
      px(ctx, x + 20, y - 4, 18, 12, '#4a291a');
      px(ctx, x + 22, y - 2, 14, 8, '#fad8b4');
      px(ctx, x + 24, y + 4, 10, 2, '#d8a67c');
    }
  }

  function drawTypingHand(ctx, x, y) {
    // Cute chibi pixel hand tapping laptop keyboard
    px(ctx, x, y, 16, 12, '#4a291a');
    px(ctx, x + 2, y + 2, 12, 8, '#fad8b4');
    px(ctx, x + 4, y + 8, 8, 2, '#d9a87e');
  }

  function drawEyelidOverlay(ctx, headX, headY, mode, blinkOn) {
    // Exact pixel boxes mapped directly to mini-levi.png (160x176 drawn 1:1 at headX, headY)
    // Left eye: x 36..57, y 73..83 | Right eye: x 68..91, y 73..83
    const lx = headX + 35;
    const rx = headX + 67;
    const ey = headY + 73;
    const skin = '#fad8b4';
    const skinShade = '#e2b38a';
    const lash = '#1b1817';

    if (mode === 'closed') {
      // Peaceful closed eyes (sleeping or blinking)
      px(ctx, lx, ey, 22, 10, skin);
      px(ctx, rx, ey, 24, 10, skin);
      // Soft tired lid crease
      px(ctx, lx + 2, ey + 2, 18, 2, skinShade);
      px(ctx, rx + 2, ey + 2, 20, 2, skinShade);
      // Crisp dark closed lash line
      px(ctx, lx + 2, ey + 6, 18, 3, lash);
      px(ctx, rx + 2, ey + 6, 20, 3, lash);
    } else if (mode === 'happySip') {
      // Relaxed satisfied half-closed eyes while sipping coffee
      px(ctx, lx, ey, 22, 10, skin);
      px(ctx, rx, ey, 24, 10, skin);
      // Gentle curved content lashes ( ^ ^ subtle flat arc)
      px(ctx, lx + 2, ey + 5, 18, 3, lash);
      px(ctx, lx + 6, ey + 3, 10, 2, lash);
      px(ctx, rx + 2, ey + 5, 20, 3, lash);
      px(ctx, rx + 6, ey + 3, 12, 2, lash);
      // Subtle warm cozy cheek blush pixels
      px(ctx, headX + 34, headY + 86, 8, 3, 'rgba(240, 148, 132, 0.52)');
      px(ctx, headX + 82, headY + 86, 8, 3, 'rgba(240, 148, 132, 0.52)');
    } else if (mode === 'droopy') {
      // Heavy half-closed sleepy eyelids drooping over top of eyes
      px(ctx, lx, ey, 22, 6, skin);
      px(ctx, rx, ey, 24, 6, skin);
      px(ctx, lx + 1, ey + 5, 20, 2, lash);
      px(ctx, rx + 1, ey + 5, 22, 2, lash);
    } else if (blinkOn) {
      // Quick natural 1-frame blink during coding
      px(ctx, lx, ey, 22, 10, skin);
      px(ctx, rx, ey, 24, 10, skin);
      px(ctx, lx + 2, ey + 6, 18, 3, lash);
      px(ctx, rx + 2, ey + 6, 20, 3, lash);
    }
  }

  function drawSleepEffects(ctx, headX, headY, phaseTime) {
    // 1) Floating pixel Z -> z -> Z letters drifting diagonally up-right
    const zCount = 3;
    for (let i = 0; i < zCount; i++) {
      const cyc = (phaseTime * 0.65 + i * 0.34) % 1;
      const zx = headX + 114 + cyc * 34 + Math.sin(cyc * Math.PI * 2) * 4;
      const zy = headY + 34 - cyc * 34;
      const alpha = cyc < 0.15 ? cyc / 0.15 : (cyc > 0.72 ? (1 - cyc) / 0.28 : 1);
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      const big = i !== 1;
      drawGlyph(
        ctx,
        big ? GLYPH_Z_BIG : GLYPH_Z_SM,
        zx,
        zy,
        big ? 3 : 2.5,
        i === 0 ? '#e2f1ff' : '#93c5fd',
        '#090b10'
      );
    }
    ctx.globalAlpha = 1;

    // 2) Cute rhythmic expanding/shrinking anime pixel sleep bubble near mouth
    const breath = 0.5 + 0.5 * Math.sin(phaseTime * 3.1);
    const bSize = breath > 0.65 ? 12 : (breath > 0.3 ? 8 : 6);
    const bx = headX + 46 - Math.floor(bSize * 0.4);
    const by = headY + 90 - Math.floor(bSize * 0.2);
    ctx.globalAlpha = 0.82;
    px(ctx, bx - 2, by, bSize + 4, bSize, '#93c5fd');
    px(ctx, bx, by - 2, bSize, bSize + 4, '#93c5fd');
    px(ctx, bx, by, bSize, bSize, '#dbeafe');
    // Tiny specular highlight dot inside sleep bubble
    px(ctx, bx + 2, by + 2, 3, 3, '#ffffff');
    ctx.globalAlpha = 1;
  }

  function drawAlertBang(ctx, headX, headY, alertProg) {
    // Snappy pop-up '!' when woken up from sleep!
    const lift = Math.sin(Math.min(1, alertProg) * Math.PI) * 10;
    drawGlyph(ctx, GLYPH_BANG, headX + 118, headY + 12 - lift, 4, '#fbbf24', '#090b10');
  }

  function drawCodeSparks(ctx, time, isTurbo) {
    // Subtle floating emerald pixel sparkles above laptop when coding
    const rate = isTurbo ? 2.4 : 1.1;
    const count = isTurbo ? 3 : 1;
    for (let i = 0; i < count; i++) {
      const cyc = (time * rate + i * 0.37) % 1;
      const sx = 54 + ((i * 31 + Math.floor(time * 2) * 17) % 72);
      const sy = 110 - cyc * 24;
      ctx.globalAlpha = Math.sin(cyc * Math.PI) * (isTurbo ? 0.9 : 0.55);
      px(ctx, sx, sy, 4, 4, i % 2 === 0 ? '#34d399' : '#d1fae5');
    }
    ctx.globalAlpha = 1;
  }

  function initLeviAnimators() {
    const canvases = [...document.querySelectorAll('canvas[data-levi-anim]')];
    if (!canvases.length) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Shared mini-levi.png image load
    const baseImg = new Image();
    let imgReady = false;

    const instances = canvases.map((canvas, idx) => {
      canvas.width = BASE_W;
      canvas.height = BASE_H;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;

      const startState = STATES.includes(canvas.dataset.startState)
        ? canvas.dataset.startState
        : STATES[idx % STATES.length];

      const inst = {
        canvas,
        ctx,
        id: canvas.dataset.leviAnim || `levi-${idx}`,
        state: startState,
        stateTime: idx * 1.15, // staggered so multiple Levis feel alive & independent
        totalTime: idx * 2.3,
        hovered: false,
        alertTimer: 0,
        visible: true,
        tagEl: canvas.dataset.tagTarget ? document.getElementById(canvas.dataset.tagTarget) : null,
        bubbleEl: canvas.dataset.bubbleTarget ? document.getElementById(canvas.dataset.bubbleTarget) : null,
      };

      const syncUi = (customQuote) => {
        const meta = STATE_META[inst.state];
        if (inst.tagEl) {
          inst.tagEl.textContent = meta.tag;
          inst.tagEl.dataset.state = inst.state;
        }
        if (inst.bubbleEl) {
          inst.bubbleEl.textContent = customQuote || meta.quote;
        }
      };

      const setState = (next, customQuote) => {
        inst.state = next;
        inst.stateTime = 0;
        syncUi(customQuote);
        drawInstance(inst);
      };

      const triggerEl = canvas.closest('button, .levi-tea-peek') || canvas;

      triggerEl.addEventListener('pointerenter', () => {
        inst.hovered = true;
        if (inst.state === 'sleepy') {
          // Instant wake-up jolt!
          inst.alertTimer = 0.65;
          setState('coffee', 'Tch! I was resting my eyes.');
        } else if (inst.state === 'coding' && inst.bubbleEl) {
          inst.bubbleEl.textContent = 'Turbo Rust mode. 0 MB bloat.';
        }
      });

      triggerEl.addEventListener('pointerleave', () => {
        inst.hovered = false;
      });

      triggerEl.addEventListener('click', (e) => {
        if (triggerEl.tagName !== 'BUTTON') e.stopPropagation();
        const curIdx = STATES.indexOf(inst.state);
        const nextState = STATES[(curIdx + 1) % STATES.length];
        if (inst.state === 'sleepy') inst.alertTimer = 0.55;
        setState(nextState);
        // Subtle 3D galaxy ripple on Levi click
        window.__levWebGL?.pulse(0.65);
      });

      syncUi();
      return { inst, setState, syncUi };
    });

    function drawInstance(inst) {
      const { ctx, state, stateTime, totalTime, hovered } = inst;
      ctx.clearRect(0, 0, BASE_W, BASE_H);
      ctx.imageSmoothingEnabled = false;

      // Base anchor for mini-levi.png (160x176) behind the laptop
      let headX = 34;
      let headY = 12;
      let eyeMode = 'open';
      let blinkOn = false;
      let cupX = 172;
      let cupY = 152;
      let cupHeld = false;
      let showSteam = true;
      let showSleepFx = false;

      if (state === 'coding') {
        const beat = Math.floor(stateTime * (hovered ? 12 : 6)) % 2;
        headY = 12 + (beat === 1 ? 1 : 0);
        // Natural brief blink every ~2.9s
        const blinkMod = stateTime % 2.9;
        blinkOn = blinkMod > 2.74 && blinkMod < 2.88;
      } else if (state === 'coffee') {
        // 5.4s choreographed sipping animation
        if (stateTime < 0.7) {
          // Glance & reach
          headY = 12;
        } else if (stateTime < 1.35) {
          // Smooth pixel lift of coffee mug from saucer up to mouth
          const p = (stateTime - 0.7) / 0.65;
          const ease = 1 - Math.pow(1 - p, 2);
          cupX = 172 + (68 - 172) * ease;
          cupY = 152 + (92 - 152) * ease;
          cupHeld = true;
        } else if (stateTime < 3.85) {
          // Sipping warmly right at mouth with happy half-closed eyes!
          const sipBob = Math.sin((stateTime - 1.35) * 4.5) > 0.25 ? -3 : 0;
          headY = 12 + (sipBob < 0 ? 1 : 0);
          cupX = 68;
          cupY = 92 + sipBob;
          cupHeld = true;
          eyeMode = 'happySip';
        } else if (stateTime < 4.55) {
          // Set mug smoothly back onto saucer
          const p = (stateTime - 3.85) / 0.7;
          const ease = p * p;
          cupX = 68 + (172 - 68) * ease;
          cupY = 92 + (152 - 92) * ease;
          cupHeld = true;
        } else {
          // Refreshed calm blink on desk
          headY = 12;
          blinkOn = stateTime > 4.75 && stateTime < 4.92;
        }
      } else if (state === 'sleepy') {
        // 6.8s drowsy -> micro-jolt -> deep Zzz nap
        if (stateTime < 1.7) {
          // Fighting sleep: head slowly droops
          const droop = Math.min(1, stateTime / 1.7);
          headY = 12 + Math.floor(droop * 7);
          eyeMode = 'droopy';
        } else if (stateTime < 2.3) {
          // Sudden late-night programmer jolt awake!
          headY = 10;
          eyeMode = 'open';
        } else {
          // Peacefully asleep over keyboard with floating Zzz & sleep bubble!
          const snoreBob = Math.sin((stateTime - 2.3) * 2.2) > 0 ? 1 : 0;
          headY = 20 + snoreBob;
          eyeMode = 'closed';
          showSleepFx = true;
        }
      }

      // Snap up slightly during wake-up '!' alert
      if (inst.alertTimer > 0) {
        headY -= 4;
        eyeMode = 'open';
        blinkOn = false;
      }

      // 1) Draw desk base
      drawDesk(ctx);

      // 2) Draw Pixel Levi sprite (head + cloak) clipped cleanly above desk
      if (imgReady) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, BASE_W, 188);
        ctx.clip();
        ctx.drawImage(baseImg, Math.round(headX), Math.round(headY));
        ctx.restore();

        // Pixel-perfect animated eyelids directly over Levi's eyes!
        drawEyelidOverlay(ctx, headX, headY, eyeMode, blinkOn);
      }

      // 3) Draw laptop + live screen in front of Levi's torso
      drawLaptop(ctx, state, stateTime, hovered && state === 'coding');

      // 4) Draw alternating typing hands peeking cleanly at keyboard edges during coding
      if (state === 'coding') {
        const speed = hovered ? 14 : 7;
        const step = Math.floor(stateTime * speed) % 2;
        const leftY = step === 0 ? 174 : 179;
        const rightY = step === 0 ? 179 : 174;
        drawTypingHand(ctx, 42, leftY);
        drawTypingHand(ctx, 128, rightY);
        drawCodeSparks(ctx, totalTime, hovered);
      }

      // 5) Draw saucer on desk + coffee mug (either resting on saucer or lifted to mouth!)
      drawSaucer(ctx, 172, 152);
      drawCoffeeCup(ctx, cupX, cupY, showSteam, totalTime, cupHeld);

      // Tiny sparkle when coffee sip hits peak satisfaction
      if (state === 'coffee' && stateTime > 1.8 && stateTime < 3.4) {
        if (Math.floor(stateTime * 5) % 2 === 0) {
          px(ctx, headX + 120, headY + 34, 4, 4, '#fbbf24');
          px(ctx, headX + 124, headY + 30, 4, 4, '#fef08a');
        }
      }

      // 6) Sleep Zzz + sleep bubble OR wake-up '!'
      if (showSleepFx) {
        drawSleepEffects(ctx, headX, headY, stateTime - 2.3);
      }
      if (inst.alertTimer > 0) {
        drawAlertBang(ctx, headX, headY, 1 - inst.alertTimer / 0.65);
      }
    }

    // Track visibility so offscreen Levi canvases cost 0% CPU
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          const found = instances.find((x) => x.inst.canvas === entry.target);
          if (found) found.inst.visible = entry.isIntersecting;
        });
      }, { rootMargin: '80px' });
      instances.forEach(({ inst }) => io.observe(inst.canvas));
    }

    let lastNow = performance.now();
    let frameAccum = 0;
    const FRAME_STEP = 1 / 12; // Authentic crisp 12 FPS pixel-art animation cadence

    function tick(now) {
      requestAnimationFrame(tick);
      if (document.hidden || !imgReady) {
        lastNow = now;
        return;
      }
      const dt = Math.min(0.08, Math.max(0.001, (now - lastNow) * 0.001));
      lastNow = now;
      frameAccum += dt;
      if (frameAccum < FRAME_STEP) return;
      const stepDt = frameAccum;
      frameAccum = 0;

      for (let i = 0; i < instances.length; i++) {
        const { inst, syncUi } = instances[i];
        if (!inst.visible) continue;
        inst.totalTime += stepDt;
        inst.stateTime += stepDt;
        if (inst.alertTimer > 0) {
          inst.alertTimer = Math.max(0, inst.alertTimer - stepDt);
        }

        // Auto-cycle naturally: coding -> coffee -> sleepy -> coding (pauses cycle while hovered on coding!)
        const limit = STATE_DURATION[inst.state] || 6.0;
        if (inst.stateTime >= limit && !(inst.hovered && inst.state === 'coding')) {
          const nextIdx = (STATES.indexOf(inst.state) + 1) % STATES.length;
          inst.state = STATES[nextIdx];
          inst.stateTime = 0;
          syncUi();
        }
        drawInstance(inst);
      }
    }

    baseImg.onload = () => {
      imgReady = true;
      instances.forEach(({ inst }) => drawInstance(inst));
      if (!reducedMotion) {
        lastNow = performance.now();
        requestAnimationFrame(tick);
      }
    };
    baseImg.src = 'assets/logos/mini-levi.png';

    // Expose tiny debug/control hook
    window.__levPixelAnim = {
      setAllState: (st) => {
        if (!STATES.includes(st)) return;
        instances.forEach(({ setState }) => setState(st));
      },
      getStates: () => instances.map(({ inst }) => ({ id: inst.id, state: inst.state })),
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLeviAnimators, { once: true });
  } else {
    initLeviAnimators();
  }
})();
