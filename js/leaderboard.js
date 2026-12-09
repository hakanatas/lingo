/* Lingo – liderlik tablosu.
 *
 * İki katman vardır:
 *
 *   1) Bu cihaz      Her skor localStorage'a yazılır. Kurulum gerekmez,
 *                    internet gerekmez, her zaman çalışır.
 *   2) Ortak tablo   ayarlar.txt içindeki "skor adresi" doluysa skorlar
 *                    oraya da gönderilir ve tüm sınıfın tablosu okunur.
 *                    Kurulum: docs/liderlik-kurulumu.md
 *
 * Gönderim "text/plain" ile yapılır; böylece tarayıcı ön uçuş (preflight)
 * isteği atmaz ve Google Apps Script gibi basit uçlar ek ayar istemeden
 * çalışır.
 */
(function (root) {
  'use strict';

  var KEY = 'lingo.scores';
  var LIMIT = 200;          // cihazda tutulan en fazla kayıt
  var TIMEOUT = 8000;       // ms

  var scoreUrl = '';
  var pending = [];         // gönderilemeyen kayıtlar (sonra yeniden denenir)

  function readLocal() {
    try {
      var raw = localStorage.getItem(KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function writeLocal(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, LIMIT))); } catch (e) { /* yok say */ }
  }

  function fetchWithTimeout(url, options) {
    if (typeof fetch !== 'function') return Promise.reject(new Error('fetch yok'));
    return new Promise(function (resolve, reject) {
      var done = false;
      var timer = setTimeout(function () {
        if (!done) { done = true; reject(new Error('zaman aşımı')); }
      }, TIMEOUT);
      fetch(url, options).then(function (r) {
        if (done) return;
        done = true; clearTimeout(timer); resolve(r);
      }, function (e) {
        if (done) return;
        done = true; clearTimeout(timer); reject(e);
      });
    });
  }

  /**
   * Aynı kişinin aynı moddaki kayıtlarını tek satıra indirir.
   * kip 'toplam' ise puanlar (ve kelime/LINGO sayıları) toplanır,
   * aksi hâlde en iyi skor alınır.
   */
  function perPlayer(rows, kip) {
    var out = {};
    rows.forEach(function (r) {
      var k = (r.playerId || r.name) + '|' + (r.mode || '');
      var puan = Number(r.score) || 0;
      if (!out[k]) {
        // Sunucu satırları zaten birleştirmişse oyun sayısını koru.
        out[k] = Object.assign({}, r, { score: puan, oyun: Number(r.oyun) || 1 });
        return;
      }
      var o = out[k];
      o.oyun += Number(r.oyun) || 1;
      if (kip === 'toplam') {
        o.score += puan;
        o.solved = (Number(o.solved) || 0) + (Number(r.solved) || 0);
        o.lingos = (Number(o.lingos) || 0) + (Number(r.lingos) || 0);
        if (String(r.at || '') > String(o.at || '')) o.at = r.at;
      } else if (puan > o.score) {
        out[k] = Object.assign({}, r, { score: puan, oyun: o.oyun });
      }
    });
    return Object.keys(out).map(function (k) { return out[k]; });
  }

  function sortRows(rows) {
    return rows.slice().sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return String(a.at || '').localeCompare(String(b.at || ''));
    });
  }

  var api = {
    /** ayarlar.txt okunduktan sonra çağrılır. */
    configure: function (url) {
      scoreUrl = String(url == null ? '' : url).trim();
      if (scoreUrl) api.flush();
      return scoreUrl;
    },

    /** Ortak tablo kurulu mu? */
    isShared: function () { return !!scoreUrl; },

    /**
     * Bir oyun sonucunu kaydeder. Her zaman cihaza yazar; ortak tablo
     * kuruluysa ve kimlik paylaşıma açıksa oraya da gönderir.
     * identity null olabilir (giriş yapılmadan oynandıysa kaydetmez).
     */
    submit: function (identity, result) {
      if (!identity) return Promise.resolve({ saved: false, reason: 'giriş yok' });
      var row = {
        name: identity.name,
        playerId: identity.id,
        kind: identity.kind,
        school: identity.school || identity.domain || '',
        number: identity.number || '',
        code: identity.code || '',        // sunucu tarafı okul kodu denetimi için
        score: Math.max(0, Math.round(Number(result.score) || 0)),
        mode: String(result.mode || ''),
        length: Number(result.length) || 0,
        words: Number(result.words) || 0,
        solved: Number(result.solved) || 0,
        lingos: Number(result.lingos) || 0,
        at: new Date().toISOString()
      };

      var local = readLocal();
      local.unshift(row);
      writeLocal(local);

      if (!scoreUrl || !identity.shared) {
        return Promise.resolve({ saved: true, shared: false, row: row });
      }
      return api.send(row, identity.token).then(function () {
        return { saved: true, shared: true, row: row };
      }, function (err) {
        pending.push({ row: row, token: identity.token });
        return { saved: true, shared: false, row: row, error: String(err && err.message || err) };
      });
    },

    /** Tek kaydı ortak tabloya gönderir. */
    send: function (row, token) {
      if (!scoreUrl) return Promise.reject(new Error('skor adresi yok'));
      var body = JSON.stringify({ action: 'submit', score: row, token: token || '' });
      return fetchWithTimeout(scoreUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: body
      }).then(function (r) {
        if (!r.ok) throw new Error('sunucu ' + r.status);
        return r.text();
      });
    },

    /** Gönderilemeyen kayıtları yeniden dener. */
    flush: function () {
      if (!scoreUrl || !pending.length) return Promise.resolve(0);
      var queue = pending.slice();
      pending = [];
      var sent = 0;
      return queue.reduce(function (chain, item) {
        return chain.then(function () {
          return api.send(item.row, item.token).then(function () { sent++; }, function () { pending.push(item); });
        });
      }, Promise.resolve()).then(function () { return sent; });
    },

    /** Bu cihazdaki en iyi skorlar. */
    localTop: function (limit, mode, kip) {
      var rows = readLocal();
      if (mode) rows = rows.filter(function (r) { return r.mode === mode; });
      return sortRows(perPlayer(rows, kip)).slice(0, limit || 20);
    },

    /** Ortak tablo. Kurulu değilse ya da ulaşılamazsa null döner. */
    remoteTop: function (limit, mode, kip) {
      if (!scoreUrl) return Promise.resolve(null);
      var url = scoreUrl + (scoreUrl.indexOf('?') === -1 ? '?' : '&') +
        'action=top&limit=' + encodeURIComponent(limit || 20) +
        (mode ? '&mode=' + encodeURIComponent(mode) : '') +
        (kip === 'toplam' ? '&toplam=1' : '');
      return fetchWithTimeout(url, { method: 'GET' }).then(function (r) {
        if (!r.ok) throw new Error('sunucu ' + r.status);
        return r.text();
      }).then(function (text) {
        var data = JSON.parse(text);
        var rows = Array.isArray(data) ? data : (data && data.scores) || [];
        // Sunucu zaten birleştirmiş olabilir; yine de aynı kipten geçir ki
        // eski sürüm bir uç ham satır döndürse de tablo doğru çıksın.
        return sortRows(perPlayer(rows, kip)).slice(0, limit || 20);
      }).catch(function () { return null; });
    },

    /** Oyuncunun kendi en iyi skoru (bu cihazda). */
    personalBest: function (playerId, mode) {
      var rows = readLocal().filter(function (r) {
        return r.playerId === playerId && (!mode || r.mode === mode);
      });
      return rows.reduce(function (m, r) { return Math.max(m, r.score); }, 0);
    },

    clearLocal: function () { writeLocal([]); }
  };

  root.LingoBoard = api;
})(typeof window !== 'undefined' ? window : this);
