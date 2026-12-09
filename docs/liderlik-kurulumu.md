# Ortak liderlik tablosu kurulumu

Oyun kurulum yapılmadan da çalışır: her skor oynanan cihaza kaydedilir ve
**Liderlik** düğmesinde görünür. Ama bir sınıfta herkesin aynı tabloda olması
için skorların ortak bir yere yazılması gerekir.

İki yol var. Okulda en pratik olanı birincisidir.

| | Google E-Tablolar | Kendi sunucunuz |
|---|---|---|
| Ücret | Ücretsiz | Sunucu kirası |
| Gereken | Google hesabı | Node.js çalıştıran bir makine |
| Kurulum | ~10 dakika, tarayıcıdan | `npm start` |
| Veriyi kim görür | Yalnızca siz (e-tablo sizin) | Yalnızca siz |
| Skorları nerede görürsünüz | E-tabloda, canlı | `data/scores.json` |

---

## Yol 1 — Google E-Tablolar (önerilen)

Skorlar sizin Drive'ınızdaki bir e-tabloya düşer. Sınıfta tabloyu yansıya
açıp canlı izleyebilirsiniz.

> **E-tablo hazır:** [Lingo Skorlar](https://docs.google.com/spreadsheets/d/1zuTLbjM4uMOFhKlYlKfRB1XQzAy5laE-YbMZiDgxAnk/edit)
> — iki sekmesi var. **Tablo** sekmesi yansıya açılacak canlı liderlik
> tablosudur (her oyuncunun her moddaki en iyi skoru, formüllerle sıralanır).
> **skorlar** sekmesi ham kayıtların düştüğü yerdir; betik oraya yazar.
> İçindeki dört örnek satır tablonun çalıştığını göstermek için konmuştur,
> ilk gerçek oyundan sonra silebilirsiniz.
>
> Aşağıdaki 1. adım bu e-tablo için atlanabilir; doğrudan 2. adımdan başlayın.

### 1. E-tabloyu açın (hazırsa atlayın)

1. [sheets.new](https://sheets.new) adresine gidin, yeni bir e-tablo açın.
2. Adını `Lingo Skorlar` yapın.
3. Alt kısımdaki sekme adını `skorlar` yapın.

### 2. Betiği yapıştırın

1. E-tabloyu açıp üst menüden **Uzantılar → Apps Script**.
2. Açılan düzenleyicideki her şeyi silin, aşağıdaki kodu yapıştırın
   (aynısı depoda `tools/apps-script-liderlik.gs` dosyasındadır).
3. Diskete basıp kaydedin.

```javascript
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
```

### 3. Yayımlayın

1. Sağ üstten **Dağıt → Yeni dağıtım**.
2. Dişli simgesinden tür olarak **Web uygulaması**'nı seçin.
3. Ayarlar:
   - **Şu kullanıcı olarak çalıştır:** Ben
   - **Erişimi olanlar:** **Herkes** ← oyunun yazabilmesi için şart
4. **Dağıt**, sonra izin isteyen pencereleri onaylayın.
5. Size `https://script.google.com/macros/s/.../exec` gibi bir adres verir.
   **Bu adresi kopyalayın.**

> Google ilk onayda "Bu uygulama doğrulanmadı" uyarısı gösterebilir.
> **Gelişmiş → (proje adı) sayfasına git** deyip devam edin; betik sizin
> kendi hesabınızda, sizin yazdığınız koddur.

### 4. Adresi oyuna tanıtın

Depodaki `ayarlar.txt` dosyasını açın (GitHub'da dosyaya girip kalem
simgesine basmanız yeterli) ve adresi `skor adresi:` satırına yapıştırın:

```
skor adresi: https://script.google.com/macros/s/BURAYA_KENDI_ADRESINIZ/exec
```

Kaydedin. GitHub Pages birkaç dakikada yayımlar; sonra oyundaki **Liderlik**
düğmesinde **Sınıf / okul** sekmesi belirir.

### 5. Sınıf kodunu verin

Okul adını `ayarlar.txt` dosyasına yazabilirsiniz; giriş ekranında ve
tabloda görünür:

```
okul adı: Örnek Anadolu Lisesi
```

**Sınıf kodunu `ayarlar.txt` dosyasına YAZMAYIN.** O dosya depoda herkese
açıktır ve oyun onu tarayıcıya indirir; oraya yazılan kod gizli kalmaz.
Kodu yalnızca Apps Script içindeki `OKUL_KODU` değişkenine yazın:

```javascript
var OKUL_KODU = '9A-2026';
```

Betik sizin Google hesabınızda durur, kimse içini göremez. Öğrenciler kodu
sizden öğrenir, giriş ekranına yazar, betik de doğru olup olmadığına bakar.
`ayarlar.txt` içindeki `okul kodu` satırı boş kalırsa oyun öğrencinin yazdığı
kodu olduğu gibi betiğe iletir — zaten istediğimiz budur. (O satırı yine de
doldurmak isterseniz tek faydası, yanlış kodu yazan öğrenciye hatayı
sunucuya gitmeden göstermesidir; güvenlik sağlamaz.)

Kodu değiştirdiğinizde betiği yeniden yayımlamanız gerekir:
**Dağıt → Dağıtımları yönet → kalem simgesi → Sürüm: Yeni sürüm → Dağıt.**
Adres değişmez, `ayarlar.txt` dosyasına dokunmanız gerekmez.

### Kod ne işe yarar, ne işe yaramaz

Sınıf kodu bir **zahmet filtresidir, güvenlik önlemi değildir.**

- **İşe yarar:** Adresi sayfanın kaynağında bulan ama kodu bilmeyen birinin
  tabloya çöp skor yazmasını engeller.
- **İşe yaramaz:** Kodu bilen herkes (yani tüm sınıf) istediği adla ve
  istediği puanla kayıt gönderebilir. Kod, tarayıcıdan isteğin içinde
  gittiği için öğrencinin bilgisayarında görünür.

Puanın gerçekten önem taşıdığı bir durumda (yarışma, ödül) tek gerçek çözüm
**okul hesabıyla girişi** açmak ve `KIMLIGI_DOGRULA = true` bırakmaktır:
betik kimlik belgesini Google'a doğrulatır, adı belgeden alır ve isterseniz
yalnızca okulunuzun alan adını kabul eder. Bunu açmak için aşağıdaki
"Okul hesabıyla (Google) giriş" bölümüne bakın.

---

## Yol 2 — Kendi sunucunuz

Depodaki `server.js` zaten skor uçlarını taşıyor:

| Uç | İş |
|---|---|
| `GET /api/scores?limit=20&mode=solo` | Tabloyu okur (`&toplam=1` puanları toplar) |
| `POST /api/scores` | Skor ekler |
| `DELETE /api/scores` | Tabloyu siler (yönetim şifresi ister) |

Çalıştırma:

```bash
ADMIN_PASSWORD='bir-şifre' npm start
```

Skorlar `data/scores.json` dosyasında birikir. Oyunu aynı sunucudan
sunuyorsanız `ayarlar.txt` içine şunu yazın:

```
skor adresi: /api/scores
```

Oyun GitHub Pages'te, sunucu başka yerdeyse tam adresi yazın
(`https://sunucum.example.com/api/scores`). Skor uçları başka kökenden
çağrılabilecek şekilde ayarlıdır.

---

## Okul hesabıyla (Google) giriş

Öğrencilerin okulun Google hesabıyla girmesini isterseniz bir istemci
kimliği gerekir:

1. [console.cloud.google.com](https://console.cloud.google.com) → yeni proje.
2. **API'ler ve Hizmetler → OAuth izin ekranı** → Dahili (okul hesabıysa) ya
   da Harici seçip doldurun.
3. **Kimlik bilgileri → Kimlik bilgisi oluştur → OAuth istemci kimliği →
   Web uygulaması**.
4. **Yetkili JavaScript kaynakları** kutusuna oyunun adresini ekleyin,
   örneğin `https://hakanatas.github.io`.
5. Verilen `....apps.googleusercontent.com` kimliğini `ayarlar.txt` içine yazın:

```
google istemci kimliği: 123456-abcdef.apps.googleusercontent.com
```

Giriş ekranında **Okul hesabımla gir** düğmesi belirir. Kimlik yazılmazsa o
düğme hiç görünmez.

**Önemli:** Tarayıcıdaki kod kimliği doğrulayamaz — doğrulama ancak sunucu
tarafında anlam taşır. Yukarıdaki Apps Script, `KIMLIGI_DOGRULA = true` iken
belgeyi Google'a sorarak doğrular ve adı belgeden alır. Bu açıkken başkasının
adıyla skor göndermek mümkün değildir. Kapatırsanız tablo yalnızca iyi niyete
dayanır; sınıf içi bir oyun için çoğu zaman bu da yeter.

---

## Gizlilik

Bu yazılım bir okul projesidir; veri toplarken dikkatli olun.

- Oyun yalnızca **ad, isteğe bağlı okul numarası, okul/sınıf kodu ve skor**
  gönderir. Google girişinde ayrıca e-posta gelir.
- Veriler sizin e-tablonuzda ya da sizin sunucunuzda kalır; başka hiçbir
  yere gitmez. Oyunun kendisinde reklam, izleme kodu ya da üçüncü taraf
  analitiği yoktur.
- Öğrenci verisi topluyorsanız velileri bilgilendirin. Araştırma kapsamında
  kullanacaksanız ad yerine **öğrenci kodu** yazdırmak en temizidir
  (bkz. `docs/on-test-son-test.html`).
- Tabloyu temizlemek: e-tabloda satırları silin ya da sunucuda
  `DELETE /api/scores`.
- Liderlik tablosunu tamamen kapatmak için `ayarlar.txt` içinde:

```
liderlik tablosu: hayır
```

Bu ayarla hiçbir skor kaydedilmez, **Liderlik** düğmesi de gizlenir.
