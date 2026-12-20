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
}());
