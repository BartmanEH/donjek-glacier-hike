"""Makes the 3D view's terrain: img/terrain/heights.bin (640 x 746 heights in metres, uint16, north-west corner first) and
img/terrain/topo.webp (the map laid over it). Run: python3 tools/make_terrain.py <folder with the height tiles> <tex.png> <relief-m.png>
Height tiles: elevation-tiles-prod.s3.amazonaws.com/terrarium/12/<x>/<y>.png, saved as <x>_<y>.png. tex.png: the topo map
without names, 3500 x 4078, map_resolution=110. Area: BOX in make_topo.py."""
import array, os, subprocess, sys
D = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(D, '..', 'img', 'terrain', '')
DEM, TEX, RELIEF = sys.argv[1:4]; BOX = (-15546880, 8656196, -15491220, 8721044); O = 20037508.342789244; P = 2 * O / 4096 / 256; N, M = 640, 746
tiles = {}
def px(x, y):
    k = (x >> 8, y >> 8)
    if k not in tiles: tiles[k] = subprocess.run(['magick', os.path.join(DEM, f'{k[0]}_{k[1]}.png'), '-depth', '8', 'rgb:-'], capture_output=True, check=True).stdout
    o = ((y & 255) * 256 + (x & 255)) * 3; t = tiles[k]; return t[o] * 256 + t[o+1] + t[o+2] / 256 - 32768
def at(mx, my):
    x = (mx + O) / P - .5; y = (O - my) / P - .5; i, j = int(x), int(y); a, b = x - i, y - j
    return (px(i, j) * (1-a) + px(i+1, j) * a) * (1-b) + (px(i, j+1) * (1-a) + px(i+1, j+1) * a) * b
h = array.array('H'); q = (BOX[2] - BOX[0]) / (N - 1) / 4
for j in range(M):
    y = BOX[3] - (BOX[3] - BOX[1]) * j / (M - 1)
    for i in range(N):
        x = BOX[0] + (BOX[2] - BOX[0]) * i / (N - 1)
        h.append(round((at(x-q, y-q) + at(x+q, y-q) + at(x-q, y+q) + at(x+q, y+q)) / 4))
open(OUT + 'heights.bin', 'wb').write(h.tobytes()); print('heights', min(h), 'to', max(h), 'm')
subprocess.run(['magick', RELIEF, '-resize', '3500x4078!', '-blur', '0x2', '-colorspace', 'gray', '-evaluate', 'multiply', '1.5', '-evaluate', 'multiply', '0.42',
    '-evaluate', 'add', '58%', '-colorspace', 'sRGB', '-type', 'TrueColor', TEX, '-compose', 'multiply', '-composite', '-quality', '80', OUT + 'topo.webp'], check=True)
