/* ============================================================
   app.js — логика виджетов, drag&drop, localStorage
   @farmideveloper · Ambient Dashboard
   ============================================================ */
(function () {
  'use strict';

  /* ---------- Константы ---------- */
  const STORAGE_KEY = 'ambient_dashboard_v1';
  const WEEKDAYS = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
  const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

  const QUOTES = [
    'Ты не обязан быть продуктивным, чтобы быть ценным.',
    'Иногда самый важный шаг — просто выдохнуть.',
    'Уютно — это не место. Это состояние.',
    'Маленькие шаги тоже ведут вперёд.',
    'Позволь себе замедлиться.',
    'Твоя скорость — правильная скорость.',
    'Сегодня достаточно просто быть.',
    'Тишина тоже разговор.',
    'Не все дни должны быть великими. Некоторые — просто тёплыми.',
    'Ты справляешься лучше, чем думаешь.',
  ];

  /* ---------- Состояние ---------- */
  const defaults = {
    widgets: {
      weather: true, clock: true, notes: true,
      quote: true, timer: true, audio: true,
    },
    order: ['weather', 'clock', 'notes', 'quote', 'timer', 'audio'],
    clockStyle: 'digital',
    scene: 'city',
    weatherMode: 'auto',     // 'auto' | 'manual'
    manualWeather: 'sun',   // 'rain' | 'snow' | 'sun' | 'cloudy' | 'night'
    city: {
      name: 'Москва',
      country: 'Россия',
      latitude: 55.7558,
      longitude: 37.6173,
    },
    notes: '',
    audio: { rain: 0, wind: 0, hum: 0 },
  };

  let state = loadState();
  let citySearchTimeout = null;
  let weatherInterval = null;
  let sortableInstance = null;
  let currentQuoteIndex = 0;

  /* ---------- Загрузка / сохранение ---------- */
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return deepClone(defaults);
      const parsed = JSON.parse(raw);
      return deepMerge(deepClone(defaults), parsed);
    } catch (_) {
      return deepClone(defaults);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) { /* quota */ }
  }

  function deepClone(o) { return JSON.parse(JSON.stringify(o)); }
  function deepMerge(target, src) {
    for (const k in src) {
      if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k])) {
        target[k] = deepMerge(target[k] || {}, src[k]);
      } else if (src[k] !== undefined) {
        target[k] = src[k];
      }
    }
    return target;
  }

  /* ---------- Утилиты ---------- */
  function $(sel, root = document) { return root.querySelector(sel); }
  function $$(sel, root = document) { return [...root.querySelectorAll(sel)]; }

  /* ---------- Часы ---------- */
  function pad(n) { return String(n).padStart(2, '0'); }

  function updateClock() {
    const now = new Date();
    const h = now.getHours(), m = now.getMinutes(), s = now.getSeconds();

    // Digital
    const clH = $('#cl-h'), clM = $('#cl-m'), clDate = $('#cl-date');
    if (clH) clH.textContent = pad(h);
    if (clM) clM.textContent = pad(m);
    if (clDate) {
      clDate.textContent = `${WEEKDAYS[now.getDay()]}, ${now.getDate()} ${MONTHS[now.getMonth()]}`;
    }

    // Flip
    const fh = pad(h), fm = pad(m);
    const parts = [
      ['#fh-h', fh[0]], ['#fh-h2', fh[1]],
      ['#fh-m', fm[0]], ['#fh-m2', fm[1]],
    ];
    for (const [sel, val] of parts) {
      const el = $(sel);
      if (el && el.textContent !== val) {
        el.textContent = val;
        const card = el.closest('.flip-card');
        if (card) {
          card.classList.remove('flip-anim');
          void card.offsetWidth;
          card.classList.add('flip-anim');
        }
      }
    }
    const flDate = $('#fl-date');
    if (flDate) flDate.textContent = `${WEEKDAYS[now.getDay()]}, ${now.getDate()} ${MONTHS[now.getMonth()]}`;

    // Analog
    const aHour = $('#a-hour'), aMin = $('#a-min'), aSec = $('#a-sec');
    if (aHour && aMin && aSec) {
      const hDeg = (h % 12) * 30 + m * 0.5;
      const mDeg = m * 6 + s * 0.1;
      const sDeg = s * 6;
      aHour.setAttribute('transform', `rotate(${hDeg} 50 50)`);
      aMin.setAttribute('transform', `rotate(${mDeg} 50 50)`);
      aSec.setAttribute('transform', `rotate(${sDeg} 50 50)`);
    }
  }

  function applyClockStyle(style) {
    state.clockStyle = style;
    $('#clock-digital').style.display = style === 'digital' ? '' : 'none';
    $('#clock-flip').style.display = style === 'flip' ? '' : 'none';
    $('#clock-analog').style.display = style === 'analog' ? '' : 'none';
    const sel = $('#clock-style');
    if (sel) sel.value = style;
    saveState();
  }

  /* ---------- Погода ---------- */
  async function refreshWeather() {
    if (state.weatherMode === 'manual') {
      applyManualWeatherUI();
      return;
    }
    try {
      const data = await WeatherAPI.fetchWeather(state.city.latitude, state.city.longitude);
      renderWeather(data);
      if (state.weatherMode === 'auto') {
        SceneCanvas.setWeather(data.scene);
      }
    } catch (e) {
      $('#weather-desc').textContent = 'Не удалось загрузить';
    }
  }

  function renderWeather(data) {
    $('#weather-temp').textContent = `${data.temperature}°`;
    $('#weather-icon').textContent = data.icon;
    $('#weather-desc').textContent = data.desc;
    $('#weather-wind').textContent = `Ветер ${data.wind} км/ч`;
    $('#weather-humidity').textContent = `Влажн. ${data.humidity}%`;
    $('#weather-city').textContent = state.city.name;
  }

  function applyManualWeatherUI() {
    const w = state.manualWeather;
    const map = {
      rain:   { icon: '🌧️', desc: 'Дождь (ручной режим)' },
      snow:   { icon: '❄️',  desc: 'Снег (ручной режим)' },
      sun:    { icon: '☀️',  desc: 'Солнечно (ручной режим)' },
      cloudy: { icon: '☁️',  desc: 'Облачно (ручной режим)' },
      night:  { icon: '🌙',  desc: 'Ясная ночь (ручной режим)' },
    };
    const info = map[w] || map.sun;
    $('#weather-icon').textContent = info.icon;
    $('#weather-desc').textContent = info.desc;
    $('#weather-temp').textContent = '—';
    $('#weather-wind').textContent = 'Ветер —';
    $('#weather-humidity').textContent = 'Влажн. —';
    $('#weather-city').textContent = state.city.name;
    SceneCanvas.setWeather(w);
  }

  function setWeatherMode(mode) {
    state.weatherMode = mode;
    const badge = $('#weather-mode-badge');
    const toggle = $('#weather-mode-toggle');
    if (mode === 'auto') {
      badge.textContent = 'Авто';
      badge.classList.remove('manual');
      toggle.checked = true;
      refreshWeather();
    } else {
      badge.textContent = 'Ручной';
      badge.classList.add('manual');
      toggle.checked = false;
      applyManualWeatherUI();
    }
    saveState();
  }

  /* ---------- Поиск города ---------- */
  function initCitySearch() {
    const input = $('#city-search');
    const results = $('#city-results');

    input.addEventListener('input', () => {
      clearTimeout(citySearchTimeout);
      const q = input.value.trim();
      if (q.length < 2) { results.classList.remove('show'); return; }
      citySearchTimeout = setTimeout(async () => {
        try {
          const list = await WeatherAPI.searchCity(q);
          if (!list.length) { results.classList.remove('show'); return; }
          results.innerHTML = list.map((c, i) =>
            `<div class="city-item" data-idx="${i}">
              ${c.name} <span class="country">${c.admin1 ? c.admin1 + ', ' : ''}${c.country}</span>
            </div>`
          ).join('');
          results.classList.add('show');

          $$('.city-item', results).forEach(el => {
            el.addEventListener('click', () => {
              const c = list[+el.dataset.idx];
              state.city = {
                name: c.name,
                country: c.country,
                latitude: c.latitude,
                longitude: c.longitude,
              };
              input.value = '';
              results.classList.remove('show');
              $('#weather-city').textContent = c.name;
              saveState();
              refreshWeather();
            });
          });
        } catch (_) {
          results.classList.remove('show');
        }
      }, 320);
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.search-wrap')) results.classList.remove('show');
    });
  }

  function initGeolocation() {
    $('#btn-geo').addEventListener('click', () => {
      if (!navigator.geolocation) {
        alert('Геолокация не поддерживается');
        return;
      }
      navigator.geolocation.getCurrentPosition(async (pos) => {
        const { latitude, longitude } = pos.coords;
        const place = await WeatherAPI.reverseGeocode(latitude, longitude);
        if (place) {
          state.city = {
            name: place.name,
            country: place.country,
            latitude,
            longitude,
          };
        } else {
          state.city = { name: 'Моё местоположение', country: '', latitude, longitude };
        }
        $('#weather-city').textContent = state.city.name;
        saveState();
        refreshWeather();
      }, () => {
        alert('Не удалось определить местоположение');
      }, { enableHighAccuracy: false, timeout: 10000 });
    });
  }

  /* ---------- Виджеты ---------- */
  function applyWidgets() {
    for (const key in state.widgets) {
      const el = $(`[data-widget="${key}"]`);
      if (el) el.style.display = state.widgets[key] ? '' : 'none';
    }
    // порядок
    const grid = $('#bento-grid');
    state.order.forEach(key => {
      const el = $(`[data-widget="${key}"]`);
      if (el && el.parentNode === grid) grid.appendChild(el);
    });
  }

  function initWidgetToggles() {
    $$('[data-toggle]').forEach(toggle => {
      const key = toggle.dataset.toggle;
      toggle.checked = state.widgets[key];
      toggle.addEventListener('change', () => {
        state.widgets[key] = toggle.checked;
        applyWidgets();
        saveState();
      });
    });
  }

  /* ---------- Drag & Drop ---------- */
  function initSortable() {
    const grid = $('#bento-grid');
    if (!grid || typeof Sortable === 'undefined') return;

    sortableInstance = new Sortable(grid, {
      animation: 200,
      easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
      delay: 100,
      delayOnTouchOnly: true,
      touchStartThreshold: 8,
      fallbackTolerance: 3,
      forceFallback: false,
      filter: 'textarea, input, select, button',
      preventOnFilter: false,
      ghostClass: 'sortable-ghost',
      chosenClass: 'sortable-chosen',
      dragClass: 'dragging',
      onStart: () => { document.body.classList.add('edit-mode'); },
      onEnd: () => {
        document.body.classList.remove('edit-mode');
        const order = $$('.widget', grid)
          .filter(el => el.style.display !== 'none')
          .map(el => el.dataset.widget);
        // сохраняем полный порядок включая скрытые
        const hidden = state.order.filter(k => !order.includes(k));
        state.order = [...order, ...hidden];
        saveState();
      },
    });
  }

  /* ---------- Заметки ---------- */
  function initNotes() {
    const ta = $('#notes-area');
    ta.value = state.notes || '';
    ta.addEventListener('input', () => {
      state.notes = ta.value;
      saveState();
    });
  }

  /* ---------- Цитата ---------- */
  function initQuote() {
    const el = $('#quote-text');
    el.textContent = QUOTES[currentQuoteIndex];
    el.addEventListener('click', () => {
      el.style.opacity = '0';
      setTimeout(() => {
        currentQuoteIndex = (currentQuoteIndex + 1) % QUOTES.length;
        el.textContent = QUOTES[currentQuoteIndex];
        el.style.opacity = '1';
      }, 220);
    });
  }

  /* ---------- Таймер ---------- */
  let timerTotal = 25 * 60;
  let timerLeft = timerTotal;
  let timerRunning = false;
  let timerInterval = null;

  function renderTimer() {
    const m = Math.floor(timerLeft / 60);
    const s = timerLeft % 60;
    $('#timer-display').textContent = `${pad(m)}:${pad(s)}`;
    const circumference = 2 * Math.PI * 52;
    const progress = timerLeft / timerTotal;
    const offset = circumference * (1 - progress);
    $('#timer-progress').style.strokeDashoffset = offset;
  }

  function stopTimer() {
    timerRunning = false;
    clearInterval(timerInterval);
    timerInterval = null;
    $('#timer-toggle').textContent = '▶';
  }

  function startTimer() {
    if (timerRunning) return;
    timerRunning = true;
    $('#timer-toggle').textContent = '⏸';
    timerInterval = setInterval(() => {
      timerLeft--;
      if (timerLeft <= 0) {
        timerLeft = 0;
        renderTimer();
        stopTimer();
        playChime();
        return;
      }
      renderTimer();
    }, 1000);
  }

  function playChime() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.6);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.8);
    } catch (_) { /* silent */ }
  }

  function initTimer() {
    renderTimer();
    $('#timer-toggle').addEventListener('click', () => {
      if (timerRunning) stopTimer();
      else startTimer();
    });
    $$('[data-timer]').forEach(btn => {
      btn.addEventListener('click', () => {
        stopTimer();
        timerTotal = +btn.dataset.timer * 60;
        timerLeft = timerTotal;
        renderTimer();
      });
    });
  }

  /* ---------- Звуки ---------- */
  function initAudio() {
    const map = {
      rain: { slider: '#sl-rain', set: (v) => AudioEngine.setRain(v) },
      wind: { slider: '#sl-wind', set: (v) => AudioEngine.setWind(v) },
      hum:  { slider: '#sl-hum',  set: (v) => AudioEngine.setHum(v) },
    };
    for (const key in map) {
      const el = $(map[key].slider);
      el.value = state.audio[key] || 0;
      el.addEventListener('input', () => {
        const v = +el.value;
        state.audio[key] = v;
        map[key].set(v);
        saveState();
      });
    }
  }

  /* ---------- Bottom Sheet ---------- */
  function initSheet() {
    const sheet = $('#settings-sheet');
    const backdrop = $('#sheet-backdrop');

    function open() {
      sheet.classList.add('open');
      backdrop.classList.add('open');
    }
    function close() {
      sheet.classList.remove('open');
      backdrop.classList.remove('open');
    }

    $('#btn-settings').addEventListener('click', open);
    backdrop.addEventListener('click', close);

    $$('.sheet-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        $$('.sheet-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        const name = tab.dataset.tab;
        $$('.sheet-panel').forEach(p => {
          p.classList.toggle('active', p.dataset.panel === name);
        });
      });
    });

    // свайп вниз для закрытия
    let startY = 0, currentY = 0, dragging = false;
    sheet.addEventListener('touchstart', (e) => {
      if (e.target.closest('.sheet-handle') || sheet.scrollTop <= 0) {
        startY = e.touches[0].clientY;
        dragging = true;
      }
    }, { passive: true });
    sheet.addEventListener('touchmove', (e) => {
      if (!dragging) return;
      currentY = e.touches[0].clientY;
      const dy = Math.max(0, currentY - startY);
      sheet.style.transform = `translateY(${dy}px)`;
    }, { passive: true });
    sheet.addEventListener('touchend', () => {
      if (!dragging) return;
      dragging = false;
      const dy = currentY - startY;
      sheet.style.transform = '';
      if (dy > 100) close();
    });
  }

  /* ---------- Сцены и ручная погода ---------- */
  function initSceneControls() {
    $$('.scene-card').forEach(btn => {
      btn.addEventListener('click', () => {
        const s = btn.dataset.scene;
        state.scene = s;
        SceneCanvas.setScene(s);
        $$('.scene-card').forEach(b => b.classList.toggle('active', b === btn));
        saveState();
      });
    });

    $$('[data-weather]').forEach(btn => {
      btn.addEventListener('click', () => {
        const w = btn.dataset.weather;
        state.manualWeather = w;
        state.weatherMode = 'manual';
        SceneCanvas.setWeather(w);
        setWeatherMode('manual');
        saveState();
      });
    });
  }

  /* ---------- Инициализация ---------- */
  function init() {
    // Сцена
    SceneCanvas.setScene(state.scene);
    if (state.weatherMode === 'auto') {
      SceneCanvas.setWeather('sun'); // временно
    } else {
      SceneCanvas.setWeather(state.manualWeather);
    }

    // Часы
    applyClockStyle(state.clockStyle);
    $('#clock-style').addEventListener('change', (e) => applyClockStyle(e.target.value));
    setInterval(updateClock, 1000);
    updateClock();

    // Виджеты
    initWidgetToggles();
    applyWidgets();
    initSortable();

    // Заметки
    initNotes();

    // Цитата
    initQuote();

    // Таймер
    initTimer();

    // Звуки
    initAudio();
    document.body.addEventListener('click', () => AudioEngine.resume(), { once: true });

    // Шторка
    initSheet();

    // Город
    initCitySearch();
    initGeolocation();
    $('#weather-mode-toggle').addEventListener('change', (e) => {
      setWeatherMode(e.target.checked ? 'auto' : 'manual');
    });
    $('#weather-mode-badge').addEventListener('click', () => {
      setWeatherMode(state.weatherMode === 'auto' ? 'manual' : 'auto');
    });

    // Сцены / ручная погода
    initSceneControls();
    $$('.scene-card').forEach(b => {
      b.classList.toggle('active', b.dataset.scene === state.scene);
    });

    // Погода
    if (state.weatherMode === 'auto') {
      refreshWeather();
      weatherInterval = setInterval(refreshWeather, 15 * 60 * 1000); // каждые 15 минут
    } else {
      setWeatherMode('manual');
      applyManualWeatherUI();
    }

    // Применяем сохранённый город
    $('#weather-city').textContent = state.city.name;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
