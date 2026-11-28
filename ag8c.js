/*
 * itc-cap / ag8c.js  —  http-response capture (one.google.com) + local viewer
 * Viewer: https://one.google.com/__cap__
 *   /__cap__/json         index
 *   /__cap__/b/<key>      response body
 *   /__cap__/q/<key>      request body
 *   /__cap__/clear        wipe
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
  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  function render(a) {
    var rows = '', total = 0, i;
    for (i = 0; i < a.length; i++) {
      var e = a[i], t = new Date(e.t);
      var hh = ('0' + t.getHours()).slice(-2) + ':' + ('0' + t.getMinutes()).slice(-2) + ':' + ('0' + t.getSeconds()).slice(-2);
      var p = String(e.u || '').replace('https://one.google.com', '') || '/';
      total += (e.bl || 0) + (e.rb || 0);
      rows += '<tr><td class=t>' + hh + '</td><td>' + esc(e.m) + '</td><td class=s>' + esc(String(e.s || '')) + '</td>'
        + '<td class=u>' + esc(p.length > 150 ? p.slice(0, 150) + '…' : p) + '</td>'
        + '<td class=n>' + (e.bl || 0) + '</td>'
        + '<td class=a><a href="/__cap__/b/' + encodeURIComponent(e.k) + '">res</a>'
        + (e.rb ? ' <a href="/__cap__/q/' + encodeURIComponent(e.k) + '">req</a>' : '') + '</td></tr>';
    }
    var head = '<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">'
      + '<title>itc-cap · ' + a.length + '</title><style>'
      + 'body{background:#111;color:#ddd;font:12px/1.4 -apple-system,Menlo,monospace;margin:0;padding:10px}'
      + 'h1{font-size:15px;margin:0 0 6px}p.m{color:#888;margin:0 0 10px;font-size:11px}'
      + 'table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:3px 4px;border-bottom:1px solid #222;vertical-align:top}'
      + 'th{color:#777;font-weight:400;position:sticky;top:0;background:#111}'
      + 'td.t{color:#7ab}td.s{color:#8b8}td.n{color:#a86;text-align:right}td.a{white-space:nowrap}'
      + 'a{color:#6af;text-decoration:none}td.u{word-break:break-all;color:#bbb}'
      + '.bar{margin:0 0 10px}.bar a{display:inline-block;margin-right:12px;padding:4px 8px;background:#1d1d1d;border-radius:5px}'
      + '</style>'
      + '<h1>itc-cap — one.google.com</h1>'
      + '<p class=m>' + a.length + ' entrées · ' + total + ' octets stockés · plafond ' + MAX_TOTAL + '</p>'
      + '<div class=bar><a href="/__cap__/json">index JSON</a><a href="/__cap__/clear">vider</a><a href="/__cap__">rafraîchir</a></div>';
    return head + '<table><thead><tr><th>heure</th><th>m</th><th>st</th><th>chemin</th><th>taille</th><th></th></tr></thead><tbody>' + rows + '</tbody></table>';
  }

  var url = String(($request && $request.url) || '');

  if (url.indexOf('https://one.google.com/__cap__') === 0) {
    var a = readIdx();
    var path = url.slice('https://one.google.com/__cap__'.length).split('?')[0].split('#')[0];
    var H = { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' };
    if (path === '' || path === '/') {
      $done({ status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }, body: render(a) });
      return;
    }
    if (path === '/json') {
      $done({ status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, body: JSON.stringify(a, null, 2) });
      return;
    }
    if (path === '/clear') {
      for (var j = 0; j < a.length; j++) del(a[j].k);
      saveIdx([]);
      $done({ status: 200, headers: H, body: 'cleared' });
      return;
    }
    var m = path.match(/^\/(b|q)\/(.+)$/);
    if (m) {
      var v = '';
      try { v = String($persistentStore.read((m[1] === 'b' ? 'itc.cap.b.' : 'itc.cap.q.') + decodeURIComponent(m[2])) || ''); } catch (e) { v = ''; }
      $done({ status: 200, headers: H, body: v });
      return;
    }
    $done({ status: 404, headers: H, body: 'not found' });
    return;
  }

  if (!/^https:\/\/one\.google\.com\//.test(url)) { $done({}); return; }

  var raw = ($response && $response.body);
  var b = (raw === undefined || raw === null) ? '' : String(raw);
  var cut = false;
  if (b.length > MAX_BODY) { b = b.slice(0, MAX_BODY); cut = true; }

  try {
    var k = '';
    try { k = String($persistentStore.read('itc.cap.last.' + hash(url)) || ''); } catch (e) { k = ''; }
    if (k) {
      try { $persistentStore.write(b + (cut ? '\n...[RESPONSE BODY TRUNCATED]' : ''), 'itc.cap.b.' + k); } catch (e) {}
      var idx = readIdx();
      for (var i = 0; i < idx.length; i++) {
        if (idx[i].k === k) {
          var hs = ($response && $response.headers) || {};
          idx[i].s = ($response && $response.status) || 0;
          idx[i].bl = b.length;
          idx[i].ct = String(hs['content-type'] || hs['Content-Type'] || '');
          break;
        }
      }
      saveIdx(idx);
    }
  } catch (e) {}

  if (raw === undefined || raw === null) { $done({}); } else { $done({ body: String(raw) }); }
})();
