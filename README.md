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
shape is the National Park plus the Park Reserve (`tools/kluane.geojson`, Open Government Licence - Canada.
Bart didn't want the credit line on the page: it is the Yukon map's hover text, a comment in both SVGs, and here:
"Contains information licensed under the Open Government Licence – Canada",
https://open.canada.ca/en/open-government-licence-canada); the red dot is the centre of our loop.

Local preview: `python3 -m http.server 8766 --bind 127.0.0.1`
