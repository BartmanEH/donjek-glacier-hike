"""Makes donjek-hike.kml: the hike for Google Earth (Bart, 2026-12-21, to compare the site's 3D view with Google Earth).
In it: the GPS trail in walking order (red), the car, camps 1 to 8 (with the night), the photos at their places (each with its thumbnail
and text from the site), and a first view of Atlas Pass from the north-east.
Photo places: the live sheet's (the site's web app, as everybody sees them), else tools/photos.json. Pictures link to the live site.
Run: python3 tools/make_kml.py   (writes donjek-hike.kml in the repository's top folder)"""
import html, json, math, os, re, urllib.request
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SITE = 'https://bartmaneh.github.io/donjek-glacier-hike/'
A, X0, Y1, MW, MH, W, H = 6378137, -15546880, 8721044, 55660, 64848, 4800, 5592
def ll(p):                     # map pixels (the site's 4800 x 5592 frame) to lat, lon
    mx = X0 + p[0] / W * MW; my = Y1 - p[1] / H * MH
    return math.degrees(2 * math.atan(math.exp(my / A)) - math.pi / 2), math.degrees(mx / A)
route = json.load(open(os.path.join(R, 'img/route.json')))
track = json.load(open(os.path.join(R, 'tools/track.json')))          # [loop 1, loop 2 (ends at the car), day 1 up Burwash Creek, from the car]
walk = track[3] + track[2] + track[0] + track[1]
photos = json.load(open(os.path.join(R, 'tools/photos.json')))
page = open(os.path.join(R, 'index.html'), encoding='utf-8').read()
shots = {m[0]: (html.unescape(m[1]), html.unescape(m[2])) for m in re.findall(r'<a class="shot" href="([^"]+)" data-title="([^"]*)" data-text="([^"]*)"', page)}
places = {}
try:
    url = re.search(r"var PLACES = '([^']+)'", open(os.path.join(R, 'site.js')).read()).group(1)
    places = json.load(urllib.request.urlopen(url, timeout=30)).get('places', {})
except Exception as e:
    print('sheet not reached, published places used:', e)
NIGHT = ['June 26', 'June 27', 'June 28', 'June 29', 'June 30', 'July 1', 'July 2', 'July 3']
x = lambda s: html.escape(str(s), quote=False)
def mark(name, style, lat, lon, text=''):
    return f'<Placemark><name>{x(name)}</name><styleUrl>#{style}</styleUrl>' + (f'<description><![CDATA[{text}]]></description>' if text else '') + \
           f'<Point><coordinates>{lon:.5f},{lat:.5f},0</coordinates></Point></Placemark>'
out = []
car = ll(route['car']); out.append(mark('Car', 'car', *car, 'Where we parked, at Burwash Creek.'))
camps = [mark(f'Camp {i + 1}', 'camp', *ll(p), f'Night of {NIGHT[i]}') for i, p in enumerate(route['camps'])]
pics = []
for p in photos:
    f = p['photo']; t, text = shots.get(f, (f, ''))
    n = re.search(r'(\d+)\.jpg$', f); name = (n.group(1).lstrip('0') + '. ' if n else 'Panorama: ') + t
    if f in places: lat, lon = places[f]['lat'], places[f]['lon']
    elif p.get('camp'): lat, lon = ll(route['camps'][p['camp'] - 1])
    else: lat, lon = p['at']
    thumb = SITE + f.replace('photos/', 'thumbs/')
    pics.append(mark(name, 'photo', lat, lon, f'<a href="{SITE + f}"><img src="{thumb}" width="320"></a><br>{x(text)}'))
# 2026-12-21 BEFORE: the document's description had an <a href> link. WHY: Google Earth on the web shows that code as text. NOW: the plain address.
line = ' '.join(f'{q[1]:.5f},{q[0]:.5f},0' for q in walk)
kml = f'''<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
<Document>
<name>Donjek Glacier hike, 2003</name>
<description>The 9-day loop from Burwash Creek to the Donjek Glacier and back over Atlas Pass. Site: {SITE}</description>
<LookAt><longitude>-139.262</longitude><latitude>61.205</latitude><altitude>0</altitude><heading>225</heading><tilt>70</tilt><range>9000</range><altitudeMode>relativeToGround</altitudeMode></LookAt>
<Style id="trail"><LineStyle><color>ff0000e0</color><width>4</width></LineStyle></Style>
<Style id="camp"><IconStyle><scale>1.1</scale><Icon><href>http://maps.google.com/mapfiles/kml/shapes/campground.png</href></Icon></IconStyle></Style>
<Style id="car"><IconStyle><scale>1.1</scale><Icon><href>http://maps.google.com/mapfiles/kml/shapes/parking_lot.png</href></Icon></IconStyle></Style>
<Style id="photo"><IconStyle><scale>0.8</scale><Icon><href>http://maps.google.com/mapfiles/kml/shapes/camera.png</href></Icon></IconStyle><LabelStyle><scale>0</scale></LabelStyle></Style>
<Placemark><name>Trail (GPS)</name><styleUrl>#trail</styleUrl><LineString><tessellate>1</tessellate><altitudeMode>clampToGround</altitudeMode><coordinates>{line}</coordinates></LineString></Placemark>
{out[0]}
<Folder><name>Camps</name>{''.join(camps)}</Folder>
<Folder><name>Photos</name>{''.join(pics)}</Folder>
</Document>
</kml>
'''
open(os.path.join(R, 'donjek-hike.kml'), 'w', encoding='utf-8').write(kml)
print(len(walk), 'trail points,', len(camps), 'camps,', len(pics), 'photos,', len(places), 'from the sheet')
