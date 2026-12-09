
(function () {
  var dlg = document.getElementById('lb'); if (!dlg) return;
  var stage = document.getElementById('lbs'), title = document.getElementById('lbt');
  var items = [].slice.call(document.querySelectorAll('[data-lb]')).filter(function (n, i, a) { return n.getAttribute('data-src') && (n.classList.contains('gbtn') || n.getAttribute('data-lb') === 'video') && a.findIndex(function (m) { return m.getAttribute('data-src') === n.getAttribute('data-src'); }) === i; });
  var cur = 0;
  function show(i) {
    cur = (i + items.length) % items.length; var n = items[cur], src = n.getAttribute('data-src'), kind = n.getAttribute('data-lb');
    title.textContent = n.getAttribute('data-title') || '';
    var d = document.getElementById('lbd'), full = n.getAttribute('data-full');
    if (d) { d.hidden = !full; if (full) { d.href = full; d.setAttribute('download', decodeURIComponent(full.split('/').pop())); } }
    stage.innerHTML = '';
    var el;
    if (kind === 'video') { el = document.createElement('video'); el.controls = true; el.autoplay = true; el.playsInline = true; el.src = src; }
    else { el = document.createElement('img'); el.src = src; el.alt = n.getAttribute('data-title') || ''; }
    stage.appendChild(el);
  }
  function open(n) { var i = items.findIndex(function (m) { return m.getAttribute('data-src') === n.getAttribute('data-src'); }); show(i < 0 ? 0 : i); if (!dlg.open) dlg.showModal(); }
  function close() { var v = stage.querySelector('video'); if (v) v.pause(); stage.innerHTML = ''; if (dlg.open) dlg.close(); }
  document.addEventListener('click', function (e) {
    var n = e.target.closest('[data-lb]'); if (n) { e.preventDefault(); open(n); }
    if (e.target.id === 'lbx') close(); if (e.target.id === 'lbn') show(cur + 1); if (e.target.id === 'lbp') show(cur - 1);
    if (e.target === dlg) close();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && document.activeElement && document.activeElement.matches('.thwrap[data-lb]')) open(document.activeElement);
    if (!dlg.open) return; if (e.key === 'ArrowRight') show(cur + 1); if (e.key === 'ArrowLeft') show(cur - 1);
  });
  dlg.addEventListener('close', function () { stage.innerHTML = ''; });
  var chips = document.querySelectorAll('.fchip');
  [].forEach.call(chips, function (c) { c.addEventListener('click', function () {
    [].forEach.call(chips, function (x) { x.classList.toggle('on', x === c); });
    var f = c.getAttribute('data-f');
    [].forEach.call(document.querySelectorAll('.gi'), function (g) { g.classList.toggle('hide', f !== 'all' && g.getAttribute('data-g') !== f); });
  }); });
})();
