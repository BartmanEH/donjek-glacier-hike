"""Makes the 3D view's heights from ArcticDEM (v1.37): img/terrain/heights.bin and img/terrain/border.bin (uint16 metres, north-west corner first).
WHY (Bart, 2026-12-21): Atlas Pass looked too gentle. The old heights (tools/make_terrain.py, free elevation tiles that come from a coarser
Canadian model here, averaged) made the ground at the trail 21-32 degrees where ArcticDEM shows 39-50.
Source: ArcticDEM mosaic v4.1, 10 m, tile 43_09 (Polar Geospatial Center, public):
  https://pgc-opendata-dems.s3.us-west-2.amazonaws.com/arcticdem/mosaics/v4.1/10m/43_09/43_09_10m_v4.1_dem.tif (285 MB, EPSG:3413)
heights.bin: the map's frame, 1279 x 1491 points (about 21 m apart; BEFORE v1.37: 640 x 746, 42 m).
border.bin: the frame grown by 10 km, at the old 42 m (1120 x 1226, 240 old points beyond the frame); its inside copies every second point of
heights.bin, and heights.bin's odd edge points are set halfway between their neighbours, so the two meshes meet without gaps.
Heights are moved by one constant so they agree with the old ones on average (ArcticDEM is above the ellipsoid, the old ones above sea level).
Points without ArcticDEM data keep the old heights. After this, run tools/make_toe.py (it joins the ice wall to heights.bin).
Run: python3 tools/make_dem.py <the dem.tif> <scratch folder>"""
import array, math, os, statistics, subprocess, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'img', 'terrain', '')
TIF, TMP = sys.argv[1:3]
BOX = (-15546880, 8656196, -15491220, 8721044)          # the map's frame, web-map metres
N0, M0, B = 640, 746, 240                                # old grid and the border in old points
N, M = 2 * N0 - 1, 2 * M0 - 1                            # new grid: every old cell split in two
NB, MB = N0 + 2 * B, M0 + 2 * B
A = 6378137.0; E = math.sqrt(0.00669437999014)
def stereo(lat, lon):     # EPSG:3413
    ts = lambda p: math.tan(math.pi/4 - p/2) / ((1 - E*math.sin(p)) / (1 + E*math.sin(p)))**(E/2)
    p = math.radians(lat); c = math.radians(70); m = math.cos(c) / math.sqrt(1 - (E*math.sin(c))**2); r = A*m*ts(p)/ts(c); l = math.radians(lon + 45)
    return r*math.sin(l), -r*math.cos(l)
def merc(mx, my): return stereo(math.degrees(2*math.atan(math.exp(my/A)) - math.pi/2), math.degrees(mx/A))
DX = (BOX[2] - BOX[0]) / (N0 - 1); DY = (BOX[3] - BOX[1]) / (M0 - 1)      # old spacing
# the area to cut from the tile: the border's corners and edges in EPSG:3413
edge = [merc(BOX[0] - B*DX + (BOX[2] - BOX[0] + 2*B*DX) * t, y) for t in [k/20 for k in range(21)] for y in (BOX[1] - B*DY, BOX[3] + B*DY)]
edge += [merc(x, BOX[1] - B*DY + (BOX[3] - BOX[1] + 2*B*DY) * t) for t in [k/20 for k in range(21)] for x in (BOX[0] - B*DX, BOX[2] + B*DX)]
X0, Y0, PX = -3200100.0, 300100.0, 10.0                  # the tile's corner and pixel (from its GeoTIFF tags)
c0 = max(0, int((min(e[0] for e in edge) - X0) / PX) - 4); c1 = min(10019, int((max(e[0] for e in edge) - X0) / PX) + 4)
r0 = max(0, int((Y0 - max(e[1] for e in edge)) / PX) - 4); r1 = min(10019, int((Y0 - min(e[1] for e in edge)) / PX) + 4)
W, H = c1 - c0 + 1, r1 - r0 + 1
raw = os.path.join(TMP, 'dem.raw')
subprocess.run(['magick', TIF + '[0]', '-crop', f'{W}x{H}+{c0}+{r0}', '+repage', '-depth', '32', '-define', 'quantum:format=floating-point',
                '-endian', 'LSB', 'gray:' + raw], check=True)
z = array.array('f'); z.frombytes(open(raw, 'rb').read()); assert len(z) == W * H, (len(z), W, H)
def dem(x, y):            # bilinear, None where there is no data
    fx = (x - X0) / PX - .5 - c0; fy = (Y0 - y) / PX - .5 - r0; i, j = int(fx), int(fy)
    if i < 0 or j < 0 or i + 1 >= W or j + 1 >= H: return None
    a, b = fx - i, fy - j; o = j * W + i; q = (z[o], z[o+1], z[o+W], z[o+W+1])
    if min(q) < -500 or max(q) > 9000: return None
    return (q[0]*(1-a) + q[1]*a)*(1-b) + (q[2]*(1-a) + q[3]*a)*b
old = array.array('H'); old.frombytes(open(D + 'heights.bin', 'rb').read()); assert len(old) == N0 * M0, 'heights.bin is not the old 640 x 746'
oldb = array.array('H'); oldb.frombytes(open(D + 'border.bin', 'rb').read()); assert len(oldb) == NB * MB
def oldat(u, v):          # the old heights at old-grid position u, v (border included)
    a = min(NB - 1.001, max(0, u + B)); b = min(MB - 1.001, max(0, v + B)); i, j = int(a), int(b); f, g = a - i, b - j; o = j * NB + i
    return (oldb[o]*(1-f) + oldb[o+1]*f)*(1-g) + (oldb[o+NB]*(1-f) + oldb[o+NB+1]*f)*g
# the offset: old minus ArcticDEM over the frame (median)
diffs = [old[j*N0+i] - d for j in range(0, M0, 7) for i in range(0, N0, 7) for d in [dem(*merc(BOX[0] + DX*i, BOX[3] - DY*j))] if d is not None]
OFF = statistics.median(diffs); print('offset %.1f m, middle half of differences %.1f to %.1f m' % (OFF, *statistics.quantiles(diffs, n=4)[0:3:2]))
miss = 0
def height(u, v):         # u, v in old-grid points from the frame's north-west corner
    global miss
    d = dem(*merc(BOX[0] + DX*u, BOX[3] - DY*v))
    if d is None: miss += 1; return oldat(u, v)
    return d + OFF
fine = [[height(i/2, j/2) for i in range(N)] for j in range(M)]
for j in range(1, M, 2):      # odd edge points halfway between their neighbours, so the coarse border meets them
    fine[j][0] = (fine[j-1][0] + fine[j+1][0]) / 2; fine[j][N-1] = (fine[j-1][N-1] + fine[j+1][N-1]) / 2
for i in range(1, N, 2):
    fine[0][i] = (fine[0][i-1] + fine[0][i+1]) / 2; fine[M-1][i] = (fine[M-1][i-1] + fine[M-1][i+1]) / 2
hb = array.array('H')
for j in range(-B, M0 + B):
    for i in range(-B, N0 + B):
        hb.append(max(0, round(fine[2*j][2*i] if 0 <= i < N0 and 0 <= j < M0 else height(i, j))))
h = array.array('H', [max(0, round(x)) for r in fine for x in r])
open(D + 'heights.bin', 'wb').write(h.tobytes()); open(D + 'border.bin', 'wb').write(hb.tobytes())
print('heights', N, 'x', M, min(h), 'to', max(h), 'm; border', NB, 'x', MB, '; points without ArcticDEM (old heights kept):', miss)
