/* Lingo – kim oynuyor?
 *
 * Üç giriş yolu vardır:
 *
 *   misafir  Ad yazılır, hiçbir hesap gerekmez. Skor yalnızca o cihazda kalır.
 *   okul     Öğretmenin verdiği okul/sınıf kodu + öğrenci adı. Hesap gerekmez,
 *            skorlar ortak tabloya yazılır. Sınıfta en pratik yol budur.
 *   google   Okulun Google hesabıyla giriş (ayarlar.txt içinde "google istemci
 *            kimliği" doluysa görünür). Ad ve e-posta hesaptan gelir.
 *
 * Güvenlik notu: Google girişinde kimlik belgesi (JWT) burada yalnızca ADI
 * OKUMAK için açılır, doğrulanmaz — tarayıcıda doğrulama zaten anlam taşımaz.
 * Skorun gerçekten o kişiye ait olduğundan emin olmak gerekiyorsa belgeyi
 * sunucu tarafında doğrulamak gerekir; docs/liderlik-kurulumu.md içindeki
 * Apps Script örneği bunu Google'a sorarak yapar.
 */
(function (root) {
  'use strict';

  var KEY = 'lingo.identity';
  var GIS_SRC = 'https://accounts.google.com/gsi/client';

  var current = null;
  var gisLoading = null;

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return null;
      var obj = JSON.parse(raw);
      return obj && obj.name ? obj : null;
    } catch (e) {
      return null;
    }
  }

  function store(identity) {
    current = identity;
    try {
      if (identity) localStorage.setItem(KEY, JSON.stringify(identity));
      else localStorage.removeItem(KEY);
    } catch (e) { /* özel pencere: oturum yalnızca bu sekmede yaşar */ }
    return identity;
  }

  function cleanName(name, fallback) {
    var s = String(name == null ? '' : name).replace(/\s+/g, ' ').trim();
    if (s.length > 28) s = s.slice(0, 28).trim();
    return s || fallback || '';
  }

  /** Aynı öğrencinin iki ölçümünü eşleştirmek için kararlı, kısa bir kimlik. */
  function makeId(seed) {
    var h = 2166136261;
    var s = String(seed);
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = (h * 16777619) >>> 0;
    }
    return h.toString(36);
  }

  function initials(name) {
    var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    var first = parts[0].charAt(0);
    var last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : '';
    return (first + last).toLocaleUpperCase('tr-TR');
  }

  /** JWT'nin orta bölümünü okur. İmza DOĞRULANMAZ (yukarıdaki nota bakın). */
  function readJwtPayload(token) {
    try {
      var part = String(token).split('.')[1];
      if (!part) return null;
      var b64 = part.replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      var bytes = atob(b64);
      var percent = Array.prototype.map.call(bytes, function (c) {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
      }).join('');
      return JSON.parse(decodeURIComponent(percent));
    } catch (e) {
      return null;
    }
  }

  function loadGis() {
    if (gisLoading) return gisLoading;
    gisLoading = new Promise(function (resolve, reject) {
      if (root.google && root.google.accounts && root.google.accounts.id) { resolve(); return; }
      var tag = document.createElement('script');
      tag.src = GIS_SRC;
      tag.async = true;
      tag.onload = function () { resolve(); };
      tag.onerror = function () { reject(new Error('Google giriş betiği yüklenemedi')); };
      document.head.appendChild(tag);
    });
    return gisLoading;
  }

  var api = {
    /** Giriş yapmış kullanıcı ya da null. */
    current: function () {
      if (current === null) current = load();
      return current;
    },

    isSignedIn: function () { return !!api.current(); },

    /** Tabloda görünecek ad. */
    displayName: function () {
      var me = api.current();
      return me ? me.name : '';
    },

    initials: initials,

    signInGuest: function (name) {
      var clean = cleanName(name, 'Misafir');
      return store({
        kind: 'guest',
        name: clean,
        id: makeId('guest:' + clean + ':' + Date.now()),
        shared: false      // skorlar ortak tabloya gönderilmez
      });
    },

    /**
     * Okul/sınıf kodu ile giriş. expectedCode doluysa kod ona uymak zorundadır.
     * Dönen değer kimlik nesnesi ya da { error: '...' }.
     */
    signInSchool: function (code, name, number, expectedCode, schoolName) {
      var clean = cleanName(name);
      if (!clean) return { error: 'Adını yaz.' };
      var given = String(code == null ? '' : code).trim();
      if (!given) return { error: 'Öğretmeninin verdiği kodu yaz.' };
      var want = String(expectedCode == null ? '' : expectedCode).trim();
      if (want && given.toLocaleLowerCase('tr-TR') !== want.toLocaleLowerCase('tr-TR')) {
        return { error: 'Kod doğru değil. Öğretmenine sor.' };
      }
      var no = String(number == null ? '' : number).replace(/\s+/g, '');
      return store({
        kind: 'school',
        name: clean,
        number: no,
        code: given,
        school: String(schoolName || '').trim(),
        id: makeId('school:' + given + ':' + clean + ':' + no),
        shared: true
      });
    },

    /** ayarlar.txt içinde istemci kimliği varsa Google ile giriş. */
    googleAvailable: function (clientId) { return !!String(clientId || '').trim(); },

    signInGoogle: function (clientId) {
      var id = String(clientId || '').trim();
      if (!id) return Promise.reject(new Error('Google istemci kimliği ayarlanmamış.'));
      return loadGis().then(function () {
        return new Promise(function (resolve, reject) {
          var settled = false;
          root.google.accounts.id.initialize({
            client_id: id,
            callback: function (res) {
              settled = true;
              var claims = res && res.credential ? readJwtPayload(res.credential) : null;
              if (!claims || !claims.sub) { reject(new Error('Google yanıtı okunamadı.')); return; }
              resolve(store({
                kind: 'google',
                name: cleanName(claims.name || claims.email, 'Öğrenci'),
                email: claims.email || '',
                domain: claims.hd || '',
                id: makeId('google:' + claims.sub),
                token: res.credential,   // sunucu doğrulaması için saklanır
                shared: true
              }));
            }
          });
          root.google.accounts.id.prompt(function (notification) {
            if (settled) return;
            if (notification && notification.isNotDisplayed && notification.isNotDisplayed()) {
              reject(new Error('Google giriş penceresi açılamadı. Bu adres istemci kimliğine ekli mi?'));
            } else if (notification && notification.isSkippedMoment && notification.isSkippedMoment()) {
              reject(new Error('Giriş yarıda kaldı.'));
            }
          });
        });
      });
    },

    signOut: function () { return store(null); }
  };

  root.LingoIdentity = api;
})(typeof window !== 'undefined' ? window : this);
