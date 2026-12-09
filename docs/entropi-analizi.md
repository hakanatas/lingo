# Lingo'nun Bilgi Kuramı Analizi

*Araştırma iskeleti ve ilk bulgular · Aralık 2026 · FTC #24230 AG Robotik*

Bu belge, Lingo oyununun matematiksel yapısını bilgi kuramı (information
theory) araçlarıyla inceleyen hesaplamalı araştırmanın yöntemini ve ilk
ölçümlerini içerir. TÜBİTAK 2204-A başvurusunun *Yöntem* ve *Bulgular*
bölümlerinin taslağıdır.

Hesaplamanın tamamı `tools/entropi.js` dosyasındadır ve tek komutla yeniden
üretilir.

---

## 1. Araştırma sorusu

Lingo, Wordle'dan bir noktada kesin olarak ayrılır: **kelimenin ilk harfi
baştan verilir.** Oyuncu daha ilk tahminini yapmadan bir miktar bilgi almıştır
ve yazacağı tahmin de aynı harfle başlamak zorundadır.

Sorular:

1. İlk harfin verilmesi oyuncuya kaç **bit** bilgi kazandırır? Hangi harfler
   oyunu kolaylaştırır, hangileri zorlaştırır?
2. Her harf sınıfı için **en bilgilendirici açılış tahmini** hangisidir?
3. En iyi oynayan bir çözücü ortalama kaç tahminde bulur? **5 tahmin hakkı
   yeterli mi?**
4. Kelime uzunluğu arttıkça oyun zorlaşır mı? (TV formatı 7 harfli etabı
   "Süper Lingo" diye en zor basamak sayar.)

**Hipotez (H0):** Kelime uzunluğu arttıkça oyun zorlaşır; 7 harfli kelimeler
4 harflilerden daha çok tahmin gerektirir.

---

## 2. Yöntem

### 2.1 Geri bildirim kuralı

Analiz, oyunun kendi kuralını kullanır. `js/logic.js` içindeki
`evaluateGuess` iki geçişli çalışır: önce doğru yerdeki harfler işaretlenir,
sonra kalan harfler sayılarak "var ama yanlış yerde" kararı verilir. Tekrar
eden harfler bu sayede doğru işlenir.

Hız için `tools/entropi.js` aynı kuralın hızlı bir kopyasını taşır ve geri
bildirimi 3 tabanlı tek bir sayıya kodlar (0 = yok, 1 = yanlış yerde,
2 = doğru yerde). **İki uygulamanın aynı sonucu verdiği her çalıştırmada
sınanır:**

```
$ node tools/entropi.js --dogrula
Kural eşliği: 200.000 rastgele tahmin-hedef çiftinde
hızlı kopya ile js/logic.js aynı sonucu verdi.
```

Bu sınama `npm test` içine de bağlanmıştır. Böylece **ölçülen sistem ile
oynanan sistem birbirinden ayrılamaz**; analiz, oyunun gerçekten uyguladığı
kuralı ölçer.

### 2.2 Harf sınıfları

İlk harf verildiği için her *(uzunluk, ilk harf)* ikilisi aslında ayrı bir
oyundur. Cevap havuzu (`kelimeler.txt`, 6.915 kelime) bu ikililere bölünür.
Örneğin "5 harfli, K ile başlayan" sınıfında 274 kelime vardır.

### 2.3 Entropi

Cevapların başta eşit olasılıklı olduğu varsayılır. Bir sınıfın başlangıç
belirsizliği:

$$H_0 = \log_2 N$$

*N* o sınıftaki cevap sayısıdır. Bir tahminin beklenen bilgi kazancı, o
tahminin cevap kümesini böldüğü desen gruplarının entropisidir:

$$H(g) = -\sum_{d} p_d \log_2 p_d , \qquad p_d = \frac{|\{t \in S : \text{desen}(g,t) = d\}|}{|S|}$$

Tahminden sonra beklenen kalan belirsizlik $H_0 - H(g)$ olur.

### 2.4 En iyi açılış

Her sınıf için, o sınıfın kuralına uyan **tüm sözlük kelimeleri** (aynı
uzunluk, aynı ilk harf; `sozluk/<n>.txt` içinden) aday tahmin sayılır ve
$H(g)$ en büyük olan seçilir. Eşitlik hâlinde kendisi de cevap olabilecek
kelime tercih edilir.

### 2.5 Çözücü benzetimi

Açgözlü (greedy) çözücü her adımda, kalan adaylar arasından $H(g)$ en büyük
olanı tahmin eder, geri bildirimi alır ve adayları süzer.

Tahminler **kalan adaylarla sınırlıdır** ("zor mod"). İki gerekçesi var:
insanlar da Lingo'yu böyle oynar (anlamlı, olabilecek bir kelime yazarlar) ve
hesap, her adımda tüm sözlüğü denemeye göre kat kat ucuzdur. Bu, çözücüyü
*kanıtlanmış en iyi* yapmaz — bkz. §5 Sınırlılıklar.

Her sınıftaki her kelime tek tek hedef yapılır ve kaç tahminde bulunduğu
kaydedilir.

---

## 3. Bulgular

### 3.1 İlk harf ne kadar bilgi verir?

En kalabalık sınıflar en belirsiz olanlardır:

| İlk harf | Uzunluk | Aday | Başlangıç entropisi |
|---|---:|---:|---:|
| K | 5 | 274 | 8,10 bit |
| S | 5 | 209 | 7,71 bit |
| B | 5 | 163 | 7,35 bit |
| A | 4 | 136 | 7,09 bit |
| K | 4 | 99 | 6,63 bit |
| U | 5 | 23 | 4,52 bit |

Cevap havuzunun tamamı 6.915 kelimedir ($\log_2 6915 = 12{,}76$ bit). 5 harfli
K sınıfına düşmek belirsizliği 8,10 bite indirir: **ilk harf ve uzunluk
birlikte yaklaşık 4,7 bit bilgi verir.**

### 3.2 En iyi açılış tahminleri (5 harf)

| İlk harf | Aday | Tahmin seçeneği | Entropi | En iyi açılış | Kazanç | Kalan |
|---|---:|---:|---:|---|---:|---:|
| K | 274 | 1362 | 8,10 | KALIR | 4,25 | 3,85 |
| S | 209 | 1139 | 7,71 | SERAN | 4,31 | 3,40 |
| B | 163 | 907 | 7,35 | BALEN | 4,21 | 3,14 |
| T | 150 | 847 | 7,23 | TARİK | 4,35 | 2,88 |
| D | 147 | 790 | 7,20 | DENİM | 4,57 | 2,63 |
| A | 126 | 1293 | 6,98 | ARLAN | 4,31 | 2,67 |

**Dikkate değer bulgu:** En bilgilendirici açılışlar çoğunlukla oyuncunun
aklına ilk gelmeyecek kelimelerdir (KALIR, SERAN, BALEN, DENİM, ARLAN).
Bunların ortak özelliği Türkçede sık geçen harfleri (a, e, i, r, l, m, n)
farklı konumlarda bir arada taşımalarıdır. Burada **en iyi oynamak ile doğal
oynamak arasında bir gerilim** vardır; bu gerilim insan–çözücü
karşılaştırmasının asıl konusudur (§4.3).

### 3.3 Çözücü kaç tahminde buluyor?

| Uzunluk | Kelime | Ort. entropi | Ort. tahmin | 5 hakta çözülen |
|---|---:|---:|---:|---:|
| 4 harf | 982 | 5,88 bit | **3,28** | **%95,2** |
| 5 harf | 2.229 | 6,78 bit | 2,94 | %99,4 |
| 6 harf | 1.788 | 6,49 bit | 2,52 | %99,9 |
| 7 harf | 1.681 | 6,49 bit | **2,33** | **%100,0** |

### 3.4 Hipotez reddedildi: kısa kelimeler daha zor

Beklentinin tam tersi çıktı. 4 harfli kelimeler 7 harflilerden **daha çok**
tahmin gerektiriyor (3,28'e karşı 2,33) ve 5 hakta çözülemeyen tek grup
onlar (%4,8'i çözülemiyor). TV formatının "Süper Lingo" olarak en zora
koyduğu 7 harfli etap, bilgi kuramı açısından **en kolay** etaptır.

Sebep, tek harf farklı kelime ailelerinin dağılımıdır. Bir kelime ailesini
"bir harfi değiştirilince başka bir cevaba dönüşen kelimeler kümesi" diye
tanımlarsak:

| Uzunluk | 5+ üyeli aile sayısı | En kalabalık aile |
|---|---:|---|
| 4 harf | **50** | `KA·A` (11): KABA KAÇA KAFA KAKA KALA KAMA KANA KARA KASA KAYA KAZA |
| 7 harf | **1** | `A·LAMAK` (5): AĞLAMAK AKLAMAK ANLAMAK ATLAMAK AVLAMAK |

Böyle bir ailenin içine düşüldüğünde her tahmin aileden yalnızca **bir**
kelime eler; geri bildirim neredeyse hiç bilgi taşımaz. 4 harfli K sınıfında
5 hakta çözülemeyen 14 kelimenin hepsi bu durumdadır:

```
KAZA → 11 tahmin      KAMA →  7      KAPI → 6
KAYA → 10 tahmin      KAZI →  7      KART → 6
KASA →  9 tahmin      KOZA →  7      KASK → 6
KANA →  8 tahmin      KAKA →  6      KOVA → 6, KOYU → 6, KUZU → 6
```

Uzun kelimede her tahmin daha çok renkli kutu, yani daha çok bilgi getirir;
aday sayısı ise uzunlukla birlikte aynı hızda artmaz. İkisi birleşince uzun
kelime kolaylaşır.

### 3.5 En zor harf sınıfları

| Sınıf | Aday | Ort. tahmin | 5 hakta çözülen |
|---|---:|---:|---:|
| K · 4 harf | 99 | 3,94 | %85,9 |
| Y · 4 harf | 29 | 3,31 | %89,7 |
| E · 4 harf | 72 | 3,47 | %91,7 |
| A · 4 harf | 136 | 3,66 | %93,4 |
| K · 5 harf | 274 | 3,39 | %97,8 |

---

## 4. Yorum ve oyuna etkisi

### 4.1 Oyunun zorluk sıralaması gözden geçirilmeli → **uygulandı**

Oyun, Sınıf Turnuvası turlarını 4 → 5 → 6 → 7 diye ilerletiyordu, yani
kolaydan zora gittiği varsayılıyordu. Ölçüm bunun tersini söyledi.

Bu bulgu üzerine tur sırası **7 → 6 → 5 → 4** olarak değiştirildi. Eleme
maçları listenin son bandında oynandığı için kendiliğinden en kısa, yani
ölçüme göre en zor banda denk geliyor. Eskiden kaydedilmiş artan sıralı
turnuva ayarları da açılışta çevriliyor.

Bu, araştırmanın yazılıma doğrudan dönen ilk çıktısıdır. Sıradaki adım, yeni
sıranın sınıfta denenmesi ve turnuvanın gerçekten zorlaşıp zorlaşmadığının
takım puanlarından ölçülmesidir.

### 4.2 5 tahmin hakkı 4 harfli kelimeler için yetersiz

4 harfli kelimelerin %4,8'i en iyi oynasa bile 5 hakta çözülemiyor. Bu bir
kural hatası değil, oyunun yapısal sonucudur; ama ölçülebilir olması, ders
ortamında "şansa kalan" turların payını tartışmaya açar. Seçenekler: 4 harfli
turlarda hak sayısını artırmak, ya da `KA·A` gibi kalabalık ailelerin
üyelerini cevap havuzundan seyreltmek.

### 4.3 İnsan–çözücü karşılaştırması (araştırmanın asıl kısmı)

Oyun her tahmini ve kaçıncı denemede bulunduğunu kaydediyor. Buradan şu
karşılaştırma yapılabilir:

- Öğrencilerin ortalama tahmin sayısı ile çözücünün ortalaması
- Öğrencilerin açılış tahminlerinin bilgi kazancı ile en iyi açılışın kazancı
- Öğrenciler oynadıkça açılışlarının bilgi kazancı artıyor mu? (öğrenme)

Üçüncüsü en değerlisidir: **oyun oynamak, bilgi kuramı anlamında daha iyi
karar vermeyi öğretiyor mu?** Bu soru, eğitsel araştırmayla hesaplamalı
araştırmayı tek projede birleştirir.

---

## 5. Sınırlılıklar

Raporda açıkça yazılmalıdır:

1. **Çözücü kanıtlanmış en iyi değil.** Açgözlüdür ve tahminleri kalan
   adaylarla sınırlıdır. Sözlüğün tamamından tahmin seçen bir çözücü bazı
   durumlarda daha az tahminle bulabilir; özellikle kalabalık ailelerde,
   ailenin birkaç üyesini aynı anda eleyen "kurban" tahminler işe yarar.
   Bu, projenin doğal bir sonraki adımıdır.
2. **Eşit olasılık varsayımı.** Bütün cevaplar eşit olasılıklı sayıldı.
   Gerçekte oyuncu sık kelimeleri daha olası görür. `sozluk/zorluk.txt`
   içindeki sıklık verisiyle ağırlıklı bir önsel dağılım kurulabilir.
3. **Cevap havuzu bizim seçimimiz.** Ölçümler `kelimeler.txt` havuzuna
   bağlıdır; havuz değişirse sayılar değişir. Bu yüzden analiz, havuzun hangi
   sürümüyle yapıldığı belirtilerek raporlanmalıdır.
4. **İnsan verisi henüz yok.** §4.3'teki karşılaştırma için sınıf
   uygulamasının yapılmış olması gerekir.

---

## 6. Yeniden üretme

```bash
# Kuralların eşliğini sına (npm test içinde de çalışır)
node tools/entropi.js --dogrula

# Harf sınıflarının entropisi
node tools/entropi.js --ozet

# Belli bir uzunluk için en iyi açılışlar / çözücü
node tools/entropi.js --acilis 5
node tools/entropi.js --cozucu 5

# Hepsi + docs/entropi-sonuclar.json
node tools/entropi.js --tumu
```

Tam analiz bu depoda yaklaşık **1 dakika 17 saniye** sürmüştür
(Node.js 22, tek çekirdek). Ayrıntılı sayılar `docs/entropi-sonuclar.json`
dosyasındadır: 112 harf sınıfı, 92 sınıf için açılış ve çözücü ölçümü.

---

## 7. Yapılacaklar

| # | İş | Neden |
|---|---|---|
| 1 | Sözlüğün tamamından tahmin seçen çözücüyü yaz, açgözlü ile karşılaştır | §5.1 |
| 2 | Sıklık ağırlıklı önsel dağılımla entropiyi yeniden hesapla | §5.2 |
| 3 | ~~Turnuva tur sırasını 7 → 4 olarak değiştir~~ **yapıldı** — sınıfta dene, puanlardan doğrula | §4.1 |
| 4 | Oyun kayıtlarından öğrenci tahminlerinin bilgi kazancını hesapla | §4.3 |
| 5 | Grafikleri üret (entropi–uzunluk, tahmin dağılımı, aile büyüklüğü) | Rapor |
| 6 | Kalabalık ailelerin havuzdaki payını ölç, seyreltme etkisini benzet | §4.2 |
