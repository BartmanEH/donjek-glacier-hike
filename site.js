(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  // © first year, widening to "2014–<this year>".
  var first = 2014, now = new Date().getFullYear();
  if (now > first) $('year').textContent = first + '\u2013' + now;
  // v1.31: the version also in the top left corner of the map and the 3D view, to check it without scrolling (Bart, 2026-12-20)
  document.querySelectorAll('.ver').forEach(function (v) { v.textContent = $('version').textContent; });

  // v1.27: a note only when a newer version is live than the one this page loaded (Bart, 2026-12-20: "a toast for version", option 2).
  // Checked on opening and on coming back to the page; a tap fetches the newest files past the phone's cache and reloads.
  var newer = $('newer'), FILES = ['index.html'];   // v1.33: the new page names its files with ?v=, so they come fresh
  function num(v) { return (v.match(/\d+/g) || []).map(Number); }
  function isNewer(a, b) { a = num(a); b = num(b); for (var i = 0; i < Math.max(a.length, b.length); i++) { if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0); } return false; }
  function checkVersion() {
    if (!window.fetch || document.hidden) return;
    fetch('index.html?v=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
      var m = t.match(/id="version">([^<]+)</), have = $('version').textContent;
      if (!m || !isNewer(m[1], have)) return;
      newer.querySelector('span').textContent = 'New version ' + m[1] + ': tap to reload';
      newer.hidden = false;
      if (newer.showPopover) { try { newer.hidePopover(); } catch (e) { /* not shown yet */ } newer.showPopover(); }      // above an open map or 3D view
    }).catch(function () { /* offline: say nothing */ });
  }
  newer.addEventListener('click', function (e) {
    if (e.target.classList.contains('x')) { newer.hidden = true; if (newer.hidePopover) try { newer.hidePopover(); } catch (x) { /* fine */ } return; }
    newer.querySelector('span').textContent = 'Loading…';
    // v1.38.2: the page's own address too (BEFORE: only index.html). WHY: Bart, 2026-12-21: "tap to reload not working in my preview": the
    // browser keeps the page under the address it was opened at (/?view=3d, or /donjek-glacier-hike/ on the site), not index.html, so the
    // reload brought the old page back and the note again.
    var here = location.href.split('#')[0];
    Promise.all(FILES.concat(here).map(function (f) { return fetch(f, { cache: 'reload' }).catch(function () {}); })).then(function () { location.reload(); });
  });
  setTimeout(checkVersion, 1500);
  document.addEventListener('visibilitychange', checkVersion);

  // Photo viewer. Without JavaScript the thumbnails are plain links to the full photos.
  var viewer = $('viewer'), big = $('big'), set = [], at = 0, startX = null;
  if (!viewer.showModal) return;
  // v1.21 (Bart, 2026-12-20: "put the chrono numbers in the photos title and details popup"): each gallery photo's number (the files are
  // numbered in walking order) goes in front of its title, so the gallery, the viewer, the 3D card, the edit captions and History show it.
  document.querySelectorAll('.shot').forEach(function (a) {
    var m = a.getAttribute('href').match(/photos\/(\d+)\.jpg$/), sp = a.querySelector('span');
    if (!m) return;
    a.dataset.title = Number(m[1]) + '. ' + a.dataset.title;
    if (sp) sp.textContent = a.dataset.title;
  });
  function show(i) {
    at = (i + set.length) % set.length;
    var a = set[at];
    big.src = a.href;
    big.alt = a.dataset.title;
    $('capTitle').textContent = a.dataset.title;
    $('capText').textContent = a.dataset.text;
    $('count').textContent = set.length > 1 ? (at + 1) + ' of ' + set.length : '';
    $('prev').disabled = $('next').disabled = set.length < 2;
    // v1.17: "Edit place" for a photo with a place on the maps, unless edit mode is already on; without it the row is the usual three.
    var num = (a.getAttribute('href').match(/^img\/photos\/(\d+)\.jpg$/) || [])[1];
    $('editPlace').hidden = EDIT || !num; $('editPlace').dataset.num = num || '';
    $('editPlace').parentNode.classList.toggle('four', !$('editPlace').hidden);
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
  // BEFORE v1.17: edit mode only by typing ?edit in the address. WHY: Bart, 2026-12-20: "i'll never remember the ?edit thing", "edit button
  // in the big view". NOW: this button reloads in edit mode, opens the view the photo was opened from (3D or the map) and picks the photo.
  $('editPlace').addEventListener('click', function () {
    location.href = '?edit&photo=' + this.dataset.num + '&view=' + (v3.open ? '3d' : 'map');
  });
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

  // The web app of the Google Sheet with the photo places (see README).
  var PLACES = 'https://script.google.com/macros/s/AKfycbymlRl6uUSKLxPFC1qbVHKIoFWXJNK4F4KTd4MB-1XyF5w-0McGQ5oSTbcgZ_9mOY28pQ/exec';
  var EDIT = /[?&]edit\b/.test(location.search), routeFile = null;
  function getRoute() {
    if (!routeFile) routeFile = fetch('img/route.json').then(function (a) { if (!a.ok) throw new Error(a.status); return a.json(); }).then(function (d) {
      d.photos.forEach(function (p) {          // titles and pictures come from the gallery, so they are kept in one place
        p.shot = document.querySelector('.shot[href="' + p.photo + '"]');
        p.thumb = p.shot.querySelector('img').src; p.title = p.shot.dataset.title;
      });
      route = d;
      livePlaces();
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
  // v1.36: PAD map pixels (10 km) of satellite all round the map's frame, as in the 3D view (Bart, 2026-12-21: "same with 2D expand it out").
  // x, y stay where the frame's corner is on screen; zooming out and moving now reach PAD beyond it.
  var PAD = Math.round(240 * 4800 / 639);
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
  // Satellite (v1.9): Esri World Imagery (Web Mercator, 256 px tiles) instead of the topo tiles, clipped to the map's frame.
  // The key is a "private application" key, so Esri can't limit it to this site; it may only read basemaps and the account has
  // no billing, so a copied key can at worst use up the month's free tiles. It expires about 2027-12-20 (see README).
  var ESRI = 'AAPTaAdOzvqq8fBZLUyrbIC8RIw..ZR8_Qe0C2gg8Vr8j7-5qvNUQxJFDQQbVxjajNlMMkFWRtXAwaFgTmxguaL7OxnfSh2WaABHVuR7wdXxnuAjbePHR_LUbzkW5ddysOfXDuzobyM1s4vU-weTftJ99HR8Yr_M_jpnKowKnBWUgZTr04FyaSM7ZMCTT6tT3xe1gdn2WpTcBGaSxcrBme94NzbPkwunf5G5LJY0Og5vzRWQ7B817pqirigU_mRDn7oKaW_rMPGVPkwWbAtUvf_2Tlg..AT1_MqAM2mV5';
  // BEFORE v1.10: topo first (sat = false), button "Map". WHY: Bart, 2026-12-20: "satellite default? and Topo instead of Map". NOW: satellite first, button "Topo".
  var sat = true, WORLD = 20037508.342787;
  // v1.21, satellite years (Bart, 2026-12-20: "a year dropdown"). Esri's archive (Wayback) has 200 releases since 2014, but only a few pictures of
  // this area: 2012 (Sep 2, one date, levels 14 and up), about 2000 (Landsat, 15 m, what the 2014 release shows up to level 13) and 2019, today's.
  // Left out: the 2017 release, a cloudy patchwork of 2011 to 2016. All releases from 2020 on are the 2019 pictures.
  var year = '2019', YEARS = { 2019: { min: 9, max: 17 }, 2012: { wayback: 10, min: 14, max: 17, gaps: true, east: 1856 }, 2000: { wayback: 10, min: 9, max: 13 } };
  function none(yr, z, i) { var c = YEARS[yr].east; return c && (i >> (z - 14)) >= c; }   // level 14 columns from here east are missing
  function tileUrl(yr, z, j, i) {
    var w = YEARS[yr].wayback;
    return w ? 'https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/' + w + '/' + z + '/' + j + '/' + i :
      'https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/' + z + '/' + j + '/' + i + '?token=' + ESRI;
  }
  function esri(yr, z, r, ring) {      // ring (v1.36): only tiles reaching outside the frame
    var T = 2 * WORLD / Math.pow(2, z);
    function px(m) { return x + (m + 15546880) / 55660 * W * s; }   // metres to screen
    function py(n) { return y + (8721044 - n) / 64848 * H * s; }
    var m0 = -15546880 + Math.max(-PAD, -x / s) / W * 55660, m1 = -15546880 + Math.min(W + PAD, (stage.clientWidth - x) / s) / W * 55660;      // v1.36: -PAD, W + PAD (was 0, W)
    var n0 = 8721044 - Math.max(-PAD, -y / s) / H * 64848, n1 = 8721044 - Math.min(H + PAD, (stage.clientHeight - y) / s) / H * 64848;
    for (var j = Math.floor((WORLD - n0) / T); j <= Math.floor((WORLD - n1) / T); j++) for (var i = Math.floor((m0 + WORLD) / T); i <= Math.floor((m1 + WORLD) / T); i++) {
      if (none(yr, z, i)) continue;
      if (ring && i * T - WORLD >= -15546880 && (i + 1) * T - WORLD <= -15491220 && WORLD - j * T <= 8721044 && WORLD - (j + 1) * T >= 8656196) continue;
      var key = 'e' + yr + '/' + z + '/' + j + '/' + i, im = tiles.get(key);
      if (!im) { im = new Image(); im.onload = redraw; im.src = tileUrl(yr, z, j, i); }
      tiles.delete(key); tiles.set(key, im);
      if (!im.complete || !im.naturalWidth) continue;
      var a = Math.round(px(i * T - WORLD) * r), b = Math.round(py(WORLD - j * T) * r);
      var c = Math.round(px((i + 1) * T - WORLD) * r), d = Math.round(py(WORLD - (j + 1) * T) * r);
      pen.drawImage(im, a, b, c - a, d - b);
    }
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
    // the Esri level whose pixels are at least as fine as the screen's (a map pixel is 11.596 m), a coarser one under it while loading
    var e = Math.max(9, Math.min(17, Math.ceil(Math.log2(s * r / 11.596 * 2 * WORLD / 256))));
    var Y = YEARS[year], under = Math.max(Y.min, e - 3), P = PAD * s * r;
    e = Math.min(e, Y.max);
    // v1.36: the border, satellite in both modes as in 3D (the topo map covers only the frame); 2012 has no coarse tiles, so 2000's
    var ry = year === '2012' ? '2000' : year, re = Math.min(e, YEARS[ry].max);
    pen.save(); pen.beginPath(); pen.rect(x * r - P, y * r - P, W * s * r + 2 * P, H * s * r + 2 * P); pen.rect(x * r, y * r, W * s * r, H * s * r); pen.clip('evenodd');
    if (Math.max(YEARS[ry].min, re - 3) < re) esri(ry, Math.max(YEARS[ry].min, re - 3), r, true);
    esri(ry, re, r, true);
    pen.restore();
    if (sat) {
      pen.save(); pen.beginPath(); pen.rect(x * r, y * r, W * s * r, H * s * r); pen.clip();
      if (Y.gaps && e < Y.min) pen.drawImage(satPicture().canvas, Math.round(x * r), Math.round(y * r), Math.round(W * s * r), Math.round(H * s * r));
      else {
        if (Y.gaps) esri('2000', 13, r);      // 2012 has no picture along the east edge
        if (under < e) esri(year, under, r);
        esri(year, e, r);
      }
      pen.restore();
    } else for (var k = 0; k <= z; k++) level(k, r, k === 0 || k === z);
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
  // The track in walking order with the day (a camp ends it), so a photo stays on its own day where the way out and back share a valley.
  var walked = null;
  function walk() {
    if (walked && walked.of === route) return walked.list;
    var t = route.track, list = [].concat(t[3], t[2], t[0], t[1]).map(function (q) { return { at: q, day: 0 }; }), from = 0;
    route.camps.forEach(function (c, n) {
      var best = Infinity, k = from;
      for (var i = from; i < list.length; i++) { var d = Math.hypot(list[i].at[0] - c[0], list[i].at[1] - c[1]); if (d < best) { best = d; k = i; } }
      for (i = from; i <= k; i++) list[i].day = n + 1;
      from = k + 1;
    });
    for (var i = from; i < list.length; i++) list[i].day = 9;
    walked = { of: route, list: list };
    return list;
  }
  function nearest(at, day) {
    var best = Infinity, pick = null;
    walk().forEach(function (q) { if (day && q.day !== day) return; var d = Math.hypot(q.at[0] - at[0], q.at[1] - at[1]); if (d < best) { best = d; pick = q; } });
    return pick && { at: pick.at, day: pick.day, off: best };
  }
  function onTrail(p) {      // worked out once per place
    if (p.from !== p.at) { p.from = p.at; p.spot = nearest(p.at, p.day).at; }
    return p.spot;
  }
  function trailNear(a, b, reach) {      // edit mode: where a tap lands; the photo's own day wins where two days lie side by side
    var any = nearest([a, b]), own = nearest([a, b], picked.day);
    if (any.off > reach) return null;
    return own && own.off < any.off + reach / 2 ? own : any;
  }
  function photos() {
    var busy = [], clash = function (a) { return busy.some(function (b) { return a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]; }); };
    hits = [];
    if (!pinsOn && !EDIT) { addCampHits(); return; }      // v1.24: photos off; a camp sign still opens its photo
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
        pen.fillStyle = k.photo === picked ? '#ffef4f' : '#fff'; pen.fillRect(q[0] - (k.photo === picked ? 2 : 0), q[1] - (k.photo === picked ? 2 : 0), k.photo === picked ? 82 : 78, k.photo === picked ? 58 : 54);
        if (k.im.complete && k.im.naturalWidth) pen.drawImage(k.im, q[0] + 2, q[1] + 2, 74, 50);
        return;
      }
      pen.fillStyle = k.photo === picked ? '#ffef4f' : '#fff'; pen.strokeStyle = '#000'; pen.lineWidth = 1.5;
      pen.beginPath(); pen.roundRect(a - 9, b - 5, 18, 12, 2.5); pen.rect(a - 4, b - 8, 8, 3); pen.stroke(); pen.fill();
      pen.fillStyle = '#000'; pen.beginPath(); pen.arc(a, b + 1, 3.2, 0, 7); pen.fill();
    });
    addCampHits();
  }
  function addCampHits() {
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
    if (!press || Math.hypot(e.clientX - press[0], e.clientY - press[1]) >= 6) return;
    var p = photoAt(e), b = stage.getBoundingClientRect();
    if (EDIT) editTap(p, function () { return trailNear((e.clientX - b.left - x) / s, (e.clientY - b.top - y) / s, 24 / s); });
    else if (p) p.shot.click();
  });
  stage.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' && !e.buttons) stage.style.cursor = photoAt(e) ? 'pointer' : ''; });
  function place() {      // v1.36: within the frame and its border (BEFORE: the frame, W x H)
    var w = stage.clientWidth, h = stage.clientHeight, EW = (W + 2 * PAD) * s, EH = (H + 2 * PAD) * s, p = PAD * s;
    x = (EW <= w ? (w - EW) / 2 : Math.min(0, Math.max(w - EW, x - p))) + p;
    y = (EH <= h ? (h - EH) / 2 : Math.min(0, Math.max(h - EH, y - p))) + p;
    redraw();
  }
  function zoom(f, cx, cy) {
    var n = Math.min(MAX, Math.max(fit, s * f));
    x = cx - (cx - x) * n / s; y = cy - (cy - y) * n / s; s = n;
    place();
  }
  function middle(f) { zoom(f, stage.clientWidth / 2, stage.clientHeight / 2); }
  function refit() {
    var whole = s <= fit * 1.001;
    fit = Math.min(stage.clientWidth / (W + 2 * PAD), stage.clientHeight / (H + 2 * PAD));
    if (whole || s < fit) s = fit;
    place();
  }
  document.querySelector('.bigmap').addEventListener('click', function (e) {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    mv.showModal();
    s = fit = 0; pts.clear();
    refit();
    // v1.36: opens with the whole track in view. BEFORE: at half size, centred on the spot clicked on the page's map (fx, fy).
    // WHY: Bart, 2026-12-21: "2D view needs to start zoomed out to whole track".
    getRoute().then(function (d) { route = d; showTrack(); startEdit(); }, function () { /* the map still works without the track */ });
  });
  function showTrack() {
    var a = [Infinity, Infinity, -Infinity, -Infinity], w = stage.clientWidth, h = stage.clientHeight;
    route.track.forEach(function (seg) { seg.forEach(function (p) { a[0] = Math.min(a[0], p[0]); a[1] = Math.min(a[1], p[1]); a[2] = Math.max(a[2], p[0]); a[3] = Math.max(a[3], p[1]); }); });
    [route.car].concat(route.camps).forEach(function (p) { a[0] = Math.min(a[0], p[0]); a[1] = Math.min(a[1], p[1]); a[2] = Math.max(a[2], p[0]); a[3] = Math.max(a[3], p[1]); });
    a[0] -= 160; a[1] -= 160; a[2] += 160; a[3] += 160;      // room for the signs
    s = Math.max(fit, Math.min(MAX, w / (a[2] - a[0]), h / (a[3] - a[1])));
    x = w / 2 - (a[0] + a[2]) / 2 * s; y = h / 2 - (a[1] + a[3]) / 2 * s;
    place();
  }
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
    if (EDIT && picked) return;
    var b = stage.getBoundingClientRect();
    zoom(2.5, e.clientX - b.left, e.clientY - b.top);
  });
  // v1.24: the − and + buttons are gone (pinch, wheel, double-click and the keys zoom); the camera button turns the photo pins off and on.
  var pinsOn = true;
  try { pinsOn = localStorage.getItem('pinsOn') !== '0'; } catch (e) { /* on */ }
  function pinsSet(save) {
    var b = $('pinsMap'); b.setAttribute('aria-pressed', pinsOn); b.title = pinsOn ? 'Photos on: tap to turn off' : 'Photos off: tap to turn on';
    if (save) try { localStorage.setItem('pinsOn', pinsOn ? '1' : '0'); } catch (e) { /* this visit only */ }
    redraw();
  }
  pinsSet(false);
  $('pinsMap').addEventListener('click', function () { pinsOn = !pinsOn; pinsSet(true); });
  $('mapClose').addEventListener('click', function () { mv.close(); });
  // The satellite picture for the 3D view (v1.9): Esri tiles over the map's frame stitched into one canvas.
  // BEFORE v1.12: always level 13 (about 10 m a pixel, 2900 x 3400 px, 168 tiles). WHY: Bart, 2026-12-20: "more detail, try the max detail available".
  // NOW: level 14 (about 5 m, 5900 x 6900 px, about 650 tiles) where the GPU takes 8192 px textures and the browser such a canvas (not
  // iPhone/iPad: Safari caps a canvas at 16.7 million pixels), else 13. Esri's finest, 17 (1.2 m), would need a 94000 px texture.
  // v1.21: one picture per year; only the latest is kept (the big ones take 160 MB). The 2D map uses 2012's when zoomed out.
  var satPic = null, satMax = 0;
  function satLevel() {
    if (satMax) return satMax;
    var ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform)), max = 0;
    try { var gl = document.createElement('canvas').getContext('webgl2'), lose = gl.getExtension('WEBGL_lose_context'); max = gl.getParameter(gl.MAX_TEXTURE_SIZE); if (lose) lose.loseContext(); } catch (e) { /* level 13 */ }
    satMax = !ios && max >= 8192 ? 14 : 13;
    return satMax;
  }
  function satPicture() {      // {year, canvas (fills up as tiles arrive), done (promise of the finished canvas)}
    if (satPic && satPic.year === year) return satPic;
    var size = 2 * WORLD / Math.pow(2, Math.min(satLevel(), YEARS[year].max)), k = 256 / size, c = document.createElement('canvas'), g = c.getContext('2d'), mine;
    c.width = Math.round(55660 * k); c.height = Math.round(64848 * k);
    function lay(yr, z) {
      var T = 2 * WORLD / Math.pow(2, z), jobs = [], missing = 0;
      for (var j = Math.floor((WORLD - 8721044) / T); j <= Math.floor((WORLD - 8721044 + 64848) / T); j++)
        for (var i = Math.floor((WORLD - 15546880) / T); i <= Math.floor((WORLD - 15546880 + 55660) / T); i++) if (!none(yr, z, i)) jobs.push(new Promise(function (ok, no) {
          var im = new Image(), a = Math.round((i * T - WORLD + 15546880) * k), b = Math.round((j * T - WORLD + 8721044) * k);
          var e = Math.round(((i + 1) * T - WORLD + 15546880) * k), f = Math.round(((j + 1) * T - WORLD + 8721044) * k);
          im.crossOrigin = 'anonymous';   // WebGL may only use pictures the server allows (Esri sends Access-Control-Allow-Origin: *)
          im.onload = function () { if (satPic === mine) { g.drawImage(im, a, b, e - a, f - b); if (mv.open) redraw(); } ok(); };
          im.onerror = function () { missing++; if (YEARS[yr].gaps && missing < 100) ok(); else no(); };
          im.src = tileUrl(yr, z, j, i);
        }));
      return Promise.all(jobs);
    }
    var y0 = YEARS[year], z0 = y0.gaps ? y0.min : Math.min(satLevel(), y0.max);
    satPic = mine = { year: year, canvas: c };
    mine.done = (y0.gaps ? lay('2000', 12) : Promise.resolve()).then(function () { return lay(mine.year, z0); })
      .then(function () { return c; }, function (err) { if (satPic === mine) satPic = null; throw err; });
    mine.done.catch(function () { /* whoever waits for it says so */ });
    return mine;
  }
  // Sharper satellite for the glacier toe (v1.22): level 16 (1.2 m a pixel, about 240 tiles; 15 on phones and small GPUs), 2019 only.
  var toePic = null;
  function toePicture(f) {
    if (toePic) return toePic;
    var z = satLevel() === 14 ? 16 : 15, T = 2 * WORLD / Math.pow(2, z), k = 256 / T, c = document.createElement('canvas'), g = c.getContext('2d'), jobs = [];
    var mx = -15546880 + f.u0 * 55660, my = 8721044 - f.v0 * 64848, mw = (f.u1 - f.u0) * 55660, mh = (f.v1 - f.v0) * 64848;
    c.width = Math.round(mw * k); c.height = Math.round(mh * k);
    for (var j = Math.floor((WORLD - my) / T); j <= Math.floor((WORLD - my + mh) / T); j++)
      for (var i = Math.floor((WORLD + mx) / T); i <= Math.floor((WORLD + mx + mw) / T); i++) jobs.push(new Promise(function (ok, no) {
        var im = new Image(), a = Math.round((i * T - WORLD - mx) * k), b = Math.round((j * T - WORLD + my) * k);
        im.crossOrigin = 'anonymous';
        im.onload = function () { g.drawImage(im, a, b, 257, 257); ok(); };
        im.onerror = no;
        im.src = tileUrl('2019', z, j, i);
      }));
    toePic = Promise.all(jobs).then(function () { return c; }, function () { toePic = null; return null; });      // without it the toe keeps the big picture
    return toePic;
  }
  // v1.35: the satellite picture for the 3D view's 5 km border (scene3.edge, in web-map metres), one level coarser than the map's own
  // (two on iPhone and iPad, to stay under Safari's canvas limit); tiles wholly inside the map's frame are skipped, the map covers them.
  // 2012 has no coarse tiles, so its border is the 2000 picture, as in the map's own picture when zoomed out.
  var ringPic = null;
  function borderPicture() {
    var yr = year === '2012' ? '2000' : year;
    if (ringPic && ringPic.year === yr) return ringPic;
    var E = scene3.edge, z = Math.min(satLevel() - 1, YEARS[yr].max), T = 2 * WORLD / Math.pow(2, z), k = 256 / T, c = document.createElement('canvas'), g = c.getContext('2d'), jobs = [], mine;
    c.width = Math.round(E.w * k); c.height = Math.round(E.h * k);
    for (var j = Math.floor((WORLD - E.y) / T); j <= Math.floor((WORLD - E.y + E.h) / T); j++)
      for (var i = Math.floor((WORLD + E.x) / T); i <= Math.floor((WORLD + E.x + E.w) / T); i++) {
        var x0 = i * T - WORLD, y0 = WORLD - j * T;      // the tile's west and north edges
        if (x0 >= -15546880 && x0 + T <= -15491220 && y0 <= 8721044 && y0 - T >= 8656196) continue;
        jobs.push(new Promise(function (ok) {
          var im = new Image(), a = Math.round((x0 - E.x) * k), b = Math.round((E.y - y0) * k);
          im.crossOrigin = 'anonymous';
          im.onload = function () { if (ringPic === mine) g.drawImage(im, a, b, 257, 257); ok(); };
          im.onerror = function () { ok(); };      // a missing tile stays dark
          im.src = tileUrl(yr, z, j, i);
        }));
      }
    ringPic = mine = { year: yr, canvas: c, done: Promise.all(jobs).then(function () { return c; }) };
    return mine;
  }
  function showBorder() {
    var p = borderPicture();
    p.done.then(function (c) { if (ringPic === p && scene3) scene3.setBorder(c); });
  }
  var sat3Year = null;      // the year now on the terrain
  function show3(on) {      // the label says what a click switches to
    var b = $('sat3d'), want = year;
    if (!scene3) return;
    b.disabled = $('year3d').disabled = true; if (on) b.textContent = 'Loading…';
    (on ? satPicture().done : Promise.resolve(null)).then(function (c) {
      var wall = on && want === '2019';      // the ice stood elsewhere in the older pictures, and the topo map is older too
      scene3.setMap(c); scene3.setToe(wall, wall ? toePicture(scene3.toeFrame) : null).catch(function () { /* the toe stays coarse */ });
      sat3Year = on ? want : null; b.setAttribute('aria-pressed', on); $('credit3d').hidden = false;      // v1.35: Esri's border shows in Topo too (BEFORE: hidden on Topo)
      showBorder();      // v1.35: the border is satellite in both modes (the topo map covers only the map's frame)
    }).catch(function () { on = sat3Year !== null; $('cap3d').textContent = 'The satellite picture could not be loaded.'; }).then(function () {
      b.disabled = false; $('year3d').disabled = !on; b.textContent = on ? 'Topo' : 'Satellite';
      if (on && sat3Year && sat3Year !== year) setYear(sat3Year);      // a year that failed: back to the one shown
    });
  }
  $('sat3d').addEventListener('click', function () { show3(this.getAttribute('aria-pressed') !== 'true'); });
  $('satMap').addEventListener('click', function () {   // the label says what a click switches to
    sat = !sat; this.textContent = sat ? 'Topo' : 'Satellite'; this.setAttribute('aria-pressed', sat); $('credit').hidden = !sat; $('yearMap').disabled = !sat; redraw();
  });
  function setYear(y) { year = $('yearMap').value = $('year3d').value = y; }
  ['yearMap', 'year3d'].forEach(function (id) {
    var pickYear = $(id);
    // the browser may restore an old choice on reload; the pictures always start at 2019
    pickYear.value = year;
    ['pointerdown', 'pointerup', 'dblclick', 'wheel', 'keydown'].forEach(function (n) { pickYear.addEventListener(n, function (e) { e.stopPropagation(); }); });   // not a drag or key of the map under it
    pickYear.addEventListener('change', function () { setYear(this.value); if (v3.open) show3(true); else redraw(); });
  });
  mv.addEventListener('keydown', function (e) {
    var k = { ArrowLeft: [80, 0], ArrowRight: [-80, 0], ArrowUp: [0, 80], ArrowDown: [0, -80] }[e.key];
    if (k) { e.preventDefault(); x += k[0]; y += k[1]; place(); }
    if (e.key === '+' || e.key === '=') middle(1.4);
    if (e.key === '-') middle(1 / 1.4);
  });

  // v1.37: height exaggeration in the 3D view, 1x (true scale), 1.5x, 2x, 3x; remembered (Bart, 2026-12-21: "an elevation exaggeration control multiplier").
  var EXAGS = [1, 1.5, 2, 3], exAt = 0;
  try { exAt = Math.max(0, EXAGS.indexOf(+localStorage.getItem('exag'))); } catch (e) { /* 1x */ }
  function exag(step) {
    if (step) exAt = (exAt + 1) % EXAGS.length;
    var k = EXAGS[exAt], b = $('exag3d');
    b.querySelector('span').textContent = k + '×'; b.setAttribute('aria-pressed', k > 1);
    b.title = k > 1 ? 'Heights ' + k + ' times true. Tap for ' + (EXAGS[(exAt + 1) % EXAGS.length] === 1 ? 'true scale' : EXAGS[(exAt + 1) % EXAGS.length] + '×') : 'Height: true scale. Tap to exaggerate';
    if (scene3) scene3.setExaggeration(k);
    if (step) try { localStorage.setItem('exag', k); } catch (e) { /* this visit only */ }
  }
  $('exag3d').addEventListener('click', function () { exag(true); });
  // 3D view: the library, terrain and map are only fetched on the first click.
  var v3 = $('view3d'), scene3 = null, hint3 = $('cap3d').textContent;
  $('open3d').addEventListener('click', function () {
    v3.showModal();
    if (scene3) { scene3.resume(); if (sat3Year && sat3Year !== year) show3(true); return; }
    $('cap3d').textContent = 'Loading the mountains…';
    satPicture();   // v1.10: satellite is the default, so fetch it alongside
    Promise.all([import('./view3d.js?v=' + $('version').textContent.replace(/^v/, '')), getRoute()]).then(function (a) {
      route = a[1];
      return a[0].create($('stage3d'), a[1], sign, a[1].photos);
    }).then(function (v) {
      scene3 = v;
      exag(false);
      show3(true);   // v1.10: switch to satellite (ready or nearly, fetched alongside)
      $('cap3d').textContent = hint3;
      if (v3.open) v.resume();
      v.setPause(pauseOn ? pauseSec : 0);
      v.onFlight(onFlight, onPhoto);
      startEdit();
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
    // BEFORE v1.15: + and - were disabled while flying. NOW: they move the chase camera nearer or further back (Bart, 2026-12-20).
    if (f.started && !(EDIT && !f.flying)) {
      var from = f.leg ? 'camp ' + f.leg : 'the car', to = f.leg < 8 ? 'camp ' + (f.leg + 1) : 'the car';
      $('cap3d').textContent = 'Day ' + (f.leg + 1) + ', ' + from + ' to ' + to + ' · ' + f.km.toFixed(1) + ' km · ' + f.metres + ' m · ' + f.speed + '×';
      prof.setAttribute('aria-valuenow', Math.round(f.at * 100));
      prof.setAttribute('aria-valuetext', $('cap3d').textContent);
    }
    tick(f);
    drawProfile();
    standUI();
  }
  // Photos along the way: each stays up at least 2 seconds, and at most 7 when nothing follows. Camps come first, for their 3 seconds.
  var card = $('card3d'), queue = [], shown = null, since = 0, lastTick = 0, NIGHT = ['June 26', 'June 27', 'June 28', 'June 29', 'June 30', 'July 1', 'July 2', 'July 3'];
  function put(q) {
    shown = q; since = 0;
    card.hidden = !q;
    standUI();
    if (!q) return;
    var im = card.querySelector('img'), text = card.querySelector('span');
    im.hidden = !q.photo;
    if (q.photo) im.src = q.photo.thumb;
    text.textContent = q.photo ? q.photo.title : '';
    if (q.camp) { var b = document.createElement('strong'); b.textContent = 'Camp ' + q.camp + ', night of ' + NIGHT[q.camp - 1]; text.prepend(b); }
    // v1.23 BEFORE: disabled without a photo. WHY: a disabled button can't be swiped away. NOW: only the pointer shows it can't open.
    card.style.cursor = q.photo ? '' : 'default';
    // v1.38.1: the old × goes first (BEFORE: each card added one more, stacked on the same spot)
    card.querySelectorAll('.x').forEach(function (o) { o.remove(); });
    var x = document.createElement('i'); x.className = 'x'; x.textContent = '×'; x.title = 'Put away'; card.append(x);
  }
  // v1.38: "Stand here" under the photo card: the 3D camera at eye height on the photo's spot (view3d.js standAt), then "Back". In edit
  // mode also "Save view": the way it faces goes to the sheet (Photo views tab), so everybody stands facing that way.
  // WHY: Bart, 2026-12-21: photo 33's scree slope in Atlas Pass doesn't look steep from above; "1 and 2" (sun shading, and this).
  var standing = null;      // the photo stood at
  function standUI() {
    var on = !!(scene3 && scene3.standing), p = shown && shown.photo, bar = $('stand3d');
    if (!on) standing = null;
    bar.hidden = !on && !p;
    if (bar.hidden) return;
    $('standGo').textContent = on ? 'Back' : 'Stand here';
    $('standGo').title = on ? 'Back to the view before' : 'See it at eye level from where the photo was taken';
    $('standSave').hidden = !(EDIT && on);
    bar.style.top = (card.hidden ? 12 : card.offsetTop + card.offsetHeight + 6) + 'px';
  }
  new ResizeObserver(standUI).observe(card);
  $('standGo').addEventListener('click', function () {
    if (!scene3) return;
    if (scene3.standing) { scene3.standBack(); return; }
    if (!shown || !shown.photo) return;
    standing = shown.photo; scene3.standAt(standing);
    say3('Where the photo was taken. The usual controls work; Back returns to the view before.');      // v1.38.1 (was: drag to look around)
  });
  $('standSave').addEventListener('click', function () {
    if (!standing) return;
    var v = scene3.standView(), p = standing;
    p.view = v;
    save({ action: 'view', photo: p.photo, title: p.title, heading: v.heading, pitch: v.pitch, zoom: v.zoom }, 'Saved the view of ' + p.title + ': facing ' + Math.round(v.heading) + '°');
  });
  function say3(t) { if (!EDIT) $('cap3d').textContent = t; }
  // v1.24: the camera button (top right) turns the cards off and on, remembered on this device. WHY: Bart, 2026-12-20, after Brian's
  // question: "add a way to turn photo cards off while flying". Off: no cards at all; the flags on the ground still open photos.
  var cardsOn = true;
  try { cardsOn = localStorage.getItem('cardsOn') !== '0'; } catch (e) { /* on */ }
  function cardsSet(save) {
    var b = $('cards3d'); b.setAttribute('aria-pressed', cardsOn); b.title = cardsOn ? 'Photo cards on: tap to turn off' : 'Photo cards off: tap to turn on';
    if (!cardsOn) { queue = []; put(null); }
    if (save) try { localStorage.setItem('cardsOn', cardsOn ? '1' : '0'); } catch (e) { /* this visit only */ }
  }
  function onPhoto(photo, camp, jump) {
    if (!cardsOn) return;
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
  // v1.23: swipe the card sideways or up (or tap its ×) to put it away and see the view; the next photo still comes.
  // BEFORE: only a tap (opens the photo) or waiting got rid of it. WHY: Brian, 2026-12-20: "swipe the photo away to see the 'street view' unobstructed".
  var drag = null, dragged = false;
  function away() { card.style.transform = card.style.opacity = ''; card.classList.remove('going'); put(null); }
  cardsSet(false);
  $('cards3d').addEventListener('click', function () { cardsOn = !cardsOn; cardsSet(true); });
  card.addEventListener('pointerdown', function (e) { drag = [e.clientX, e.clientY, e.pointerId]; dragged = false; card.classList.remove('going'); });
  card.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag[2]) return;
    var dx = e.clientX - drag[0], dy = Math.min(0, e.clientY - drag[1]);
    if (!dragged && Math.hypot(dx, dy) > 8) { dragged = true; try { card.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } }
    if (dragged) { card.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; card.style.opacity = Math.max(0.2, 1 - Math.hypot(dx, dy) / 200); }
  });
  function let_go(e) {
    if (!drag) return;
    var dx = e.clientX - drag[0], dy = Math.min(0, e.clientY - drag[1]); drag = null;
    if (!dragged) return;
    card.classList.add('going');
    if (Math.hypot(dx, dy) > 60) {
      var k = 400 / Math.max(1, Math.hypot(dx, dy));
      card.style.transform = 'translate(' + dx * k + 'px,' + dy * k + 'px)'; card.style.opacity = 0;
      setTimeout(away, 200);
    } else { card.style.transform = card.style.opacity = ''; }
  }
  card.addEventListener('pointerup', let_go);
  card.addEventListener('pointercancel', let_go);
  card.addEventListener('click', function (e) {
    if (dragged) { dragged = false; return; }
    if (e.target.classList.contains('x')) { away(); return; }
    if (shown) open(shown.photo);
  });
  var down = null;
  // A tap on a photo opens it; on the red trail (v1.16) the dot jumps there, as a tap on the elevation profile does, flying or not.
  // BEFORE v1.16: a tap on the trail did nothing. WHY: Bart, 2026-12-20: "clicking on the red line does nothing for me".
  function jumpOrOpen(e) {
    var p = spot(e), b = $('stage3d').getBoundingClientRect(), hit;
    if (p) { open(p); return; }
    hit = scene3 && scene3.trailAt(e.clientX - b.left, e.clientY - b.top);
    if (hit) scene3.seek(hit.km / scene3.total, true);   // v1.34: the dot moves there, the view stays (BEFORE: the camera jumped behind it)
  }
  function spot(e) { var b = $('stage3d').getBoundingClientRect(); return scene3 && scene3.hit(e.clientX - b.left, e.clientY - b.top); }
  // v1.34: no tap after a gesture with two or more fingers (iPhone can send one when they lift)
  var touching = 0, multi = false;
  $('stage3d').addEventListener('pointerdown', function (e) {
    if ($('exag3d').contains(e.target) || $('stand3d').contains(e.target)) { down = null; return; }      // v1.37: the height button is no tap on the map; v1.38: nor Stand here
    if (e.pointerType === 'touch') { if (!touching) multi = false; if (++touching > 1) multi = true; } else multi = false;
    down = card.contains(e.target) || $('cards3d').contains(e.target) ? null : [e.clientX, e.clientY];
  }, true);
  ['pointerup', 'pointercancel'].forEach(function (n) { $('stage3d').addEventListener(n, function (e) { if (e.pointerType === 'touch') touching = Math.max(0, touching - 1); }, true); });
  $('stage3d').addEventListener('click', function (e) {
    if (multi) { down = null; return; }
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) { if (EDIT) { var b = $('stage3d').getBoundingClientRect(); editTap(spot(e), function () { return scene3.trailAt(e.clientX - b.left, e.clientY - b.top); }); } else jumpOrOpen(e); }
    down = null;
  });
  $('stage3d').addEventListener('pointermove', function (e) {
    if (e.pointerType === 'mouse' && !e.buttons) $('stage3d').style.cursor = !card.contains(e.target) && spot(e) ? 'pointer' : '';
  });

  // Edit mode, only with ?edit in the address, in both maps: tap a photo, then tap its right place on the trail. Every move is
  // a row in a Google Sheet (tools/apps-script/Code.gs), which gives undo, redo and the history.
  // v1.8 BEFORE: moves stayed on the device and were sent to Bart as a list. WHY: he wanted them live. NOW: saved at once, for everybody.
  var picked = null, who = null, log = [], places = {}, waiting = 0, line = Promise.resolve(), bars = [];
  try { who = JSON.parse(localStorage.getItem('editWho')); } catch (e) { /* asks again */ }
  function say(t) { $('cap3d').textContent = $('capmap').textContent = t || 'Tap a photo, then tap its right place on the trail'; }
  function toPx(lat, lon) {
    var k = 6378137;
    return [(lon * Math.PI / 180 * k + 15546880) / 55660 * W, (8721044 - k * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))) / 64848 * H];
  }
  function toLatLon(at) {
    var k = 6378137, my = 8721044 - at[1] / H * 64848;
    return { lat: +((2 * Math.atan(Math.exp(my / k)) - Math.PI / 2) * 180 / Math.PI).toFixed(5), lon: +((-15546880 + at[0] / W * 55660) / k * 180 / Math.PI).toFixed(5) };
  }
  // Puts every photo at its place in the sheet, or at its published place when the sheet has none.
  function applyPlaces(now) {
    var same = JSON.stringify(now) === JSON.stringify(places) && !waiting;
    places = now;
    if (same || !route) return;
    route.photos.forEach(function (p) {
      var m = now[p.photo];
      if (!p.home) p.home = { at: p.at, day: p.day, camp: p.camp };
      if (m) { p.at = toPx(m.lat, m.lon); p.day = m.day; delete p.camp; } else setPlace(p, p.home);
    });
    refreshMaps();
  }
  // v1.38: the way each photo faces when stood at ("Stand here"), from the sheet's Photo views tab; older sheets send none
  function applyViews(v) { if (v && route) route.photos.forEach(function (p) { if (v[p.photo]) p.view = v[p.photo]; }); }
  function setPlace(p, to) { p.at = to.at; p.day = to.day; if (to.camp) p.camp = to.camp; else delete p.camp; }
  function refreshMaps() { if (scene3) { scene3.refresh(); drawProfile(); } if (mv.open) redraw(); buttons(); }
  function livePlaces() {
    if (PLACES) fetch(PLACES).then(function (a) { return a.json(); }).then(function (d) { if (d.ok && !waiting) { applyPlaces(d.places); applyViews(d.views); } }).catch(function () { /* the published places stay */ });
  }
  // One request at a time, so moves land in the order they were made.
  function send(q) {
    waiting++;
    var job = line.then(function () {
      return fetch(PLACES, { method: 'POST', body: JSON.stringify(Object.assign({ name: who.name, code: who.code }, q)) }).then(function (a) { return a.json(); });
    });
    line = job.catch(function () { /* the next one still goes */ });
    return job.then(function (d) {
      waiting--;
      if (d.log) log = d.log;
      if (d.places && !waiting) { places = null; applyPlaces(d.places); }
      if (d.views) applyViews(d.views);
      if (d.error === 'wrong code') { who = null; ask('That code is not right. Try again.'); }
      if (!d.ok) throw new Error(d.error);
      return d;
    }, function (e) { waiting--; throw new Error('no connection'); });
  }
  function save(q, done) {
    if (!who) { ask(); return; }
    say('Saving…');
    send(q).then(function () { if (!waiting) say(done); }, function (e) {
      if (!waiting) { var back = places || {}; places = null; applyPlaces(back); }
      say('Not saved: ' + e.message);
    });
    buttons();
  }
  function ask(note) {
    if (note) $('whoNote').textContent = note;
    $('whoName').value = who ? who.name : $('whoName').value;
    if (!$('who').open) $('who').showModal();
  }
  $('who').querySelector('form').addEventListener('submit', function () {
    who = { name: $('whoName').value.trim(), code: $('whoCode').value.trim() };
    try { localStorage.setItem('editWho', JSON.stringify(who)); } catch (e) { /* asks again next time */ }
    hello();
  });
  $('whoNo').addEventListener('click', function () { $('who').close(); say('Looking only: press Undo, Redo or tap the trail to enter the code'); });
  function hello() {
    say('Connecting…');
    send({ action: 'hello' }).then(function () { say(''); }, function (e) { say('Not connected: ' + e.message); });
  }
  function km(to) { return to.km ? ', ' + to.km.toFixed(1) + ' km' : ''; }
  function move(to) {
    if (!who) { ask(); return; }
    var ll = toLatLon(to.at);
    setPlace(picked, { at: to.at, day: to.day });
    refreshMaps();
    save({ action: 'move', photo: picked.photo, title: picked.title, day: to.day, lat: ll.lat, lon: ll.lon }, 'Saved: day ' + to.day + km(to) + '. Tap again to adjust, or pick another photo.');
  }
  function mine(p) { return log.filter(function (r) { return r.photo === p.photo; }); }
  function undoable() {      // the picked photo's last move; with none picked, the last move of all
    var list = (picked ? mine(picked) : log).filter(function (r) { return !r.undone; });
    return list[list.length - 1];
  }
  function redoable() {
    if (!picked) return null;
    var list = mine(picked), k = -1;
    list.forEach(function (r, i) { if (!r.undone) k = i; });
    return list[k + 1];
  }
  function buttons() {
    bars.forEach(function (b) { b.undo.disabled = !!waiting || !undoable(); b.redo.disabled = !!waiting || !redoable(); });
  }
  function pick(photo, go) {
    picked = photo; queue = [];
    if (scene3 && v3.open) {
      if (flight.flying) scene3.toggle();
      if (go) scene3.goTo(photo);
      put({ photo: photo, camp: photo.camp });
    } else if (mv.open) {
      var c = photo.camp ? route.camps[photo.camp - 1] : onTrail(photo);
      if (go) { if (s < 0.5) s = 0.5; x = stage.clientWidth / 2 - c[0] * s; y = stage.clientHeight / 2 - c[1] * s; }
      place();
    }
    buttons();
    // BEFORE v1.21: "Photo 26, <title>"; the title now starts with the number itself. Panoramas keep their word.
    say((/(\d+)\.jpg$/.test(photo.photo) ? '' : 'Panorama, ') + photo.title + ': tap its right place on the trail');
  }
  function editTap(hit, find) {
    if (hit && hit !== picked) { pick(hit); return; }
    if (!picked) return;
    var to = find();
    if (to) move(to); else say('That spot is not on the trail. Tap closer to the red line.');
  }
  function step(d) {
    if (!route) return;
    var all = route.photos, i = all.indexOf(picked);
    pick(all[((i < 0 ? (d > 0 ? -1 : 0) : i) + d + all.length) % all.length], true);
  }
  function undo(which) {
    if (!who) { ask(); return; }
    var r = which === 'undo' ? undoable() : redoable();
    if (!r) return;
    var p = route.photos.find(function (q) { return q.photo === r.photo; });
    if (p !== picked) pick(p, true);
    save({ action: which, photo: r.photo }, (which === 'undo' ? 'Undone: ' : 'Redone: ') + p.title);
  }
  function history() {
    if (!who) { ask(); return; }
    var list = (picked ? mine(picked) : log).slice().reverse(), box = $('histList');
    $('histTitle').textContent = picked ? picked.title : 'All moves';
    $('histHome').hidden = !picked;
    box.textContent = list.length ? '' : 'No moves yet.';
    list.forEach(function (r) {
      var b = document.createElement('button'), small = document.createElement('small'), p = route.photos.find(function (q) { return q.photo === r.photo; });
      b.type = 'button';
      b.textContent = (picked || !p ? '' : p.title + ': ') + (r.lat ? 'day ' + r.day + ', ' + r.lat.toFixed(5) + ', ' + r.lon.toFixed(5) : 'original place');
      small.textContent = new Date(r.time).toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short' }) + ', ' + r.who + (r.undone ? ' (undone by ' + r.undone + ')' : '') + (picked ? '. Tap to put it back here' : '');
      b.append(small);
      b.addEventListener('click', function () {
        $('hist').close();
        if (!picked) { if (p) pick(p, true); return; }
        if (r.lat) move({ at: toPx(r.lat, r.lon), day: r.day }); else original();
      });
      box.append(b);
    });
    $('hist').showModal();
  }
  function original() { save({ action: 'move', photo: picked.photo, title: picked.title, lat: null }, 'Back at its original place'); }
  $('histHome').addEventListener('click', function () { $('hist').close(); original(); });
  $('histNo').addEventListener('click', function () { $('hist').close(); });
  if (EDIT) {
    [mv, v3].forEach(function (dialog) {
      var bar = document.createElement('div'), made = {};
      bar.className = 'ctl five';
      [['prev', '\u2190', 'Previous photo', function () { step(-1); }], ['undo', 'Undo', '', function () { undo('undo'); }], ['redo', 'Redo', '', function () { undo('redo'); }],
        ['history', 'History', '', history], ['next', '\u2192', 'Next photo', function () { step(1); }]].forEach(function (d) {
        var b = made[d[0]] = document.createElement('button');
        b.type = 'button'; b.textContent = d[1]; if (d[2]) b.setAttribute('aria-label', d[2]);
        b.addEventListener('click', d[3]); bar.append(b);
      });
      dialog.querySelector('.cap').after(bar);
      bars.push(made);
    });
    $('flyrow').hidden = true;      // room for the edit buttons on phones
    // BEFORE v1.18: no way out of edit mode but editing the address. WHY: Bart, 2026-12-20: "there's no way out of edit mode".
    // NOW: Close says "Done" in edit mode and leaves it, after any save still on its way. v1.19 (Bart: "Close take you right out of 3D"):
    // BEFORE: Done went to the normal page at the map section. NOW: it reopens the same view (3D or map) in normal mode.
    ['mapClose', 'close3d'].forEach(function (id) {
      $(id).textContent = 'Done';
      $(id).addEventListener('click', function () {
        var go = function () { location.href = location.pathname + '?view=' + (id === 'close3d' ? '3d' : 'map'); };
        line.then(go, go);
      });
    });
    buttons();
  }
  function startEdit() {
    if (!EDIT) return;
    if (who) { if (!log.length) hello(); else say(''); } else { say(''); ask(); }
    if (wanted && route) {        // v1.17: the photo the viewer's "Edit place" asked for
      var p = route.photos.find(function (q) { return q.photo === 'img/photos/' + wanted + '.jpg'; });
      wanted = null; if (p) pick(p, true);
    }
  }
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
  // Pauses in the flight: a toggle and a length, both remembered on this device; on, 2 s at first (Bart).
  // BEFORE v1.13: one button cycling none/1/2/3/5/10 s (v1.11, 3 s first). WHY: Bart, 2026-12-20: "i don't like the click cycle for pauses.
  // need a pauses toggle and dropdown for time", "default 2". NOW: Pauses toggle + 1/2/3/5/10 s dropdown, on and 2 s first.
  var pauseOn = true, pauseSec = 2;
  try {
    if (localStorage.getItem('pauseOn') === '0') pauseOn = false;
    var ps = +localStorage.getItem('pauseLen'); if ([1, 2, 3, 5, 10].indexOf(ps) >= 0) pauseSec = ps;
  } catch (e) { /* the defaults */ }
  function pauseSet(save) {
    $('pauses').setAttribute('aria-pressed', pauseOn); $('pauseLen').value = pauseSec; $('pauseLen').disabled = !pauseOn;
    if (scene3) scene3.setPause(pauseOn ? pauseSec : 0);
    if (save) try { localStorage.setItem('pauseOn', pauseOn ? '1' : '0'); localStorage.setItem('pauseLen', pauseSec); } catch (e) { /* this visit only */ }
  }
  pauseSet(false);
  $('pauses').addEventListener('click', function () { pauseOn = !pauseOn; pauseSet(true); });
  $('pauseLen').addEventListener('change', function () { pauseSec = +this.value; pauseSet(true); });
  window.addEventListener('resize', function () { if (v3.open) drawProfile(); });
  $('close3d').addEventListener('click', function () { v3.close(); });
  v3.addEventListener('close', function () { if (scene3) scene3.pause(); });
  // v1.17: after the viewer's "Edit place" (?edit&photo=N&view=3d|map): open that view; startEdit() then picks the photo.
  // v1.19: ?view=3d|map alone (from Done in edit mode) opens that view in normal mode.
  var wanted = EDIT && (location.search.match(/[?&]photo=(\d+)/) || [])[1], view = (location.search.match(/[?&]view=(3d|map)\b/) || [])[1];
  if (view) {
    if (view === '3d') $('open3d').click();
    else {
      var bm = document.querySelector('.bigmap'), r = bm.getBoundingClientRect();
      bm.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
    }
  }
}());
