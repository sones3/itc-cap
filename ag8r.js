/*
 * itc-cap / ag8r.js  —  http-request : capture + visionneuse locale
 * Visionneuse : https://one.google.com/__cap__
 *
 * La page est servie DIRECTEMENT par ce script ($done({response})),
 * sans aucun appel réseau et sans dépendre du script de réponse.
 */
(function () {
  var IDX = 'itc.cap.idx.v1';
  var ALIVE = 'itc.cap.res.alive';
  var MAX_ENTRIES = 200;
  var MAX_TOTAL = 6000000;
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
  function del(k) {
    try { $persistentStore.write('', 'itc.cap.b.' + k); $persistentStore.write('', 'itc.cap.q.' + k); } catch (e) {}
  }
  function rd(k) { try { return String($persistentStore.read(k) || ''); } catch (e) { return ''; } }
  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function hhmmss(t) {
    var d = new Date(t);
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2);
  }

  var CSS = 'body{background:#0d0d0f;color:#d8d8d8;font:12px/1.45 -apple-system,Menlo,monospace;margin:0;padding:12px}'
    + 'h1{font-size:15px;margin:0 0 4px;color:#eee}p.m{color:#888;margin:0 0 4px;font-size:11px}'
    + '.ok{color:#6c6}.bad{color:#e55}.warn{color:#eb6}'
    + 'table{border-collapse:collapse;width:100%;margin-top:10px}'
    + 'th,td{text-align:left;padding:4px 5px;border-bottom:1px solid #1e1e22;vertical-align:top}'
    + 'th{color:#777;font-weight:400;font-size:11px}td.t{color:#7ab;white-space:nowrap}'
    + 'td.s{white-space:nowrap}td.n{color:#a86;text-align:right}td.a{white-space:nowrap}'
    + 'a{color:#6af;text-decoration:none}td.u{word-break:break-all;color:#c0c0c0}'
    + '.bar{margin:10px 0 0}.bar a{display:inline-block;margin-right:10px;padding:5px 9px;background:#1b1b20;border-radius:6px}'
    + 'pre{white-space:pre-wrap;word-break:break-all;margin:0;color:#cfcfcf}';

  function page(title, inner) {
    return '<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">'
      + '<title>' + esc(title) + '</title><style>' + CSS + '</style>' + inner;
  }

  function render(a) {
    var rows = '', total = 0, i;
    for (i = 0; i < a.length; i++) {
      var e = a[i];
      var p = String(e.u || '').replace('https://one.google.com', '') || '/';
      total += (e.bl || 0) + (e.rb || 0);
      var st = e.s ? String(e.s) : '<span class=warn>—</span>';
      rows += '<tr><td class=t>' + hhmmss(e.t) + '</td><td>' + esc(e.m) + '</td>'
        + '<td class=s>' + st + '</td>'
        + '<td class=u>' + esc(p.length > 160 ? p.slice(0, 160) + '…' : p) + '</td>'
        + '<td class=n>' + (e.bl || 0) + '</td>'
        + '<td class=a><a href="' + BASE + '/b/' + encodeURIComponent(e.k) + '">res</a>'
        + (e.rb ? ' <a href="' + BASE + '/q/' + encodeURIComponent(e.k) + '">req</a>' : '')
        + '</td></tr>';
    }

    var alive = rd(ALIVE);
    var aliveTxt;
    if (alive) {
      aliveTxt = '<span class=ok>actif</span> — dernier passage ' + hhmmss(parseInt(alive, 10) || 0);
    } else {
      aliveTxt = '<span class=bad>JAMAIS EXÉCUTÉ</span> — le script de réponse (cap-res) ne tourne pas';
    }

    var inner = '<h1>itc-cap · one.google.com</h1>'
      + '<p class=m>' + a.length + ' entrée(s) · ' + total + ' octets stockés · plafond ' + MAX_TOTAL + '</p>'
      + '<p class=m>script réponse : ' + aliveTxt + '</p>'
      + '<div class=bar><a href="' + BASE + '/json">index JSON</a><a href="' + BASE + '/clear">vider</a><a href="' + BASE + '">rafraîchir</a></div>'
      + '<table><thead><tr><th>heure</th><th>m</th><th>st</th><th>chemin</th><th>taille</th><th></th></tr></thead>'
      + '<tbody>' + (rows || '<tr><td colspan=6 style="color:#777">aucune entrée — recharge une page Google One</td></tr>') + '</tbody></table>';

    return page('itc-cap · ' + a.length, inner);
  }


  /* ---------- shadow-fetch : capture de réponse SANS cap-res ---------- */
  var SHADOW_HDR = 'x-itc-cap-shadow';
  var SKIP_REQ_HDR = ['content-length','content-encoding','accept-encoding','transfer-encoding',
                      'host','if-modified-since','if-none-match','range','connection','keep-alive',
                      'proxy-connection','upgrade','te','trailer','via','x-itc-cap-shadow'];

  function hasShadow(h) {
    if (!h) return false;
    var k;
    for (k in h) { if (k.toLowerCase() === SHADOW_HDR && h[k]) return true; }
    return false;
  }

  function shadowable(u) {
    if (u.indexOf(BASE) === 0) return false;
    var m = u.match(/^https:\/\/one\.google\.com(\/[^?#]*)?/);
    if (!m) return false;
    var p = (m[1] || '/').toLowerCase();
    if (p.indexOf('batchexecute') >= 0) return false;
    if (/\.(css|js|png|jpe?g|svg|ico|gif|webp|woff2?|ttf|eot|mp4|webm|map)$/.test(p)) return false;
    if (p === '/' || p === '/about' || p === '/about/' || p === '/ai' || p === '/apps') return true;
    if (p.indexOf('/about/') === 0) return true;
    if (p.indexOf('/intl/') === 0 && p.indexOf('/about') >= 0) return true;
    return false;
  }

  function shadowHeaders(h) {
    var out = {}, k, lk;
    if (h) { for (k in h) { lk = k.toLowerCase(); if (SKIP_REQ_HDR.indexOf(lk) >= 0) continue; out[k] = h[k]; } }
    out[SHADOW_HDR] = '1';
    return out;
  }

  /* re-tire l'URL et range la reponse sous la cle k de l'entree deja creee */
  function shadowFetch(url, headers, k, done) {
    try {
      if (typeof $httpClient === 'undefined' || typeof $httpClient.get !== 'function') { done(); return; }
      $httpClient.get(
        { url: url, headers: shadowHeaders(headers), timeout: 10 },
        function (error, response, data) {
          try {
            if (!error) {
              var body = (data === undefined || data === null) ? '' : String(data);
              var MAX = 2000000, cut = false;
              if (body.length > MAX) { body = body.slice(0, MAX); cut = true; }
              var a = readIdx(), i, e = null;
              for (i = 0; i < a.length; i++) { if (a[i].k === k) { e = a[i]; break; } }
              if (e) {
                var hs = (response && response.headers) || {};
                e.s = (response && response.status) || 0;
                e.bl = body.length;
                e.ct = String(hs['content-type'] || hs['Content-Type'] || '');
                e.via = 'shadow';
                if (body) {
                  try { $persistentStore.write(body + (cut ? '\n...[RESPONSE BODY TRUNCATED]' : ''), 'itc.cap.b.' + k); } catch (x) {}
                }
                saveIdx(a);
              }
            }
          } catch (x) {}
          done();
        }
      );
    } catch (x) { done(); }
  }

  var url = String(($request && $request.url) || '');

  /* ---------- visionneuse ---------- */
  if (url.indexOf(BASE) === 0) {
    var a = readIdx();
    var path = url.slice(BASE.length).split('?')[0].split('#')[0];
    var TXT = { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' };
    var HTML = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' };

    if (path === '' || path === '/') {
      $done({ response: { status: 200, headers: HTML, body: render(a) } });
      return;
    }
    if (path === '/json') {
      $done({ response: { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, body: JSON.stringify(a, null, 2) } });
      return;
    }
    if (path === '/clear') {
      for (var j = 0; j < a.length; j++) del(a[j].k);
      saveIdx([]);
      try { $persistentStore.write('', ALIVE); } catch (e) {}
      $done({ response: { status: 200, headers: TXT, body: 'cleared' } });
      return;
    }
    var m = path.match(/^\/(b|q)\/(.+)$/);
    if (m) {
      var key = (m[1] === 'b' ? 'itc.cap.b.' : 'itc.cap.q.') + decodeURIComponent(m[2]);
      var v = rd(key);
      var head = '<h1>' + (m[1] === 'b' ? 'réponse' : 'requête') + ' · ' + v.length + ' octets</h1>'
        + '<div class=bar><a href="' + BASE + '">← retour</a></div><pre>' + esc(v) + '</pre>';
      $done({ response: { status: 200, headers: HTML, body: page('body', head) } });
      return;
    }
    $done({ response: { status: 404, headers: TXT, body: 'not found' } });
    return;
  }

  /* ---------- capture ---------- */
  if (hasShadow(($request && $request.headers) || {})) { $done({}); return; }
  if (url.indexOf('https://one.google.com/__cap__') === 0) { $done({}); return; }
  if (url.indexOf('https://') !== 0 && url.indexOf('http://') !== 0) { $done({}); return; }

  try {
    var k = hash(url) + '-' + Date.now().toString(36);
    try { $persistentStore.write(k, 'itc.cap.last.' + hash(url)); } catch (e) {}

    var idx = readIdx();
    idx.unshift({
      k: k, t: Date.now(),
      m: String(($request && $request.method) || ''),
      u: url, s: 0, bl: 0, ct: '', rb: 0
    });

    var tot = 0, i2;
    for (i2 = 0; i2 < idx.length; i2++) { tot += (idx[i2].bl || 0) + (idx[i2].rb || 0); }
    while (idx.length > MAX_ENTRIES || tot > MAX_TOTAL) {
      var gone = idx.pop();
      if (!gone) break;
      tot -= (gone.bl || 0) + (gone.rb || 0);
      del(gone.k);
    }
    saveIdx(idx);
  } catch (e) {}

  /* si possible, complete l'entree avec notre propre reponse, SANS cap-res */
  var mth = String(($request && $request.method) || 'GET').toUpperCase();
  if (mth === 'GET' && shadowable(url)) {
    var myKey = null;
    try {
      var ix = readIdx();
      myKey = (ix.length && ix[0].k) ? ix[0].k : null;
    } catch (e) { myKey = null; }
    if (myKey) {
      shadowFetch(url, ($request && $request.headers) || {}, myKey, function () { $done({}); });
      return;
    }
  }

  $done({});
})();
