#!/usr/bin/env python3
"""kelimeler.txt içindeki cevap havuzunu zorluk kademelerine ayırır.

Ölçüt: kelimenin Türkçe konuşma dilinde ne sıklıkta geçtiği. Kaynak olarak
OpenSubtitles tabanlı FrequencyWords listesi kullanılır (224 milyon kelime):
    https://github.com/hermitdave/FrequencyWords
    content/2018/tr/tr_full.txt

Yalnızca kelimenin TAM biçiminin sıklığı sayılır. Ekli biçimleri de saymayı
denedik; agglutinatif Türkçede bu, kısa kelimeleri alakasız uzun kelimelerin
öneki oldukları için şişiriyor ("bili" <- "biliyorum, bilir, bilim") ve seyrek
kelimeleri yanlışlıkla "kolay" gösteriyordu.

Her harf bandı (4, 5, 6, 7) kendi içinde 5 eşit kademeye bölünür; böylece
"5 harfli kolay" ile "7 harfli kolay" aynı anlama gelir.

Kullanım:  python3 tools/zorluk-uret.py <tr_full.txt yolu>
Çıktı:     sozluk/zorluk.txt
"""
import collections
import io
import re
import sys

TIERS = 5
LENGTHS = (4, 5, 6, 7)


def read_pool(path="kelimeler.txt", themes="sozluk/temalar.txt"):
    """Cevap havuzu + tema havuzu. Tema kelimeleri de kademelendirilir ki
    tema modunda da oyun kolaydan zora ilerlesin."""
    seen = set()
    pool = collections.defaultdict(list)

    def add(word):
        if word and word not in seen and LENGTHS[0] <= len(word) <= LENGTHS[-1]:
            seen.add(word)
            pool[len(word)].append(word)

    for line in io.open(path, encoding="utf-8"):
        for word in re.sub(r"#.*", "", line).split():
            add(word)
    try:
        for line in io.open(themes, encoding="utf-8"):
            if line.lstrip().startswith("#"):
                continue
            add(line.strip())
    except OSError:
        pass          # tema dosyası yoksa yalnızca cevap havuzu kademelenir
    return pool


def read_frequencies(path, words):
    counts = collections.Counter()
    for line in io.open(path, encoding="utf-8", errors="ignore"):
        parts = line.split()
        if len(parts) == 2 and parts[0] in words:
            counts[parts[0]] += int(parts[1])
    return counts


def main():
    if len(sys.argv) != 2:
        sys.exit("kullanım: python3 tools/zorluk-uret.py <tr_full.txt>")
    pool = read_pool()
    words = {w for ws in pool.values() for w in ws}
    counts = read_frequencies(sys.argv[1], words)

    tiers = collections.defaultdict(list)
    for length in LENGTHS:
        ranked = sorted(pool[length], key=lambda w: (-counts[w], w))
        n = len(ranked)
        for i, word in enumerate(ranked):
            tiers[min(TIERS, i * TIERS // n + 1)].append(word)

    out = io.open("sozluk/zorluk.txt", "w", encoding="utf-8")
    out.write("# Lingo kelime zorluk kademeleri. 1 = en kolay, 5 = en zor.\n")
    out.write("# Oyun seviye ilerledikçe kademeyi yükseltir.\n")
    out.write("# Bu dosya tools/zorluk-uret.py ile üretilir; ölçüt kelimenin\n")
    out.write("# Türkçe konuşma dilindeki sıklığıdır (OpenSubtitles, 224M kelime).\n")
    out.write("# Burada yer almayan kelimeler oyunda 3. kademe sayılır.\n")
    for tier in range(1, TIERS + 1):
        out.write("\n## kademe %d\n" % tier)
        for word in sorted(tiers[tier]):
            out.write(word + "\n")
    out.close()
    print("sozluk/zorluk.txt yazıldı:",
          {t: len(tiers[t]) for t in sorted(tiers)})


if __name__ == "__main__":
    main()
