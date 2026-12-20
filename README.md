# Donjek Glacier hike

One-page static site about the 2003 hike in Kluane National Park, Yukon. Moved from Wix
(`bstassen.wixsite.com/donjek-glacier-hike`, 2014, still up), December 2026. GitHub Pages, served from `main`:
https://bartmaneh.github.io/donjek-glacier-hike/ (linked from both innoengserv.com menus).

- `index.html`: all content. A gallery photo is one `<a class="shot">` line: full photo, title, text, thumbnail (480 x 320).
- `style.css`, `site.js`: look, photo viewer, footer year. No build step, no dependencies; fonts (Anton, Basic) come from Google Fonts.
- `img/photos`, `img/thumbs`: the 42 gallery pictures in the Wix order. 41 and 42 are the panoramas (full versions: `img/panorama-*.jpg`).

Changed from the Wix site: five pages became one; the contact form became four profile links with icons (v1.1) (Pages can't receive
forms); the panoramas' white stitching edges are black; three caption typos fixed. Added in v1.2 from innoengserv.com `kluane/kluane.htm`:
the camp spot table and two details (rocks fell twice; the sheep was along Duke River). Bump `#version` in the footer with each change.

v1.3: the Yukon GIF became two SVG maps, drawn by `tools/make_maps.py` from Natural Earth outlines. The green
shape is the National Park plus the Park Reserve (`tools/kluane.geojson`, from the
Government of Canada map service); the red dot is the centre of our loop.

v1.4: the route map shows the park boundary, drawn by `tools/make_route.py` on `img/route-original.jpg` (the map as it was
before). The line is the dashed boundary printed on the topo map (Bart's choice), not
today's official one, which leaves the dashes at the Duke River.

v1.5: new route map from the Government of Canada digital topo map plus terrain shading, with the 2003 GPS track
(`tools/make_topo.py`). `img/route.jpg` is on the page; a click opens `img/route-large.jpg` (4800 x 5592) in its own zoom and
drag viewer (`#mapview`). The v1.4 map is kept for posterity as `img/route-2003.jpg`, linked under the new one.

Local preview: `python3 -m http.server 8766 --bind 127.0.0.1`
