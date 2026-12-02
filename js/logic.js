/* Lingo çekirdek mantığı: saf fonksiyonlar, DOM'a bağımlı değil.
 * Hem tarayıcıda (window.LingoLogic) hem Node testlerinde (module.exports) kullanılır.
 */
(function (root) {
  'use strict';

  var TR_LOCALE = 'tr-TR';
  var DIFFICULTY_TIERS = 5;   // 1 = en kolay, 5 = en zor
  var DEFAULT_TIER = 3;       // zorluk dosyasında bulunmayan kelimeler

  /** Türkçe kurallarına göre büyük harfe çevirir (i → İ, ı → I). */
  function toUpperTr(s) {
    return String(s).toLocaleUpperCase(TR_LOCALE);
  }

  /** Türkçe kurallarına göre küçük harfe çevirir (İ → i, I → ı). */
  function toLowerTr(s) {
    return String(s).toLocaleLowerCase(TR_LOCALE);
  }

  /** Bir dizeyi Unicode karakter dizisine böler (ğ, ş gibi harfler tek eleman olur). */
  function chars(s) {
    return Array.from(String(s));
  }

  /**
   * Tahmini hedef kelimeye göre değerlendirir.
   * Sonuç: her harf için 'correct' (doğru yerde, kırmızı kare),
   * 'present' (kelimede var ama yanlış yerde, sarı daire) veya 'absent'.
   * Tekrar eden harfler iki geçişle doğru sayılır: önce tam eşleşmeler
   * işaretlenir, sonra kalan harfler hedefte kalan harf sayısı kadar 'present' olur.
   */
  function evaluateGuess(guess, target) {
    var g = chars(toUpperTr(guess));
    var t = chars(toUpperTr(target));
    var n = t.length;
    var result = new Array(n);
    var remaining = {};
    var i;

    for (i = 0; i < n; i++) {
      if (g[i] === t[i]) {
        result[i] = 'correct';
      } else {
        remaining[t[i]] = (remaining[t[i]] || 0) + 1;
      }
    }
    for (i = 0; i < n; i++) {
      if (result[i]) continue;
      if (g[i] !== undefined && remaining[g[i]] > 0) {
        result[i] = 'present';
        remaining[g[i]] -= 1;
      } else {
        result[i] = 'absent';
      }
    }
    return result;
  }

  /**
   * Önceki tahminlerden bilinen (doğru yerdeki) harfleri hesaplar.
   * Sonraki satıra taşınacak ipuçlarını döndürür: bilinmeyen konumlar null.
   */
  function knownLetters(target, guesses) {
    var t = chars(toUpperTr(target));
    var known = t.map(function () { return null; });
    known[0] = t[0]; // İlk harf her zaman verilir.
    guesses.forEach(function (guess) {
      var g = chars(toUpperTr(guess));
      for (var i = 0; i < t.length; i++) {
        if (g[i] === t[i]) known[i] = t[i];
      }
    });
    return known;
  }

  /**
   * Tahminin geçerliliğini denetler.
   * Dönen değer: { ok: true } veya { ok: false, reason: '...' }.
   */
  function validateGuess(guess, target, dictionary, options) {
    options = options || {};
    var g = toUpperTr(guess);
    var t = toUpperTr(target);
    var gl = chars(g);
    var tl = chars(t);

    if (gl.length !== tl.length) {
      return { ok: false, reason: 'length' };
    }
    if (gl[0] !== tl[0]) {
      return { ok: false, reason: 'firstLetter' };
    }
    if (options.checkDictionary !== false && dictionary) {
      var lower = toLowerTr(g);
      if (lower !== toLowerTr(t) && !dictionaryHas(dictionary, lower)) {
        return { ok: false, reason: 'dictionary' };
      }
    }
    return { ok: true };
  }

  /** Sözlük hem dizi hem Set olabilir; ikisinde de üyelik sorar. */
  function dictionaryHas(dictionary, word) {
    if (!dictionary) return false;
    if (typeof dictionary.has === 'function') return dictionary.has(word);
    return dictionary.indexOf(word) !== -1;
  }

  /** Klavye tuşlarının durumunu birleştirir: correct > present > absent. */
  function mergeKeyStates(states, guess, evaluation) {
    var rank = { absent: 1, present: 2, correct: 3 };
    var g = chars(toUpperTr(guess));
    g.forEach(function (ch, i) {
      var next = evaluation[i];
      var prev = states[ch];
      if (!prev || rank[next] > rank[prev]) states[ch] = next;
    });
    return states;
  }

  /* ---------- Rastgele sayı üretimi (tohumlanabilir) ---------- */

  /** Mulberry32: küçük, tohumlanabilir PRNG. Günlük kelime için kullanılır. */
  function seededRandom(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** YYYY-MM-DD biçimindeki tarihi sayısal tohuma çevirir. */
  function dateSeed(dateStr) {
    var h = 2166136261;
    for (var i = 0; i < dateStr.length; i++) {
      h ^= dateStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function pickWord(list, rng) {
    rng = rng || Math.random;
    return list[Math.floor(rng() * list.length)];
  }

  /* ---------- Zorluk kademeleri ---------- */

  /**
   * sozluk/zorluk.txt metnini { kelime: kademe } eşlemesine çevirir.
   * Dosya "## kademe N" başlıklarıyla bölünmüş kelime listelerinden oluşur.
   */
  function parseDifficultyText(text) {
    var map = {};
    var tier = 0;
    String(text == null ? '' : text).split(/\r?\n/).forEach(function (line) {
      var header = /^\s*##\s*kademe\s*(\d+)/i.exec(line);
      if (header) { tier = parseInt(header[1], 10); return; }
      var word = normalizeWord(line.replace(/#.*$/, ''));
      if (word && tier >= 1 && tier <= DIFFICULTY_TIERS) map[word] = tier;
    });
    return map;
  }

  /** Kelimenin kademesi. Eşlemede yoksa orta kademe sayılır. */
  function wordTier(map, word) {
    if (!map) return DEFAULT_TIER;
    var tier = map[normalizeWord(word)];
    return tier >= 1 && tier <= DIFFICULTY_TIERS ? tier : DEFAULT_TIER;
  }

  /**
   * Oyunun kaçıncı kelimesinde olduğumuza göre hedef kademe.
   * İlk kelime en kolay kademeden, son kelime en zor kademeden gelir;
   * aradakiler eşit aralıklarla dağıtılır. Tek kelimelik oyunda orta kademe.
   */
  function tierForProgress(index, total) {
    if (!(total > 1)) return DEFAULT_TIER;
    var i = Math.min(Math.max(index, 0), total - 1);
    var tier = Math.round(1 + i * (DIFFICULTY_TIERS - 1) / (total - 1));
    return Math.min(Math.max(tier, 1), DIFFICULTY_TIERS);
  }

  /**
   * Hedef kademeden bir kelime seçer. O kademede uygun kelime kalmadıysa
   * kademe kademe dışa doğru genişler; hiçbiri kalmadıysa listenin tamamına
   * döner. isUsed(kelime) true dönen kelimeler atlanır (tekrara düşmemek için).
   */
  function pickWordByTier(list, tier, map, rng, isUsed) {
    rng = rng || Math.random;
    var fresh = [];
    for (var i = 0; i < list.length; i++) {
      if (!isUsed || !isUsed(list[i])) fresh.push(list[i]);
    }
    var source = fresh.length ? fresh : list.slice();
    if (!source.length) return undefined;
    if (!map) return pickWord(source, rng);

    var buckets = {};
    for (var j = 0; j < source.length; j++) {
      var t = wordTier(map, source[j]);
      (buckets[t] = buckets[t] || []).push(source[j]);
    }
    var want = Math.min(Math.max(Math.round(tier) || DEFAULT_TIER, 1), DIFFICULTY_TIERS);
    for (var d = 0; d < DIFFICULTY_TIERS; d++) {
      var below = buckets[want - d];
      var above = buckets[want + d];
      if (d === 0) {
        if (below && below.length) return pickWord(below, rng);
        continue;
      }
      // Eşit uzaklıkta iki kademe varsa kolay olanı tercih et.
      if (below && below.length) return pickWord(below, rng);
      if (above && above.length) return pickWord(above, rng);
    }
    return pickWord(source, rng);
  }

  /**
   * Bir takımın turnuva boyunca topladığı puan. Turnuva günlüğündeki her
   * kelime kaydı { team, points } taşır; lig turları ile eleme maçlarının
   * puanı farklı yerlerde biriktiği için toplam yalnızca günlükten doğru
   * çıkar (eleme maçı puanı takımın lig puanına eklenmez).
   */
  function sumTeamPoints(log, teamIndex) {
    if (!log || !log.length) return 0;
    var total = 0;
    for (var i = 0; i < log.length; i++) {
      if (log[i] && log[i].team === teamIndex) total += Number(log[i].points) || 0;
    }
    return total;
  }

  /**
   * sozluk/temalar.txt metnini okur.
   * Biçim: "## tema <no>: <ad>" başlığı, altında her satırda bir kelime.
   * Dönen değer: [{ no: '1', ad: 'Sözün Ezgisi', kelimeler: ['ahenk', ...] }]
   */
  function parseThemesText(text) {
    var list = [];
    var cur = null;
    String(text == null ? '' : text).split(/\r?\n/).forEach(function (line) {
      var h = /^\s*##\s*tema\s*([^:]+):\s*(.*)$/i.exec(line);
      if (h) {
        cur = { no: h[1].trim(), ad: h[2].trim(), kelimeler: [] };
        list.push(cur);
        return;
      }
      if (!cur) return;
      var w = normalizeWord(line.replace(/#.*$/, ''));
      if (w && validateWord(w).ok) cur.kelimeler.push(w);
    });
    return list.filter(function (t) { return t.kelimeler.length; });
  }

  /** Temadaki kelimeleri uzunluğa göre ayırır: { 4: [...], 5: [...] }. */
  function themeByLength(theme) {
    var out = {};
    WORD_LENGTHS.forEach(function (n) { out[n] = []; });
    ((theme && theme.kelimeler) || []).forEach(function (w) {
      if (out[w.length]) out[w.length].push(w);
    });
    return out;
  }

  /**
   * Verilen kelime kümesi içinde GÖRELİ zorluk kademesi üretir.
   *
   * Tema havuzları edebiyat terimlerinden oluştuğu için kelimelerin çoğu
   * genel sıklık ölçütüne göre "çok zor" çıkar; o hâliyle oyun kolaydan zora
   * ilerleyemez. Bu işlev kümeyi kendi içinde beşe böler: temanın en bilinen
   * kelimeleri 1., en seyrekleri 5. kademe olur.
   */
  function relativeTiers(words, map) {
    var out = {};
    var n = words.length;
    if (!n) return out;
    var sorted = words.slice().sort(function (a, b) {
      return (wordTier(map, a) - wordTier(map, b)) || collate(a, b);
    });
    for (var i = 0; i < n; i++) {
      out[sorted[i]] = Math.min(DIFFICULTY_TIERS, Math.floor(i * DIFFICULTY_TIERS / n) + 1);
    }
    return out;
  }

  /**
   * Katılım bağlantısındaki adres parametrelerini okur.
   *
   * Öğretmen her takıma/öğrenciye kendi bağlantısını verir; öğrenci tıklayıp
   * doğrudan oynamaya başlar, giriş ekranında bir şey yazmaz.
   *
   *   index.html?ad=Elif+Yılmaz&no=142&kod=9A-2026&tema=3&harf=5
   *
   * Tanınan adlar (Türkçe ve İngilizce): ad/name, no/number, kod/code,
   * tema/theme, harf/length, kelime/words.
   * Bilinmeyen parametreler yok sayılır; sayı alanları aralık dışındaysa atılır.
   */
  function parseJoinParams(search) {
    var out = {};
    var raw = String(search == null ? '' : search).replace(/^[?#]/, '');
    if (!raw) return out;
    var al = {};
    raw.split('&').forEach(function (parca) {
      if (!parca) return;
      var esit = parca.indexOf('=');
      var ad = esit === -1 ? parca : parca.slice(0, esit);
      var deger = esit === -1 ? '' : parca.slice(esit + 1);
      try {
        ad = decodeURIComponent(ad.replace(/\+/g, ' ')).trim().toLocaleLowerCase(TR_LOCALE);
        deger = decodeURIComponent(deger.replace(/\+/g, ' ')).trim();
      } catch (e) {
        return;   // bozuk kodlama: bu parametreyi atla
      }
      if (ad && !(ad in al)) al[ad] = deger;
    });

    var metin = function (anahtarlar, enFazla) {
      for (var i = 0; i < anahtarlar.length; i++) {
        var v = al[anahtarlar[i]];
        if (v) return v.replace(/\s+/g, ' ').slice(0, enFazla);
      }
      return '';
    };
    var sayi = function (anahtarlar, izin) {
      for (var i = 0; i < anahtarlar.length; i++) {
        var v = al[anahtarlar[i]];
        if (v === undefined) continue;
        var n = parseInt(v, 10);
        if (izin.indexOf(n) !== -1) return n;
      }
      return 0;
    };

    var ad = metin(['ad', 'name', 'takım', 'takim', 'team'], 28);
    if (ad) out.name = ad;
    var no = metin(['no', 'numara', 'number'], 10).replace(/\s+/g, '');
    if (no) out.number = no;
    var kod = metin(['kod', 'code'], 24);
    if (kod) out.code = kod;
    var tema = metin(['tema', 'theme'], 8);
    if (tema) out.theme = tema;
    var harf = sayi(['harf', 'length', 'len'], WORD_LENGTHS);
    if (harf) out.length = harf;
    var kelime = sayi(['kelime', 'words'], [3, 5, 10]);
    if (kelime) out.words = kelime;
    return out;
  }

  /** Katılım bağlantısı üretir. taban: "https://.../index.html" */
  function buildJoinUrl(taban, params) {
    var p = params || {};
    var ciftler = [];
    var ekle = function (ad, deger) {
      if (deger === undefined || deger === null || deger === '') return;
      ciftler.push(encodeURIComponent(ad) + '=' + encodeURIComponent(String(deger)));
    };
    ekle('ad', p.name);
    ekle('no', p.number);
    ekle('kod', p.code);
    ekle('tema', p.theme);
    ekle('harf', p.length);
    ekle('kelime', p.words);
    var kok = String(taban || '').replace(/[?#].*$/, '');
    return ciftler.length ? kok + '?' + ciftler.join('&') : kok;
  }

  /* ---------- Lingo kartı ve top havuzu ---------- */

  /**
   * 5x5 Lingo kartı üretir. Kart yalnızca çift ya da tek sayılardan oluşur
   * (TV formatında her takımın kartı farklı paritededir). 25 sayının 8'i
   * baştan işaretli gelir; kalan 17 sayı top havuzuna girer.
   */
  function createCard(parity, rng) {
    rng = rng || Math.random;
    var pool = [];
    for (var n = 1; n <= 70; n++) {
      if ((n % 2 === 0) === (parity === 'even')) pool.push(n);
    }
    shuffle(pool, rng);
    var numbers = pool.slice(0, 25).sort(function (a, b) { return a - b; });
    // Kartı sütun sütun yerleştir: her sütun 5 sayı, bingo kartı gibi artan sırada.
    var cells = new Array(25);
    for (var c = 0; c < 5; c++) {
      var col = numbers.slice(c * 5, c * 5 + 5);
      for (var r = 0; r < 5; r++) cells[r * 5 + c] = { n: col[r], marked: false };
    }
    // 8 rastgele hücre önceden işaretli.
    var idx = [];
    for (var i = 0; i < 25; i++) idx.push(i);
    shuffle(idx, rng);
    idx.slice(0, 8).forEach(function (k) { cells[k].marked = true; });
    return { cells: cells, parity: parity };
  }

  /** Karttaki işaretsiz sayılar + 1 soru işareti + 3 yeşil + 3 kırmızı top. */
  function createHopper(card, rng) {
    rng = rng || Math.random;
    var balls = [];
    card.cells.forEach(function (cell) {
      if (!cell.marked) balls.push({ type: 'number', n: cell.n });
    });
    balls.push({ type: 'wild' });
    for (var i = 0; i < 3; i++) balls.push({ type: 'green' });
    for (var j = 0; j < 3; j++) balls.push({ type: 'red' });
    shuffle(balls, rng);
    return balls;
  }

  /** Havuzdan bir top çeker (havuzu değiştirir). Havuz boşsa null döner. */
  function drawBall(hopper) {
    return hopper.length ? hopper.pop() : null;
  }

  /** Kartta verilen sayıyı işaretler; işaretlendiyse true döner. */
  function markNumber(card, n) {
    for (var i = 0; i < card.cells.length; i++) {
      if (card.cells[i].n === n && !card.cells[i].marked) {
        card.cells[i].marked = true;
        return true;
      }
    }
    return false;
  }

  /** Kartta 5'li sıra (yatay, dikey, çapraz) var mı? Varsa hücre indekslerini döndürür. */
  function findLingo(card) {
    var lines = [];
    var r, c;
    for (r = 0; r < 5; r++) lines.push([0, 1, 2, 3, 4].map(function (k) { return r * 5 + k; }));
    for (c = 0; c < 5; c++) lines.push([0, 1, 2, 3, 4].map(function (k) { return k * 5 + c; }));
    lines.push([0, 6, 12, 18, 24]);
    lines.push([4, 8, 12, 16, 20]);
    for (var i = 0; i < lines.length; i++) {
      var full = lines[i].every(function (k) { return card.cells[k].marked; });
      if (full) return lines[i];
    }
    return null;
  }

  function shuffle(arr, rng) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }

  /* ---------- Puanlama ---------- */

  /**
   * Kelime puanı: uzunluk × 20 × (6 − deneme sırası).
   * 5 harfli kelimeyi 1. denemede bulmak 500, 5. denemede bulmak 100 puan.
   */
  function wordScore(length, attempt) {
    return length * 20 * Math.max(1, 6 - attempt);
  }

  var LINGO_BONUS = 500;

  /* ---------- Kelime deposu (yönetim paneli ve sunucu ortak kullanır) ---------- */

  var WORD_LENGTHS = [4, 5, 6, 7];
  var WORD_ALPHABET = 'abcçdefgğhıijklmnoöprsştuüvyz';

  function emptyWordStore() {
    var store = {};
    WORD_LENGTHS.forEach(function (n) { store[n] = []; });
    return store;
  }

  function collate(a, b) { return a.localeCompare(b, TR_LOCALE); }

  function normalizeWord(w) { return toLowerTr(String(w == null ? '' : w).trim()); }

  function validateWord(w) {
    var c = chars(w);
    if (!c.length) return { ok: false, reason: 'boş' };
    if (WORD_LENGTHS.indexOf(c.length) === -1) return { ok: false, reason: 'uzunluk 4–7 olmalı' };
    for (var i = 0; i < c.length; i++) {
      if (WORD_ALPHABET.indexOf(c[i]) === -1) return { ok: false, reason: 'yalnızca Türk alfabesi harfleri' };
    }
    return { ok: true, length: c.length };
  }

  function parseWordInput(input) {
    if (Array.isArray(input)) return input.map(String);
    return String(input || '').split(/[\s,;]+/);
  }

  /** Depoya kelime ekler (yerinde). Sonuç: { added, skipped, rejected }. */
  function addWordsToStore(store, input) {
    var added = [], skipped = [], rejected = [], seen = {};
    parseWordInput(input).forEach(function (raw) {
      var w = normalizeWord(raw);
      if (!w || seen[w]) return;
      seen[w] = true;
      var v = validateWord(w);
      if (!v.ok) { rejected.push({ word: w, reason: v.reason }); return; }
      if (!store[v.length]) store[v.length] = [];
      if (store[v.length].indexOf(w) !== -1) { skipped.push(w); return; }
      store[v.length].push(w);
      added.push(w);
    });
    if (added.length) WORD_LENGTHS.forEach(function (n) { if (store[n]) store[n].sort(collate); });
    return { added: added, skipped: skipped, rejected: rejected };
  }

  /** Depodan kelime siler (yerinde). Silindiyse true. */
  function removeWordFromStore(store, raw) {
    var w = normalizeWord(raw);
    var v = validateWord(w);
    if (!v.ok || !store[v.length]) return false;
    var i = store[v.length].indexOf(w);
    if (i === -1) return false;
    store[v.length].splice(i, 1);
    return true;
  }

  /** Bilinmeyen anahtarları ve yanlış tipleri atarak deponun kopyasını döndürür. */
  function sanitizeWordStore(raw) {
    var store = emptyWordStore();
    if (!raw || typeof raw !== 'object') return store;
    WORD_LENGTHS.forEach(function (n) {
      if (Array.isArray(raw[n])) {
        var seen = {};
        raw[n].forEach(function (w) {
          var x = normalizeWord(w);
          if (!seen[x] && validateWord(x).ok && chars(x).length === n) { seen[x] = true; store[n].push(x); }
        });
        store[n].sort(collate);
      }
    });
    return store;
  }

  function wordCounts(store) {
    var c = {};
    WORD_LENGTHS.forEach(function (n) { c[n] = (store[n] || []).length; });
    return c;
  }

  /* ---------- Düz metin biçimleri (kelimeler.txt / ayarlar.txt) ---------- */

  /** kelimeler.txt: her satıra bir kelime; # ile başlayan kısımlar yorumdur. Uzunluğa göre gruplar. */
  function parseWordsText(text) {
    var words = [];
    String(text || '').split(/\r?\n/).forEach(function (line) {
      var clean = line.replace(/#.*$/, '').trim();
      if (!clean) return;
      clean.split(/[\s,;]+/).forEach(function (w) { if (w) words.push(w); });
    });
    var store = emptyWordStore();
    addWordsToStore(store, words);
    return store;
  }

  /** Depoyu kelimeler.txt biçimine çevirir (uzunluk başlıkları ve açıklama satırlarıyla). */
  function wordsToText(store) {
    var out = [
      '# Lingo kelime havuzu',
      '# Her satıra bir kelime yazın. Büyük/küçük harf fark etmez; 4–7 harfli, Türk alfabesiyle yazılmış kelimeler alınır.',
      '# Yeni kelimeleri istediğiniz yere ekleyebilirsiniz; # ile başlayan satırlar yok sayılır.',
      ''
    ];
    WORD_LENGTHS.forEach(function (n) {
      var list = (store[n] || []).slice().sort(collate);
      out.push('## ' + n + ' harf (' + list.length + ' kelime)');
      list.forEach(function (w) { out.push(w); });
      out.push('');
    });
    return out.join('\n');
  }

  var TRUE_WORDS = ['evet', 'açık', 'acik', 'true', '1', 'on', 'aktif', 'var'];
  var FALSE_WORDS = ['hayır', 'hayir', 'kapalı', 'kapali', 'false', '0', 'off', 'pasif', 'yok'];
  var SETTING_KEYS = {
    bonusharf: 'bonusLetter', bonusletter: 'bonusLetter',
    sözlükkontrolü: 'dictionary', sozlukkontrolu: 'dictionary', sözlük: 'dictionary', sozluk: 'dictionary', dictionary: 'dictionary',
    liderliktablosu: 'leaderboard', liderlik: 'leaderboard', leaderboard: 'leaderboard',
    skoradresi: 'scoreUrl', skorsunucusu: 'scoreUrl', scoreurl: 'scoreUrl',
    googleistemcikimliği: 'googleClientId', googleistemcikimligi: 'googleClientId', googleclientid: 'googleClientId',
    okulkodu: 'schoolCode', schoolcode: 'schoolCode',
    okuladı: 'schoolName', okuladi: 'schoolName', schoolname: 'schoolName'
  };

  /** ayarlar.txt: "bonus harf: evet" gibi satırlar. Bilinmeyen anahtarlar yok sayılır. */
  function parseSettingsText(text) {
    var out = {};
    String(text || '').split(/\r?\n/).forEach(function (line) {
      var clean = line.replace(/#.*$/, '').trim();
      var m = /^([^:=]+)[:=](.*)$/.exec(clean);
      if (!m) return;
      var key = toLowerTr(m[1]).replace(/[\s_\-]+/g, '');
      var name = SETTING_KEYS[key];
      if (!name) return;
      var raw = m[2].trim();
      if (typeof DEFAULT_GAME_SETTINGS[name] === 'string') {
        // Adres ve kimlikler büyük/küçük harfe duyarlıdır: olduğu gibi alınır.
        out[name] = raw;
        return;
      }
      var value = toLowerTr(raw);
      if (TRUE_WORDS.indexOf(value) !== -1) out[name] = true;
      else if (FALSE_WORDS.indexOf(value) !== -1) out[name] = false;
    });
    return out;
  }

  function settingsToText(settings) {
    var s = Object.assign({}, DEFAULT_GAME_SETTINGS, sanitizeSettings(settings));
    return [
      '# Lingo oyun ayarları',
      '# "evet / hayır" satırlarını değiştirip kaydedin; # ile başlayan satırlar yok sayılır.',
      '',
      '# Tahminler Türkçe sözlükte aransın mı? Kapatılırsa her harf dizisi kabul edilir.',
      'sözlük kontrolü: ' + (s.dictionary ? 'evet' : 'hayır'),
      '',
      '# İki takım modunda sıra rakibe geçince kelimeden rastgele bir harf açılsın mı? (TV kuralı)',
      'bonus harf: ' + (s.bonusLetter ? 'evet' : 'hayır'),
      '',
      '# Liderlik tablosu açık mı? Kapatılırsa hiçbir skor kaydedilmez.',
      'liderlik tablosu: ' + (s.leaderboard ? 'evet' : 'hayır'),
      '',
      '# Skorların toplandığı adres. Boş bırakılırsa skorlar yalnızca oynanan',
      '# cihazda kalır. Ortak bir tablo için docs/liderlik-kurulumu.md dosyasına bakın.',
      'skor adresi: ' + s.scoreUrl,
      '',
      '# Okul hesabıyla (Google) giriş için istemci kimliği. Boşsa o düğme görünmez.',
      'google istemci kimliği: ' + s.googleClientId,
      '',
      '# Okul kodu ile girişte istenecek kod. Boşsa her kod kabul edilir.',
      'okul kodu: ' + s.schoolCode,
      '',
      '# Giriş ekranında ve tabloda görünecek okul adı.',
      'okul adı: ' + s.schoolName,
      ''
    ].join('\n');
  }

  /** sozluk/<n>.txt: her satırda bir kelime. Geçerli olanları bir Set'e koyar. */
  function parseDictionaryText(text) {
    var set = new Set();
    String(text || '').split(/\r?\n/).forEach(function (line) {
      var w = normalizeWord(line.replace(/#.*$/, ''));
      if (w && validateWord(w).ok) set.add(w);
    });
    return set;
  }

  /* ---------- Oyun ayarları (sunucu / GitHub dosyası) ---------- */

  var DEFAULT_GAME_SETTINGS = {
    // Tahminler sozluk/<uzunluk>.txt dosyasındaki Türkçe sözlükte aranır.
    dictionary: true,
    // İki takım modunda sıra rakibe geçince kelimeden rastgele bir harf açılır (TV kuralı).
    bonusLetter: false,
    // Liderlik tablosu gösterilsin mi? Kapalıyken skor hiç kaydedilmez.
    leaderboard: true,
    // Skorların toplandığı adres (Google Apps Script ya da kendi sunucunuz).
    // Boşsa skorlar yalnızca oynanan cihazda tutulur.
    scoreUrl: '',
    // Okul hesabıyla (Google) giriş için istemci kimliği. Boşsa bu seçenek gizlenir.
    googleClientId: '',
    // Okul kodu ile girişte istenecek kod. Boşsa herhangi bir kod kabul edilir.
    schoolCode: '',
    // Giriş ekranında ve tabloda görünecek okul adı.
    schoolName: ''
  };

  /** Yalnızca bilinen anahtarları ve doğru tipleri kabul eder. */
  function sanitizeSettings(input) {
    var out = {};
    if (!input || typeof input !== 'object') return out;
    Object.keys(DEFAULT_GAME_SETTINGS).forEach(function (key) {
      if (typeof input[key] === typeof DEFAULT_GAME_SETTINGS[key]) out[key] = input[key];
    });
    return out;
  }

  var api = {
    toUpperTr: toUpperTr,
    toLowerTr: toLowerTr,
    chars: chars,
    evaluateGuess: evaluateGuess,
    knownLetters: knownLetters,
    validateGuess: validateGuess,
    mergeKeyStates: mergeKeyStates,
    seededRandom: seededRandom,
    dateSeed: dateSeed,
    pickWord: pickWord,
    parseDifficultyText: parseDifficultyText,
    parseThemesText: parseThemesText,
    parseJoinParams: parseJoinParams,
    buildJoinUrl: buildJoinUrl,
    themeByLength: themeByLength,
    wordTier: wordTier,
    tierForProgress: tierForProgress,
    pickWordByTier: pickWordByTier,
    relativeTiers: relativeTiers,
    DIFFICULTY_TIERS: DIFFICULTY_TIERS,
    createCard: createCard,
    createHopper: createHopper,
    drawBall: drawBall,
    markNumber: markNumber,
    findLingo: findLingo,
    shuffle: shuffle,
    wordScore: wordScore,
    sumTeamPoints: sumTeamPoints,
    LINGO_BONUS: LINGO_BONUS,
    WORD_LENGTHS: WORD_LENGTHS,
    WORD_ALPHABET: WORD_ALPHABET,
    emptyWordStore: emptyWordStore,
    normalizeWord: normalizeWord,
    validateWord: validateWord,
    parseWordInput: parseWordInput,
    addWordsToStore: addWordsToStore,
    removeWordFromStore: removeWordFromStore,
    sanitizeWordStore: sanitizeWordStore,
    wordCounts: wordCounts,
    DEFAULT_GAME_SETTINGS: DEFAULT_GAME_SETTINGS,
    sanitizeSettings: sanitizeSettings,
    parseWordsText: parseWordsText,
    wordsToText: wordsToText,
    parseSettingsText: parseSettingsText,
    settingsToText: settingsToText,
    parseDictionaryText: parseDictionaryText,
    dictionaryHas: dictionaryHas
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.LingoLogic = api;
  }
})(typeof window !== 'undefined' ? window : this);
