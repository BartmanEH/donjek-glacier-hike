(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  // © first year, widening to "2014–<this year>".
  var first = 2014, now = new Date().getFullYear();
  if (now > first) $('year').textContent = first + '\u2013' + now;

  // Photo viewer. Without JavaScript the thumbnails are plain links to the full photos.
  var viewer = $('viewer'), big = $('big'), set = [], at = 0, startX = null;
  if (!viewer.showModal) return;
  function show(i) {
    at = (i + set.length) % set.length;
    var a = set[at];
    big.src = a.href;
    big.alt = a.dataset.title;
    $('capTitle').textContent = a.dataset.title;
    $('capText').textContent = a.dataset.text;
    $('count').textContent = set.length > 1 ? (at + 1) + ' of ' + set.length : '';
    $('prev').disabled = $('next').disabled = set.length < 2;
  }
  function wire(list, grouped) {
    list.forEach(function (a, i) {
      a.addEventListener('click', function (e) {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        set = grouped ? list : [a];
        show(grouped ? i : 0);
        viewer.showModal();
      });
    });
  }
  wire(Array.from(document.querySelectorAll('.shot')), true);
  wire(Array.from(document.querySelectorAll('.zoom')), false);
  // "See photo" links in the camp notes open that photo in the gallery viewer.
  document.querySelectorAll('.see').forEach(function (a) {
    var shot = document.querySelector('.shot[href="' + a.getAttribute('href') + '"]');
    if (shot) a.addEventListener('click', function (e) { e.preventDefault(); shot.click(); });
  });
  $('prev').addEventListener('click', function () { show(at - 1); });
  $('next').addEventListener('click', function () { show(at + 1); });
  $('close').addEventListener('click', function () { viewer.close(); });
  viewer.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') show(at - 1);
    if (e.key === 'ArrowRight') show(at + 1);
  });
  big.addEventListener('touchstart', function (e) { startX = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
  big.addEventListener('touchend', function (e) {
    if (startX === null) return;
    var dx = e.changedTouches[0].clientX - startX;
    startX = null;
    if (Math.abs(dx) > 50) show(at + (dx < 0 ? 1 : -1));
  });

  // Detailed route map (4800 x 5592): wheel, pinch, buttons or double-click to zoom, drag to move.
  var mv = $('mapview'), stage = $('stage'), img = $('mapimg'), W = 4800, H = 5592;
  var s = 1, x = 0, y = 0, fit = 1, MAX = 1.5, pts = new Map();
  function place() {
    var w = stage.clientWidth, h = stage.clientHeight;
    x = W * s <= w ? (w - W * s) / 2 : Math.min(0, Math.max(w - W * s, x));
    y = H * s <= h ? (h - H * s) / 2 : Math.min(0, Math.max(h - H * s, y));
    img.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')';
    $('zoomOut').disabled = s <= fit * 1.001;
    $('zoomIn').disabled = s >= MAX * 0.999;
  }
  function zoom(f, cx, cy) {
    var n = Math.min(MAX, Math.max(fit, s * f));
    x = cx - (cx - x) * n / s; y = cy - (cy - y) * n / s; s = n;
    place();
  }
  function middle(f) { zoom(f, stage.clientWidth / 2, stage.clientHeight / 2); }
  function refit() {
    var whole = s <= fit * 1.001;
    fit = Math.min(stage.clientWidth / W, stage.clientHeight / H);
    if (whole || s < fit) s = fit;
    place();
  }
  document.querySelector('.bigmap').addEventListener('click', function (e) {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    var r = this.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
    if (!img.getAttribute('src')) img.src = this.href;
    mv.showModal();
    s = fit = 0; pts.clear();
    refit();
    // Open at half size, centred on the spot that was clicked (the middle when opened from the keyboard).
    if (e.detail) { x = stage.clientWidth / 2 - fx * W * 0.5; y = stage.clientHeight / 2 - fy * H * 0.5; s = 0.5; place(); }
    else middle(0.5 / s);
  });
  window.addEventListener('resize', function () { if (mv.open) refit(); });
  stage.addEventListener('wheel', function (e) {
    e.preventDefault();
    var b = stage.getBoundingClientRect(), d = e.deltaY * (e.deltaMode ? 16 : 1);
    zoom(Math.exp(-Math.max(-120, Math.min(120, d)) * (e.ctrlKey ? 0.01 : 0.0025)), e.clientX - b.left, e.clientY - b.top);
  }, { passive: false });
  stage.addEventListener('pointerdown', function (e) {
    if (e.button) return;
    stage.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, [e.clientX, e.clientY]);
  });
  stage.addEventListener('pointermove', function (e) {
    var was = pts.get(e.pointerId);
    if (!was) return;
    var now = [e.clientX, e.clientY], other = null;
    pts.forEach(function (p, id) { if (id !== e.pointerId) other = p; });
    pts.set(e.pointerId, now);
    if (!other) { x += now[0] - was[0]; y += now[1] - was[1]; place(); return; }
    var b = stage.getBoundingClientRect();
    x += (now[0] - was[0]) / 2; y += (now[1] - was[1]) / 2;
    zoom(Math.hypot(now[0] - other[0], now[1] - other[1]) / Math.max(1, Math.hypot(was[0] - other[0], was[1] - other[1])),
      (now[0] + other[0]) / 2 - b.left, (now[1] + other[1]) / 2 - b.top);
  });
  ['pointerup', 'pointercancel'].forEach(function (t) { stage.addEventListener(t, function (e) { pts.delete(e.pointerId); }); });
  stage.addEventListener('dblclick', function (e) {
    var b = stage.getBoundingClientRect();
    zoom(2.5, e.clientX - b.left, e.clientY - b.top);
  });
  $('zoomIn').addEventListener('click', function () { middle(1.7); });
  $('zoomOut').addEventListener('click', function () { middle(1 / 1.7); });
  $('mapClose').addEventListener('click', function () { mv.close(); });
  mv.addEventListener('keydown', function (e) {
    var k = { ArrowLeft: [80, 0], ArrowRight: [-80, 0], ArrowUp: [0, 80], ArrowDown: [0, -80] }[e.key];
    if (k) { e.preventDefault(); x += k[0]; y += k[1]; place(); }
    if (e.key === '+' || e.key === '=') middle(1.4);
    if (e.key === '-') middle(1 / 1.4);
  });
}());
