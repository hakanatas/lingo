'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Sunucuyu geçici veri klasörü ve bilinen şifreyle yükle.
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'lingo-test-'));
process.env.ADMIN_PASSWORD = 'test-şifre';
const { createServer, validateWord, normalizeWord, addWords, emptyStore, sanitizeSettings } = require('../server.js');

let server; let base;
test.before(async () => {
  server = createServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = 'http://127.0.0.1:' + server.address().port;
});
test.after(async () => {
  await new Promise((r) => server.close(r));
  fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true });
});

const admin = { 'x-admin-key': encodeURIComponent('test-şifre'), 'Content-Type': 'application/json' };

test('validateWord ve normalizeWord', () => {
  assert.equal(normalizeWord('  KALEM '), 'kalem');
  assert.equal(normalizeWord('İLİK'), 'ilik');
  assert.deepEqual(validateWord('kalem'), { ok: true, length: 5 });
  assert.equal(validateWord('abc').ok, false);
  assert.equal(validateWord('kalemlik').ok, false);
  assert.equal(validateWord('kal3m').ok, false);
  assert.equal(validateWord('wolf').ok, false, 'w Türk alfabesinde yok');
});

test('addWords: ekleme, tekrar, red', () => {
  const store = emptyStore();
  const r = addWords(store, 'Kalem, defter\nkalem  pencere abc x1yz');
  assert.deepEqual(r.added, ['kalem', 'defter', 'pencere']);
  assert.deepEqual(r.skipped, []);
  assert.equal(r.rejected.length, 2);
  const r2 = addWords(store, ['KALEM']);
  assert.deepEqual(r2.skipped, ['kalem']);
});

test('GET /api/health ve /api/words', async () => {
  const h = await (await fetch(base + '/api/health')).json();
  assert.equal(h.ok, true);
  assert.equal(h.adminEnabled, true);
  const w = await (await fetch(base + '/api/words')).json();
  assert.ok(w.words[5].length > 100, 'gömülü listeyle tohumlandı');
  assert.ok(w.words[5].includes('kalem'));
  const five = await (await fetch(base + '/api/words?len=5')).json();
  assert.equal(five.length, 5);
  assert.equal((await fetch(base + '/api/words?len=9')).status, 400);
});

test('POST /api/words yetki gerektirir', async () => {
  const r = await fetch(base + '/api/words', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'zzzzz' }) });
  assert.equal(r.status, 401);
  const r2 = await fetch(base + '/api/words', { method: 'POST', headers: { 'x-admin-key': encodeURIComponent('yanlış'), 'Content-Type': 'application/json' }, body: '{}' });
  assert.equal(r2.status, 401);
});

test('POST /api/auth', async () => {
  const ok = await fetch(base + '/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: 'test-şifre' }) });
  assert.equal(ok.status, 200);
  const bad = await fetch(base + '/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: 'x' }) });
  assert.equal(bad.status, 401);
});

test('kelime ekle, kalıcı olsun, sil', async () => {
  const add = await (await fetch(base + '/api/words', { method: 'POST', headers: admin, body: JSON.stringify({ text: 'ŞIPIDIK, kalem, abc' }) })).json();
  assert.deepEqual(add.added, ['şıpıdık']);
  assert.deepEqual(add.skipped, ['kalem']);
  assert.equal(add.rejected[0].word, 'abc');

  const onDisk = JSON.parse(fs.readFileSync(path.join(process.env.DATA_DIR, 'words.json'), 'utf8'));
  assert.ok(onDisk[7].includes('şıpıdık'), 'diske yazıldı');

  const del = await fetch(base + '/api/words/' + encodeURIComponent('şıpıdık'), { method: 'DELETE', headers: admin });
  assert.equal(del.status, 200);
  const again = await fetch(base + '/api/words/' + encodeURIComponent('şıpıdık'), { method: 'DELETE', headers: admin });
  assert.equal(again.status, 404);
  const w = await (await fetch(base + '/api/words?len=7')).json();
  assert.ok(!w.words.includes('şıpıdık'));
});

test('GET /api/daily aynı gün aynı kelime', async () => {
  const a = await (await fetch(base + '/api/daily')).json();
  const b = await (await fetch(base + '/api/daily')).json();
  assert.equal(a.word, b.word);
  assert.equal(a.word.length, 5);
  assert.match(a.date, /^\d{4}-\d{2}-\d{2}$/);
});

test('statik dosyalar ve güvenlik', async () => {
  const idx = await fetch(base + '/');
  assert.equal(idx.status, 200);
  assert.match(idx.headers.get('content-type'), /text\/html/);
  assert.equal((await fetch(base + '/admin.html')).status, 200);
  assert.equal((await fetch(base + '/js/logic.js')).status, 200);
  assert.equal((await fetch(base + '/server.js')).status, 404, 'sunucu kodu sunulmaz');
  assert.equal((await fetch(base + '/.gitignore')).status, 404);
  assert.equal((await fetch(base + '/olmayan.html')).status, 404);
  assert.equal((await fetch(base + '/api/olmayan')).status, 404);
  const bad = await fetch(base + '/api/words', { method: 'POST', headers: admin, body: '{bozuk' });
  assert.equal(bad.status, 400);
});

test('sanitizeSettings yalnızca bilinen anahtar ve tipleri alır', () => {
  assert.deepEqual(sanitizeSettings({ bonusLetter: true, foo: 1 }), { bonusLetter: true });
  assert.deepEqual(sanitizeSettings({ bonusLetter: 'evet' }), {});
  assert.deepEqual(sanitizeSettings(null), {});
});

test('GET/PUT /api/settings: varsayılan kapalı, yetkiyle değişir, diske yazılır', async () => {
  const def = await (await fetch(base + '/api/settings')).json();
  assert.equal(def.bonusLetter, false);

  const noAuth = await fetch(base + '/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ bonusLetter: true }) });
  assert.equal(noAuth.status, 401);

  const bad = await fetch(base + '/api/settings', { method: 'PUT', headers: admin, body: JSON.stringify({ foo: true }) });
  assert.equal(bad.status, 400);

  const ok = await (await fetch(base + '/api/settings', { method: 'PUT', headers: admin, body: JSON.stringify({ bonusLetter: true }) })).json();
  assert.equal(ok.bonusLetter, true);
  const again = await (await fetch(base + '/api/settings')).json();
  assert.equal(again.bonusLetter, true);
  const onDisk = JSON.parse(fs.readFileSync(path.join(process.env.DATA_DIR, 'settings.json'), 'utf8'));
  assert.equal(onDisk.bonusLetter, true);

  await fetch(base + '/api/settings', { method: 'PUT', headers: admin, body: JSON.stringify({ bonusLetter: false }) });
});

test('POST /api/scores: kaydı temizler, tabloda en iyi skor görünür', async () => {
  const post = (score) => fetch(base + '/api/scores', {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },   // istemci böyle gönderir (preflight olmasın)
    body: JSON.stringify({ action: 'submit', score })
  });

  let r = await post({ name: 'Elif Yılmaz', playerId: 'p1', kind: 'school', score: 1200, mode: 'solo', length: 5, solved: 4, lingos: 1 });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).saved.name, 'Elif Yılmaz');

  // Aynı oyuncunun daha düşük skoru tabloyu geriletmez.
  await post({ name: 'Elif Yılmaz', playerId: 'p1', kind: 'school', score: 300, mode: 'solo' });
  await post({ name: 'Can Demir', playerId: 'p2', kind: 'guest', score: 900, mode: 'solo' });

  r = await fetch(base + '/api/scores?limit=10&mode=solo');
  const rows = (await r.json()).scores;
  assert.equal(rows.length, 2, 'oyuncu başına tek satır');
  assert.equal(rows[0].name, 'Elif Yılmaz');
  assert.equal(rows[0].score, 1200, 'en iyi skor kalır');
  assert.equal(rows[1].score, 900);
});

test('POST /api/scores geçersiz veriyi reddeder ve alanları kırpar', async () => {
  const post = (score) => fetch(base + '/api/scores', {
    method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ score })
  });
  assert.equal((await post({ name: '', score: 10 })).status, 400, 'ad zorunlu');
  assert.equal((await post({ name: 'X', score: -5 })).status, 400, 'eksi skor yok');
  assert.equal((await post({ name: 'X', score: 'çok' })).status, 400, 'sayı olmayan skor yok');
  assert.equal((await post({ name: 'X', score: 1e9 })).status, 400, 'uçuk skor yok');

  const r = await post({
    name: 'A'.repeat(60), score: 10, mode: 'hile', kind: 'yönetici',
    length: 99, solved: -4, lingos: 1e6, at: '1999-01-01T00:00:00Z'
  });
  const saved = (await r.json()).saved;
  assert.equal(saved.name.length, 28, 'ad kırpılır');
  assert.equal(saved.mode, '', 'bilinmeyen mod atılır');
  assert.equal(saved.kind, 'guest', 'bilinmeyen tür misafir olur');
  assert.equal(saved.length, 0, 'sınır dışı uzunluk sıfırlanır');
  assert.equal(saved.solved, 0, 'eksi değer sıfırlanır');
  assert.equal(saved.lingos, 0, 'uçuk değer sıfırlanır');
  assert.notEqual(saved.at, '1999-01-01T00:00:00Z', 'zaman damgasını sunucu koyar');
});

test('DELETE /api/scores yetki gerektirir', async () => {
  let r = await fetch(base + '/api/scores', { method: 'DELETE' });
  assert.equal(r.status, 401);
  r = await fetch(base + '/api/scores', { method: 'DELETE', headers: admin });
  assert.equal(r.status, 200);
  r = await fetch(base + '/api/scores');
  assert.deepEqual((await r.json()).scores, []);
});

test('/api/scores başka kökenden çağrılabilir (CORS)', async () => {
  const r = await fetch(base + '/api/scores', { method: 'OPTIONS' });
  assert.equal(r.status, 204);
  assert.equal(r.headers.get('access-control-allow-origin'), '*');
  const g = await fetch(base + '/api/scores');
  assert.equal(g.headers.get('access-control-allow-origin'), '*');
});

test('GET /api/scores?toplam=1: oyuncunun bütün oyunlarını toplar', async () => {
  await fetch(base + '/api/scores', { method: 'DELETE', headers: admin });
  const post = (score) => fetch(base + '/api/scores', {
    method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ score })
  });
  // Aynı oyuncu üç turnuva oynuyor
  await post({ name: 'Elif', playerId: 'p1', kind: 'school', score: 1000, mode: 'tournament', solved: 3, lingos: 1 });
  await post({ name: 'Elif', playerId: 'p1', kind: 'school', score: 400, mode: 'tournament', solved: 2, lingos: 0 });
  await post({ name: 'Elif', playerId: 'p1', kind: 'school', score: 600, mode: 'tournament', solved: 1, lingos: 1 });
  await post({ name: 'Can', playerId: 'p2', kind: 'school', score: 1500, mode: 'tournament', solved: 4, lingos: 0 });

  // En iyi kip: Can önde (1500 > 1000)
  let rows = (await (await fetch(base + '/api/scores?limit=10')).json()).scores;
  assert.equal(rows[0].name, 'Can');
  assert.equal(rows[0].score, 1500);
  assert.equal(rows[1].score, 1000, 'Elif en iyi tek oyunu');

  // Toplam kip: Elif önde (1000+400+600 = 2000)
  rows = (await (await fetch(base + '/api/scores?limit=10&toplam=1')).json()).scores;
  assert.equal(rows[0].name, 'Elif');
  assert.equal(rows[0].score, 2000, 'puanlar toplanmalı');
  assert.equal(rows[0].oyun, 3, 'oyun sayısı');
  assert.equal(rows[0].solved, 6, 'çözülen kelime de toplanır');
  assert.equal(rows[0].lingos, 2);
  assert.equal(rows[1].name, 'Can');
  assert.equal(rows[1].oyun, 1);

  // Mod süzgeci toplamla birlikte çalışır
  rows = (await (await fetch(base + '/api/scores?limit=10&toplam=1&mode=solo')).json()).scores;
  assert.deepEqual(rows, [], 'solo modda kayıt yok');
  await fetch(base + '/api/scores', { method: 'DELETE', headers: admin });
});
