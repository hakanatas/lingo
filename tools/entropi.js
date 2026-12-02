#!/usr/bin/env node
/*
 * Lingo – bilgi kuramı (entropi) analizi.
 *
 * Soru: Lingo ilk harfi verdiği için oyuncu daha baştan bir bilgi alır.
 * Bu bilgi ne kadardır, hangi harfler oyunu kolaylaştırır, en iyi açılış
 * tahmini hangisidir ve 5 tahmin hakkı yetiyor mu?
 *
 * Geri bildirim kuralı oyunun kendisinden gelir: js/logic.js içindeki
 * evaluateGuess. Hız için burada aynı kuralın hızlı bir kopyası vardır;
 * --dogrula seçeneği ikisinin aynı sonucu verdiğini rastgele örneklerle
 * sınar. Böylece ölçülen sistem ile oynanan sistem birbirinden ayrılmaz.
 *
 * Kullanım:
 *   node tools/entropi.js --dogrula              kuralların eşliğini sına
 *   node tools/entropi.js --ozet                 harf sınıflarının entropisi
 *   node tools/entropi.js --acilis 5             5 harfli en iyi açılışlar
 *   node tools/entropi.js --cozucu 5             5 harfli çözücü benzetimi
 *   node tools/entropi.js --tumu                 hepsi, JSON çıktısıyla
 */
'use strict';

const fs = require('fs');
const path = require('path');
const L = require(path.join(__dirname, '..', 'js', 'logic.js'));

const KOK = path.join(__dirname, '..');
const UZUNLUKLAR = [4, 5, 6, 7];
const HAK = 5;                 // oyundaki tahmin hakkı

/* ---------- Veri ---------- */

function cevapHavuzu() {
  const metin = fs.readFileSync(path.join(KOK, 'kelimeler.txt'), 'utf8');
  const store = L.parseWordsText(metin);
  const out = {};
  UZUNLUKLAR.forEach((n) => { out[n] = store[n].slice(); });
  return out;
}

function sozluk(n) {
  const p = path.join(KOK, 'sozluk', n + '.txt');
  return [...L.parseDictionaryText(fs.readFileSync(p, 'utf8'))];
}

/* ---------- Geri bildirimin hızlı kopyası ---------- */

/**
 * Tahmin–hedef karşılaştırmasını 3 tabanlı tek sayıya kodlar.
 * 0 = kelimede yok, 1 = var ama yanlış yerde, 2 = doğru yerde.
 * İki geçişli: önce doğru yerdekiler işaretlenir, kalan harfler sayılır.
 * Bu, js/logic.js evaluateGuess ile birebir aynı kuraldır.
 */
function desen(g, t) {
  const n = t.length;
  const sonuc = new Array(n).fill(0);
  const kalan = new Map();
  for (let i = 0; i < n; i++) {
    if (g[i] === t[i]) sonuc[i] = 2;
    else kalan.set(t[i], (kalan.get(t[i]) || 0) + 1);
  }
  for (let i = 0; i < n; i++) {
    if (sonuc[i] === 2) continue;
    const c = kalan.get(g[i]) || 0;
    if (c > 0) { sonuc[i] = 1; kalan.set(g[i], c - 1); }
  }
  let kod = 0;
  for (let i = 0; i < n; i++) kod = kod * 3 + sonuc[i];
  return kod;
}

/** Hızlı kopyanın logic.js ile aynı sonucu verdiğini sınar. */
function dogrula(ornek = 200000) {
  const havuz = cevapHavuzu();
  let sinanan = 0;
  for (const n of UZUNLUKLAR) {
    const kelimeler = havuz[n].map((w) => [...L.toUpperTr(w)]);
    const kaynak = havuz[n];
    for (let k = 0; k < ornek / UZUNLUKLAR.length; k++) {
      const i = Math.floor(Math.random() * kelimeler.length);
      const j = Math.floor(Math.random() * kelimeler.length);
      const hizli = desen(kelimeler[i], kelimeler[j]);
      const resmi = L.evaluateGuess(kaynak[i], kaynak[j])
        .reduce((a, s) => a * 3 + (s === 'correct' ? 2 : s === 'present' ? 1 : 0), 0);
      if (hizli !== resmi) {
        throw new Error(`AYRIM: ${kaynak[i]} / ${kaynak[j]} → hızlı ${hizli}, logic.js ${resmi}`);
      }
      sinanan++;
    }
  }
  return sinanan;
}

/* ---------- Entropi ---------- */

function entropi(sayimlar, toplam) {
  let h = 0;
  for (const c of sayimlar) {
    if (!c) continue;
    const p = c / toplam;
    h -= p * Math.log2(p);
  }
  return h;
}

/** Bir tahminin, verilen cevap kümesini kaç bit daraltmasının beklendiği. */
function tahminEntropisi(tahmin, cevaplar) {
  const kova = new Map();
  for (const t of cevaplar) {
    const d = desen(tahmin, t);
    kova.set(d, (kova.get(d) || 0) + 1);
  }
  return entropi(kova.values(), cevaplar.length);
}

/* ---------- Harf sınıfları ---------- */

/** Oyun ilk harfi verdiği için her (uzunluk, ilk harf) ayrı bir oyundur. */
function siniflar(n, havuz) {
  const harfe = new Map();
  for (const w of havuz[n]) {
    const h = L.toUpperTr(w)[0];
    if (!harfe.has(h)) harfe.set(h, []);
    harfe.get(h).push(w);
  }
  return harfe;
}

function ozet() {
  const havuz = cevapHavuzu();
  const satirlar = [];
  for (const n of UZUNLUKLAR) {
    const harfe = siniflar(n, havuz);
    for (const [harf, kelimeler] of harfe) {
      satirlar.push({
        uzunluk: n,
        harf,
        aday: kelimeler.length,
        baslangicEntropisi: Math.log2(kelimeler.length),
        // 5 tahminde ayırt edilebilmesi için gereken en az bilgi
        gerekenBit: Math.log2(kelimeler.length)
      });
    }
  }
  satirlar.sort((a, b) => a.uzunluk - b.uzunluk || b.aday - a.aday);
  return satirlar;
}

/* ---------- En iyi açılış ---------- */

/**
 * Bir sınıfın en iyi açılış tahminleri.
 * Tahmin kümesi: aynı uzunluk ve aynı ilk harfle başlayan sözlük kelimeleri
 * (oyunun kuralı budur). Cevap kümesi: o sınıfın cevap havuzu.
 */
function acilislar(n, { enFazla = 5, sinifSiniri = 0 } = {}) {
  const havuz = cevapHavuzu();
  const harfe = siniflar(n, havuz);
  const tumSozluk = sozluk(n);
  const sonuc = [];

  for (const [harf, kelimeler] of harfe) {
    if (kelimeler.length < sinifSiniri) continue;
    const cevaplar = kelimeler.map((w) => [...L.toUpperTr(w)]);
    const adaylar = tumSozluk
      .filter((w) => L.toUpperTr(w)[0] === harf)
      .map((w) => [...L.toUpperTr(w)]);
    if (!adaylar.length) continue;

    const puanlar = adaylar.map((g) => ({
      kelime: g.join(''),
      bit: tahminEntropisi(g, cevaplar),
      cevapMi: kelimeler.includes(g.join('').toLocaleLowerCase('tr-TR'))
    }));
    // Eşitlikte cevap olabilecek kelimeyi tercih et: şansa son vuruş kalır.
    puanlar.sort((a, b) => b.bit - a.bit || (b.cevapMi - a.cevapMi) || a.kelime.localeCompare(b.kelime, 'tr-TR'));

    sonuc.push({
      uzunluk: n,
      harf,
      aday: kelimeler.length,
      tahminSecenegi: adaylar.length,
      baslangicEntropisi: Math.log2(kelimeler.length),
      enIyi: puanlar.slice(0, enFazla)
    });
  }
  sonuc.sort((a, b) => b.aday - a.aday);
  return sonuc;
}

/* ---------- Çözücü benzetimi ---------- */

/**
 * Açgözlü çözücü: her adımda kalan adaylar arasından, kalan kümeyi en çok
 * daraltmasını beklediğimiz kelimeyi tahmin eder.
 *
 * Tahminler kalan adaylarla sınırlıdır ("zor mod"). Bunun iki gerekçesi var:
 * insanlar da Lingo'yu böyle oynar (anlamlı, olabilecek bir kelime yazarlar)
 * ve hesap, tüm sözlüğü denemeye göre kat kat ucuzdur.
 */
function coz(hedef, cevaplar, patternOnbellek) {
  let kalan = cevaplar;
  for (let hak = 1; hak <= 12; hak++) {
    if (kalan.length === 1) return { hak, bulundu: true };
    let enIyi = null;
    let enIyiBit = -1;
    for (const g of kalan) {
      const bit = tahminEntropisi(g, kalan);
      if (bit > enIyiBit) { enIyiBit = bit; enIyi = g; }
    }
    const d = desen(enIyi, hedef);
    if (enIyi === hedef || d === patternOnbellek.tam[hedef.length]) {
      return { hak, bulundu: true };
    }
    kalan = kalan.filter((t) => desen(enIyi, t) === d);
    if (!kalan.length) return { hak, bulundu: false };
  }
  return { hak: 13, bulundu: false };
}

function cozucu(n, { sinifSiniri = 0 } = {}) {
  const havuz = cevapHavuzu();
  const harfe = siniflar(n, havuz);
  const tam = {};
  UZUNLUKLAR.forEach((u) => { tam[u] = Math.pow(3, u) - 1; });  // hepsi "doğru yerde"
  const onbellek = { tam };

  const sonuc = [];
  for (const [harf, kelimeler] of harfe) {
    if (kelimeler.length < sinifSiniri) continue;
    const cevaplar = kelimeler.map((w) => [...L.toUpperTr(w)]);
    const dagilim = new Array(13).fill(0);
    let toplamHak = 0;
    let cozulen = 0;
    for (const hedef of cevaplar) {
      const r = coz(hedef, cevaplar, onbellek);
      dagilim[r.hak] += 1;
      toplamHak += r.hak;
      if (r.bulundu && r.hak <= HAK) cozulen += 1;
    }
    sonuc.push({
      uzunluk: n,
      harf,
      aday: kelimeler.length,
      ortalamaHak: toplamHak / cevaplar.length,
      besteCozulenYuzde: (100 * cozulen) / cevaplar.length,
      dagilim: dagilim.slice(1, 9)
    });
  }
  sonuc.sort((a, b) => b.aday - a.aday);
  return sonuc;
}

/* ---------- Çıktı ---------- */

function tablo(satirlar, sutunlar) {
  const basliklar = sutunlar.map((s) => s.baslik);
  const veriler = satirlar.map((r) => sutunlar.map((s) => s.al(r)));
  const genislik = basliklar.map((b, i) =>
    Math.max(b.length, ...veriler.map((v) => String(v[i]).length)));
  const satir = (hucreler) => hucreler.map((h, i) => String(h).padStart(genislik[i])).join('  ');
  console.log(satir(basliklar));
  console.log(genislik.map((g) => '-'.repeat(g)).join('  '));
  veriler.forEach((v) => console.log(satir(v)));
}

function main() {
  const arg = process.argv.slice(2);
  const has = (f) => arg.includes(f);
  const deger = (f, d) => { const i = arg.indexOf(f); return i >= 0 && arg[i + 1] ? arg[i + 1] : d; };
  const tumu = has('--tumu');

  if (has('--dogrula') || tumu) {
    const n = dogrula();
    console.log(`Kural eşliği: ${n.toLocaleString('tr-TR')} rastgele tahmin-hedef çiftinde`);
    console.log('hızlı kopya ile js/logic.js aynı sonucu verdi.\n');
  }

  if (has('--ozet') || tumu) {
    console.log('=== HARF SINIFLARI (ilk harf verildikten sonra kalan belirsizlik) ===\n');
    const s = ozet().filter((r) => r.aday >= 20);
    tablo(s, [
      { baslik: 'harf', al: (r) => r.harf },
      { baslik: 'uzunluk', al: (r) => r.uzunluk },
      { baslik: 'aday', al: (r) => r.aday },
      { baslik: 'entropi (bit)', al: (r) => r.baslangicEntropisi.toFixed(2) }
    ]);
    console.log('\n(yalnızca 20+ adaylı sınıflar)\n');
  }

  if (has('--acilis') || tumu) {
    const uzunluklar = tumu ? UZUNLUKLAR : [Number(deger('--acilis', 5))];
    for (const n of uzunluklar) {
      console.log(`=== ${n} HARF – EN İYİ AÇILIŞ TAHMİNLERİ ===\n`);
      const a = acilislar(n, { enFazla: 3, sinifSiniri: 20 });
      tablo(a, [
        { baslik: 'harf', al: (r) => r.harf },
        { baslik: 'aday', al: (r) => r.aday },
        { baslik: 'seçenek', al: (r) => r.tahminSecenegi },
        { baslik: 'entropi', al: (r) => r.baslangicEntropisi.toFixed(2) },
        { baslik: 'en iyi açılış', al: (r) => r.enIyi[0].kelime },
        { baslik: 'bit', al: (r) => r.enIyi[0].bit.toFixed(2) },
        { baslik: 'kalan belirsizlik', al: (r) => (r.baslangicEntropisi - r.enIyi[0].bit).toFixed(2) },
        { baslik: '2. / 3.', al: (r) => r.enIyi.slice(1).map((x) => x.kelime).join(' ') }
      ]);
      console.log();
    }
  }

  if (has('--cozucu') || tumu) {
    const uzunluklar = tumu ? UZUNLUKLAR : [Number(deger('--cozucu', 5))];
    for (const n of uzunluklar) {
      console.log(`=== ${n} HARF – ÇÖZÜCÜ BENZETİMİ (${HAK} hak) ===\n`);
      const c = cozucu(n, { sinifSiniri: 20 });
      tablo(c, [
        { baslik: 'harf', al: (r) => r.harf },
        { baslik: 'aday', al: (r) => r.aday },
        { baslik: 'ort. hak', al: (r) => r.ortalamaHak.toFixed(2) },
        { baslik: '5 hakta çözülen %', al: (r) => r.besteCozulenYuzde.toFixed(1) },
        { baslik: '1-2-3-4-5-6+', al: (r) => r.dagilim.slice(0, 5).join('-') + '-' + r.dagilim.slice(5).reduce((a, b) => a + b, 0) }
      ]);
      const toplamAday = c.reduce((a, r) => a + r.aday, 0);
      const agirlikliOrt = c.reduce((a, r) => a + r.ortalamaHak * r.aday, 0) / toplamAday;
      const agirlikliCozum = c.reduce((a, r) => a + r.besteCozulenYuzde * r.aday, 0) / toplamAday;
      console.log(`\n  ağırlıklı ortalama: ${agirlikliOrt.toFixed(2)} hak · ${agirlikliCozum.toFixed(1)}% beş hakta çözülüyor\n`);
    }
  }

  if (tumu) {
    const cikti = {
      uretim: new Date().toISOString(),
      ozet: ozet(),
      acilislar: UZUNLUKLAR.flatMap((n) => acilislar(n, { enFazla: 5, sinifSiniri: 20 })),
      cozucu: UZUNLUKLAR.flatMap((n) => cozucu(n, { sinifSiniri: 20 }))
    };
    const p = path.join(KOK, 'docs', 'entropi-sonuclar.json');
    fs.writeFileSync(p, JSON.stringify(cikti, null, 1));
    console.log('Ayrıntılı sonuçlar: docs/entropi-sonuclar.json');
  }

  if (!arg.length) {
    console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0].split('/*')[1].trim());
  }
}

if (require.main === module) main();
module.exports = { desen, entropi, tahminEntropisi, acilislar, cozucu, ozet, dogrula };
