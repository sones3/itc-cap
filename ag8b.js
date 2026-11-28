/*
 * itc-cap / ag8b.js  —  http-request body capture (one.google.com)
 * Runs with requires-body=1, so $request.body is available here.
 */
(function () {
  var IDX = 'itc.cap.idx.v1';
  var MAX_BODY = 1600000;

  function hash(s) { var x = 5381, i; for (i = 0; i < s.length; i++) { x = ((x << 5) + x + s.charCodeAt(i)) | 0; } return (x >>> 0).toString(36) + '.' + s.length.toString(36); }
  function readIdx() { try { var a = JSON.parse($persistentStore.read(IDX) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function saveIdx(a) { try { $persistentStore.write(JSON.stringify(a), IDX); } catch (e) {} }

  var url = String(($request && $request.url) || '');
  if (!/^https:\/\/one\.google\.com\//.test(url) || url.indexOf('https://one.google.com/__cap__') === 0) { $done({}); return; }

  try {
    var k = String($persistentStore.read('itc.cap.last.' + hash(url)) || '');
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
