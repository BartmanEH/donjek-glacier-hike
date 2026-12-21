"""Makes img/terrain/border.bin, the 3D view's 10 km border (v1.35 5 km; Bart, 2026-12-21: "add a tile all the way around, it looks very cut off";
v1.36 10 km: "expand 3D view same amount again").
The heights of heights.bin's grid grown by B points on every side (1120 x 1226, uint16 metres, north-west corner first), same spacing
(about 42 m) and same sampling as tools/make_terrain.py; the inner 640 x 746 are copied from heights.bin, so the two meet without a seam.
Height tiles: elevation-tiles-prod.s3.amazonaws.com/terrarium/12/<x>/<y>.png, fetched into the folder given if missing.
Run: python3 tools/make_border.py <folder for the height tiles>"""
import array, os, subprocess, sys, urllib.request
D = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(D, '..', 'img', 'terrain', '')
DEM = sys.argv[1]; os.makedirs(DEM, exist_ok=True)
BOX = (-15546880, 8656196, -15491220, 8721044); O = 20037508.342789244; P = 2 * O / 4096 / 256; N, M, B = 640, 746, 240      # v1.36: B 240 (was 120)
NB, MB = N + 2 * B, M + 2 * B
DX = (BOX[2] - BOX[0]) / (N - 1); DY = (BOX[3] - BOX[1]) / (M - 1)
tiles = {}
def px(x, y):
    k = (x >> 8, y >> 8)
    if k not in tiles:
        f = os.path.join(DEM, f'{k[0]}_{k[1]}.png')
        if not os.path.exists(f):
            urllib.request.urlretrieve(f'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/12/{k[0]}/{k[1]}.png', f)
        tiles[k] = subprocess.run(['magick', f, '-depth', '8', 'rgb:-'], capture_output=True, check=True).stdout
    o = ((y & 255) * 256 + (x & 255)) * 3; t = tiles[k]; return t[o] * 256 + t[o+1] + t[o+2] / 256 - 32768
def at(mx, my):
    x = (mx + O) / P - .5; y = (O - my) / P - .5; i, j = int(x), int(y); a, b = x - i, y - j
    return (px(i, j) * (1-a) + px(i+1, j) * a) * (1-b) + (px(i, j+1) * (1-a) + px(i+1, j+1) * a) * b
old = array.array('H'); old.frombytes(open(OUT + 'heights.bin', 'rb').read()); assert len(old) == N * M
h = array.array('H'); q = DX / 4
for j in range(-B, M + B):
    y = BOX[3] - DY * j
    for i in range(-B, N + B):
        if 0 <= i < N and 0 <= j < M: h.append(old[j * N + i]); continue
        x = BOX[0] + DX * i
        h.append(max(0, round((at(x-q, y-q) + at(x+q, y-q) + at(x-q, y+q) + at(x+q, y+q)) / 4)))
open(OUT + 'border.bin', 'wb').write(h.tobytes()); print('border', NB, 'x', MB, 'heights', min(h), 'to', max(h), 'm')
