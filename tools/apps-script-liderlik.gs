/**
 * Lingo liderlik tablosu – Google Apps Script ucu.
 *
 * Oyun buraya skor gönderir (POST) ve tabloyu okur (GET).
 * Skorlar bu betiğin bağlı olduğu e-tabloya yazılır.
 */

// Yalnızca bu okul koduyla gelen skorlar kabul edilsin isterseniz doldurun.
// Boş bırakırsanız her kod kabul edilir.
var OKUL_KODU = '';

// Google hesabıyla girenlerin kimliği Google'a sorulsun mu?
// true yaparsanız sahte isimle skor gönderilemez (aşağıdaki nota bakın).
var KIMLIGI_DOGRULA = true;

// Tek bir oyunda mümkün olan en yüksek puan. Üstü kabul edilmez.
var EN_YUKSEK_PUAN = 100000;

var BASLIKLAR = ['tarih', 'ad', 'numara', 'okul', 'giris_turu', 'puan',
                 'mod', 'harf', 'kelime', 'cozulen', 'lingo', 'oyuncu_kimligi', 'dogrulandi'];

// Tanınan oyun modları. Bunun dışında bir değer gelirse boş yazılır.
var MODLAR = ['solo', 'duo', 'daily', 'tournament'];

// Tanınan giriş türleri.
var TURLER = ['guest', 'school', 'google'];

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName('skorlar');
  if (!sh) {
    sh = ss.insertSheet('skorlar');
    sh.appendRow(BASLIKLAR);
    sh.setFrozenRows(1);
  }
  return sh;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function metin_(v, enFazla) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, enFazla);
}

function sayi_(v, enFazla) {
  var n = Number(v);
  return (isFinite(n) && n >= 0 && n <= enFazla) ? Math.round(n) : 0;
}

/** Google kimlik belgesini Google'a sorarak doğrular. */
function dogrula_(token) {
  if (!token) return null;
  try {
    var res = UrlFetchApp.fetch(
      'https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(token),
      { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) return null;
    return JSON.parse(res.getContentText());
  } catch (e) {
    return null;
  }
}

function doPost(e) {
  var veri;
  try {
    veri = JSON.parse(e.postData.contents);
  } catch (hata) {
    return json_({ ok: false, error: 'bozuk istek' });
  }

  var s = veri.score || {};
  var ad = metin_(s.name, 28);
  if (!ad) return json_({ ok: false, error: 'ad yok' });

  var puan = Number(s.score);
  if (!isFinite(puan) || puan < 0 || puan > EN_YUKSEK_PUAN) {
    return json_({ ok: false, error: 'gecersiz puan' });
  }

  // Kod denetimi her giriş türü için geçerlidir. Eskiden yalnızca
  // kind === 'school' iken bakılıyordu; o hâlde isteğe kind: 'guest'
  // yazmak denetimi tamamen atlatmaya yetiyordu.
  if (OKUL_KODU && metin_(s.code, 24) !== OKUL_KODU) {
    return json_({ ok: false, error: 'okul kodu uymuyor' });
  }

  // Google hesabıyla girildiyse adı belgeden al; böylece başkasının adıyla
  // skor gönderilemez. Belge doğrulanamazsa kayıt "dogrulandi: hayir" olur.
  var dogrulandi = 'yok';
  if (s.kind === 'google' && KIMLIGI_DOGRULA) {
    var claims = dogrula_(veri.token);
    if (!claims || !claims.sub) {
      return json_({ ok: false, error: 'kimlik dogrulanamadi' });
    }
    ad = metin_(claims.name || claims.email, 28) || ad;
    dogrulandi = 'evet';
  }

  sheet_().appendRow([
    new Date(),
    ad,
    metin_(s.number, 10),
    metin_(s.school, 60),
    TURLER.indexOf(s.kind) === -1 ? 'guest' : s.kind,
    Math.round(puan),
    MODLAR.indexOf(s.mode) === -1 ? '' : s.mode,
    sayi_(s.length, 7),
    sayi_(s.words, 100),
    sayi_(s.solved, 100),
    sayi_(s.lingos, 100),
    metin_(s.playerId, 40),
    dogrulandi
  ]);

  return json_({ ok: true });
}

function doGet(e) {
  var limit = Math.min(Number((e.parameter || {}).limit) || 20, 200);
  var mod = metin_((e.parameter || {}).mode, 20);
  // toplam=1 ise oyuncunun bütün oyunları toplanır (sınıf birden çok
  // turnuva oynadığında istenen budur); yoksa en iyi skoru alınır.
  var toplam = String((e.parameter || {}).toplam || '') === '1';

  var sh = sheet_();
  var son = sh.getLastRow();
  if (son < 2) return json_({ scores: [] });

  var satirlar = sh.getRange(2, 1, son - 1, BASLIKLAR.length).getValues();
  var enIyi = {};

  satirlar.forEach(function (r) {
    var kayit = {
      at: r[0] ? new Date(r[0]).toISOString() : '',
      name: r[1], number: r[2], school: r[3], kind: r[4],
      score: Number(r[5]) || 0, mode: r[6],
      length: r[7], words: r[8], solved: r[9], lingos: r[10],
      playerId: r[11] || r[1]
    };
    if (mod && kayit.mode !== mod) return;
    var anahtar = kayit.playerId + '|' + kayit.mode;
    var var_ = enIyi[anahtar];
    if (!var_) { kayit.oyun = 1; enIyi[anahtar] = kayit; return; }
    var_.oyun = (var_.oyun || 1) + 1;
    if (toplam) {
      var_.score += kayit.score;
      var_.solved = (Number(var_.solved) || 0) + (Number(kayit.solved) || 0);
      var_.lingos = (Number(var_.lingos) || 0) + (Number(kayit.lingos) || 0);
      if (kayit.at > var_.at) var_.at = kayit.at;
    } else if (kayit.score > var_.score) {
      kayit.oyun = var_.oyun;
      enIyi[anahtar] = kayit;
    }
  });

  var liste = Object.keys(enIyi).map(function (k) { return enIyi[k]; });
  liste.sort(function (a, b) { return b.score - a.score; });
  return json_({ scores: liste.slice(0, limit) });
}
