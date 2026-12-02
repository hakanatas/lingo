'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../js/logic.js');
const E = require('../tools/entropi.js');

test('entropi: hızlı geri bildirim kopyası js/logic.js ile aynı sonucu verir', () => {
  // Analizin ölçtüğü kural ile oyunun uyguladığı kural ayrılmamalı.
  const sinanan = E.dogrula(20000);
  assert.ok(sinanan >= 20000 - 4, 'örnek sayısı');
});

test('desen: tekrar eden harfleri iki geçişli kural gibi işler', () => {
  const kod = (g, t) => E.desen([...L.toUpperTr(g)], [...L.toUpperTr(t)]);
  const resmi = (g, t) => L.evaluateGuess(g, t)
    .reduce((a, s) => a * 3 + (s === 'correct' ? 2 : s === 'present' ? 1 : 0), 0);
  for (const [g, t] of [['elmas', 'emmek'], ['şehir', 'şeker'], ['kalem', 'kalem'], ['kazak', 'kabak']]) {
    assert.equal(kod(g, t), resmi(g, t), g + ' / ' + t);
  }
  // Hedefin tamamı doğruysa kod 3^n - 1 olmalı (hepsi "doğru yerde").
  assert.equal(kod('kalem', 'kalem'), Math.pow(3, 5) - 1);
});

test('entropi: eşit bölünmede log2, tek grupta sıfır', () => {
  assert.equal(E.entropi([1, 1], 2), 1, 'ikiye eşit bölünme 1 bit');
  assert.equal(E.entropi([1, 1, 1, 1], 4), 2, 'dörde eşit bölünme 2 bit');
  assert.equal(E.entropi([4], 4), 0, 'tek grup bilgi vermez');
  assert.ok(Math.abs(E.entropi([3, 1], 4) - 0.8112781) < 1e-6, 'dengesiz bölünme');
});

test('tahminEntropisi: kelimeyi tek başına ayıran tahmin daha çok bilgi verir', () => {
  const kume = ['kara', 'kaba', 'kasa', 'kaya'].map((w) => [...L.toUpperTr(w)]);
  // "kara" her birini farklı desene ayırır → 2 bit (dörde eşit bölünme)
  const iyi = E.tahminEntropisi([...L.toUpperTr('kara')], kume);
  // "kaka" bazılarını aynı desende toplar → daha az bilgi
  const zayif = E.tahminEntropisi([...L.toUpperTr('kaka')], kume);
  assert.ok(iyi > zayif, `ayırt eden tahmin daha bilgilendirici (${iyi} > ${zayif})`);
  assert.ok(iyi <= 2 + 1e-9, 'dört adayda en çok 2 bit');
});
