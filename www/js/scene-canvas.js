/* ============================================================
   scene-canvas.js — Canvas-движок пейзажей и погоды
   @farmideveloper · Ambient Dashboard
   ============================================================ */
(function () {
  'use strict';

  const canvas = document.getElementById('scene-canvas');
  const ctx = canvas.getContext('2d');

  let W = 0, H = 0, DPR = 1;
  let rafId = null;
  let lastTime = 0;

  const state = {
    scene: 'city',        // 'city' | 'village' | 'sky'
    weather: 'sun',      // 'rain' | 'snow' | 'sun' | 'cloudy' | 'night'
  };

  /* ---------- Палитры ---------- */
  const PALETTES = {
    rain:   { top: '#0d1b2a', mid: '#1b263b', bot: '#2c3e50' },
    snow:   { top: '#0f172a', mid: '#1e293b', bot: '#334155' },
    sun:    { top: '#ffb347', mid: '#ffcc80', bot: '#ffe0b2' },
    cloudy: { top: '#4a5568', mid: '#718096', bot: '#a0aec0' },
    night:  { top: '#05060f', mid: '#0a0e1a', bot: '#141a2e' },
  };

  /* ---------- Частицы ---------- */
  const rainDrops = [];
  const snowFlakes = [];
  const stars = [];
  const dust = [];
  const smoke = [];
  const clouds = [];

  const RAIN_COUNT = 180;
  const SNOW_COUNT = 90;
  const STAR_COUNT = 140;
  const DUST_COUNT = 40;
  const CLOUD_COUNT = 7;

  function rand(a, b) { return a + Math.random() * (b - a); }

  function initParticles() {
    rainDrops.length = 0;
    snowFlakes.length = 0;
    stars.length = 0;
    dust.length = 0;
    clouds.length = 0;
    smoke.length = 0;

    for (let i = 0; i < RAIN_COUNT; i++) {
      rainDrops.push({
        x: Math.random() * W,
        y: Math.random() * H,
        len: rand(8, 22),
        speed: rand(400, 900),
        opacity: rand(0.15, 0.55),
        depth: rand(0.4, 1),
      });
    }
    for (let i = 0; i < SNOW_COUNT; i++) {
      snowFlakes.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: rand(1, 3.2),
        speed: rand(15, 50),
        drift: rand(0.4, 1.6),
        phase: Math.random() * Math.PI * 2,
        opacity: rand(0.3, 0.85),
      });
    }
    for (let i = 0; i < STAR_COUNT; i++) {
      stars.push({
        x: Math.random() * W,
        y: Math.random() * H * 0.7,
        r: rand(0.4, 1.6),
        twinkle: Math.random() * Math.PI * 2,
        speed: rand(0.8, 2.2),
      });
    }
    for (let i = 0; i < DUST_COUNT; i++) {
      dust.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: rand(0.6, 2),
        vx: rand(-8, 8),
        vy: rand(-14, -3),
        phase: Math.random() * Math.PI * 2,
        opacity: rand(0.15, 0.5),
      });
    }
    for (let i = 0; i < CLOUD_COUNT; i++) {
      clouds.push({
        x: Math.random() * W,
        y: rand(H * 0.05, H * 0.45),
        w: rand(140, 360),
        h: rand(30, 70),
        speed: rand(4, 14),
        opacity: rand(0.08, 0.22),
      });
    }
    // дым для деревни
    for (let i = 0; i < 18; i++) {
      smoke.push({
        x: 0, y: 0,
        r: rand(3, 9),
        life: Math.random(),
        speed: rand(0.15, 0.35),
        offset: Math.random() * Math.PI * 2,
      });
    }
  }

  /* ---------- Ресайз ---------- */
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * DPR;
    canvas.height = H * DPR;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    initParticles();
  }

  /* ---------- Небо ---------- */
  function drawSky() {
    const p = PALETTES[state.weather] || PALETTES.sun;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, p.top);
    g.addColorStop(0.55, p.mid);
    g.addColorStop(1, p.bot);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  /* ---------- Звёзды и луна ---------- */
  function drawStars(t) {
    for (const s of stars) {
      const tw = 0.5 + 0.5 * Math.sin(t * 0.001 * s.speed + s.twinkle);
      ctx.globalAlpha = 0.25 + tw * 0.75;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Луна
    const mx = W * 0.82, my = H * 0.18, mr = Math.min(W, H) * 0.045;
    const glow = ctx.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 3.2);
    glow.addColorStop(0, 'rgba(255,255,230,0.25)');
    glow.addColorStop(1, 'rgba(255,255,230,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(mx, my, mr * 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fffbe6';
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
    // кратеры
    ctx.fillStyle = 'rgba(200,195,170,0.35)';
    ctx.beginPath(); ctx.arc(mx - mr * 0.25, my - mr * 0.2, mr * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(mx + mr * 0.3, my + mr * 0.15, mr * 0.15, 0, Math.PI * 2); ctx.fill();
  }

  /* ---------- Солнце ---------- */
  function drawSun(t) {
    const sx = W * 0.72, sy = H * 0.22;
    const sr = Math.min(W, H) * 0.075;
    const pulse = 1 + Math.sin(t * 0.0015) * 0.06;

    const glow = ctx.createRadialGradient(sx, sy, sr * 0.4, sx, sy, sr * 5);
    glow.addColorStop(0, 'rgba(255,230,150,0.5)');
    glow.addColorStop(0.4, 'rgba(255,200,100,0.15)');
    glow.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, sr * 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff4d6';
    ctx.beginPath();
    ctx.arc(sx, sy, sr * pulse, 0, Math.PI * 2);
    ctx.fill();

    // лучи
    ctx.save();
    ctx.translate(sx, sy);
    ctx.globalAlpha = 0.12;
    ctx.strokeStyle = '#fff8e0';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + t * 0.0001;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * sr * 1.8, Math.sin(a) * sr * 1.8);
      ctx.lineTo(Math.cos(a) * sr * 3.6, Math.sin(a) * sr * 3.6);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  /* ---------- Облака ---------- */
  function drawClouds(dt) {
    ctx.globalAlpha = 1;
    for (const c of clouds) {
      c.x += c.speed * dt;
      if (c.x - c.w / 2 > W) c.x = -c.w / 2;

      ctx.globalAlpha = c.opacity;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.w * 0.5, c.h * 0.5, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x - c.w * 0.25, c.y + 6, c.w * 0.3, c.h * 0.35, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x + c.w * 0.28, c.y + 5, c.w * 0.32, c.h * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- Дождь ---------- */
  function drawRain(dt) {
    ctx.strokeStyle = 'rgba(174,194,224,0.5)';
    ctx.lineCap = 'round';
    const windX = -60;
    for (const d of rainDrops) {
      ctx.globalAlpha = d.opacity;
      ctx.lineWidth = d.depth * 1.2;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x + windX * dt * 0.3, d.y + d.len);
      ctx.stroke();

      d.y += d.speed * dt;
      d.x += windX * dt * 0.3;
      if (d.y > H) { d.y = -20; d.x = Math.random() * W; }
      if (d.x < -20) d.x = W + 20;
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- Снег ---------- */
  function drawSnow(dt, t) {
    ctx.fillStyle = '#ffffff';
    for (const f of snowFlakes) {
      f.y += f.speed * dt;
      f.x += Math.sin(t * 0.001 + f.phase) * f.drift;
      f.phase += 0.01;
      if (f.y > H) { f.y = -10; f.x = Math.random() * W; }
      if (f.x < -10) f.x = W + 10;
      if (f.x > W + 10) f.x = -10;

      ctx.globalAlpha = f.opacity;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- Пылинки ---------- */
  function drawDust(dt, t) {
    ctx.fillStyle = '#fff4d6';
    for (const d of dust) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.phase += 0.02;
      d.x += Math.sin(d.phase) * 0.3;
      if (d.y < -10) { d.y = H + 10; d.x = Math.random() * W; }
      if (d.x < -10) d.x = W + 10;
      if (d.x > W + 10) d.x = -10;

      ctx.globalAlpha = d.opacity * (0.6 + 0.4 * Math.sin(d.phase));
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- Город ---------- */
  function drawCity(t) {
    const groundY = H;
    const layers = [
      { color: '#0d1520', speed: 0.02, hMin: 0.18, hMax: 0.32, wMin: 40, wMax: 90, windows: false },
      { color: '#121c2c', speed: 0.05, hMin: 0.22, hMax: 0.42, wMin: 50, wMax: 110, windows: true },
      { color: '#1a2638', speed: 0.10, hMin: 0.15, hMax: 0.35, wMin: 60, wMax: 130, windows: true },
    ];

    for (let li = 0; li < layers.length; li++) {
      const L = layers[li];
      const shift = (t * L.speed) % 200;
      ctx.fillStyle = L.color;
      let x = -shift;
      let idx = 0;
      while (x < W + 100) {
        const bw = L.wMin + ((idx * 37 + li * 53) % (L.wMax - L.wMin));
        const bh = H * (L.hMin + ((idx * 71 + li * 31) % 100) / 100 * (L.hMax - L.hMin));
        const topY = groundY - bh;

        ctx.fillRect(x, topY, bw, bh);

        // антенна
        if (idx % 3 === 0) {
          ctx.fillRect(x + bw / 2 - 1, topY - 18, 2, 18);
          // красный огонёк
          const blink = 0.5 + 0.5 * Math.sin(t * 0.002 + idx);
          ctx.fillStyle = `rgba(255,60,60,${blink})`;
          ctx.beginPath();
          ctx.arc(x + bw / 2, topY - 20, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = L.color;
        }

        // окна
        if (L.windows) {
          const cols = Math.floor(bw / 14);
          const rows = Math.floor(bh / 20);
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const seed = (idx * 13 + r * 7 + c * 3 + li * 11) % 100;
              if (seed > 55) {
                const warm = seed > 80;
                const flicker = 0.7 + 0.3 * Math.sin(t * 0.001 + seed);
                ctx.fillStyle = warm
                  ? `rgba(255,190,90,${0.35 * flicker})`
                  : `rgba(140,180,255,${0.25 * flicker})`;
                ctx.fillRect(x + 6 + c * 14, topY + 10 + r * 20, 5, 7);
              }
            }
          }
          ctx.fillStyle = L.color;
        }

        x += bw + 8 + (idx % 4) * 4;
        idx++;
      }
    }

    // городское свечение снизу
    const glow = ctx.createLinearGradient(0, H - 80, 0, H);
    glow.addColorStop(0, 'rgba(255,160,80,0)');
    glow.addColorStop(1, 'rgba(255,160,80,0.15)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, H - 80, W, 80);
  }

  /* ---------- Деревня ---------- */
  function drawVillage(t) {
    const groundY = H;

    // Холмы
    const hills = [
      { color: '#1a2a1e', amp: 0.06, base: 0.72, speed: 0.01 },
      { color: '#223526', amp: 0.08, base: 0.82, speed: 0.02 },
      { color: '#2a3f2e', amp: 0.05, base: 0.9, speed: 0.03 },
    ];
    for (let hi = 0; hi < hills.length; hi++) {
      const hl = hills[hi];
      const shift = t * hl.speed;
      ctx.fillStyle = hl.color;
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      for (let x = 0; x <= W; x += 20) {
        const y = groundY - H * hl.base + Math.sin((x + shift) * 0.006 + hi) * H * hl.amp
                  + Math.sin((x + shift) * 0.013 + hi * 2) * H * hl.amp * 0.5;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, groundY);
      ctx.closePath();
      ctx.fill();
    }

    // Ёлки
    const treeBase = groundY - H * 0.16;
    for (let i = 0; i < 7; i++) {
      const tx = W * (0.08 + i * 0.14);
      const th = H * (0.1 + (i % 3) * 0.03);
      ctx.fillStyle = '#152018';
      ctx.beginPath();
      ctx.moveTo(tx, treeBase - th);
      ctx.lineTo(tx - th * 0.35, treeBase);
      ctx.lineTo(tx + th * 0.35, treeBase);
      ctx.closePath();
      ctx.fill();
      // ствол
      ctx.fillStyle = '#2a1f14';
      ctx.fillRect(tx - 2, treeBase, 4, 8);
    }

    // Забор
    ctx.fillStyle = '#2e2418';
    for (let x = 0; x < W; x += 18) {
      if (x > W * 0.25 && x < W * 0.55) continue; // разрыв под дом
      ctx.fillRect(x, groundY - 26, 8, 26);
    }
    ctx.fillRect(0, groundY - 20, W, 3);
    ctx.fillRect(0, groundY - 12, W, 3);

    // Домик
    const hx = W * 0.38, hw = Math.min(W * 0.3, 160), hh = Math.min(H * 0.2, 120);
    const hy = groundY - hh - 10;
    // стены
    ctx.fillStyle = '#3d2b1a';
    ctx.fillRect(hx, hy, hw, hh);
    // крыша
    ctx.fillStyle = '#5a3e25';
    ctx.beginPath();
    ctx.moveTo(hx - 12, hy);
    ctx.lineTo(hx + hw / 2, hy - hh * 0.55);
    ctx.lineTo(hx + hw + 12, hy);
    ctx.closePath();
    ctx.fill();
    // труба
    ctx.fillStyle = '#4a3220';
    ctx.fillRect(hx + hw * 0.72, hy - hh * 0.42, hw * 0.1, hh * 0.3);

    // окна
    const winW = hw * 0.2, winH = hh * 0.22;
    const winY = hy + hh * 0.35;
    ctx.fillStyle = 'rgba(255,190,90,0.85)';
    ctx.fillRect(hx + hw * 0.15, winY, winW, winH);
    ctx.fillRect(hx + hw * 0.65, winY, winW, winH);
    // переплёт
    ctx.strokeStyle = 'rgba(80,50,20,0.6)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(hx + hw * 0.15, winY, winW, winH);
    ctx.strokeRect(hx + hw * 0.65, winY, winW, winH);
    ctx.beginPath();
    ctx.moveTo(hx + hw * 0.15 + winW / 2, winY);
    ctx.lineTo(hx + hw * 0.15 + winW / 2, winY + winH);
    ctx.moveTo(hx + hw * 0.65 + winW / 2, winY);
    ctx.lineTo(hx + hw * 0.65 + winW / 2, winY + winH);
    ctx.stroke();

    // свет из окон
    const glow = ctx.createRadialGradient(hx + hw * 0.25, winY + winH / 2, 2, hx + hw * 0.25, winY + winH / 2, 60);
    glow.addColorStop(0, 'rgba(255,180,80,0.25)');
    glow.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(hx - 40, winY - 40, hw + 80, winH + 80);

    // Дым
    const chimneyX = hx + hw * 0.77;
    const chimneyY = hy - hh * 0.42;
    for (const s of smoke) {
      s.life += s.speed * 0.012;
      if (s.life > 1) { s.life = 0; s.offset = Math.random() * Math.PI * 2; }
      const sx = chimneyX + Math.sin(s.life * 6 + s.offset) * (6 + s.life * 20);
      const sy = chimneyY - s.life * (H * 0.15);
      const sr = s.r * (0.5 + s.life * 1.5);
      ctx.globalAlpha = (1 - s.life) * 0.22;
      ctx.fillStyle = '#c8d0d8';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- Главный цикл ---------- */
  function frame(t) {
    if (!lastTime) lastTime = t;
    let dt = (t - lastTime) / 1000;
    lastTime = t;
    if (dt > 0.1) dt = 0.1;

    ctx.clearRect(0, 0, W, H);
    drawSky();

    if (state.weather === 'night') {
      drawStars(t);
    }
    if (state.weather === 'sun') {
      drawSun(t);
      drawDust(dt, t);
    }
    if (state.weather === 'cloudy') {
      drawClouds(dt);
    }
    if (state.weather === 'rain') {
      drawClouds(dt);
      drawRain(dt);
    }
    if (state.weather === 'snow') {
      drawClouds(dt);
      drawSnow(dt, t);
    }

    if (state.scene === 'city') drawCity(t);
    else if (state.scene === 'village') drawVillage(t);

    // затемнение для читаемости UI
    if (state.weather === 'sun') {
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(0, 0, W, H);
    }

    rafId = requestAnimationFrame(frame);
  }

  /* ---------- Публичное API ---------- */
  window.SceneCanvas = {
    setScene(s) {
      if (['city', 'village', 'sky'].includes(s)) {
        state.scene = s;
        initParticles();
      }
    },
    setWeather(w) {
      if (['rain', 'snow', 'sun', 'cloudy', 'night'].includes(w)) {
        state.weather = w;
        initParticles();
      }
    },
    getState() { return { ...state }; },
    start() {
      resize();
      window.addEventListener('resize', () => {
        resize();
      });
      if (!rafId) rafId = requestAnimationFrame(frame);
    },
    stop() {
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    },
  };

  // Автозапуск
  window.SceneCanvas.start();

})();
