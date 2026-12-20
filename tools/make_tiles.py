"""Cuts the zoomable topo map into img/topo/<level>/<x>_<y>.webp (512 px tiles; levels 1200, 2400, 4800 and 9600 px wide).
Run: python3 tools/make_tiles.py <folder with the map pieces> <relief-m.png>   (needs ImageMagick; takes a few minutes)
Pieces: maps.geogratis.gc.ca/wms/toporama_en, layer WMS-Toporama, map_resolution=144 (labels at double size, so they stay
readable on phones), area BOX in make_topo.py. 9600 x 11184: p<row><col>.png, 3 x 3 of 3600 x 4096 overlapping 600/552 px.
4800 x 5592: q<row><col>.png, 2 x 2 of 2650 x 3046 overlapping 500 px. lv2400.png and lv1200.png are whole.
Pieces are joined along the path where the overlap differs least, so no label is cut."""
import os, shutil, subprocess, sys
D = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(D, '..', 'img', 'topo')
SRC, RELIEF = sys.argv[1:3]; os.environ['MAGICK_AREA_LIMIT'] = '1GP'; f = lambda n: os.path.join(SRC, n)
run = lambda *a, **k: subprocess.run(['magick', *a], check=True, **k)
def size(n): return tuple(map(int, subprocess.run(['magick', 'identify', '-format', '%w %h', f(n)], capture_output=True, text=True, check=True).stdout.split()))
def strip(n, crop, flip): return run(f(n), '-crop', crop, '+repage', *(['-transpose'] if flip else []), '-depth', '8', 'rgb:-', capture_output=True).stdout
def join(a, b, out, ov, flip):
    (aw, ah), (bw, bh) = size(a), size(b); m = aw if flip else ah; la, lb = (ah, bh) if flip else (aw, bw)
    A = strip(a, f'{m}x{ov}+0+{la-ov}' if flip else f'{ov}x{m}+{la-ov}+0', flip); B = strip(b, f'{m}x{ov}+0+0' if flip else f'{ov}x{m}+0+0', flip)
    cost = [0] * ov; back = []; edge = [1 if 20 < i < ov - 20 else 400 for i in range(ov)]
    for y in range(m):
        o = y * ov * 3; p, q = A[o:o+ov*3], B[o:o+ov*3]
        e = edge if p == q else [abs(p[k]-q[k]) + abs(p[k+1]-q[k+1]) + abs(p[k+2]-q[k+2]) + edge[k//3] for k in range(0, ov*3, 3)]
        new = []; bk = bytearray(ov)
        for x in range(ov):
            c = cost[x]; s = 1
            if x and cost[x-1] < c: c = cost[x-1]; s = 0
            if x < ov-1 and cost[x+1] < c: c = cost[x+1]; s = 2
            new.append(c + e[x]); bk[x] = s
        cost = new; back.append(bk)
    x = min(range(ov), key=cost.__getitem__); tot = cost[x] - m; cut = [0] * m
    for y in range(m-1, -1, -1): cut[y] = x; x += back[y][x] - 1
    open(f('mask.gray'), 'wb').write(b''.join(b'\0' * c + b'\xff' * (lb - c) for c in cut))
    full = la + lb - ov; off = la - ov
    run('-size', f'{m}x{full}' if flip else f'{full}x{m}', 'xc:white', f(a), '-geometry', '+0+0', '-composite', '(', f(b), '(', '-size', f'{lb}x{m}', '-depth', '8',
        'gray:' + f('mask.gray'), *(['-transpose'] if flip else []), ')', '-alpha', 'off', '-compose', 'CopyOpacity', '-composite', ')',
        '-compose', 'over', '-geometry', f'+0+{off}' if flip else f'+{off}+0', '-composite', '-depth', '8', f(out))
    print(out, 'mismatch along the join:', tot, flush=True)
for r in range(3): join(f'p{r}0.png', f'p{r}1.png', 'r.png', 600, False); join('r.png', f'p{r}2.png', f'r{r}.png', 600, False)
join('r0.png', 'r1.png', 'r.png', 552, True); join('r.png', 'r2.png', 'lv9600.png', 552, True)
for r in range(2): join(f'q{r}0.png', f'q{r}1.png', f's{r}.png', 500, False)
join('s0.png', 's1.png', 'lv4800.png', 500, True)
shutil.rmtree(OUT, ignore_errors=True)
for z, W in enumerate((1200, 2400, 4800, 9600)):
    H = W * 5592 // 4800; d = os.path.join(OUT, str(z)); os.makedirs(d)
    run(RELIEF, '-resize', f'{W}x{H}!', '-blur', f'0x{W/1600:g}', '-colorspace', 'gray', '-evaluate', 'multiply', '1.5', '-evaluate', 'multiply', '0.42',
        '-evaluate', 'add', '58%', '-colorspace', 'sRGB', '-type', 'TrueColor', f(f'lv{W}.png'), '-compose', 'multiply', '-composite', '-depth', '8', f('flat.png'))
    run(f('flat.png'), '-crop', '512x512', '-set', 'filename:t', '%[fx:page.x/512]_%[fx:page.y/512]', '+repage', '-quality', '80', os.path.join(d, '%[filename:t].webp'))
    print(W, H, len(os.listdir(d)), 'tiles', round(sum(os.path.getsize(os.path.join(d, n)) for n in os.listdir(d)) / 1e6, 1), 'MB', flush=True)
