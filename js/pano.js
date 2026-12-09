/* Lingo – sınıf puan panosu (öğretmen ekranı / yansı).
 *
 * ayarlar.txt içindeki "skor adresi" ucundan skorları okur ve büyük
 * puntoyla gösterir. Adres yoksa yalnızca bu cihazdaki skorlar görünür.
 */
(function () {
  'use strict';

  var L = window.LingoLogic;
  var B = window.LingoBoard;
  var $ = function (id) { return document.getElementById(id); };
  var MOD_ADI = { solo: 'Tek oyuncu', duo: 'İki takım', daily: 'Günün kelimesi', tournament: 'Sınıf turnuvası' };
  var RENKLER = ['#b5432c', '#2e6f8e', '#3f7d6d', '#c2963a', '#7a3fd6', '#d1495b', '#1f7a8c', '#8c6d1f', '#4b6f44', '#a23b72', '#5c7cfa', '#e07a5f'];

  var zamanlayici = null;
  var sonSatirlar = [];

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function saat() {
    var d = new Date();
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2);
  }

  function ozet(satirlar) {
    if (!satirlar.length) return '';
    var enYuksek = satirlar[0];
    var kisi = {};
    var toplamKelime = 0;
    var toplamLingo = 0;
    satirlar.forEach(function (r) {
      kisi[r.playerId || r.name] = true;
      toplamKelime += Number(r.solved) || 0;
      toplamLingo += Number(r.lingos) || 0;
    });
    return '<div class="stat-grid">' +
      '<div class="stat"><b>' + Object.keys(kisi).length + '</b><span>oyuncu</span></div>' +
      '<div class="stat"><b>' + (Number(enYuksek.score) || 0) + '</b><span>en yüksek puan</span></div>' +
      '<div class="stat"><b>' + toplamKelime + '</b><span>çözülen kelime</span></div>' +
      '<div class="stat"><b>' + toplamLingo + '</b><span>LINGO</span></div>' +
      '</div>';
  }

  function kipi() { return $('in-kip') ? $('in-kip').value : 'toplam'; }

  function liste(satirlar) {
    if (!satirlar.length) {
      return '<p class="status">Henüz skor yok. Öğrenciler oynadıkça burada görünecek.</p>';
    }
    return '<div class="standings board-list pano-liste">' + satirlar.map(function (r, i) {
      return '<div class="standing" style="--team-color:' + RENKLER[i % RENKLER.length] + '">' +
        '<span class="rank">' + (i + 1) + '</span>' +
        '<span class="name"><span>' + escapeHtml(r.name || '—') +
        (r.number ? ' <span class="team-turn-tag">' + escapeHtml(r.number) + '</span>' : '') + '</span>' +
        '<span class="meta">' + escapeHtml(MOD_ADI[r.mode] || r.mode || '') +
        (kipi() === 'toplam' && r.oyun > 1 ? ' · ' + r.oyun + ' oyun' : '') +
        (r.solved ? ' · ' + r.solved + ' kelime' : '') +
        (r.lingos ? ' · ' + r.lingos + ' LINGO' : '') + '</span></span>' +
        '<span class="pts">' + (Number(r.score) || 0) + '</span></div>';
    }).join('') + '</div>';
  }

  function ciz(satirlar, kaynak) {
    sonSatirlar = satirlar;
    $('pano-ozet').innerHTML = ozet(satirlar);
    $('pano-liste').innerHTML = liste(satirlar);
    $('pano-durum').textContent = kaynak + ' · ' + saat();
  }

  function yenile() {
    var mod = $('in-mode').value;
    var limit = Number($('in-limit').value) || 20;
    $('pano-durum').textContent = 'Yenileniyor…';

    var kip = kipi();
    if (!B.isShared()) {
      ciz(B.localTop(limit, mod, kip), 'bu cihaz');
      return;
    }
    B.remoteTop(limit, mod, kip).then(function (satirlar) {
      if (satirlar === null) {
        ciz(B.localTop(limit, mod, kip), 'ortak tabloya ulaşılamadı, bu cihaz');
        return;
      }
      ciz(satirlar, 'sınıf tablosu');
    });
  }

  function otomatik() {
    clearInterval(zamanlayici);
    zamanlayici = null;
    if ($('in-auto').checked) zamanlayici = setInterval(yenile, 30000);
  }

  // ayarlar.txt okunduktan sonra skor adresi bilinir.
  function basla() {
    if (location.protocol === 'file:' || typeof fetch !== 'function') { yenile(); return; }
    fetch('ayarlar.txt', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.text() : null; })
      .then(function (metin) {
        if (!metin) return;
        var cfg = L.parseSettingsText(metin);
        B.configure(cfg.scoreUrl);
        if (cfg.schoolName) $('pano-kicker').textContent = cfg.schoolName + ' · Sınıf puan panosu';
      })
      .catch(function () { /* ayar yoksa yerel skorlar gösterilir */ })
      .then(function () { yenile(); otomatik(); });
  }

  $('btn-refresh').addEventListener('click', yenile);
  $('in-mode').addEventListener('change', yenile);
  $('in-kip').addEventListener('change', yenile);
  $('in-limit').addEventListener('change', yenile);
  $('in-auto').addEventListener('change', otomatik);
  $('btn-full').addEventListener('click', function () {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
  });
  basla();
})();
