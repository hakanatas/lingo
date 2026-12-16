#!/usr/bin/env python3
"""Kelime kökenine göre komşuluk yoğunluğu çözümlemesi.

Soru: Türkçe kökenli kelimeler, alıntı kelimelere göre ses uzayında daha mı
yoğun bir komşuluk içindedir?

"Komşu": kelimenin bir harfi değiştirildiğinde elde edilen ve sözlükte
gerçekten bulunan başka kelime. Örneğin "kara" kelimesinin komşuları
arasında kaba, kasa, kaya, para, kura vardır.

Köken verisi: EtimoTürk açık veri (Mutluer, 2026), CC BY-SA 4.0.
  https://github.com/vmutluer/etimoturk-data
Bu veri Wiktionary (Kaikki.org) dökümünden türetilmiştir; TDK'nın ya da
Nişanyan Sözlük'ün resmî dökümü DEĞİLDİR. Etiketler örneklemle TDK'ya karşı
elle doğrulanmalıdır (bkz. docs/2204a-rapor-taslagi.html, Ek 4).

Kullanım:
    git clone --depth 1 https://github.com/vmutluer/etimoturk-data
    python3 tools/koken-analiz.py etimoturk-data/data/etymoturk.json
"""
import collections
import io
import json
import sys

ALFABE = 'abcçdefgğhıijklmnoöprsştuüvyz'
UZUNLUKLAR = (4, 5, 6, 7)
DILLER = ['Öz Türkçe', 'Farsça', 'Arapça', 'Fransızca']
EN_AZ = 8          # bu sayıdan az kelimesi olan grup raporlanmaz


def sozluk():
    out = {}
    for n in UZUNLUKLAR:
        with io.open('sozluk/%d.txt' % n, encoding='utf-8') as f:
            out[n] = {s.strip() for s in f if s.strip()}
    return out


def kokenler(yol):
    with io.open(yol, encoding='utf-8') as f:
        veri = json.load(f)
    out = {}
    for w in veri['words']:
        lemma = (w.get('normalized_lemma') or w.get('lemma') or '').strip().lower()
        dil = w.get('origin_language_name')
        if lemma and dil:
            out.setdefault(lemma, dil)
    return out


def komsu_sayisi(kelime, kume):
    n = 0
    for i in range(len(kelime)):
        for c in ALFABE:
            if c != kelime[i] and kelime[:i] + c + kelime[i + 1:] in kume:
                n += 1
    return n


def ortalama(kelimeler, kume):
    return sum(komsu_sayisi(w, kume) for w in kelimeler) / len(kelimeler)


def main():
    if len(sys.argv) != 2:
        sys.exit('kullanım: python3 tools/koken-analiz.py <etymoturk.json>')
    D = sozluk()
    koken = kokenler(sys.argv[1])
    hepsi = set().union(*D.values())
    kesisim = {w for w in hepsi if w in koken}
    print('sözlük: %d kelime | köken verisi: %d madde | kesişim: %d (%%%.1f)'
          % (len(hepsi), len(koken), len(kesisim), 100 * len(kesisim) / len(hepsi)))

    print('\n=== TÜRKÇE KÖKENLİ / ALINTI ===')
    print('%-8s %12s %10s %12s %10s %8s' % ('uzunluk', 'Türkçe (n)', 'komşu', 'alıntı (n)', 'komşu', 'oran'))
    for n in UZUNLUKLAR:
        kume = D[n]
        tr = [w for w in kume if koken.get(w) == 'Öz Türkçe']
        al = [w for w in kume if w in koken and koken[w] != 'Öz Türkçe']
        if len(tr) < EN_AZ or len(al) < EN_AZ:
            continue
        a, b = ortalama(tr, kume), ortalama(al, kume)
        print('%-8s %12d %10.2f %12d %10.2f %8.2f' % (str(n) + ' harf', len(tr), a, len(al), b, a / b))

    print('\n=== KÖKEN DİLİNE GÖRE ===')
    print('%-8s' % 'uzunluk' + ''.join('%14s' % d for d in DILLER))
    for n in UZUNLUKLAR:
        kume = D[n]
        hucre = []
        for d in DILLER:
            ws = [w for w in kume if koken.get(w) == d]
            hucre.append('%8.2f (%d)' % (ortalama(ws, kume), len(ws)) if len(ws) >= EN_AZ else '—')
        print('%-8s' % (str(n) + ' harf') + ''.join('%14s' % h for h in hucre))

    print('\n=== KESİŞİMDEKİ KÖKEN DAĞILIMI ===')
    for dil, adet in collections.Counter(koken[w] for w in kesisim).most_common(10):
        print('   %-22s %5d' % (dil, adet))


if __name__ == '__main__':
    main()
