/*
 * itc-cap / ag8c.js  —  http-response (requires-body=1)
 * Enregistre statut + corps de réponse, et pose un marqueur de vie
 * visible dans la visionneuse (https://one.google.com/__cap__).
 */
(function () {
  var IDX = 'itc.cap.idx.v1';
  var ALIVE = 'itc.cap.res.alive';
  var MAX_ENTRIES = 200;
  var MAX_TOTAL = 6000000;
  var MAX_BODY = 2000000;
  var BASE = 'https://one.google.com/__cap__';

  function hasShadowReq(h) {
    if (!h) return false; var k;
    for (k in h) { if (k.toLowerCase() === 'x-itc-cap-shadow' && h[k]) return true; }
    return false;
  }

  /* marqueur AVANT tout filtre : si la visionneuse l'affiche, ce script tourne */
  try { $persistentStore.write(String(Date.now()), ALIVE); } catch (e) {}

  function hash(s) {
    var x = 5381, i;
    for (i = 0; i < s.length; i++) { x = ((x << 5) + x + s.charCodeAt(i)) | 0; }
    return (x >>> 0).toString(36) + '.' + s.length.toString(36);
  }
  function readIdx() {
    try { var a = JSON.parse($persistentStore.read(IDX) || '[]'); return Array.isArray(a) ? a : []; }
    catch (e) { return []; }
  }
  function saveIdx(a) { try { $persistentStore.write(JSON.stringify(a), IDX); } catch (e) {} }
  function del(k) {
    try { $persistentStore.write('', 'itc.cap.b.' + k); $persistentStore.write('', 'itc.cap.q.' + k); } catch (e) {}
  }

  var url = String(($request && $request.url) || '');
  if (url.indexOf(BASE) === 0) { $done({}); return; }
  if (hasShadowReq(($request && $request.headers) || {})) { $done({}); return; }
  if (!/^https:\/\/one\.google\.com\//.test(url)) { $done({}); return; }

  var raw = ($response && $response.body);
  var body = (raw === undefined || raw === null) ? '' : String(raw);
  var cut = false;
  if (body.length > MAX_BODY) { body = body.slice(0, MAX_BODY); cut = true; }

  try {
    var a = readIdx();
    var i, idx = -1;

    /* 1. entrée créée par ag8r pour cette URL, sans réponse encore */
    for (i = 0; i < a.length; i++) {
      if (a[i].u === url && !a[i].s) { idx = i; break; }
    }
    /* 2. à défaut, la dernière clé enregistrée pour cette URL */
    if (idx < 0) {
      var k0 = '';
      try { k0 = String($persistentStore.read('itc.cap.last.' + hash(url)) || ''); } catch (e) { k0 = ''; }
      for (i = 0; i < a.length; i++) { if (k0 && a[i].k === k0) { idx = i; break; } }
    }
    /* 3. sinon on crée une entrée « réponse seule » pour ne rien perdre */
    if (idx < 0) {
      a.unshift({ k: hash(url) + '-r' + Date.now().toString(36), t: Date.now(), m: '', u: url, s: 0, bl: 0, ct: '', rb: 0 });
      idx = 0;
    }

    var e = a[idx];
    if (body) {
      try { $persistentStore.write(body + (cut ? '\n...[RESPONSE BODY TRUNCATED]' : ''), 'itc.cap.b.' + e.k); } catch (x) {}
    }
    var hs = ($response && $response.headers) || {};
    e.s = ($response && $response.status) || 0;
    e.bl = body.length;
    e.ct = String(hs['content-type'] || hs['Content-Type'] || '');

    var tot = 0;
    for (i = 0; i < a.length; i++) { tot += (a[i].bl || 0) + (a[i].rb || 0); }
    while (a.length > MAX_ENTRIES || tot > MAX_TOTAL) {
      var gone = a.pop();
      if (!gone) break;
      tot -= (gone.bl || 0) + (gone.rb || 0);
      del(gone.k);
    }
    saveIdx(a);
  } catch (e) {}

  if (raw === undefined || raw === null) { $done({}); } else { $done({ body: String(raw) }); }
})();
