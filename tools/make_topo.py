"""Draws the route on today's topo map: img/route.jpg (on the page) and img/route-large.jpg (opens on a click).
Run: python3 tools/make_topo.py <folder with topo-s.png, topo-h.png, relief-m.png>   (needs ImageMagick)
The three pictures come from the Government of Canada map services, all for the area BOX (EPSG:3857):
  topo-s  1000x1165 and topo-h 4800x5592: maps.geogratis.gc.ca/wms/toporama_en (topo-s without feature_names; topo-h in four
          pieces, because the service stops at 4096 px, joined where the overlaps are identical)
  relief-m 1840x2144: maps.geogratis.gc.ca/wms/elevation_en, layer cdem.color-shaded-relief (made grey here)
track.json is the 2003 GPS log ("Kluane Route (Active Log) edited joined.plt")."""
import json, math, os, subprocess, sys
D = os.path.dirname(os.path.abspath(__file__)); I = os.path.join(D, '..', 'img', ''); SRC = sys.argv[1]
R = 6378137; BOX = (-15546880, 8656196, -15491220, 8721044)
FONT = '/System/Library/Fonts/Supplemental/Arial Bold.ttf'
CAR = (61.39697, -139.236)
CAMPS = [(61.36838,-139.340),(61.33783,-139.465),(61.28912,-139.567),(61.20884,-139.489),(61.15759,-139.333),(61.16735,-139.306),(61.22268,-139.209),(61.29937,-139.289)]
NAMES = [('Mount Hoge',61.240,-139.399,'#3b2a1a'),('Amphitheatre Mtn',61.3142,-139.390,'#3b2a1a'),('Wade Mtn',61.3206,-139.563,'#3b2a1a'),
         ('Landmark Mtn',61.1687,-139.225,'#3b2a1a'),('Expectation Pass',61.1645,-139.383,'#3b2a1a'),('Burwash Uplands',61.334,-139.345,'#3b2a1a'),
         ('Donjek Glacier',61.168,-139.545,'#0d4a7a'),('Donjek River',61.150,-139.452,'#0d4a7a')]
CARPATH = 'M18.92 6.01C18.72 5.42 18.16 5 17.5 5L6.5 5C5.84 5 5.29 5.42 5.08 6.01L3 12L3 20C3 20.55 3.45 21 4 21L5 21C5.55 21 6 20.55 6 20L6 19L18 19L18 20C18 20.55 18.45 21 19 21L20 21C20.55 21 21 20.55 21 20L21 12Z'
def draw(topo, out, W, H, k, names, quality):
    def px(la, lo):
        x = R * math.radians(lo); y = R * math.log(math.tan(math.pi / 4 + math.radians(la) / 2))
        return (x - BOX[0]) / (BOX[2] - BOX[0]) * W, (BOX[3] - y) / (BOX[3] - BOX[1]) * H
    d = ''
    for seg in json.load(open(os.path.join(D, 'track.json'))):
        last = None
        for p in seg:
            q = px(*p)
            if last and math.hypot(q[0] - last[0], q[1] - last[1]) < k: continue
            d += f"{'L' if last else 'M'}{q[0]:.1f} {q[1]:.1f} "; last = q
    m = ['fill none stroke-linejoin round stroke-linecap round',
         f"stroke '#ffffffd0' stroke-width {7*k} path '{d}'", f"stroke '#d60000' stroke-width {3.6*k} path '{d}'",
         f"font '{FONT}' text-anchor middle"]
    if names:
        for n, la, lo, c in NAMES:
            x, y = px(la, lo)
            m += [f"font-size {19*k} fill white stroke '#ffffffc0' stroke-width {5*k} text {x:.1f},{y:.1f} '{n}'", f"stroke none fill '{c}' text {x:.1f},{y:.1f} '{n}'"]
    for i, c in enumerate(CAMPS, 1):
        x, y = px(*c); w, h = 21 * k, 13 * k
        m += [f"fill '#ffef4f' stroke black stroke-width {2.5*k} roundrectangle {x-w:.1f},{y-h:.1f} {x+w:.1f},{y+h:.1f} {6*k},{6*k}",
              f"font-size {20*k} stroke none fill black text {x:.1f},{y+7.2*k:.1f} '00{i}'"]
    x, y = px(*CAR); r = 21 * k; s = 1.45 * k     # car parking: white car on a blue sign
    m += [f"fill '#1565c0' stroke white stroke-width {3*k} roundrectangle {x-r:.1f},{y-r:.1f} {x+r:.1f},{y+r:.1f} {7*k},{7*k}",
          f"push graphic-context translate {x-12*s:.2f},{y-12.8*s:.2f} scale {s},{s} stroke none fill white path '{CARPATH}' fill '#1565c0' "
          "path 'M5 11L6.5 6.5L17.5 6.5L19 11Z' circle 6.5,14.5 6.5,16 circle 17.5,14.5 17.5,16 pop graphic-context"]
    mvg = os.path.join(SRC, 'route.mvg'); open(mvg, 'w').write('\n'.join(m))
    subprocess.run(['magick', os.path.join(SRC, 'relief-m.png'), '-resize', f'{W}x{H}!', '-blur', f'0x{W/1600:g}', '-colorspace', 'gray', '-evaluate', 'multiply', '1.5',
        '-evaluate', 'multiply', '0.42', '-evaluate', 'add', '58%', '-colorspace', 'sRGB', '-type', 'TrueColor', os.path.join(SRC, topo), '-compose', 'multiply', '-composite',
        '-compose', 'over', '-draw', '@' + mvg, '-sampling-factor', '4:4:4', '-interlace', 'JPEG', '-quality', str(quality), I + out], check=True)
draw('topo-s.png', 'route.jpg', 1000, 1165, 1.15, True, 86)
draw('topo-h.png', 'route-large.jpg', 4800, 5592, 2.2, False, 82)
