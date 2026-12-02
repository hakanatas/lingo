'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../js/logic.js');
const WORDS = require('../js/words.js');

test('Türkçe büyük/küçük harf dönüşümü', () => {
  assert.equal(L.toUpperTr('ilik'), 'İLİK');
  assert.equal(L.toUpperTr('ısı'), 'ISI');
  assert.equal(L.toLowerTr('İLİK'), 'ilik');
  assert.equal(L.toLowerTr('ISI'), 'ısı');
});

test('evaluateGuess: tam eşleşme', () => {
  assert.deepEqual(L.evaluateGuess('kalem', 'kalem'), ['correct', 'correct', 'correct', 'correct', 'correct']);
});

test('evaluateGuess: yanlış yerdeki harfler sarı', () => {
  // hedef KALEM, tahmin KEMAL → K doğru; E, M, A, L kelimede var ama yanlış yerde
  assert.deepEqual(L.evaluateGuess('kemal', 'kalem'), ['correct', 'present', 'present', 'present', 'present']);
});

test('evaluateGuess: tekrar eden harfler hedefteki sayıyı aşmaz', () => {
  // hedef KAZAK (K×2, A×2), tahmin KAKAK (K×3, A×2)
  // konumlar: K✓ A✓ K(present, hedefte kalan 1 K var) A✓ K✓ → 3 K hedefte tam olarak K(0) K(4) doğru, 2. K present olamaz
  assert.deepEqual(L.evaluateGuess('kakak', 'kazak'), ['correct', 'correct', 'absent', 'correct', 'correct']);
  // hedef ELMAS, tahmin EMMEK: 3. M doğru yerde, 2. M artık hedefte kalmadığı için absent
  assert.deepEqual(L.evaluateGuess('emmek', 'elmas'), ['correct', 'absent', 'correct', 'absent', 'absent']);
  // hedef KALEM, tahmin KEMEL: 4. E doğru yerde, 2. E hedefte kalmadığı için absent
  assert.deepEqual(L.evaluateGuess('kemel', 'kalem'), ['correct', 'absent', 'present', 'correct', 'present']);
});

test('evaluateGuess: Türkçe özel harfler', () => {
  // ŞEHİR'de tek E var; 4. konumdaki E artık eşleşemez
  assert.deepEqual(L.evaluateGuess('ŞEKER', 'şehir'), ['correct', 'correct', 'absent', 'absent', 'correct']);
  assert.deepEqual(L.evaluateGuess('çiçek', 'çekiç'), ['correct', 'present', 'present', 'present', 'present']);
});

test('knownLetters ilk harfi ve doğru bulunanları taşır', () => {
  assert.deepEqual(L.knownLetters('kalem', []), ['K', null, null, null, null]);
  assert.deepEqual(L.knownLetters('kalem', ['kemal', 'kalın']), ['K', 'A', 'L', null, null]);
});

test('validateGuess kuralları', () => {
  const dict = ['kalem', 'kemal', 'kalın'];
  assert.deepEqual(L.validateGuess('kemal', 'kalem', dict), { ok: true });
  assert.equal(L.validateGuess('kale', 'kalem', dict).reason, 'length');
  assert.equal(L.validateGuess('melek', 'kalem', dict).reason, 'firstLetter');
  assert.equal(L.validateGuess('kxxxx', 'kalem', dict).reason, 'dictionary');
  assert.deepEqual(L.validateGuess('kxxxx', 'kalem', dict, { checkDictionary: false }), { ok: true });
  // Hedef kelime sözlükte olmasa bile kabul edilir.
  assert.deepEqual(L.validateGuess('kalem', 'kalem', []), { ok: true });
});

test('mergeKeyStates daha iyi durumu korur', () => {
  const s = L.mergeKeyStates({}, 'kemal', L.evaluateGuess('kemal', 'kalem'));
  assert.equal(s.K, 'correct');
  assert.equal(s.E, 'present');
  L.mergeKeyStates(s, 'kalem', L.evaluateGuess('kalem', 'kalem'));
  assert.equal(s.E, 'correct');
  L.mergeKeyStates(s, 'kemal', L.evaluateGuess('kemal', 'kalem'));
  assert.equal(s.E, 'correct', 'correct durumu present ile ezilmez');
});

test('seededRandom deterministik', () => {
  const a = L.seededRandom(L.dateSeed('2026-09-17'));
  const b = L.seededRandom(L.dateSeed('2026-09-17'));
  assert.equal(a(), b());
  assert.notEqual(L.dateSeed('2026-09-17'), L.dateSeed('2026-09-18'));
});

test('createCard: 25 hücre, tek parite, 8 işaretli', () => {
  const rng = L.seededRandom(42);
  const card = L.createCard('even', rng);
  assert.equal(card.cells.length, 25);
  assert.ok(card.cells.every(c => c.n % 2 === 0));
  assert.equal(card.cells.filter(c => c.marked).length, 8);
  const odd = L.createCard('odd', rng);
  assert.ok(odd.cells.every(c => c.n % 2 === 1));
  const nums = new Set(card.cells.map(c => c.n));
  assert.equal(nums.size, 25, 'sayılar benzersiz');
});

test('createHopper: 17 sayı + 1 joker + 3 yeşil + 3 kırmızı', () => {
  const rng = L.seededRandom(7);
  const card = L.createCard('odd', rng);
  const hopper = L.createHopper(card, rng);
  assert.equal(hopper.length, 24);
  const count = t => hopper.filter(b => b.type === t).length;
  assert.equal(count('number'), 17);
  assert.equal(count('wild'), 1);
  assert.equal(count('green'), 3);
  assert.equal(count('red'), 3);
  const ball = L.drawBall(hopper);
  assert.ok(ball);
  assert.equal(hopper.length, 23);
});

test('markNumber ve findLingo', () => {
  const card = L.createCard('even', L.seededRandom(3));
  card.cells.forEach(c => { c.marked = false; });
  assert.equal(L.findLingo(card), null);
  // ilk satırı işaretle
  for (let i = 0; i < 5; i++) assert.equal(L.markNumber(card, card.cells[i].n), true);
  assert.deepEqual(L.findLingo(card), [0, 1, 2, 3, 4]);
  assert.equal(L.markNumber(card, card.cells[0].n), false, 'zaten işaretli');
  // çapraz
  card.cells.forEach(c => { c.marked = false; });
  [0, 6, 12, 18, 24].forEach(k => L.markNumber(card, card.cells[k].n));
  assert.deepEqual(L.findLingo(card), [0, 6, 12, 18, 24]);
});

test('wordScore', () => {
  assert.equal(L.wordScore(5, 1), 500);
  assert.equal(L.wordScore(5, 5), 100);
  assert.equal(L.wordScore(4, 3), 240);
  assert.equal(L.wordScore(7, 1), 700);
});

test('kelime havuzu: doğru uzunluk, benzersiz, Türk alfabesi', () => {
  const alpha = 'abcçdefgğhıijklmnoöprsştuüvyz';
  for (const len of Object.keys(WORDS)) {
    const list = WORDS[len];
    assert.ok(list.length > 50, `${len} harfli liste yeterince büyük`);
    for (const w of list) {
      assert.equal(L.chars(w).length, Number(len), `${w} ${len} harfli olmalı`);
      assert.ok(L.chars(w).every(ch => alpha.includes(ch)), `${w} yalnızca Türk alfabesi`);
    }
    assert.equal(new Set(list).size, list.length, 'tekrar yok');
  }
});

test('kelimeler.txt biçimi: ayrıştırma ve geri yazma', () => {
  const store = L.parseWordsText('# yorum\nKalem, defter\n\n## 5 harf\nkalem\nabc  # kısa\nZümrüt\n');
  assert.deepEqual(store[5], ['kalem']);
  assert.deepEqual(store[6], ['defter', 'zümrüt']);
  const text = L.wordsToText(store);
  assert.match(text, /## 5 harf \(1 kelime\)\nkalem\n/);
  assert.deepEqual(L.parseWordsText(text), store, 'gidiş-dönüş kayıpsız');
});

test('ayarlar.txt biçimi', () => {
  assert.deepEqual(L.parseSettingsText('bonus harf: evet'), { bonusLetter: true });
  assert.deepEqual(L.parseSettingsText('Bonus_Harf = Kapalı # not'), { bonusLetter: false });
  assert.deepEqual(L.parseSettingsText('bonus harf: belki\nbaşka: evet'), {});
  assert.deepEqual(L.parseSettingsText('sözlük kontrolü: hayır'), { dictionary: false });
  assert.deepEqual(L.parseSettingsText('Sozluk Kontrolu = Evet'), { dictionary: true });
  assert.deepEqual(L.parseSettingsText(L.settingsToText({ bonusLetter: true })), {
    dictionary: true, bonusLetter: true, leaderboard: true,
    scoreUrl: '', googleClientId: '', schoolCode: '', schoolName: ''
  });
  assert.match(L.settingsToText({}), /bonus harf: hayır/);
  assert.match(L.settingsToText({}), /sözlük kontrolü: evet/);
});

test('ayarlar.txt metin değerleri büyük/küçük harfi korur', () => {
  const url = 'https://script.google.com/macros/s/AbC_dEf-123/exec';
  const id = '98765-XyZ.apps.googleusercontent.com';
  const cfg = L.parseSettingsText(
    'skor adresi: ' + url + '\n' +
    'google istemci kimliği: ' + id + '\n' +
    'okul kodu: 9A-2026\n' +
    'okul adı: Örnek Anadolu Lisesi\n' +
    'liderlik tablosu: hayır\n'
  );
  assert.equal(cfg.scoreUrl, url, 'adres olduğu gibi kalmalı');
  assert.equal(cfg.googleClientId, id);
  assert.equal(cfg.schoolCode, '9A-2026');
  assert.equal(cfg.schoolName, 'Örnek Anadolu Lisesi');
  assert.equal(cfg.leaderboard, false);
  // Gidiş-dönüş: yazıp tekrar okuyunca aynı değerler çıkmalı.
  assert.deepEqual(L.parseSettingsText(L.settingsToText(cfg)), {
    dictionary: true, bonusLetter: false, leaderboard: false,
    scoreUrl: url, googleClientId: id, schoolCode: '9A-2026', schoolName: 'Örnek Anadolu Lisesi'
  });
});

test('parseDifficultyText: kademe başlıklarını okur', () => {
  const map = L.parseDifficultyText(
    '# yorum\n## kademe 1\nkalem\nKİTAP\n\n## kademe 5\nhumma\n## kademe 9\nsapma\n'
  );
  assert.equal(L.wordTier(map, 'kalem'), 1);
  assert.equal(L.wordTier(map, 'kitap'), 1, 'Türkçe küçük harfe çevrilir');
  assert.equal(L.wordTier(map, 'humma'), 5);
  assert.equal(L.wordTier(map, 'sapma'), 3, 'geçersiz kademe başlığı yok sayılır → orta');
  assert.equal(L.wordTier(map, 'yokbu'), 3, 'listede olmayan kelime orta kademe');
  assert.equal(L.wordTier(null, 'kalem'), 3, 'eşleme yoksa orta kademe');
});

test('tierForProgress: ilk kelime en kolay, son kelime en zor', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => L.tierForProgress(i, 5)), [1, 2, 3, 4, 5]);
  assert.deepEqual([0, 1, 2].map((i) => L.tierForProgress(i, 3)), [1, 3, 5]);
  assert.equal(L.tierForProgress(0, 1), 3, 'tek kelimelik oyunda orta kademe');
  assert.equal(L.tierForProgress(99, 5), 5, 'taşan sıra son kademeye sıkışır');
  assert.equal(L.tierForProgress(-3, 5), 1, 'eksi sıra ilk kademeye sıkışır');
});

test('pickWordByTier: hedef kademeden seçer, tükenirse komşu kademeye kayar', () => {
  const map = { kolay: 1, orta: 3, zorlu: 5 };
  const list = ['kolay', 'orta', 'zorlu'];
  const rng = () => 0;
  assert.equal(L.pickWordByTier(list, 1, map, rng), 'kolay');
  assert.equal(L.pickWordByTier(list, 3, map, rng), 'orta');
  assert.equal(L.pickWordByTier(list, 5, map, rng), 'zorlu');
  // 2. kademe boş: eşit uzaklıktaki kolay kademe tercih edilir.
  assert.equal(L.pickWordByTier(list, 2, map, rng), 'kolay');
  // Kullanılmış kelimeler atlanır.
  assert.equal(L.pickWordByTier(list, 1, map, rng, (w) => w === 'kolay'), 'orta');
  // Hepsi kullanıldıysa yine de bir kelime döner (oyun kilitlenmez).
  assert.ok(list.includes(L.pickWordByTier(list, 1, map, rng, () => true)));
  // Zorluk eşlemesi yoksa listeden seçer.
  assert.equal(L.pickWordByTier(list, 4, null, rng), 'kolay');
  assert.equal(L.pickWordByTier([], 1, map, rng), undefined, 'boş liste');
});

test('parseDictionaryText: yorumları ve geçersizleri atar, Türkçe küçük harfe çevirir', () => {
  const d = L.parseDictionaryText('# başlık\nkalem\nZÜMRÜT\nIŞIK\nabc\nkalemlik\n\n  evler  \n');
  assert.deepEqual([...d].sort(), ['evler', 'ışık', 'kalem', 'zümrüt'].sort());
  assert.equal(d.has('kalem'), true);
  assert.equal(d.has('abc'), false, 'kısa kelime alınmaz');
  assert.equal(d.has('kalemlik'), false, 'uzun kelime alınmaz');
});

test('validateGuess sözlükle: Set ve dizi birlikte çalışır, hedef her zaman geçerli', () => {
  const set = L.parseDictionaryText('kalem\nkemal');
  assert.deepEqual(L.validateGuess('kemal', 'kitap', set), { ok: true });
  assert.equal(L.validateGuess('kxxxx', 'kitap', set).reason, 'dictionary');
  assert.deepEqual(L.validateGuess('kitap', 'kitap', set), { ok: true }, 'hedef sözlükte olmasa da kabul edilir');
  assert.deepEqual(L.validateGuess('kemal', 'kitap', ['kemal']), { ok: true }, 'dizi de olur');
  assert.deepEqual(L.validateGuess('kxxxx', 'kitap', set, { checkDictionary: false }), { ok: true }, 'denetim kapalı');
  assert.deepEqual(L.validateGuess('kxxxx', 'kitap', null), { ok: true }, 'sözlük yoksa denetim yok');
  assert.equal(L.validateGuess('melek', 'kitap', set).reason, 'firstLetter', 'ilk harf sözlükten önce gelir');
});

test('sozluk dosyaları: her uzunluk dolu ve kendi uzunluğunda', () => {
  const fs = require('node:fs');
  for (const n of [4, 5, 6, 7]) {
    const d = L.parseDictionaryText(fs.readFileSync(`sozluk/${n}.txt`, 'utf8'));
    assert.ok(d.size > 3000, `${n} harf sözlüğü yeterince büyük (${d.size})`);
    for (const w of d) assert.equal(L.chars(w).length, n, `${w} ${n} harfli olmalı`);
  }
});

test('cevap havuzundaki her kelime sözlükte var', () => {
  const fs = require('node:fs');
  for (const n of [4, 5, 6, 7]) {
    const d = L.parseDictionaryText(fs.readFileSync(`sozluk/${n}.txt`, 'utf8'));
    const eksik = WORDS[n].filter((w) => !d.has(w));
    assert.deepEqual(eksik, [], `${n} harfli cevaplar sözlükte`);
  }
});

test('sumTeamPoints: lig ve eleme puanlarını birlikte toplar', () => {
  // Eleme maçı puanı takımın lig puanına eklenmez; toplam yalnızca günlükten çıkar.
  const log = [
    { stage: 'league', team: 0, points: 300 },
    { stage: 'league', team: 1, points: 0 },
    { stage: 'league', team: 0, points: 120 },
    { stage: 'final', team: 1, points: 540 },   // bu puan teams[1].score'a yazılmaz
    { stage: 'final', team: 0, points: 80 }
  ];
  assert.equal(L.sumTeamPoints(log, 0), 500);
  assert.equal(L.sumTeamPoints(log, 1), 540, 'yalnızca finalde puan alan takım 0 görünmemeli');
  assert.equal(L.sumTeamPoints(log, 2), 0, 'hiç oynamamış takım');
  assert.equal(L.sumTeamPoints([], 0), 0);
  assert.equal(L.sumTeamPoints(null, 0), 0);
  assert.equal(L.sumTeamPoints([{ team: 0, points: 'abc' }], 0), 0, 'sayı olmayan puan sıfır sayılır');
});

test('relativeTiers: kümeyi kendi içinde beş kademeye böler', () => {
  // Hepsi genel ölçütte "çok zor" olsa bile göreli kademe 1'den 5'e yayılır.
  const genel = { a: 5, b: 5, c: 5, d: 5, e: 5, f: 5, g: 5, h: 5, i: 5, j: 5 };
  const göreli = L.relativeTiers(Object.keys(genel), genel);
  assert.deepEqual([...new Set(Object.values(göreli))].sort(), [1, 2, 3, 4, 5]);

  // Genel kademesi düşük olan kelime, göreli sıralamada da öne geçer.
  const karma = { kolay: 1, orta: 3, zor: 5 };
  const r = L.relativeTiers(['zor', 'kolay', 'orta'], karma);
  assert.ok(r.kolay < r.orta && r.orta < r.zor, 'sıra korunmalı');

  assert.deepEqual(L.relativeTiers([], {}), {}, 'boş küme');
  assert.deepEqual(L.relativeTiers(['tek'], {}), { tek: 1 }, 'tek kelime ilk kademe');
});

test('parseJoinParams: katılım bağlantısındaki kimliği okur', () => {
  const p = L.parseJoinParams('?ad=Elif+Y%C4%B1lmaz&no=142&kod=9A-2026&tema=3&harf=5&kelime=3');
  assert.deepEqual(p, { name: 'Elif Yılmaz', number: '142', code: '9A-2026', theme: '3', length: 5, words: 3 });

  // Türkçe ve İngilizce adlar birlikte tanınır
  assert.equal(L.parseJoinParams('?name=Can&length=7').name, 'Can');
  assert.equal(L.parseJoinParams('?takim=Mavi').name, 'Mavi');

  // Geçersiz sayılar ve bilinmeyen parametreler atılır
  assert.deepEqual(L.parseJoinParams('?harf=9&kelime=7&bilinmeyen=x'), {});
  assert.equal(L.parseJoinParams('?ad=Can&harf=6').length, 6);

  // Boş, bozuk ve tekrarlı girdiler
  assert.deepEqual(L.parseJoinParams(''), {});
  assert.deepEqual(L.parseJoinParams('?ad='), {});
  assert.deepEqual(L.parseJoinParams(null), {});
  assert.equal(L.parseJoinParams('?ad=%E0%A4%A&no=5').number, '5', 'bozuk kodlama diğerlerini bozmaz');
  assert.equal(L.parseJoinParams('?ad=Bir&ad=İki').name, 'Bir', 'ilk değer geçerli');

  // Uzun ad kırpılır, numara sayı değilse de alınır ama boşluksuz
  assert.equal(L.parseJoinParams('?ad=' + 'A'.repeat(60)).name.length, 28);
});

test('buildJoinUrl: parametreleri kodlar, boşları atar', () => {
  const taban = 'https://ornek.github.io/lingo/index.html';
  assert.equal(L.buildJoinUrl(taban, {}), taban, 'parametresiz adres değişmez');
  const u = L.buildJoinUrl(taban + '?eski=1#x', { name: 'Kırmızı Takım', code: '9A', length: 5 });
  assert.ok(u.startsWith(taban + '?'), 'eski sorgu ve çapa atılır');
  assert.ok(u.includes('kod=9A') && u.includes('harf=5'));
  // Gidiş-dönüş: üretilen adres aynı kimliği geri vermeli
  const geri = L.parseJoinParams(u.slice(u.indexOf('?')));
  assert.deepEqual(geri, { name: 'Kırmızı Takım', code: '9A', length: 5 });
});
