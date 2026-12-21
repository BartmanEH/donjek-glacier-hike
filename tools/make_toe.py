"""Makes the fine heights around the glacier toe for the 3D view: img/terrain/toe.bin (decimetres, uint16, north-west corner first).
Source: ArcticDEM strip of 2019-09-08 (2 m, Polar Geospatial Center, public), made from the same satellite pictures as Esri's 2019 imagery here.
It covers the cells I0..I0+NX, J0..J0+NY of heights.bin, each split in K; at the edges it runs into heights.bin. Run: python3 tools/make_toe.py
(reads only the part it needs, a few MB). Keep I0, J0, NX, NY, K the same as TOE in view3d.js."""
import os
URL='https://pgc-opendata-dems.s3.us-west-2.amazonaws.com/arcticdem/strips/s2s041/2m/n61w140/SETSM_s2s041_WV02_20190908_103001009B263400_103001009A0C0A00_2m_lsf_seg1_dem.tif'
I0,J0,NX,NY,K=320,1068,200,240,4      # v1.37: heights.bin is 1279 x 1491 (21 m); same area, a point every 5.25 m (BEFORE: 160,534,100,120,7 on 640 x 746, 6 m)
# Reads a window out of a cloud GeoTIFF (float32, tiled) over http with range requests.
import struct,urllib.request,zlib,math,array
from concurrent.futures import ThreadPoolExecutor as T
def rng(u,a,n):
    for k in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers={'Range':'bytes=%d-%d'%(a,a+n-1)}),timeout=90).read()
        except Exception as e: err=e
    raise err
def lzw(d):
    out=bytearray(); table=[bytes([i]) for i in range(256)]+[b'',b'']; w=9; buf=0; nb=0; prev=None
    for byte in d:
        buf=(buf<<8)|byte; nb+=8
        if nb<w: continue
        nb-=w; c=buf>>nb; buf&=(1<<nb)-1
        if c==256: del table[258:]; w=9; prev=None; continue
        if c==257: break
        if prev is None: e=table[c]
        else:
            e=table[c] if c<len(table) else prev+prev[:1]
            table.append(prev+e[:1])
        out+=e; prev=e; n=len(table)
        w=9 if n<511 else 10 if n<1023 else 11 if n<2047 else 12
    return bytes(out)
class Cog:
    def __init__(s,u):
        s.u=u; h=rng(u,0,65536); s.big=struct.unpack('<H',h[2:4])[0]==43; assert h[:2]==b'II'
        off=struct.unpack('<Q',h[8:16])[0] if s.big else struct.unpack('<I',h[4:8])[0]; s.ifd=[]
        g=lambda a,n:h[a:a+n] if a+n<=len(h) else rng(u,a,n)
        sz={1:1,2:1,3:2,4:4,5:8,11:4,12:8,16:8,17:8,18:8}; f={1:'B',3:'H',4:'I',11:'f',12:'d',16:'Q'}
        while off:
            n=struct.unpack('<Q',g(off,8))[0] if s.big else struct.unpack('<H',g(off,2))[0]; p=off+(8 if s.big else 2); es=20 if s.big else 12; b=g(p,n*es+8); t={}
            for i in range(n):
                e=b[i*es:(i+1)*es]; tag,ty=struct.unpack('<HH',e[:4]); c=struct.unpack('<Q',e[4:12])[0] if s.big else struct.unpack('<I',e[4:8])[0]; v=e[12:] if s.big else e[8:]
                L=c*sz.get(ty,1); d=v[:L] if L<=len(v) else g(struct.unpack('<Q' if s.big else '<I',v)[0],L)
                t[tag]=d if ty not in f else struct.unpack('<%d%s'%(c,f[ty]),d)
            s.ifd.append(t); off=struct.unpack('<Q',b[n*es:n*es+8])[0] if s.big else struct.unpack('<I',b[n*es:n*es+4])[0]
        t=s.ifd[0]; s.px=t[33550][0]; s.x0,s.y0=t[33922][3],t[33922][4]
    def window(s,xa,ya,xb,yb,lev=0):   # projected metres -> (rows, origin x, origin y, pixel)
        t=s.ifd[lev]; W,H,tw,th=t[256][0],t[257][0],t[322][0],t[323][0]; px=s.px*s.ifd[0][256][0]/W
        i0,i1=max(0,int((xa-s.x0)/px)),min(W-1,int((xb-s.x0)/px)); j0,j1=max(0,int((s.y0-yb)/px)),min(H-1,int((s.y0-ya)/px)); cols=-(-W//tw)
        comp,pred=t[259][0],t.get(317,(1,))[0]; out=[array.array('f',[-9999])*(i1-i0+1) for _ in range(j1-j0+1)]
        def one(a):
            c,r=a; k=r*cols+c; n=t[325][k]
            if not n: return
            d=rng(s.u,t[324][k],n); d=d if comp==1 else lzw(d) if comp==5 else zlib.decompress(d)
            for y in range(max(j0,r*th),min(j1,(r+1)*th-1)+1):
                row=bytearray(d[(y-r*th)*tw*4:(y-r*th+1)*tw*4])
                if pred==3:
                    acc=0
                    for q in range(len(row)): acc=(acc+row[q])&255; row[q]=acc
                    z=bytearray(len(row)); z[3::4]=row[:tw]; z[2::4]=row[tw:2*tw]; z[1::4]=row[2*tw:3*tw]; z[0::4]=row[3*tw:]; row=z
                f=array.array('f',bytes(row)); a0,a1=max(i0,c*tw),min(i1,(c+1)*tw-1); out[y-j0][a0-i0:a1-i0+1]=f[a0-c*tw:a1-c*tw+1]
        J=[(c,r) for r in range(j0//th,j1//th+1) for c in range(i0//tw,i1//tw+1)]
        with T(8) as ex: list(ex.map(one,J))
        return out,s.x0+i0*px,s.y0-j0*px,px
A=6378137.0; E=math.sqrt(0.00669437999014)
def stereo(lat,lon):   # EPSG:3413
    ts=lambda p:math.tan(math.pi/4-p/2)/((1-E*math.sin(p))/(1+E*math.sin(p)))**(E/2)
    p=math.radians(lat); c=math.radians(70); m=math.cos(c)/math.sqrt(1-(E*math.sin(c))**2); r=A*m*ts(p)/ts(c); l=math.radians(lon+45); return r*math.sin(l),-r*math.cos(l)
def geo(px,py):        # map pixel of the 4800 x 5592 map -> lat, lon
    mx=-15546880+px/4800*55660; my=8721044-py/5592*64848; return math.degrees(2*math.atan(math.exp(my/A))-math.pi/2),math.degrees(mx/A)
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','img','terrain','')
N,M=1279,1491; old=struct.unpack('<%dH'%(N*M),open(D+'heights.bin','rb').read())
def coarse(u,v):
    i,j=min(N-2,int(u)),min(M-2,int(v)); a,b=u-i,v-j
    return (old[j*N+i]*(1-a)+old[j*N+i+1]*a)*(1-b)+(old[(j+1)*N+i]*(1-a)+old[(j+1)*N+i+1]*a)*b
grid=[[(I0+i/K,J0+j/K) for i in range(NX*K+1)] for j in range(NY*K+1)]
pos=[[stereo(*geo(u/(N-1)*4800,v/(M-1)*5592)) for u,v in r] for r in grid]; xs=[p[0] for r in pos for p in r]; ys=[p[1] for r in pos for p in r]
w,ox,oy,px=Cog(URL).window(min(xs)-20,min(ys)-20,max(xs)+20,max(ys)+20,1)
def fine(p):
    x=(p[0]-ox)/px-.5; y=(oy-p[1])/px-.5; i,j=int(x),int(y); a,b=x-i,y-j; q=(w[j][i],w[j][i+1],w[j+1][i],w[j+1][i+1])
    return None if min(q)<=0 else (q[0]*(1-a)+q[1]*a)*(1-b)+(q[2]*(1-a)+q[3]*a)*b
z=[[fine(p) for p in r] for r in pos]
d=sorted(z[j][i]-coarse(*grid[j][i]) for j in range(0,NY*K+1,9) for i in range(NX*K*2//3,NX*K+1,9) if z[j][i]); off=d[len(d)//2]   # other height zero; from the ground east of the ice
out=array.array('H'); miss=0
for j,r in enumerate(z):
    for i,h in enumerate(r):
        c=coarse(*grid[j][i]); e=min(i,j,NX*K-i,NY*K-j)/K/4; e=min(1,e); e=e*e*(3-2*e)
        if h is None: miss+=1; h=c+off
        out.append(round((c*(1-e)+(h-off)*e)*10))
open(D+'toe.bin','wb').write(out.tobytes()); print(len(out),'points, missing',miss,'offset %.1f m'%off,'heights',min(out)/10,max(out)/10)
