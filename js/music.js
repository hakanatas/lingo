/* Lingo – arka plan müziği.
 *
 * Müzik dosyası taşımak yerine Web Audio API ile sakin bir fon üretir:
 * yavaş akorlar + seyrek arpej, la minör pentatonik dizide. Hiç telifli
 * dosya gerekmez, internet gerekmez, boyut eklemez ve her çalışmada biraz
 * farklı çıkar.
 *
 * İsterseniz assets/music/fon.mp3 dosyasını koyun: varsa onu çalar.
 *
 * Tarayıcılar ses çalmayı ilk kullanıcı hareketine bağlar; bu yüzden
 * start() yalnızca bir tıklama/tuş sonrasında çağrılmalıdır.
 */
(function (root) {
  'use strict';

  var AudioCtx = root.AudioContext || root.webkitAudioContext;
  var FILE = 'assets/music/fon.mp3';

  // La minör pentatonik (A C D E G) – üç oktav. Yanlış nota çıkmaz.
  var SCALE = [
    110.00, 130.81, 146.83, 164.81, 196.00,
    220.00, 261.63, 293.66, 329.63, 392.00,
    440.00, 523.25, 587.33, 659.25, 783.99
  ];
  // Akor dereceleri (dizideki sıra numaraları) – Am, C, G, F benzeri dönüşüm.
  var CHORDS = [[0, 2, 4], [1, 3, 5], [4, 6, 8], [2, 4, 6]];

  var ctx = null;
  var master = null;      // genel ses düzeyi
  var wet = null;         // gecikmeli (mekân hissi veren) hat
  var timer = null;       // nota planlayıcı
  var fileNode = null;    // mp3 varsa onun kaynağı
  var fileBuffer = null;
  var fileChecked = false;

  var on = false;
  var volume = 0.35;
  var step = 0;           // arpej adımı
  var chordIndex = 0;
  var nextNoteAt = 0;
  var lastDegree = 6;

  var LOOKAHEAD = 0.25;   // sn: bu kadar ileriyi planla
  var TICK = 60;          // ms: planlayıcı sıklığı
  var BEAT = 1.15;        // sn: arpej notaları arası
  var BARS = 8;           // kaç notada bir akor değişir

  function ensureContext() {
    if (ctx) return true;
    if (!AudioCtx) return false;
    try { ctx = new AudioCtx(); } catch (e) { return false; }

    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    // Basit geri beslemeli gecikme: tek bir mp3 olmadan "oda" hissi verir.
    var delay = ctx.createDelay(1.0);
    delay.delayTime.value = 0.33;
    var feedback = ctx.createGain();
    feedback.gain.value = 0.34;
    var damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 1800;
    wet = ctx.createGain();
    wet.gain.value = 0.5;
    wet.connect(delay);
    delay.connect(damp);
    damp.connect(feedback);
    feedback.connect(delay);
    damp.connect(master);
    return true;
  }

  /** Yumuşak başlangıç/bitişli tek nota. */
  function playNote(freq, at, dur, gain, type) {
    var osc = ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    var env = ctx.createGain();
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(gain, at + Math.min(0.08, dur * 0.25));
    env.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(env);
    env.connect(master);
    env.connect(wet);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }

  /** Uzun, hafif detone iki osilatörlü akor yastığı. */
  function playPad(degrees, at, dur) {
    for (var i = 0; i < degrees.length; i++) {
      var f = SCALE[degrees[i]];
      if (!f) continue;
      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(600, at);
      filter.frequency.linearRampToValueAtTime(1400, at + dur * 0.5);
      filter.frequency.linearRampToValueAtTime(700, at + dur);
      var env = ctx.createGain();
      env.gain.setValueAtTime(0, at);
      env.gain.linearRampToValueAtTime(0.055, at + dur * 0.3);
      env.gain.linearRampToValueAtTime(0.0001, at + dur);
      filter.connect(env);
      env.connect(master);
      for (var d = 0; d < 2; d++) {
        var osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = f * (d === 0 ? 1 : 1.004);  // hafif detune: canlılık
        osc.connect(filter);
        osc.start(at);
        osc.stop(at + dur + 0.1);
      }
    }
  }

  /**
   * Bir sonraki notayı planlar. Arpej, bir önceki notanın yakınından devam
   * eder (komşu adım tercih edilir); böylece ezgi rastgele zıplamaz.
   */
  function scheduleNext() {
    var chord = CHORDS[chordIndex % CHORDS.length];

    if (step % BARS === 0) {
      playPad(chord, nextNoteAt, BEAT * BARS);
      chordIndex++;
    }

    var choices = [];
    for (var i = 0; i < chord.length; i++) {
      choices.push(chord[i] + 5);      // orta oktav
      choices.push(chord[i] + 10);     // üst oktav
    }
    var best = choices[0], bestDist = 99;
    for (var j = 0; j < choices.length; j++) {
      var dist = Math.abs(choices[j] - lastDegree) + Math.random() * 4;
      if (dist < bestDist) { bestDist = dist; best = choices[j]; }
    }
    lastDegree = best;

    // Her notayı çalma: boşluklar müziği fon olarak bırakır, öne çıkmaz.
    if (Math.random() < 0.72) {
      playNote(SCALE[best], nextNoteAt, 1.8, 0.09, 'sine');
    }
    if (step % 4 === 2 && Math.random() < 0.5) {
      playNote(SCALE[chord[0]] / 2, nextNoteAt, 2.4, 0.06, 'sine');  // alt bas
    }

    nextNoteAt += BEAT;
    step++;
  }

  function tick() {
    if (!on || !ctx) return;
    var horizon = ctx.currentTime + LOOKAHEAD;
    var guard = 0;
    while (nextNoteAt < horizon && guard++ < 8) scheduleNext();
  }

  /** assets/music/fon.mp3 varsa onu kullan; yoksa üretilen müziğe dön. */
  function tryFile(then) {
    if (fileChecked) { then(); return; }
    fileChecked = true;
    if (typeof fetch !== 'function' || location.protocol === 'file:') { then(); return; }
    fetch(FILE, { cache: 'force-cache' })
      .then(function (r) { return r.ok ? r.arrayBuffer() : null; })
      .then(function (buf) {
        if (!buf) return null;
        return new Promise(function (resolve) {
          ctx.decodeAudioData(buf, resolve, function () { resolve(null); });
        });
      })
      .then(function (decoded) { fileBuffer = decoded || null; })
      .catch(function () { fileBuffer = null; })
      .then(then);
  }

  function startFile() {
    fileNode = ctx.createBufferSource();
    fileNode.buffer = fileBuffer;
    fileNode.loop = true;
    fileNode.connect(master);
    fileNode.start();
  }

  function fade(to, seconds) {
    if (!master) return;
    var now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), now);
    master.gain.linearRampToValueAtTime(to, now + seconds);
  }

  var api = {
    /** Tarayıcı Web Audio destekliyor mu? */
    supported: function () { return !!AudioCtx; },

    isOn: function () { return on; },

    /** Kullanıcı hareketinden sonra çağrılmalı. */
    start: function () {
      if (on || !ensureContext()) return false;
      if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
      on = true;
      tryFile(function () {
        if (!on) return;
        if (fileBuffer) {
          if (!fileNode) startFile();
        } else {
          nextNoteAt = ctx.currentTime + 0.1;
          step = 0;
          chordIndex = 0;
          clearInterval(timer);
          timer = setInterval(tick, TICK);
          tick();
        }
        fade(volume, 2.5);
      });
      return true;
    },

    stop: function () {
      if (!on) return;
      on = false;
      fade(0, 1.2);
      clearInterval(timer);
      timer = null;
      var node = fileNode;
      fileNode = null;
      setTimeout(function () {
        if (node) { try { node.stop(); } catch (e) { /* zaten durmuş */ } }
      }, 1400);
    },

    toggle: function () { if (on) { api.stop(); return false; } return api.start(); },

    /** 0 ile 1 arası. */
    setVolume: function (v) {
      volume = Math.min(Math.max(Number(v) || 0, 0), 1);
      if (on) fade(volume, 0.3);
      return volume;
    },

    getVolume: function () { return volume; }
  };

  root.LingoMusic = api;
})(typeof window !== 'undefined' ? window : this);
