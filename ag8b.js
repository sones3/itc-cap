/*
 * itc-cap / ag8b.js  —  http-request body (requires-body=1)
 * Stocke le corps de la requête sur l'entrée créée par ag8r.js.
 */
(function () {
  var IDX = 'itc.cap.idx.v1';
  var MAX_BODY = 2000000;
  var BASE = 'https://one.google.com/__cap__';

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

  var url = String(($request && $request.url) || '');
  if (url.indexOf(BASE) === 0) { $done({}); return; }
  if (!/^https:\/\/(one\.google\.com|buy\.itunes\.apple\.com)\//.test(url)) { $done({}); return; }

  try {
    var k = '';
    try { k = String($persistentStore.read('itc.cap.last.' + hash(url)) || ''); } catch (e) { k = ''; }
    var body = String(($request && $request.body) || '');
    if (k && body) {
      if (body.length > MAX_BODY) body = body.slice(0, MAX_BODY) + '\n...[REQUEST BODY TRUNCATED]';
      $persistentStore.write(body, 'itc.cap.q.' + k);
      var a = readIdx();
      for (var i = 0; i < a.length; i++) { if (a[i].k === k) { a[i].rb = body.length; break; } }
      saveIdx(a);
    }
  } catch (e) {}

  $done({});
})();
