/* Lingo – takım/öğrenci katılım bağlantısı üreteci (öğretmen aracı).
 *
 * Her ada bir bağlantı üretir. Bağlantıyı açan öğrenci giriş ekranını
 * görmez: adı, numarası ve sınıf kodu adreste taşındığı için doğrudan
 * oynamaya başlar ve skoru sınıf tablosuna düşer.
 */
(function () {
  'use strict';

  var L = window.LingoLogic;
  var $ = function (id) { return document.getElementById(id); };
  var AYAR = 'lingo.takimlar';

  var secim = { length: '', words: '' };
  var uretilen = [];

  function yukle() {
    try {
      var o = JSON.parse(localStorage.getItem(AYAR) || '{}');
      return o && typeof o === 'object' ? o : {};
    } catch (e) { return {}; }
  }
  function kaydet(o) {
    try { localStorage.setItem(AYAR, JSON.stringify(o)); } catch (e) { /* yok say */ }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /** Oyunun bu kopyasının adresi: takimlar.html → index.html */
  function varsayilanTaban() {
    var u = location.href.replace(/[?#].*$/, '');
    return u.replace(/takimlar\.html?$/i, 'index.html');
  }

  /** "Elif Yılmaz, 142" → { name: 'Elif Yılmaz', number: '142' } */
  function satirAyikla(satir) {
    var t = String(satir || '').trim();
    if (!t) return null;
    var parca = t.split(/[,;\t]/);
    var ad = (parca[0] || '').trim();
    var no = (parca[1] || '').trim().replace(/\s+/g, '');
    if (!ad) return null;
    return { name: ad.slice(0, 28), number: /^\d+$/.test(no) ? no.slice(0, 10) : '' };
  }

  function temalariYukle() {
    if (location.protocol === 'file:' || typeof fetch !== 'function') return;
    fetch('sozluk/temalar.txt', { cache: 'force-cache' })
      .then(function (r) { return r.ok ? r.text() : null; })
      .then(function (metin) {
        if (!metin) return;
        var liste = L.parseThemesText(metin);
        var sel = $('in-theme');
        liste.forEach(function (t) {
          var o = document.createElement('option');
          o.value = t.no;
          o.textContent = t.no + '. Tema – ' + t.ad + ' (' + t.kelimeler.length + ' kelime)';
          sel.appendChild(o);
        });
        var kayit = yukle();
        if (kayit.theme) sel.value = kayit.theme;
      })
      .catch(function () { /* tema dosyası yoksa seçenek eklenmez */ });
  }

  /** ayarlar.txt içindeki okul kodunu/adresi öneri olarak getir. */
  function ayarlariYukle() {
    if (location.protocol === 'file:' || typeof fetch !== 'function') return;
    fetch('ayarlar.txt', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.text() : null; })
      .then(function (metin) {
        if (!metin) return;
        var cfg = L.parseSettingsText(metin);
        if (cfg.schoolCode && !$('in-code').value) $('in-code').value = cfg.schoolCode;
      })
      .catch(function () { /* yok say */ });
  }

  function segmentKur(id, alan, bicim) {
    var kap = $(id);
    kap.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      secim[alan] = b.dataset[bicim] || '';
      Array.prototype.forEach.call(kap.children, function (x) {
        x.classList.toggle('active', x === b);
      });
    });
    kap.children[0].classList.add('active');
  }

  function uret() {
    var taban = $('in-base').value.trim() || varsayilanTaban();
    var kod = $('in-code').value.trim();
    var tema = $('in-theme').value;
    var adlar = $('in-names').value.split(/\r?\n/).map(satirAyikla).filter(Boolean);

    kaydet({ base: taban, code: kod, theme: tema, names: $('in-names').value });

    if (!adlar.length) {
      $('out').innerHTML = '<p class="status">Önce en az bir ad yazın.</p>';
      $('btn-copy-all').classList.add('hidden');
      $('btn-print').classList.add('hidden');
      return;
    }

    uretilen = adlar.map(function (a) {
      return {
        name: a.name,
        number: a.number,
        url: L.buildJoinUrl(taban, {
          name: a.name,
          number: a.number,
          code: kod,
          theme: tema,
          length: secim.length,
          words: secim.words
        })
      };
    });

    var html = '<div class="standings board-list"><h3><span>' + uretilen.length +
      ' bağlantı</span><span>' + (tema ? tema + '. tema' : 'tüm kelimeler') +
      (secim.length ? ' · ' + secim.length + ' harf' : '') + '</span></h3>';
    uretilen.forEach(function (x, i) {
      html += '<div class="standing" style="--team-color:var(--blue)">' +
        '<span class="rank">' + (i + 1) + '</span>' +
        '<span class="name"><span>' + escapeHtml(x.name) +
        (x.number ? ' <span class="team-turn-tag">' + escapeHtml(x.number) + '</span>' : '') + '</span>' +
        '<span class="meta link-url">' + escapeHtml(x.url) + '</span></span>' +
        '<span class="pts"><button class="btn ghost btn-copy" data-i="' + i + '">Kopyala</button>' +
        '<a class="btn ghost" href="' + escapeHtml(x.url) + '" target="_blank" rel="noopener">Aç</a></span>' +
        '</div>';
    });
    html += '</div>';
    html += '<p class="status">Bağlantıyı öğrenciye iletin (panoya yazın, sınıf grubuna gönderin ya da yazdırıp dağıtın). ' +
      'Öğrenci bağlantıyı açtığında adı hazır gelir, giriş ekranı görünmez.</p>';
    $('out').innerHTML = html;
    $('btn-copy-all').classList.remove('hidden');
    $('btn-print').classList.remove('hidden');

    $('out').addEventListener('click', function (e) {
      var b = e.target.closest('.btn-copy');
      if (!b) return;
      kopyala(uretilen[Number(b.dataset.i)].url, b);
    });
  }

  function kopyala(metin, dugme) {
    var bitti = function () {
      if (!dugme) return;
      var eski = dugme.textContent;
      dugme.textContent = 'Kopyalandı';
      setTimeout(function () { dugme.textContent = eski; }, 1400);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(metin).then(bitti, function () { yedekKopya(metin, bitti); });
    } else {
      yedekKopya(metin, bitti);
    }
  }

  function yedekKopya(metin, bitti) {
    var ta = document.createElement('textarea');
    ta.value = metin;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); bitti(); } catch (e) { /* elle kopyalanır */ }
    document.body.removeChild(ta);
  }

  // ---- Kurulum ----
  var kayit = yukle();
  $('in-base').value = kayit.base || varsayilanTaban();
  if (kayit.code) $('in-code').value = kayit.code;
  if (kayit.names) $('in-names').value = kayit.names;
  segmentKur('in-length', 'length', 'len');
  segmentKur('in-words', 'words', 'words');
  temalariYukle();
  ayarlariYukle();

  $('btn-make').addEventListener('click', uret);
  $('btn-copy-all').addEventListener('click', function () {
    kopyala(uretilen.map(function (x) {
      return x.name + (x.number ? ' (' + x.number + ')' : '') + '\n' + x.url;
    }).join('\n\n'), this);
  });
  $('btn-print').addEventListener('click', function () { window.print(); });
})();
