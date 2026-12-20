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

  // Dark/light switch. Dark is the default; only a choice of light is remembered.
  var root = document.documentElement, sw = $('theme');
  function label() {
    var to = root.dataset.theme === 'light' ? 'dark' : 'light';
    sw.setAttribute('aria-label', 'Switch to ' + to + ' mode');
    sw.title = to === 'light' ? 'Light mode' : 'Dark mode';
  }
  sw.addEventListener('click', function () {
    if (root.dataset.theme === 'light') delete root.dataset.theme; else root.dataset.theme = 'light';
    try { if (root.dataset.theme) localStorage.setItem('theme', 'light'); else localStorage.removeItem('theme'); } catch (e) { /* private mode */ }
    label();
  });
  label();

  var EDIT = /[?&]edit\b/.test(location.search), routeFile = null;
  function getRoute() {
    if (!routeFile) routeFile = fetch('img/route.json').then(function (a) { if (!a.ok) throw new Error(a.status); return a.json(); }).then(function (d) {
      d.photos.forEach(function (p) {          // titles and pictures come from the gallery, so they are kept in one place
        p.shot = document.querySelector('.shot[href="' + p.photo + '"]');
        p.thumb = p.shot.querySelector('img').src; p.title = p.shot.dataset.title;
      });
      if (EDIT) loadMoves(d.photos);
      return d;
    });
    routeFile.catch(function () { routeFile = null; });
    return routeFile;
  }
  var TENT = new Path2D('M12 3L1.5 21H9L12 14L15 21H22.5Z');
  var CAR = new Path2D('M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.21.42-1.42 1.01L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8l-2.08-5.99zM6.5 16c-.83 0-1.5-.67-1.5-1.5S5.67 13 6.5 13s1.5.67 1.5 1.5S7.33 16 6.5 16zm11 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM5 11l1.5-4.5h11L19 11H5z');
  // Signs for both the map and the 3D view, centred on cx, cy: a camp number, or the car when n is 0.
  function sign(c, n, cx, cy) {
    c.save(); c.translate(cx, cy);
    c.beginPath();
    if (n) c.roundRect(-20, -12, 40, 24, 5); else c.roundRect(-15, -15, 30, 30, 5);
    c.fillStyle = n ? '#ffef4f' : '#1565c0'; c.fill();
    c.strokeStyle = n ? '#000' : '#fff'; c.lineWidth = 2; c.stroke();
    c.save(); c.fillStyle = n ? '#000' : '#fff';
    if (n) { c.translate(-17.5, -9.8); c.scale(0.78, 0.78); c.fill(TENT); } else { c.translate(-12, -12.8); c.fill(CAR, 'evenodd'); }
    c.restore();
    if (n) { c.fillStyle = '#000'; c.font = 'bold 18px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, 10, 1); }
    c.restore();
  }

  // Zoomable route map: wheel, pinch, buttons or double-click to zoom, drag to move. Positions are in pixels of a 4800 x 5592 map.
  // Tiles (img/topo/<level>/<x>_<y>.webp, 1200 px wide at level 0, doubling) and, over them, the live track and signs on one canvas.
  var mv = $('mapview'), stage = $('stage'), trail = $('trail'), pen = trail.getContext('2d'), W = 4800, H = 5592;
  var s = 1, x = 0, y = 0, fit = 1, MAX = 4, pts = new Map(), route = null, queued = false, tiles = new Map();
  function redraw() { if (!queued) { queued = true; requestAnimationFrame(draw); } }
  function level(z, r, load) {
    var t = 512 * 4 / Math.pow(2, z), cols = Math.ceil(W / t), rows = Math.ceil(H / t), all = true;
    var i0 = Math.max(0, Math.floor(-x / s / t)), i1 = Math.min(cols - 1, Math.floor((stage.clientWidth - x) / s / t));
    var j0 = Math.max(0, Math.floor(-y / s / t)), j1 = Math.min(rows - 1, Math.floor((stage.clientHeight - y) / s / t));
    for (var j = j0; j <= j1; j++) for (var i = i0; i <= i1; i++) {
      var key = z + '/' + i + '_' + j, im = tiles.get(key);
      if (!im && load) { im = new Image(); im.onload = redraw; im.src = 'img/topo/' + key + '.webp'; }
      if (im) { tiles.delete(key); tiles.set(key, im); }          // most recently used last
      if (!im || !im.complete || !im.naturalWidth) { all = false; continue; }
      // whole device pixels, so no hairlines between tiles
      var a = Math.round((x + i * t * s) * r), b = Math.round((y + j * t * s) * r);
      var c = Math.round((x + Math.min(W, (i + 1) * t) * s) * r), d = Math.round((y + Math.min(H, (j + 1) * t) * s) * r);
      pen.drawImage(im, a, b, c - a, d - b);
    }
    return all;
  }
  function draw() {
    queued = false;
    var w = stage.clientWidth, h = stage.clientHeight, r = window.devicePixelRatio || 1;
    if (trail.width !== Math.round(w * r) || trail.height !== Math.round(h * r)) { trail.width = Math.round(w * r); trail.height = Math.round(h * r); }
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, trail.width, trail.height);
    pen.imageSmoothingQuality = 'high';
    // The tiles' labels are drawn at double size, so a level is right when it is about twice as wide as the map on screen.
    var z = Math.max(0, Math.min(3, Math.round(Math.log2(W * s * 2 / 1200))));
    for (var k = 0; k <= z; k++) level(k, r, k === 0 || k === z);
    tiles.forEach(function (im, key) { if (tiles.size > 160 && key[0] !== '0') tiles.delete(key); });
    if (!route) return;
    pen.setTransform(r, 0, 0, r, 0, 0);
    pen.lineJoin = pen.lineCap = 'round';
    pen.beginPath();
    route.track.forEach(function (seg) {
      seg.forEach(function (p, i) { pen[i ? 'lineTo' : 'moveTo'](x + p[0] * s, y + p[1] * s); });
    });
    pen.strokeStyle = 'rgba(255,255,255,.8)'; pen.lineWidth = 5; pen.stroke();
    pen.strokeStyle = '#d60000'; pen.lineWidth = 2.5; pen.stroke();
    photos();
    route.camps.forEach(function (p, i) { sign(pen, i + 1, x + p[0] * s, y + p[1] * s); });
    sign(pen, 0, x + route.car[0] * s, y + route.car[1] * s);
  }
  // Photos on the map, at the same places as in the 3D view. Zoomed out: camera icons. Zoomed in: each photo takes the first free
  // spot around its place, so more of them open up the closer you get. Places that fall together share one icon.
  var thumbs = new Map(), hits = [], SPOTS = [[0, -48], [64, -34], [-64, -34], [64, 36], [-64, 36], [0, 48], [0, -108], [92, 0], [-92, 0]];
  function onTrail(p) {      // the nearest point of the track, worked out once per place
    if (p.from !== p.at) {
      var best = Infinity;
      p.from = p.at;
      route.track.forEach(function (seg) { seg.forEach(function (q) { var d = Math.hypot(q[0] - p.at[0], q[1] - p.at[1]); if (d < best) { best = d; p.spot = q; } }); });
    }
    return p.spot;
  }
  function photos() {
    var busy = [], clash = function (a) { return busy.some(function (b) { return a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]; }); };
    hits = [];
    route.camps.forEach(function (p) { var a = x + p[0] * s, b = y + p[1] * s; busy.push([a - 22, b - 14, a + 22, b + 14]); });
    busy.push([x + route.car[0] * s - 17, y + route.car[1] * s - 17, x + route.car[0] * s + 17, y + route.car[1] * s + 17]);
    // camps first, so their photo always gets the best spot
    route.photos.slice().sort(function (p, q) { return (q.camp ? 1 : 0) - (p.camp ? 1 : 0); }).forEach(function (p) {
      var c = p.camp ? route.camps[p.camp - 1] : onTrail(p), a = x + c[0] * s, b = y + c[1] * s, at = null, im = thumbs.get(p.thumb);
      if (s > 0.35) {
        for (var i = 0; i < SPOTS.length && !at; i++) {
          var q = [a + SPOTS[i][0] - 39, b + SPOTS[i][1] - 27, a + SPOTS[i][0] + 39, b + SPOTS[i][1] + 27];
          if (!clash([q[0] - 3, q[1] - 3, q[2] + 3, q[3] + 3])) at = q;
        }
      }
      if (at) {
        busy.push(at);
        if (at[2] < 0 || at[3] < 0 || at[0] > stage.clientWidth || at[1] > stage.clientHeight) return;      // off the screen: don't load it
        if (!im) { im = new Image(); im.onload = redraw; im.src = p.thumb; thumbs.set(p.thumb, im); }
        pen.strokeStyle = '#111'; pen.lineWidth = 1.5;
        pen.beginPath(); pen.moveTo(a, b); pen.lineTo((at[0] + at[2]) / 2, (at[1] + at[3]) / 2); pen.stroke();
        if (!p.camp) { pen.fillStyle = '#fff'; pen.beginPath(); pen.arc(a, b, 3.5, 0, 7); pen.fill(); pen.stroke(); }
        hits.push({ box: at, photo: p, im: im });
      } else if (!p.camp) {
        var t = [a - 10, b - 9, a + 10, b + 9];
        if (clash(t)) return;
        busy.push(t); hits.push({ box: t, photo: p });
      }
    });
    hits.forEach(function (k) {
      var q = k.box, a = (q[0] + q[2]) / 2, b = (q[1] + q[3]) / 2;
      if (k.im) {
        pen.fillStyle = '#fff'; pen.fillRect(q[0], q[1], 78, 54);
        if (k.im.complete && k.im.naturalWidth) pen.drawImage(k.im, q[0] + 2, q[1] + 2, 74, 50);
        return;
      }
      pen.fillStyle = '#fff'; pen.strokeStyle = '#000'; pen.lineWidth = 1.5;
      pen.beginPath(); pen.roundRect(a - 9, b - 5, 18, 12, 2.5); pen.rect(a - 4, b - 8, 8, 3); pen.stroke(); pen.fill();
      pen.fillStyle = '#000'; pen.beginPath(); pen.arc(a, b + 1, 3.2, 0, 7); pen.fill();
    });
    route.photos.forEach(function (p) {      // a camp sign opens its photo too
      if (p.camp) { var c = route.camps[p.camp - 1], a = x + c[0] * s, b = y + c[1] * s; hits.push({ box: [a - 20, b - 12, a + 20, b + 12], photo: p }); }
    });
  }
  function photoAt(e) {
    var b = stage.getBoundingClientRect(), a = e.clientX - b.left, c = e.clientY - b.top;
    var k = hits.find(function (q) { return a > q.box[0] - 4 && a < q.box[2] + 4 && c > q.box[1] - 4 && c < q.box[3] + 4; });
    return k && k.photo;
  }
  var press = null;
  stage.addEventListener('pointerdown', function (e) { press = e.isPrimary ? [e.clientX, e.clientY] : null; });
  stage.addEventListener('click', function (e) {
    var p = press && Math.hypot(e.clientX - press[0], e.clientY - press[1]) < 6 && photoAt(e);
    if (p) p.shot.click();
  });
  stage.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' && !e.buttons) stage.style.cursor = photoAt(e) ? 'pointer' : ''; });
  function place() {
    var w = stage.clientWidth, h = stage.clientHeight;
    x = W * s <= w ? (w - W * s) / 2 : Math.min(0, Math.max(w - W * s, x));
    y = H * s <= h ? (h - H * s) / 2 : Math.min(0, Math.max(h - H * s, y));
    redraw();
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
    getRoute().then(function (d) { route = d; redraw(); }, function () { /* the map still works without the track */ });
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

  // 3D view: the library, terrain and map are only fetched on the first click.
  var v3 = $('view3d'), scene3 = null, hint3 = $('cap3d').textContent;
  $('open3d').addEventListener('click', function () {
    v3.showModal();
    if (scene3) { scene3.resume(); return; }
    $('cap3d').textContent = 'Loading the mountains…';
    Promise.all([import('./view3d.js'), getRoute()]).then(function (a) { 
      return a[0].create($('stage3d'), a[1], sign, a[1].photos);
    }).then(function (v) {
      scene3 = v;
      $('cap3d').textContent = hint3;
      if (v3.open) v.resume();
      v.onFlight(onFlight, onPhoto);
      if (EDIT) { $('editbar').hidden = false; say(''); }
    }).catch(function () { $('cap3d').textContent = 'The 3D view could not start in this browser.'; });
  });

  // Fly-through: play, speed, and the elevation profile as a timeline.
  var prof = $('profile'), flight = null;
  function drawProfile() {
    var w = prof.clientWidth, h = prof.clientHeight, r = window.devicePixelRatio || 1, c = prof.getContext('2d');
    if (!scene3 || !w) return;
    prof.width = Math.round(w * r); prof.height = Math.round(h * r); c.scale(r, r);
    var e = scene3.profile, lo = 850, hi = Math.max.apply(null, e), top = 18, at = flight ? flight.at : 0;
    function shape(to) {
      c.beginPath(); c.moveTo(0, h);
      for (var q = 0; q <= to; q++) c.lineTo(q, h - 4 - (e[Math.round(q / w * (e.length - 1))] - lo) / (hi - lo) * (h - top - 4));
      c.lineTo(to, h); c.closePath();
    }
    shape(w); c.fillStyle = '#4b5563'; c.fill();
    if (flight && flight.started) { shape(at * w); c.fillStyle = '#d60000'; c.fill(); }
    c.font = 'bold 13px Arial, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#ffef4f';
    scene3.nights.forEach(function (n, k) { c.fillRect(n * w - 0.5, 16, 1, h - 16); c.fillText(k + 1, n * w, 12); });
    c.fillStyle = '#fff'; scene3.stops.forEach(function (n) { c.beginPath(); c.arc(n * w, h - 4, 1.5, 0, 7); c.fill(); });      // photos
    if (flight && flight.started) { c.fillStyle = '#fff'; c.fillRect(Math.min(w - 2, at * w - 1), 0, 2, h); }
  }
  function onFlight(f) {
    flight = f;
    $('fly').textContent = f.flying ? 'Pause' : f.started && f.at < 0.999 ? 'Continue' : 'Fly the trail';
    $('slower').disabled = f.speed <= 0.25; $('faster').disabled = f.speed >= 8;
    $('in3d').disabled = $('out3d').disabled = f.flying;
    if (f.started && !(EDIT && !f.flying)) {
      var from = f.leg ? 'camp ' + f.leg : 'the car', to = f.leg < 8 ? 'camp ' + (f.leg + 1) : 'the car';
      $('cap3d').textContent = 'Day ' + (f.leg + 1) + ', ' + from + ' to ' + to + ' · ' + f.km.toFixed(1) + ' km · ' + f.metres + ' m · ' + f.speed + '×';
      prof.setAttribute('aria-valuenow', Math.round(f.at * 100));
      prof.setAttribute('aria-valuetext', $('cap3d').textContent);
    }
    tick(f);
    drawProfile();
  }
  // Photos along the way: each stays up at least 2 seconds, and at most 7 when nothing follows. Camps come first, for their 3 seconds.
  var card = $('card3d'), queue = [], shown = null, since = 0, lastTick = 0, NIGHT = ['June 26', 'June 27', 'June 28', 'June 29', 'June 30', 'July 1', 'July 2', 'July 3'];
  function put(q) {
    shown = q; since = 0;
    card.hidden = !q;
    if (!q) return;
    var im = card.querySelector('img'), text = card.querySelector('span');
    im.hidden = !q.photo;
    if (q.photo) im.src = q.photo.thumb;
    text.textContent = q.photo ? q.photo.title : '';
    if (q.camp) { var b = document.createElement('strong'); b.textContent = 'Camp ' + q.camp + ', night of ' + NIGHT[q.camp - 1]; text.prepend(b); }
    card.disabled = !q.photo;
  }
  function onPhoto(photo, camp, jump) {
    if (jump) { queue = []; put(photo ? { photo: photo, camp: camp } : null); return; }
    if (camp) put({ photo: photo, camp: camp });
    else { queue.push({ photo: photo }); if (queue.length > 4) queue.shift(); }
  }
  function tick(f) {
    var n = performance.now(), dt = Math.min(0.1, (n - lastTick) / 1000); lastTick = n;
    if (!f.flying || f.camp) return;
    since += dt;
    if (queue.length && (!shown || since > 2 / Math.max(1, Math.sqrt(f.speed)))) put(queue.shift());
    else if (shown && since > (shown.camp ? 0 : 7)) put(null);
  }
  // Opening a photo pauses the flight; closing it carries on.
  var resume = false;
  function open(photo) {
    if (!photo) return;
    resume = !!(flight && flight.flying);
    if (resume) scene3.toggle();
    photo.shot.click();
  }
  viewer.addEventListener('close', function () { if (resume && v3.open && scene3 && !flight.flying) scene3.toggle(); resume = false; });
  card.addEventListener('click', function () { if (shown) open(shown.photo); else if (picked) open(picked); });
  var down = null;
  function spot(e) { var b = $('stage3d').getBoundingClientRect(); return scene3 && scene3.hit(e.clientX - b.left, e.clientY - b.top); }
  $('stage3d').addEventListener('pointerdown', function (e) { down = e.target === card || card.contains(e.target) ? null : [e.clientX, e.clientY]; }, true);
  $('stage3d').addEventListener('click', function (e) {
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) { if (EDIT) editTap(e); else open(spot(e)); }
    down = null;
  });
  $('stage3d').addEventListener('pointermove', function (e) {
    if (e.pointerType === 'mouse' && !e.buttons) $('stage3d').style.cursor = !card.contains(e.target) && spot(e) ? 'pointer' : '';
  });

  // Edit mode, only with ?edit in the address: tap a photo flag, then tap its right place on the trail. The moves are kept on this
  // device; "Send changes" gives the list, which goes into tools/photos.json by hand (see README).
  var picked = null, all = [], moves = {};
  function say(t) { $('cap3d').textContent = t || 'Tap a photo, then tap its right place on the trail. ' + Object.keys(moves).length + ' moved.'; }
  function saveMoves() { try { localStorage.setItem('photoMoves', JSON.stringify(moves)); } catch (e) { /* private mode: kept until the page closes */ } }
  function loadMoves(list) {
    all = list;
    try { moves = JSON.parse(localStorage.getItem('photoMoves')) || {}; } catch (e) { moves = {}; }
    list.forEach(function (p) { var m = moves[p.photo]; if (m) { p.at = m.at; p.day = m.day; delete p.camp; } });
  }
  function pick(photo, go) {
    picked = photo; queue = [];
    if (scene3 && flight.flying) scene3.toggle();
    if (go) scene3.goTo(photo);
    put({ photo: photo, camp: photo.camp });
    say('Photo ' + (all.indexOf(photo) + 1) + ' of ' + all.length + ': now tap its right place on the trail');
  }
  function editTap(e) {
    var b = $('stage3d').getBoundingClientRect(), hit = spot(e);
    if (hit && hit !== picked) { pick(hit); return; }
    if (!picked) return;
    var to = scene3.trailAt(e.clientX - b.left, e.clientY - b.top);
    if (!to) { say('That spot is not on the trail. Tap closer to the red line.'); return; }
    picked.at = to.at; picked.day = to.day; delete picked.camp;
    moves[picked.photo] = { at: to.at, day: to.day };
    saveMoves(); scene3.refresh(); drawProfile();
    say('Moved to day ' + to.day + ', ' + to.km.toFixed(1) + ' km. Tap again to adjust, or pick another photo.');
  }
  function step(d) { var i = all.indexOf(picked); pick(all[((i < 0 ? (d > 0 ? -1 : 0) : i) + d + all.length) % all.length], true); }
  $('editPrev').addEventListener('click', function () { if (scene3) step(-1); });
  $('editNext').addEventListener('click', function () { if (scene3) step(1); });
  $('editSend').addEventListener('click', function () {
    var lines = all.filter(function (p) { return moves[p.photo]; }).map(function (p) {
      var mx = -15546880 + p.at[0] / W * 55660, my = 8721044 - p.at[1] / H * 64848, k = 6378137;      // map pixels back to latitude and longitude
      return p.photo + ' | day ' + p.day + ' | ' + ((2 * Math.atan(Math.exp(my / k)) - Math.PI / 2) * 180 / Math.PI).toFixed(5) + ', ' + (mx / k * 180 / Math.PI).toFixed(5) + ' | ' + p.title;
    });
    if (!lines.length) { say('Nothing moved yet.'); return; }
    var text = 'Donjek photo places\n' + lines.join('\n');
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { navigator.share({ text: text }).catch(function () { /* closed the share sheet */ }); return; }
    navigator.clipboard.writeText(text).then(function () { say('Copied: paste it in a message to Bart.'); }, function () { window.prompt('Copy this and send it to Bart:', text); });
  });
  function scrub(e) { picked = null; var b = prof.getBoundingClientRect(); if (scene3) scene3.seek((e.clientX - b.left) / b.width); }
  prof.addEventListener('pointerdown', function (e) { prof.setPointerCapture(e.pointerId); scrub(e); });
  prof.addEventListener('pointermove', function (e) { if (prof.hasPointerCapture(e.pointerId)) scrub(e); });
  prof.addEventListener('keydown', function (e) {
    var d = { ArrowLeft: -0.01, ArrowRight: 0.01 }[e.key];
    if (d && scene3 && flight) { e.preventDefault(); scene3.seek(flight.at + d); }
  });
  $('fly').addEventListener('click', function () { if (scene3) scene3.toggle(); });
  $('slower').addEventListener('click', function () { if (scene3) scene3.faster(0.5); });
  $('faster').addEventListener('click', function () { if (scene3) scene3.faster(2); });
  window.addEventListener('resize', function () { if (v3.open) drawProfile(); });
  $('close3d').addEventListener('click', function () { v3.close(); });
  v3.addEventListener('close', function () { if (scene3) scene3.pause(); });
  $('in3d').addEventListener('click', function () { if (scene3) scene3.zoom(0.7); });
  $('out3d').addEventListener('click', function () { if (scene3) scene3.zoom(1 / 0.7); });
}());
