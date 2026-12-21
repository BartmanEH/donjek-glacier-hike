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

v1.6:
- Titles under the gallery photos (two across on phones).
- Dark/light switch in the header. Dark is always the default; only a choice of light is remembered (localStorage).
- Camp signs are a tent and 1 to 8 (no leading zeros), also in the camp table.
- Zoomable map: tiles in `img/topo/` (`tools/make_tiles.py`, levels 1200 to 9600 px wide) on a canvas in `site.js`, with the track and
  signs drawn live from `img/route.json` (`tools/make_topo.py`), so they stay sharp. Replaces `img/route-large.jpg` (v1.5).
- 3D view (`view3d.js`, loaded on the first click): the map over real terrain at true scale (`img/terrain/`, made by
  `tools/make_terrain.py`; heights agree with the camp table within 20 m), library three.js r170 in `lib/` (imports made relative).
- Fly-through in the 3D view: play, speed, and the elevation profile as a timeline. The first stretch from the
  car comes from the raw log ("Scanned Maps/Kluane Route (Active Log).plt"), the fourth piece in `tools/track.json`. "Day" in the caption counts camps passed (8 camps, 9 days).
  It stops 3 seconds at every camp and carries on by itself.
- Photo flags in the 3D view: places in `tools/photos.json`, from the long stops in the raw GPS log (local time = UTC - 7) matched to
  the trip diary; entries marked "guess" are placed by the story. Move one by changing its `at`, then run `tools/make_topo.py`.
- Moving photos: see "Photo places" under v1.8.

v1.7: camp photos stand on the camp flags in the 3D view (close by: photo with the tent sign on its top edge).
The zoomable map shows the photos at the same places (`photos()` in `site.js`): camera icons, opening up to thumbnails as you zoom in.

v1.8: photo places, edited live. Open the page with `?edit`: in either map tap a photo, then tap its place on the trail. Undo, Redo and
History are per photo (with none picked: the last move of all). Saved in the Google Sheet "Donjek Glacier hike photo locations" by its script
`tools/apps-script/Code.gs` (web app, run as Bart, access "Anyone"; its address is `PLACES` in `site.js`). The log is one row per move.
Anyone can read the places; saving needs the edit code (Script Properties, `EDIT_CODE`, never in this repository).
If the sheet can't be reached the page uses the published places in `img/route.json`.
After changing Code.gs: paste it in the sheet's editor, then Deploy > Manage deployments > edit > New version (the address stays the same).

v1.9: Satellite button on the zoomable map (− Satellite Close +): Esri World Imagery tiles (`esri()` in `site.js`, levels 9 to 17) instead of the
topo tiles, with Esri's required credit ("Powered by Esri" and the sources, from the service's copyrightText) shown only on satellite. The key
(`ESRI` in `site.js`) is from Bart's free ArcGIS Location Platform account (BartmanEH): a "private application" key, so Esri can't limit it to this
site; it may only read basemaps and the account has no billing, so a copied key can at worst use up the month's free tiles. **It expires about
2027-12-20**: make a new key before then and replace `ESRI`.
The 3D view has the same button (also v1.9): `satCanvas()` in `site.js` stitches Esri level 13 over the map's frame (168 tiles, about 2900 x 3400 px,
loaded with crossOrigin; Esri allows it) and `setMap()` in `view3d.js` swaps it onto the terrain. Close up in the flight it is about as sharp as the topo.

v1.10: satellite is the default in both views (Bart's choice); the button says "Topo" to switch to the topo map and "Satellite" to switch back.
The 3D view fetches the satellite picture while the mountains load, then switches to it.

v1.11: pauses in the flight are a setting: the "Pause 3 s" button (flight row: Slower, Fly the trail, Pause, Faster) cycles No pauses, 1, 2, 3, 5,
10 s; it pauses at every camp AND photo (before: 3 s at camps only), starts at 3 s and is remembered on the device (localStorage `pauseSec`).

v1.12: sharper 3D satellite: `satLevel()` picks Esri level 14 (about 5 m a pixel, one 5900 x 6900 px texture, about 650 tiles) where the GPU takes
8192 px textures and it isn't an iPhone/iPad (Safari caps a canvas at 16.7 million pixels); else level 13 (about 10 m). The source here is WorldView-2,
2019-09-08, 0.5 m, which Esri serves at 1.2 m (level 17, what the 2D map shows close up); level 17 in 3D would need tiles loaded near the camera.

v1.13: the pause button became a "Pauses" toggle (filled yellow when on) and a length dropdown (1, 2, 3, 5, 10 s) in the same column; on and 2 s
at first (Bart's choice), both remembered on the device (localStorage `pauseOn`, `pauseLen`).
v1.14: the dropdown draws its own yellow chevron, 7 px in from the right edge (the browser's sat tight against it).
v1.15: zoom and tilt during the flight: + / − and the wheel move the chase camera nearer or further behind the dot (`back`, 0.4 to 4 times);
dragging up tilts it up toward the mountains, down tilts back down (`lift`, up to about 45° up). Both stay for the next flight; pausing hands the
camera back to the free view. Before, + / − were disabled and drags did nothing while flying.
v1.16: a tap on the red trail in the 3D view jumps the dot there (`jumpOrOpen()` in `site.js`, using `trailAt()`), flying or not, like a tap on the
elevation profile; where the trail passes a spot twice, the pass nearer the dot wins. A tap on a photo still opens it.
v1.17: "Edit place" button in the big photo view (photos with a place, not in edit mode): reloads as `?edit&photo=N&view=3d|map`, opens the
view the photo came from and picks the photo, so only its new spot on the trail is left to tap. Typing `?edit` still works too.
v1.18: in edit mode the map's and the 3D view's Close button says "Done" and leaves edit mode (normal page at the map, after any save on its way).
v1.19: Done reopens the same view (3D or map) in normal mode (`?view=3d|map`) instead of dropping you on the page.
v1.20: photos within 200 m of each other in the 3D view stand side by side on one pole (before: only the first got a flag, the others
only through the viewer's arrows; Bart's two "Crossing Chert Creek" photos, 26 and 27, showed as one).
v1.21: photo numbers in front of the titles everywhere (added by `site.js` from the file name; the panoramas have none).
Satellite year picker on both maps (`YEARS` in `site.js`): 2019 (today's Esri picture), 2012 (2012-09-02, 0.5 m; nothing along the east edge, filled with
the older one) and "About 2000" (15 m Landsat mosaic; Esri only gives a nominal date, 1999-01-15). The two old ones come from Esri's archive, World
Imagery Wayback, release 10 (2014-02-20), which needs no key. The archive has 200 releases but no other clean picture of this area: the 2017 release is a
cloudy patchwork of 2011 to 2016, and everything from 2020 on is the 2019 pictures (checked 2026-12-20). The terrain's heights are separate data
(`img/terrain/heights.bin`), so any picture can be laid over them.
v1.40: the Google Earth links are now a card between the map and the camp spots (BEFORE: text in the map caption): picture `img/google-earth.jpg` (Bart's screenshot of Atlas Pass, cropped), which opens his shared project at about that view, and two buttons, Open Google Earth and Download KML.

v1.39: the map caption links Bart's shared Google Earth project (made from `donjek-hike.kml`, kept in his Google Drive) and offers the KML file for download. The project is a copy: after moving photos, rerun `tools/make_kml.py` and Bart re-imports it.

Google Earth file (2026-12-21, no site change): `donjek-hike.kml` (served at `/donjek-hike.kml`, not linked from the page) has the GPS trail, the car, camps 1 to 8 and the 42 photos (thumbnail and text, linking to the site's pictures), opening on Atlas Pass from the north-east. Made by `python3 tools/make_kml.py`, which takes the photo places from the live sheet (else `tools/photos.json`): run it again after moving photos.

v1.38.2: "New version: tap to reload" works on any address: the tap also refreshes the page's own address (e.g. `/?view=3d`, or the site's `/donjek-glacier-hike/`), which the browser caches apart from `index.html`; before, the reload could bring the old page and the note back. A page still on v1.38.1 or older needs one ordinary reload to get this.

v1.38.1: Stand here keeps the usual controls (Bart: "none of the normal controls work in that mode"). It only moves the camera to the photo's spot, 100 m up (lower, the nearby ground was a blur filling the screen), facing the saved view or else the most open way, 8 degrees down; drag, pinch and two fingers work as anywhere, Back returns. (v1.38 had a look-around-in-place mode with the usual controls off.) Also: the photo card no longer stacks a new × on each photo.

v1.38, steep ground that looks steep (Bart, of photo 33 in Atlas Pass: "it's so steep, i'm still not getting that impression"):
- Sun shading: the terrain (map, border, ice wall patch) is lit by a sun in the south-south-west, 35 degrees up; flat ground keeps its colour, faces toward the sun lighten and faces away darken (up to about half). Normals come from the height grids (`gridNormals` in `view3d.js`); the shader (`sunlit`) stretches them with the height button. The border's own north-west relief colours are gone (one earth colour, lit the same way).
- Stand here: under the 3D photo card. The camera goes to the photo's spot, facing the photo's saved view or along the trail; Back returns to the view before. Flying, the profile or a photo's goTo leave it too. (How it moves: see v1.38.1.)
- Save view (edit mode, while standing): the facing (heading from north, pitch, lens) goes to the sheet's new tab "Photo views" (one row per save, the last one counts; created by the script on the first save). Everybody's page reads them with the places. Needs the new `tools/apps-script/Code.gs` pasted and deployed as a New version.

v1.37, the 3D terrain from ArcticDEM (Bart: Atlas Pass "doesn't seem steep enough"):
- Heights: ArcticDEM mosaic v4.1, 10 m (tile 43_09, Polar Geospatial Center), by `tools/make_dem.py`: `heights.bin` now 1279 x 1491 (a point every 21 m; was 640 x 746 at 42 m from coarser free tiles), `border.bin` at 42 m from the same source. Moved by -1.4 m to agree with the old heights; camps within 19 m of the camp table. The ground at the trail in Atlas Pass now 29-46 degrees (was 21-40; ArcticDEM's own 10 m: 39-50). The source tile (285 MB) is not in the repo; the tool says where it is.
- The fine and the coarse grids meet without gaps: the fine edge's odd points lie halfway between their neighbours. The big arrays are let go once they are on the graphics card.
- The ice wall patch (`tools/make_toe.py`) is rebuilt on the new grid: a point every 5.25 m (was 6 m), 801 x 961; TOE in `view3d.js` is 320, 1068, 200, 240, 4.
- Height button (top left of the 3D view, the version under it): 1x (true scale), 1.5x, 2x, 3x, remembered (localStorage `exag`). The terrain is stretched; the trail, signs, photo flags, dot and camera follow. The elevations in the caption and the profile stay true.

v1.36: the 2D map opens with the whole track in view (was: half size, centred where the page's map was tapped). Both maps reach 10 km beyond the topo map's frame: the 3D border is now 10 km (`border.bin` 1120 x 1226, B = 240 in `tools/make_border.py` and `view3d.js`), and the 2D map has the same 10 km of Esri satellite all round (`PAD` in `site.js`), in Topo mode too; zooming out and moving reach it.

v1.35: a 5 km border all around the 3D block (the trail came within 1.7 to 2.5 km of its edges): `img/terrain/border.bin` (880 x 986, `tools/make_border.py`, same 42 m grid and height tiles as `heights.bin`, whose 640 x 746 it copies so the two meet point for point), drawn as a ring around the map's own terrain, with the block's walls at its outer edge. Its picture is Esri satellite in both Topo and Satellite (the topo map covers only the map's frame), one level coarser than the map's (two on iPhone and iPad, for Safari's canvas limit); 2012 uses 2000's. Shaded relief until it loads. The Esri credit stays on in Topo. The 3D view starts from the north-east (car nearest, glacier at the far end), the view Bart had turned to. The map on the page is now the satellite map (`img/route-sat.jpg`, 1000 x 1165), drawn by the big map itself at the old picture's scale: Esri 2019 picture, trail, camps, car and camera pins. The credit "Esri, Earthstar Geographics" is written in its bottom right corner (Helvetica 22 px, ImageMagick): at this detail Esri's attribution service names only Earthstar Geographics for the area (Vantor from level 14 on), and Esri asks for its name and the sources on or next to the picture. The topo picture `img/route.jpg` stays in the repo. To redo it: open the big map with its stage set to 500 x 583 CSS px at device pixel ratio 2 and the whole map fitted (s = 500/4800, x = y = 0), Esri tiles loaded with crossOrigin, and save the canvas.

v1.34: a tap on the red trail in the 3D view counts only right on the line (16 px), never after a two-finger gesture, and when not flying it moves only the dot: the view stays, and "Fly the trail" starts there with the camera behind it. The elevation profile still puts the camera behind the dot. On touch screens the 3D view stops when the fingers stop (no glide afterwards), and after a two-finger slide or pinch the last finger to lift no longer turns the view. The mouse keeps its glide.

v1.33: the page loads `style.css`, `site.js` and `view3d.js` with `?v=<version>`, so each new version makes phones fetch the new files. Safari on Bart's iPhone had kept the v1.30 scripts through v1.31 and v1.32 (no version in the corner, no two-finger pan). When publishing, change the version in index.html in all three places: the footer and the two `?v=`.

v1.32: two fingers slide the 3D map through the site's own touch code (the one that does the pinch), not three.js's, which still did nothing on Bart's iPhone. One finger turns the view, as before.

v1.31: the version shows in small grey text in the top left corner of the map and the 3D view. Two fingers slide the 3D map again (v1.30 had switched that off by mistake: three.js ignores a pan-only setting for two fingers).

v1.30: in 3D (not flying) a pinch is now a lens zoom, as in the flight: the middle of the picture grows (up to 6x) and the camera stays where it is; pinching out at normal zoom moves the camera back. Two fingers still slide the map, one finger still turns it (Bart, on his iPhone: "all pinch does is change the altitude"). The mouse wheel is unchanged.

v1.29: in 3D, at every touch the point the view turns and zooms around moves to the ground in the middle of the screen, so a pinch after a pan or tilt zooms toward what is in the middle instead of flying off (Bart, on his iPhone: pan to the toe, tilt, pinch).

v1.28: in 3D (not flying) a pinch zooms on the middle of the view instead of toward the fingers, which moved the view (Bart, on his phone). The mouse wheel still zooms toward the pointer.

v1.27: when a newer version is live than the one the page loaded, a note at the top says "New version vX: tap to reload"; a tap fetches the newest files past the phone's cache and reloads, × hides it. Checked on opening and on coming back to the page (one small request each time).

v1.26: while flying, a pinch or the mouse wheel now zooms like a lens (0.5x to 4x) instead of moving the camera behind the dot, which looked like a tilt on a phone (Bart). When the flight stops the zoom turns into the same view at normal zoom.

v1.25: in 3D, photos show as pictures within 12 km of the camera (before 7 km); further away they stay camera icons.

v1.24: the bottom row of both the 2D map and the 3D view is now year | Topo/Satellite | Close | camera (Bart: "replace the +/- with the year and photo buttons").
The year picker left the top left corner; it is dimmed on Topo, and "About 2000" reads "~2000" to fit. The camera turns the photo cards off and on in 3D and the photo pins
in 2D (each remembered on the device; camp signs and the 3D photo flags still open their photos; edit mode always shows the pins). Zoom is by pinch, wheel, double-click or keys;
a pinch now also moves the flight camera nearer or further (before, only − and + could on a phone).

v1.23: in the 3D view the photo card (top right) can be swiped away, sideways or up, or put away with its ×, to see the view behind it; the next photo along the trail still comes up. (Brian, 2026-12-20, on his phone.)

v1.22: the ice wall at the glacier toe in 3D. `img/terrain/toe.bin` (`tools/make_toe.py`) has heights every 6 m for 4.2 x 5 km around the toe, from the
ArcticDEM strip of 2019-09-08 (2 m, Polar Geospatial Center), made from the same satellite pictures as Esri's 2019 imagery, so wall and picture fit. The
42 m grid had turned the wall (43 m at photo 24) into a ramp. Shown only with the 2019 picture, with sharper satellite tiles there and shading on
steep faces only. Other dates exist (2013, 2016, 2022, 2024, partly with gaps); nothing that fine exists for 2003.

Local preview: `python3 -m http.server 8766 --bind 127.0.0.1`
