"""Draws img/map-canada.svg and img/map-yukon.svg. Run: python3 tools/make_maps.py ne_50m_admin_1_states_provinces.geojson
(Natural Earth 1:50m, public domain, github.com/nvkelso/natural-earth-vector, geojson/). Not needed to serve the site.
kluane.geojson: the National Park and National Park Reserve, from the Government of Canada's CLSS Administrative Boundaries
map service (National Parks legislative boundaries, simplified to about 300 m), Open Government Licence - Canada."""

import json,math,os
import sys
P=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','img','')
F=[f for f in json.load(open(sys.argv[1]))['features'] if (f['properties'].get('adm0_a3') or f['properties'].get('ADM0_A3'))=='CAN']
KLUANE=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'kluane.geojson')))['features']
name=lambda f:f['properties'].get('name') or f['properties'].get('NAME')
print(len(F),[name(f) for f in F])
def lcc(p1,p2,l0):
    r=math.radians;a,b=r(p1),r(p2);t=lambda p:math.tan(math.pi/4+p/2)
    n=math.log(math.cos(a)/math.cos(b))/math.log(t(b)/t(a));k=math.cos(a)*t(a)**n/n
    def f(lon,lat):
        q=k/t(r(lat))**n;h=n*r(lon-l0);return q*math.sin(h),q*math.cos(h)
    return f
def rings(f):
    g=f['geometry'];return [r for p in (g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]) for r in p]
W,H,M=800,600,24
def draw(feats,proj,dot,r,out,title):
    pr=[(name(f),[[proj(*c[:2]) for c in ring] for ring in rings(f)]) for f in feats]
    xs=[x for _,R in pr for q in R for x,_ in q];ys=[y for _,R in pr for q in R for _,y in q]
    s=min((W-2*M)/(max(xs)-min(xs)),(H-2*M)/(max(ys)-min(ys)))
    ox=W/2-s*(max(xs)+min(xs))/2;oy=H/2-s*(max(ys)+min(ys))/2
    T=lambda p:(ox+s*p[0],oy+s*p[1])
    body=''
    for n,R in sorted(pr,key=lambda t:t[0]=='Yukon'):
        d=''
        for q in R:
            pts=[T(p) for p in q];area=abs(sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(pts,pts[1:])))/2
            if area<1.5: continue
            o=[]
            for x,y in pts:
                v=(round(x,1),round(y,1))
                if not o or abs(v[0]-o[-1][0])+abs(v[1]-o[-1][1])>=.8:o.append(v)
            d+='M'+'L'.join(f'{x:g} {y:g}' for x,y in o)+'Z'
        body+=f'<path fill="{"#ffef4f" if n=="Yukon" else "#6b7280"}" d="{d}"/>\n'
    # Park and Park Reserve as one shape: same fill, and a thin stroke of the same green hides the seam between them.
    d=''.join('M'+'L'.join(f'{x:.1f} {y:.1f}' for x,y in (T(proj(*c[:2])) for c in q))+'Z' for k in KLUANE for q in rings(k))
    park=f'<path fill="#2E7D32" stroke="#2E7D32" stroke-width="1" stroke-linejoin="round" d="{d}"/>\n'
    x,y=T(proj(*dot))
    spot=f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="#d32f2f" stroke="#000" stroke-width="{r/4:g}"/>\n' if r else ''
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" role="img" aria-label="{title}">\n<!-- Outlines: Natural Earth 1:50m (public domain). Kluane: Government of Canada, Open Government Licence - Canada. Lambert conformal conic. -->\n<g stroke="#000" stroke-width="1.5" stroke-linejoin="round" fill-rule="evenodd">\n{body}</g>\n{park}{spot}</svg>\n'
    open(P+out,'w').write(svg);print(out,len(svg),round(x),round(y))
dot=(-139.4,61.25) # centre of the hiked loop
draw(F,lcc(49,77,-95),dot,0,'map-canada.svg','Canada with Yukon in yellow and Kluane National Park in green')
draw([f for f in F if name(f)=='Yukon'],lcc(61,68,-132.5),dot,9,'map-yukon.svg','Yukon with Kluane National Park in green in the southwest corner and the hike marked')
