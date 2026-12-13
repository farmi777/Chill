/* ============================================================
   audio-engine.js — Web Audio API синтез (без MP3)
   @farmideveloper · Ambient Dashboard
   ============================================================ */
(function () {
  'use strict';

  let ctx = null;
  let started = false;

  /* Узлы */
  let rainGain, windGain, humGain;
  let rainSource, windSource, humSource;

  function ensureContext() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function createNoiseBuffer(duration = 4) {
    const sr = ctx.sampleRate;
    const len = sr * duration;
    const buf = ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function createPinkNoiseBuffer(duration = 4) {
    const sr = ctx.sampleRate;
    const len = sr * duration;
    const buf = ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    return buf;
  }

  function buildGraph() {
    if (started) return;
    const c = ensureContext();

    /* ---- RAIN ---- */
    rainGain = c.createGain();
    rainGain.gain.value = 0;
    rainGain.connect(c.destination);

    const rainBuf = createNoiseBuffer(5);
    const rainSrc = c.createBufferSource();
    rainSrc.buffer = rainBuf;
    rainSrc.loop = true;

    const rainLP = c.createBiquadFilter();
    rainLP.type = 'lowpass';
    rainLP.frequency.value = 1200;
    rainLP.Q.value = 0.5;

    const rainHP = c.createBiquadFilter();
    rainHP.type = 'highpass';
    rainHP.frequency.value = 200;

    rainSrc.connect(rainHP).connect(rainLP).connect(rainGain);
    rainSrc.start(0);
    rainSource = rainSrc;

    /* ---- WIND ---- */
    windGain = c.createGain();
    windGain.gain.value = 0;
    windGain.connect(c.destination);

    const pinkBuf = createPinkNoiseBuffer(5);
    const windSrc = c.createBufferSource();
    windSrc.buffer = pinkBuf;
    windSrc.loop = true;

    const windBP = c.createBiquadFilter();
    windBP.type = 'bandpass';
    windBP.frequency.value = 400;
    windBP.Q.value = 0.8;

    // LFO для «порывов» ветра
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.08;
    const lfoGain = c.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain).connect(windBP.frequency);
    lfo.start(0);

    windSrc.connect(windBP).connect(windGain);
    windSrc.start(0);
    windSource = windSrc;

    /* ---- HUM ---- */
    humGain = c.createGain();
    humGain.gain.value = 0;
    humGain.connect(c.destination);

    const humOsc = c.createOscillator();
    humOsc.type = 'sine';
    humOsc.frequency.value = 55;

    const humOsc2 = c.createOscillator();
    humOsc2.type = 'sine';
    humOsc2.frequency.value = 82.5;

    const humLP = c.createBiquadFilter();
    humLP.type = 'lowpass';
    humLP.frequency.value = 200;

    humOsc.connect(humLP);
    humOsc2.connect(humLP);
    humLP.connect(humGain);
    humOsc.start(0);
    humOsc2.start(0);
    humSource = humOsc;

    started = true;
  }

  function setLevel(node, val) {
    if (!node) return;
    const v = Math.max(0, Math.min(1, val / 100));
    node.gain.setTargetAtTime(v * 0.35, ctx.currentTime, 0.15);
  }

  function setRain(val) { ensureContext(); buildGraph(); setLevel(rainGain, val); }
  function setWind(val) { ensureContext(); buildGraph(); setLevel(windGain, val); }
  function setHum(val)  { ensureContext(); buildGraph(); setLevel(humGain, val); }

  function stopAll() {
    if (rainGain) setLevel(rainGain, 0);
    if (windGain) setLevel(windGain, 0);
    if (humGain) setLevel(humGain, 0);
  }

  function resume() {
    ensureContext();
  }

  window.AudioEngine = {
    setRain,
    setWind,
    setHum,
    stopAll,
    resume,
  };

})();
