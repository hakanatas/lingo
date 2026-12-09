# Lingo – Türkçe Kelime Oyunu

<p align="center"><img src="assets/logo.jpeg" alt="AG Robotik logosu" width="140"></p>
<p align="center"><b>Bu proje FTC #24230 AG Robotik takımı tarafından yapılmıştır.</b></p>

TRT 1'de yayınlanan **Lingo Türkiye** yarışmasının (ve Hollanda orijinalinin) kurallarıyla tarayıcıda oynanan, bağımlılıksız bir kelime oyunu. İlk harfi verilen kelimeyi 5 tahminde bul, top çek, LINGO yap.

- Saf HTML / CSS / JavaScript – derleme adımı yok, `index.html` açmak yeterli.
- Türkçe harf desteği (İ/ı, Ğ, Ş, Ç, Ö, Ü) ve ekran klavyesi; fiziksel klavye de çalışır.
- Dört mod: **Tek Oyuncu**, **İki Takım** (aynı cihazda sırayla), **Günün Kelimesi** (herkes için aynı kelime, paylaşılabilir sonuç) ve sınıflar için **Sınıf Turnuvası** (2–12 takım, takım başına süre, puan tablosu, yarı final ve final).
- **Giriş ve liderlik tablosu:** misafir, okul kodu ya da okulun Google hesabıyla girilir; skorlar sınıf tablosunda toplanır ([kurulum](docs/liderlik-kurulumu.md)).
- **Seviye seviye zorlaşır:** kelimeler Türkçedeki kullanım sıklığına göre 5 kademeye ayrılmıştır; oyun kolaydan başlar, her kelimede biraz zorlaşır.
- İsteğe bağlı **arka plan müziği** (ses dosyası taşımadan, tarayıcıda üretilir).
- **Tema modu:** 10. sınıf MEB Türk Dili ve Edebiyatı temalarına göre kelime havuzu ([liste](docs/tema-sozlugu-10.md)).
- **Takım bağlantıları ve puan panosu:** her öğrenciye kendi bağlantısı, öğretmene canlı sıralama.

## Nasıl oynanır?

Oyun ilk açılışta adım adım, canlı örneklerle bir tanıtım gösterir (ilk harf, renkler, taşınan harfler, süre, Lingo kartı, modlar). Tanıtımı ana menüdeki "Nasıl oynanır? Tanıtımı izle" düğmesiyle ya da Kurallar penceresinden istediğiniz zaman yeniden açabilirsiniz.

1. Kelimenin **ilk harfi** verilir. Aynı uzunlukta, aynı harfle başlayan bir kelime yazıp ENTER'a bas. İlk harf hazır yazılıdır; kelimeyi ilk harfiyle birlikte de yazabilirsin, oyun onu ilk kutuya sayar. Tahminin **Türkçe sözlükte** bulunmalı: 105.000 kelimelik liste çekimli biçimleri de kapsar (`evler`, `geldi`, `kitabı`). Sözlükte olmayan kelime **hak yakmaz**, yeniden denersin.
2. Her tahminden sonra harfler işaretlenir:
   - 🟩 **Yeşil**: harf doğru ve doğru yerde. Bir sonraki satıra ipucu olarak taşınır.
   - 🟡 **Sarı daire**: harf kelimede var ama yanlış yerde.
   - ⬜ **Gri**: harf kelimede yok.
3. Toplam **5 tahmin** hakkın var. Her tahmin için süre sınırı vardır; süre dolarsa o hak yanar.
4. Kelimeyi bulunca torbadan **2 top** çekersin:
   - Numaralı top → Lingo kartındaki sayıyı işaretler.
   - Yeşil top → bir top daha çekersin.
   - Kırmızı top → çekiliş biter.
   - `?` topu → karttan istediğin sayıyı seçersin.
5. Kartta yatay, dikey veya çapraz 5 sayı tamamlanınca **LINGO!** (+500 puan ve yeni kart).

**Puan:** harf sayısı × 20 × (6 − deneme sırası). 5 harfli kelimeyi ilk denemede bulmak 500, beşinci denemede bulmak 100 puan.

**İki takım modunda** yanlış tahmin veya süre aşımında sıra rakibe geçer. Yönetim panelinden **bonus harf** açılırsa sıra geçince rakibe kelimeden rastgele bir harf gösterilir (TV kuralı; varsayılan kapalı). Kelimeyi bulan takım puanı alır ve kendi kartı için top çeker. Takımlardan biri çift, diğeri tek sayılı kart kullanır.

## Sınıf Turnuvası (öğretmenler için)

Sınıfı takımlara bölüp yansıdan yönetmek için tasarlandı.

- **2–12 takım**, adları kurulum ekranında girilir; her takımın kendi rengi vardır.
- **Takım başına süre** (30 sn – 5 dk): her takım bir kelimeyi baştan sona kendi süresinde çözer (en fazla 5 tahmin). Süre "Başla" düğmesiyle akmaya başlar; öğretmen takımı çağırıp hazır olunca başlatır. Süre bitince ya da kelime bulununca sıra tamamen diğer takıma geçer.
- **Puan:** harf sayısı × 20 × (6 − deneme) + kalan saniye. Böylece hızlı çözen takım öne geçer ve puan farkları netleşir.
- **Lig turları:** her turda her takım bir kelime çözer; turlar seçilen harf bandında **uzundan kısaya** döner (7 → 6 → 5 → 4). Her tur sonunda puan tablosu yansıya çıkar. Sıra böyledir çünkü ölçüm kısa kelimelerin daha zor olduğunu gösterdi: 4 harfli kelimeler ortalama 3,28 tahmin gerektirirken 7 harfliler 2,33 tahminde çözülüyor ([entropi analizi](docs/entropi-analizi.md)). Eleme maçları da en kısa, yani en zor bantta oynanır.
- **Eleme:** lig bitince ilk 4 takım yarı finale (1–4, 2–3), kazananlar finale çıkar. Maçlarda iki takım da aynı uzunlukta birer kelime çözer; beraberlikte birer kelime daha oynanır. 2–3 takımda doğrudan final oynanır. Eleme kapatılabilir.
- **Kaldığı yerden devam:** turnuva her kelimeden sonra tarayıcıya kaydedilir; sayfa yenilense ya da kapansa bile ana menüden "Kaldığı yerden devam et" ile sürer.
- **Tekrarsız kelime:** daha önce çıkan kelimeler cihazda hatırlanır; havuz bitmeden aynı kelime yeniden çıkmaz. Kurulum ekranı her uzunlukta kaç kelimenin hazır olduğunu gösterir ve kaydı sıfırlamaya izin verir. Havuzda 4–7 harfli 1800'den fazla kelime vardır; 12 takım × 4 tur bile tekrar üretmez.
- Kurulum ekranı toplam kelime sayısını ve tahmini süreyi gösterir (örneğin 6 takım × 3 tur + eleme, takım başına 90 sn ≈ 45 dk).

## Ayarlar

| Ayar | Nerede | Açıklama |
|------|--------|----------|
| Harf sayısı (4–7) | Ana menü | Yarışmadaki 4/5/6 harfli etaplar ve 7 harfli "Süper Lingo" |
| Tahmin süresi (0–60 sn) | Ana menü | 0 = süresiz |
| Kelime sayısı (3/5/10) | Ana menü | Bir oyundaki kelime sayısı |
| Renk teması | ⚙ Ayarlar | Yeşil (varsayılan), Klasik TV (kırmızı kare) veya Wordle |
| Tema | Ana menü | 10. sınıf MEB temalarından biri seçilirse cevaplar yalnızca o temadan gelir |
| Zorluk artışı | ⚙ Ayarlar | Açıkken oyun kolay kelimeyle başlar, her kelimede zorlaşır. Varsayılan açık |
| Arka plan müziği | ⚙ Ayarlar ya da ♪ düğmesi | Sakin bir fon; sınıfta rahatsız etmemesi için varsayılan kapalı |
| Sözlük kontrolü | Yönetim paneli ya da `ayarlar.txt` | Tahminler Türkçe sözlükte aransın mı. Varsayılan açık |
| Bonus harf | Yönetim paneli ya da `ayarlar.txt` | İki takım modunda sıra geçince rakibe bir harf açılır. Varsayılan kapalı |
| Liderlik tablosu | `ayarlar.txt` | Kapatılırsa hiç skor kaydedilmez. Varsayılan açık |
| Skor adresi | `ayarlar.txt` | Ortak tablonun adresi. Boşsa skorlar yalnızca o cihazda kalır |
| Okul kodu / okul adı | `ayarlar.txt` | Giriş ekranında istenen kod ve gösterilen okul adı |
| Google istemci kimliği | `ayarlar.txt` | Dolduruluca "Okul hesabımla gir" düğmesi belirir |

İstatistikler (oyun, kelime, başarı yüzdesi, deneme dağılımı, LINGO sayısı, günlük seri) tarayıcının `localStorage` alanında tutulur.

## Giriş ve liderlik tablosu

Oyun açılışta kim oynadığını sorar. Üç yol vardır:

| Yol | Gereken | Skor nereye yazılır |
|-----|---------|---------------------|
| **Misafir** | Takma ad | Yalnızca o cihaza |
| **Okul kodu** | Öğretmenin verdiği kod + ad (+ okul numarası) | Ortak sınıf tablosuna |
| **Okul hesabı** | Okulun Google hesabı | Ortak sınıf tablosuna, adı hesaptan alır |

Kurulum yapılmazsa oyun yine çalışır; skorlar oynanan cihazda tutulur ve
**Liderlik** düğmesinde görünür. Sınıfça tek bir tabloda toplamak için
`ayarlar.txt` dosyasına bir **skor adresi** yazmak gerekir: ya ücretsiz bir
Google E-Tablolar ucu ya da `server.js`. Adım adım anlatım:
[docs/liderlik-kurulumu.md](docs/liderlik-kurulumu.md).

Tabloda her oyuncunun her moddaki skoru tek satır olarak görünür. İki
puanlama vardır, tablonun üstündeki düğmelerle değişir:

- **Toplam puan** (varsayılan) — oyuncunun bütün oyunları toplanır. Sınıf
  birden çok turnuva oynadığında istenen budur; satırda kaç oyun oynandığı
  da yazar.
- **En iyi oyun** — yalnızca en yüksek tek oyun puanı.

Aynı seçim `pano.html` sayfasında da vardır.

## Takım bağlantıları ve puan panosu

Öğretmen araçları iki sayfadır; ana menünün altından açılır.

### `takimlar.html` – katılım bağlantısı üreteci

Takım ya da öğrenci adlarını alt alta yazın (`Elif Yılmaz, 142` biçiminde
numara da verebilirsiniz), **Bağlantıları üret** deyin. Her ad için şöyle bir
adres çıkar:

```
index.html?ad=Elif%20Y%C4%B1lmaz&no=142&kod=9A-2026&tema=3&harf=5&kelime=3
```

Bu bağlantıyı açan öğrenci **giriş ekranını görmez**: adı, numarası ve sınıf
kodu hazır gelir, doğrudan oynar, skoru sınıf tablosuna düşer. Bağlantıya tema,
harf sayısı ve kelime sayısı da gömülebilir; böylece bütün sınıf aynı kurulumla
oynar. Üretilen liste kopyalanabilir ve yazdırılabilir (yazdırmada yalnızca
adlar ve adresler çıkar).

Okul kodu `ayarlar.txt` dosyasında yazılıysa kutuya kendiliğinden gelir.

### `pano.html` – canlı puan panosu

Skorları büyük puntoyla gösterir, 30 saniyede bir kendiliğinden yeniler, tam
ekrana geçer. Üstte oyuncu sayısı, en yüksek puan, çözülen kelime ve LINGO
sayısı; altta sıralama. Moda göre süzülebilir.

Pano, liderlik tablosuyla aynı uçtan okur ([kurulum](docs/liderlik-kurulumu.md)).
Ortak tablo kurulu değilse yalnızca o cihazdaki skorları gösterir ve bunu
durum satırında yazar.

## Zorluk kademeleri

Cevap havuzundaki 6.915 kelime, Türkçe konuşma dilindeki kullanım sıklığına
göre 1 (en kolay) – 5 (en zor) arası beş kademeye ayrılmıştır. Ölçüt
OpenSubtitles tabanlı 224 milyon kelimelik frekans listesidir; kademeler
`sozluk/zorluk.txt` dosyasında durur ve `tools/zorluk-uret.py` ile yeniden
üretilebilir. Her harf bandı kendi içinde bölündüğü için "5 harfli kolay" ile
"7 harfli kolay" aynı anlama gelir.

| Kademe | 5 harfli örnekler |
|--------|-------------------|
| 1 · Çok kolay | değil, hayır, kadar, tamam, zaman |
| 3 · Orta | kıyas, kürek, çifte, hitap, sebze |
| 5 · Çok zor | humma, sifon, nasır, incik, bamya |

Oyun ilk kelimeyi 1. kademeden, son kelimeyi 5. kademeden seçer; aradakiler
eşit aralıklarla dağıtılır (5 kelimelik oyunda 1→2→3→4→5). Sınıf Turnuvasında
kademe lig turuyla birlikte yükselir, yarı final 4. ve final 5. kademededir.
Ayarlardan kapatılırsa tüm kelimeler eşit olasılıkla gelir.
`kelimeler.txt` dosyasına elle eklenen, zorluk dosyasında bulunmayan kelimeler
orta kademe sayılır.

## Tema modu

Ana menüdeki **Tema** kutusundan 10. sınıf MEB Türk Dili ve Edebiyatı
temalarından biri seçilirse, oyunun cevapları yalnızca o temanın
kelimelerinden gelir. Ünite sonu etkinliği olarak düşünülmüştür.

| Tema | Kelime | 4 harf | 5 harf | 6 harf | 7 harf |
|---|---:|---:|---:|---:|---:|
| 1 · Sözün Ezgisi | 71 | 19 | 27 | 12 | 13 |
| 2 · Kelimelerin Ritmi | 71 | 14 | 30 | 17 | 10 |
| 3 · Dünden Bugüne | 63 | 14 | 22 | 11 | 16 |
| 4 · Nesillerin Mirası | 69 | 11 | 19 | 19 | 20 |

Her tema–harf hücresinde en az 10 kelime vardır; bir oyunda 5 kelime çıktığı
için bu sayı tekrara düşmeden oynamaya yeter. Temanın kendi terimleri yeterli
gelmediğinde hücre, Türk dili ve edebiyatına uygun başka kelimelerle
tamamlanmıştır; hangi kelimenin nereden geldiği
[tema sözlüğünde](docs/tema-sozlugu-10.md) `Kaynak` sütununda yazar.

**Zorluk tema içinde göreli hesaplanır.** Edebiyat terimlerinin çoğu genel
kullanım sıklığına göre "çok zor" çıktığı için, tema havuzu kendi içinde beşe
bölünür: temanın en bilinen kelimeleri 1., en seyrekleri 5. kademe olur.
Böylece 3. temada oyun `bakış → dönem → şeref → izlek → serim` gibi ilerler.

Tema **Günün Kelimesi** modunda uygulanmaz; o kelime herkes için aynı olmalıdır.
Sınıf Turnuvasında tema seçimi geçerlidir ve turnuva kaydedilip sürdürülürse korunur.

Havuz `sozluk/temalar.txt` dosyasındadır. Dosya yoksa tema kutusu hiç görünmez.

## Arka plan müziği

Başlıktaki **♪** düğmesi sakin bir fon müziği açar. Telifli dosya taşımamak
için müzik Web Audio API ile tarayıcıda üretilir: la minör pentatonik dizide
yavaş akorlar ve seyrek arpej, her açılışta biraz farklı. Varsayılan olarak
**kapalıdır** — sınıfta istenmeden çalmasın diye. Ses düzeyi ⚙ Ayarlar'dan
değiştirilir.

Kendi parçanızı çalmak isterseniz `assets/music/fon.mp3` dosyasını koymanız
yeterli; varsa oyun üretilen müzik yerine onu döngüye alır.

## Çalıştırma

Oyun üç şekilde çalışır. En kolayı **yalnızca GitHub** kullanmaktır.

### 1. Yalnızca GitHub (GitHub Pages) – önerilen

Sunucu, şifre ya da token gerekmez. Kelimeler depodaki `kelimeler.txt` (her satıra bir kelime), ayarlar `ayarlar.txt` dosyasında durur; oyun bu dosyaları doğrudan okur.

1. Depoda **Settings → Pages → Build and deployment → Source: Deploy from a branch**, dal `main`, klasör `/ (root)` seçin. Oyun `https://<kullanıcı>.github.io/lingo/` adresinde yayınlanır.
2. **Kelime eklemek için:** GitHub'da `kelimeler.txt` dosyasını açın, kalem (✎) simgesine basın, yeni kelimeleri her satıra bir tane yazın ve **Commit changes** deyin. Büyük/küçük harf ve sıra önemli değil; 4–7 harf dışındakiler ve Türk alfabesi dışı harf içerenler oyunda yok sayılır. Oyun 1–2 dakika içinde güncellenir.
3. **Ayarlar için:** `ayarlar.txt` içindeki `sözlük kontrolü` ve `bonus harf` satırlarını `evet` ya da `hayır` yapın.

`admin.html` sayfası bu iki dosyaya giden "GitHub'da düzenle" düğmelerini ve mevcut kelime listesini gösterir. İsteyen için "Gelişmiş" bölümünde depoya yazabilen bir GitHub token'ı ile doğrudan panelden ekleme/silme de vardır (token: Settings → Developer settings → Personal access tokens → Fine-grained; Repository access: yalnızca bu depo; Permissions → Contents: Read and write).

### 2. Yerel dosya

`index.html` dosyasını çift tıklayarak açmak yeterlidir; kelime havuzu `js/words.js` içindeki gömülü listeden gelir. Yönetim paneli bu modda çalışmaz.

### 3. Node.js sunucusu (isteğe bağlı)

Bağımlılıksız `server.js` statik dosyaları sunar, kelime havuzunu `data/words.json` dosyasında tutar ve şifre korumalı bir API sağlar. Oyun açılışta `api/words` uç noktasını bulursa havuzu sunucudan alır; günün kelimesini de herkes için aynı olacak şekilde sunucu belirler.

```bash
# macOS / Linux
ADMIN_PASSWORD='gizli-şifre' npm start     # http://localhost:8080

# Windows PowerShell
$env:ADMIN_PASSWORD = "gizli-şifre"; npm start

# Windows komut istemi (cmd)
set ADMIN_PASSWORD=gizli-şifre && npm start

# Yönetim paneli: http://localhost:8080/admin.html
```

| Ortam değişkeni | Varsayılan | Açıklama |
|-----------------|------------|----------|
| `PORT` | `8080` | Dinlenecek port |
| `ADMIN_PASSWORD` | boş | Yönetim şifresi. Boşsa panel yalnızca listeler; ekleme/silme kapalıdır. |
| `DATA_DIR` | `./data` | `words.json`, `daily.json` ve `settings.json` klasörü. İlk çalıştırmada `kelimeler.txt` ile doldurulur. |

Render, Railway veya Fly.io gibi bir serviste yayınlarken start komutu `node server.js`, şifre ise ortam değişkeni `ADMIN_PASSWORD` olarak girilir.

### Yönetim paneli (`admin.html`)

Panel hangi ortamda olduğunu kendisi anlar: Node sunucusu varsa şifreyle çalışır; GitHub Pages'te ise dosyaları GitHub'da düzenlemeye yönlendirir (isteğe bağlı token ile doğrudan panelden de yazabilir).

- **Oyun ayarları:** Herkes için geçerli kurallar. *Sözlük kontrolü* (varsayılan açık) ve *Bonus harf* (iki takım modunda sıra geçince rakibe harf açılır). Varsayılan kapalı.
- **Kelime ekle:** Tek tek ya da toplu yapıştırarak; virgül, boşluk veya satır sonuyla ayrılmış. Kelimeler Türkçe küçük harfe çevrilir; 4–7 harf ve Türk alfabesi dışındakiler nedeniyle birlikte reddedilir, tekrarlar atlanır.
- **Kelime havuzu:** Uzunluğa göre sekmeler, arama, tek tıkla silme, JSON indirme.

### API (yalnızca Node sunucusu)

| Yöntem | Yol | Yetki | Açıklama |
|--------|-----|-------|----------|
| GET | `/api/health` | – | Durum, kelime sayıları, yönetimin açık olup olmadığı |
| GET | `/api/words` | – | Tüm havuz (`?len=5` ile tek uzunluk) |
| GET | `/api/daily` | – | Günün 5 harfli kelimesi (gün boyunca sabit) |
| GET | `/api/settings` | – | Oyun ayarları (`{ "bonusLetter": false }`) |
| PUT | `/api/settings` | şifre | Ayar değiştirme, ör. `{ "bonusLetter": true }` |
| POST | `/api/auth` | – | `{ "password": "…" }` ile şifre doğrulama |
| POST | `/api/words` | şifre | `{ "text": "kalem, defter" }` veya `{ "words": ["kalem"] }` ile ekleme; `added / skipped / rejected` döner |
| DELETE | `/api/words/:kelime` | şifre | Kelime silme |
| GET | `/api/scores` | – | Liderlik tablosu (`?limit=20&mode=solo`; `&toplam=1` puanları toplar) |
| POST | `/api/scores` | – | Skor ekleme (`{ "score": { … } }`) |
| DELETE | `/api/scores` | şifre | Tabloyu temizleme |

Skor uçları başka kökenden de çağrılabilir (CORS açıktır); oyun GitHub
Pages'te, skor sunucusu başka yerde olabilir.

Yetki gerektiren isteklerde şifre `x-admin-key` başlığında (URI kodlanmış) ya da `Authorization: Bearer …` olarak gönderilir.

## Test

```bash
npm test
```

`test/logic.test.js` çekirdek kuralları (harf değerlendirme, tekrar eden harfler, Türkçe büyük/küçük harf, kelime doğrulama, Lingo kartı ve top havuzu, puanlama) ve kelime havuzunun tutarlılığını sınar. `test/github-store.test.js` GitHub API istemcisini sahte bir API ile (okuma, yazma, çakışmada yeniden deneme, UTF-8) sınar. `test/server.test.js` Node arka ucunu geçici bir veri klasörüyle ayağa kaldırıp API'yi sınar.

## Proje yapısı

```
index.html          Oyun sayfası
admin.html          Kelime yönetim paneli (GitHub token'ı ya da Node sunucusu şifresiyle)
kelimeler.txt       Cevap havuzu: her satıra bir kelime (GitHub'da doğrudan düzenlenir)
sozluk/4-7.txt      Kabul edilen tahminler: 105.673 kelimelik Türkçe sözlük
sozluk/zorluk.txt   Kelimelerin 5 zorluk kademesine ayrılmış hâli
sozluk/temalar.txt  10. sınıf MEB temalarına göre kelime havuzu
ayarlar.txt         Oyun ayarları: sözlük, bonus harf, liderlik tablosu, skor adresi, okul kodu
js/logic.js         Saf oyun mantığı + kelime deposu ve zorluk yardımcıları (DOM'suz; sunucu ve testler de kullanır)
js/game.js          Oyun akışı, süre, sıra geçişi, kart/top çekme, giriş, liderlik tablosu, arayüz
js/identity.js      Giriş: misafir / okul kodu / Google okul hesabı
js/leaderboard.js   Skor kaydı: cihazda + ortak tabloda
js/music.js         Arka plan müziği (Web Audio ile üretilir)
js/intro.js         Adım adım giriş tanıtımı (canlı mini örnekler)
takimlar.html       Öğretmen aracı: takım/öğrenci katılım bağlantısı üreteci
pano.html           Öğretmen aracı: canlı sınıf puan panosu
js/takimlar.js      Bağlantı üreteci
js/pano.js          Puan panosu
js/admin.js         Yönetim paneli (ortamı algılar: GitHub / sunucu)
js/github-store.js  GitHub Contents API istemcisi (dosyaları okur, commit atarak yazar; isteğe bağlı token yolu)
js/words.js         Gömülü kelime listesi (yerel dosya kullanımı için yedek)
css/style.css       Stil, yeşil / TV / Wordle temaları, duyarlı düzen
server.js           İsteğe bağlı Node.js arka ucu
assets/             Takım logosu
data/               Node sunucusunun yazdığı dosyalar (git dışı)
tools/              Veri üretme betikleri (zorluk kademeleri)
test/               Node yerleşik test çalıştırıcısı ile birim ve API testleri
docs/arastirma.md   Lingo kuralları ve örnek uygulamalar araştırma notları
docs/liderlik-kurulumu.md  Ortak liderlik tablosu kurulumu (Google E-Tablolar ya da kendi sunucunuz)
docs/tema-sozlugu-10.md    10. sınıf tema sözlüğü (öğrenci onayı bekleyen liste)
docs/entropi-analizi.md    Bilgi kuramı (entropi) analizi: yöntem ve bulgular
tools/entropi.js           Entropi analizinin ölçüm motoru
docs/on-test-son-test.html Araştırma için ön test ve son test
docs/veli-onam-formu.html  Veli bilgilendirme ve onam formu
```

## Kelime havuzu

İki ayrı liste vardır: **cevap havuzu** (`kelimeler.txt`, 6.915 kelime) oyunun seçtiği gizli kelimelerdir; **sözlük** (`sozluk/4.txt` … `sozluk/7.txt`, 105.673 kelime) oyuncunun yazabileceği kelimelerdir. Ayrıntılar ve kaynaklar: [docs/sozluk.md](docs/sozluk.md).

Oyun cevap havuzunu şu sırayla arar: Node sunucusu (`api/words`) → depodaki `kelimeler.txt` → gömülü `js/words.js`. Sözlük yalnızca oynanan uzunluk için arka planda yüklenir; dosya yoksa denetim kendiliğinden kapanır.

Kelime eklemenin en kolay yolu `kelimeler.txt` dosyasını GitHub'da düzenlemektir. Dosyadaki `#` ile başlayan satırlar açıklamadır; kelimeler istenen yere yazılabilir, oyun uzunluğa göre kendisi gruplar.

Araştırma notları ve kaynaklar için: [docs/arastirma.md](docs/arastirma.md)
