/*
 * itc-cap / ag8r.js  —  http-request capture (one.google.com)
 * Stores metadata + request body locally in $persistentStore.
 * Viewer: https://one.google.com/__cap__
 */
(function () {
  var IDX = 'itc.cap.idx.v1';
  var MAX_ENTRIES = 150;
  var MAX_TOTAL = 4500000;
  var MAX_BODY = 1600000;

  function hash(s) { var x = 5381, i; for (i = 0; i < s.length; i++) { x = ((x << 5) + x + s.charCodeAt(i)) | 0; } return (x >>> 0).toString(36) + '.' + s.length.toString(36); }
  function readIdx() { try { var a = JSON.parse($persistentStore.read(IDX) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function saveIdx(a) { try { $persistentStore.write(JSON.stringify(a), IDX); } catch (e) {} }
  function del(k) { try { $persistentStore.write('', 'itc.cap.b.' + k); $persistentStore.write('', 'itc.cap.q.' + k); } catch (e) {} }

  var url = String(($request && $request.url) || '');
  if (!/^https:\/\/one\.google\.com\//.test(url) || url.indexOf('https://one.google.com/__cap__') === 0) { $done({}); return; }

  try {
    var k = hash(url) + '-' + Date.now().toString(36);
    var body = '';
    try { body = String(($request && $request.body) || ''); } catch (e) { body = ''; }
    if (body.length > MAX_BODY) body = body.slice(0, MAX_BODY) + '\n...[REQUEST BODY TRUNCATED]';
    if (body) { $persistentStore.write(body, 'itc.cap.q.' + k); }
    try { $persistentStore.write(k, 'itc.cap.last.' + hash(url)); } catch (e) {}

    var a = readIdx();
    a.unshift({ k: k, t: Date.now(), m: String(($request && $request.method) || ''), u: url, s: 0, bl: 0, ct: '', rb: body.length });
    var total = 0, i;
    for (i = 0; i < a.length; i++) { total += (a[i].bl || 0) + (a[i].rb || 0); }
    while (a.length > MAX_ENTRIES || total > MAX_TOTAL) { var gone = a.pop(); if (!gone) break; total -= (gone.bl || 0) + (gone.rb || 0); del(gone.k); }
    saveIdx(a);
  } catch (e) {}

  $done({});
})();
