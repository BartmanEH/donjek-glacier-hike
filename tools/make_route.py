"""Draws the park boundary on the route map: img/route-original.jpg -> img/route-2003.jpg (twice the size, so the line is sharp).
Run: python3 tools/make_route.py (needs ImageMagick). LINE is the dashed boundary printed on the topo map, traced in
route-original.jpg pixels. Not today's official boundary: that one turns south at the Duke River and leaves the dashes."""
import os, subprocess
I = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'img', '')
LINE = [(-5,206.8),(0,206.3),(40,203),(71.7,200.3),(85.8,200.3),(116.7,212.5),(146.7,223.7),(183.3,237.5),(200,243.8),(230,255.8),
        (260,267.5),(296.7,280),(333.3,294.2),(368.3,307.5),(390,316.7),(416.7,326.7),(441.7,338.3),(460,347.5),(465,350)]
line = 'M ' + ' L '.join(f'{2*x:.1f},{2*y:.1f}' for x, y in LINE)
park = line + ' L 930,1200 L -10,1200 Z'
subprocess.run(['magick', I + 'route-original.jpg', '-filter', 'Lanczos', '-resize', '200%',
    '-fill', '#2E7D3226', '-stroke', 'none', '-draw', f"path '{park}'",
    '-fill', 'none', '-stroke', '#1B5E20', '-strokewidth', '6', '-draw', f"path '{line}'",
    # the red trail goes back on top, where the boundary would cover it
    '(', I + 'route-original.jpg', '-filter', 'Lanczos', '-resize', '200%',
    '(', '+clone', '-fx', 'r>0.75&&g<0.35&&b<0.35?1:0', '-colorspace', 'gray', '-blur', '0x0.6', ')',
    '-alpha', 'off', '-compose', 'CopyOpacity', '-composite', ')',
    '-compose', 'over', '-composite', '-quality', '86', I + 'route-2003.jpg'], check=True)
