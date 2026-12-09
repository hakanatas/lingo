/* Lingo arka ucu: statik dosyaları sunar, kelime havuzunu JSON dosyasında tutar
 * ve şifre korumalı bir yönetim API'si sağlar. Dış bağımlılık yoktur.
 *
 *   ADMIN_PASSWORD=gizli node server.js
 *
 * Ortam değişkenleri:
 *   PORT            dinlenecek port (varsayılan 8080)
 *   ADMIN_PASSWORD  yönetim şifresi; boşsa kelime ekleme/silme kapalıdır
 *   DATA_DIR        words.json ve daily.json'un tutulacağı klasör (varsayılan ./data)
 */
'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const L = require('./js/logic.js');

const ROOT = __dirname;
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, 'data');
const WORDS_FILE = path.join(DATA_DIR, 'words.json');
const DAILY_FILE = path.join(DATA_DIR, 'daily.json');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
const SCORES_FILE = path.join(DATA_DIR, 'scores.json');
const PORT = Number(process.env.PORT) || 8080;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const LENGTHS = [4, 5, 6, 7];
const ALPHA = 'abcçdefgğhıijklmnoöprsştuüvyz';
const MAX_BODY = 1024 * 1024;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
};

/* ---------- Kelime deposu ---------- */

const STATIC_WORDS_FILE = path.join(ROOT, 'kelimeler.txt');   // GitHub Pages modunun dosyası; ilk tohum
const STATIC_SETTINGS_FILE = path.join(ROOT, 'ayarlar.txt');

function emptyStore() { return L.emptyWordStore(); }

function loadWords() {
  if (fs.existsSync(WORDS_FILE)) {
    return L.sanitizeWordStore(JSON.parse(fs.readFileSync(WORDS_FILE, 'utf8')));
  }
  // İlk çalıştırma: kelimeler.txt, yoksa gömülü liste ile tohumla.
  const store = fs.existsSync(STATIC_WORDS_FILE)
    ? L.parseWordsText(fs.readFileSync(STATIC_WORDS_FILE, 'utf8'))
    : L.sanitizeWordStore(require('./js/words.js'));
  saveWords(store);
  return store;
}

function saveWords(store) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = WORDS_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(store, null, 1));
  fs.renameSync(tmp, WORDS_FILE);
}

const normalizeWord = L.normalizeWord;
const validateWord = L.validateWord;

function addWords(store, input) {
  const result = L.addWordsToStore(store, input);
  if (result.added.length) saveWords(store);
  return result;
}

function removeWord(store, raw) {
  const removed = L.removeWordFromStore(store, raw);
  if (removed) saveWords(store);
  return removed;
}

function counts(store) { return L.wordCounts(store); }

/* ---------- Oyun ayarları (yönetim panelinden değiştirilir) ---------- */

const DEFAULT_GAME_SETTINGS = L.DEFAULT_GAME_SETTINGS;
const sanitizeSettings = L.sanitizeSettings;

function loadSettings() {
  try {
    return Object.assign({}, DEFAULT_GAME_SETTINGS, sanitizeSettings(JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'))));
  } catch (e) { /* data/settings.json yok */ }
  try {
    return Object.assign({}, DEFAULT_GAME_SETTINGS, L.parseSettingsText(fs.readFileSync(STATIC_SETTINGS_FILE, 'utf8')));
  } catch (e) { /* ayarlar.txt yok */ }
  return Object.assign({}, DEFAULT_GAME_SETTINGS);
}

function saveSettings(settings) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 1));
}

/* ---------- Liderlik tablosu ---------- */

const SCORE_LIMIT = 5000;          // diskte tutulan en fazla kayıt
const NAME_LIMIT = 28;

function loadScores() {
  try {
    const arr = JSON.parse(fs.readFileSync(SCORES_FILE, 'utf8'));
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

function saveScores(rows) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(SCORES_FILE, JSON.stringify(rows.slice(0, SCORE_LIMIT)));
}

const MODES = ['solo', 'duo', 'daily', 'tournament'];

/** İstemciden gelen kaydı temizler. Güvenilmeyen veriye asla doğrudan güvenmeyiz. */
function sanitizeScore(input) {
  if (!input || typeof input !== 'object') return null;
  const text = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
  const name = text(input.name, NAME_LIMIT);
  if (!name) return null;
  const score = Number(input.score);
  if (!Number.isFinite(score) || score < 0 || score > 1e7) return null;
  const mode = MODES.includes(input.mode) ? input.mode : '';
  const num = (v, max) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 && n <= max ? Math.round(n) : 0;
  };
  return {
    name,
    playerId: text(input.playerId, 40) || name,
    kind: ['guest', 'school', 'google'].includes(input.kind) ? input.kind : 'guest',
    school: text(input.school, 60),
    number: text(input.number, 10),
    code: text(input.code, 24),
    score: Math.round(score),
    mode,
    length: num(input.length, 7),
    words: num(input.words, 100),
    solved: num(input.solved, 100),
    lingos: num(input.lingos, 100),
    at: new Date().toISOString()
  };
}

/**
 * Her oyuncunun her moddaki skorunu tek satıra indirip sıralar.
 * toplam=true ise puanlar toplanır (sınıf birden çok turnuva oynadığında
 * istenen budur), aksi hâlde en iyi skor alınır.
 */
function topScores(rows, limit, mode, toplam) {
  const pool = mode ? rows.filter((r) => r.mode === mode) : rows;
  const out = new Map();
  for (const r of pool) {
    const key = r.playerId + '|' + r.mode;
    const cur = out.get(key);
    if (!cur) {
      out.set(key, { ...r, oyun: 1 });
      continue;
    }
    cur.oyun += 1;
    if (toplam) {
      cur.score += Number(r.score) || 0;
      cur.solved += Number(r.solved) || 0;
      cur.lingos += Number(r.lingos) || 0;
      if (String(r.at) > String(cur.at)) cur.at = r.at;
    } else if (r.score > cur.score) {
      out.set(key, { ...r, oyun: cur.oyun });
    }
  }
  return [...out.values()]
    .sort((a, b) => (b.score - a.score) || String(a.at).localeCompare(String(b.at)))
    .slice(0, limit);
}

/* ---------- Günün kelimesi ---------- */

function todayKey(d) {
  d = d || new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function dailyWord(store) {
  const date = todayKey();
  let cache = {};
  try { cache = JSON.parse(fs.readFileSync(DAILY_FILE, 'utf8')); } catch (e) { cache = {}; }
  if (cache.date === date && store[5].includes(cache.word)) return { date, word: cache.word };
  const list = store[5];
  if (!list.length) return { date, word: null };
  const rng = L.seededRandom(L.dateSeed(date));
  const word = L.pickWord(list, rng);
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DAILY_FILE, JSON.stringify({ date, word }));
  return { date, word };
}

/* ---------- HTTP yardımcıları ---------- */

function send(res, status, body, headers) {
  const h = Object.assign({ 'Cache-Control': 'no-store' }, headers || {});
  if (body !== null && typeof body === 'object' && !Buffer.isBuffer(body)) {
    body = JSON.stringify(body);
    h['Content-Type'] = 'application/json; charset=utf-8';
  }
  res.writeHead(status, h);
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(new Error('body too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8');
      if (!text) return resolve({});
      try { resolve(JSON.parse(text)); } catch (e) { reject(new Error('invalid json')); }
    });
    req.on('error', reject);
  });
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function isAuthorized(req) {
  if (!ADMIN_PASSWORD) return false;
  // Başlıklar yalnızca Latin-1 taşıyabildiği için istemci şifreyi URI kodlamasıyla gönderir.
  let key = req.headers['x-admin-key'] || (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  try { key = decodeURIComponent(key); } catch (e) { /* kodlanmamış değer olduğu gibi kalır */ }
  return safeEqual(key, ADMIN_PASSWORD);
}

function requireAuth(req, res) {
  if (!ADMIN_PASSWORD) { send(res, 403, { error: 'Yönetim kapalı: ADMIN_PASSWORD ayarlanmamış' }); return false; }
  if (!isAuthorized(req)) { send(res, 401, { error: 'Şifre hatalı' }); return false; }
  return true;
}

function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/') rel = '/index.html';
  const file = path.normalize(path.join(ROOT, rel));
  if (!file.startsWith(ROOT + path.sep) || rel.includes('\0')) { send(res, 403, 'Forbidden'); return; }
  const base = path.basename(file);
  if (base.startsWith('.') || file.startsWith(DATA_DIR + path.sep) || file === DATA_DIR || base === 'server.js') {
    send(res, 404, 'Not found'); return;
  }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { send(res, 404, 'Not found'); return; }
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': st.size });
    if (req.method === 'HEAD') { res.end(); return; }
    fs.createReadStream(file).pipe(res);
  });
}

/* ---------- Sunucu ---------- */

function createServer() {
  const store = loadWords();
  let gameSettings = loadSettings();
  let scores = loadScores();

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const p = url.pathname;

    // Oyun GitHub Pages'te, skor sunucusu burada olabilir: skor uçları
    // başka kökenden çağrılabilsin. Skorlar gizli veri değildir.
    const cors = p === '/api/scores'
      ? { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, x-admin-key', 'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS' }
      : undefined;
    if (cors && req.method === 'OPTIONS') return send(res, 204, null, cors);

    try {
      if (p === '/api/health') return send(res, 200, { ok: true, counts: counts(store), adminEnabled: !!ADMIN_PASSWORD });

      if (p === '/api/words' && req.method === 'GET') {
        const len = url.searchParams.get('len');
        if (len) {
          if (!LENGTHS.includes(Number(len))) return send(res, 400, { error: 'len 4–7 olmalı' });
          return send(res, 200, { length: Number(len), words: store[len] });
        }
        return send(res, 200, { words: store, counts: counts(store) });
      }

      if (p === '/api/daily' && req.method === 'GET') return send(res, 200, dailyWord(store));

      if (p === '/api/settings' && req.method === 'GET') return send(res, 200, gameSettings);

      if (p === '/api/settings' && (req.method === 'PUT' || req.method === 'POST')) {
        if (!requireAuth(req, res)) return;
        const body = await readBody(req);
        const patch = sanitizeSettings(body);
        if (!Object.keys(patch).length) return send(res, 400, { error: 'Geçerli ayar yok' });
        gameSettings = Object.assign({}, gameSettings, patch);
        saveSettings(gameSettings);
        return send(res, 200, gameSettings);
      }

      if (p === '/api/auth' && req.method === 'POST') {
        if (!ADMIN_PASSWORD) return send(res, 403, { error: 'Yönetim kapalı: ADMIN_PASSWORD ayarlanmamış' });
        const body = await readBody(req);
        return safeEqual(body.password || '', ADMIN_PASSWORD) ? send(res, 200, { ok: true }) : send(res, 401, { error: 'Şifre hatalı' });
      }

      if (p === '/api/words' && req.method === 'POST') {
        if (!requireAuth(req, res)) return;
        const body = await readBody(req);
        const result = addWords(store, body.words !== undefined ? body.words : body.text);
        return send(res, 200, Object.assign(result, { counts: counts(store) }));
      }

      if (p.startsWith('/api/words/') && req.method === 'DELETE') {
        if (!requireAuth(req, res)) return;
        const word = decodeURIComponent(p.slice('/api/words/'.length));
        const removed = removeWord(store, word);
        return removed ? send(res, 200, { removed: normalizeWord(word), counts: counts(store) }) : send(res, 404, { error: 'Kelime bulunamadı' });
      }

      if (p === '/api/scores' && req.method === 'GET') {
        const limitRaw = Number(url.searchParams.get('limit'));
        const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 200) : 20;
        const mode = url.searchParams.get('mode') || '';
        const toplam = ['1', 'evet', 'true'].includes(String(url.searchParams.get('toplam') || '').toLowerCase());
        return send(res, 200, { scores: topScores(scores, limit, MODES.includes(mode) ? mode : '', toplam) }, cors);
      }

      if (p === '/api/scores' && req.method === 'POST') {
        if (gameSettings.leaderboard === false) return send(res, 403, { error: 'Liderlik tablosu kapalı' }, cors);
        const body = await readBody(req);
        // İstemci hem {action,score} hem de doğrudan kaydı gönderebilir.
        const row = sanitizeScore(body && body.score ? body.score : body);
        if (!row) return send(res, 400, { error: 'Geçersiz skor kaydı' }, cors);
        scores.unshift(row);
        saveScores(scores);
        return send(res, 200, { ok: true, saved: row }, cors);
      }

      if (p === '/api/scores' && req.method === 'DELETE') {
        if (!requireAuth(req, res)) return undefined;
        scores = [];
        saveScores(scores);
        return send(res, 200, { ok: true }, cors);
      }

      if (p.startsWith('/api/')) return send(res, 404, { error: 'Bilinmeyen uç nokta' });

      if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');
      return serveStatic(req, res, p);
    } catch (err) {
      const status = /json|large/.test(err.message) ? 400 : 500;
      return send(res, status, { error: err.message });
    }
  });
}

if (require.main === module) {
  const server = createServer();
  server.listen(PORT, () => {
    console.log('Lingo sunucusu: http://localhost:' + PORT);
    console.log('Kelime dosyası: ' + WORDS_FILE);
    if (!ADMIN_PASSWORD) {
      console.warn('UYARI: ADMIN_PASSWORD ayarlanmadı; /admin.html üzerinden kelime ekleme/silme kapalı.');
    } else {
      console.log('Yönetim paneli: http://localhost:' + PORT + '/admin.html');
    }
  });
}

module.exports = { createServer, addWords, removeWord, validateWord, normalizeWord, emptyStore, sanitizeSettings, DEFAULT_GAME_SETTINGS };
