"""Turns the rendered body into what the app needs: a see-through shading picture per view and one outline per muscle."""
import json,sys,numpy as np
from PIL import Image
from sculpt import MUS,blur,S
from sculpt2 import VIEW
APP=sys.argv[1]
K=1.16   # colours are painted this much brighter, the shading brings them back down
def contours(f,iso=.5):
    """marching squares, joined into closed lines"""
    f=np.pad(f,1);H,W=f.shape;b=f>iso
    code=(b[:-1,:-1]*8+b[:-1,1:]*4+b[1:,1:]*2+b[1:,:-1]*1);seg={}
    T={1:[(3,2)],2:[(2,1)],3:[(3,1)],4:[(1,0)],5:[(3,0),(1,2)],6:[(2,0)],7:[(3,0)],8:[(0,3)],9:[(0,2)],10:[(0,1),(2,3)],11:[(0,1)],12:[(1,3)],13:[(1,2)],14:[(2,3)]}
    ys,xs=np.nonzero((code>0)&(code<15))
    for y,x in zip(ys.tolist(),xs.tolist()):
        for a,c in T[int(code[y,x])]:
            k=lambda e:{0:(2*y,2*x+1),1:(2*y+1,2*x+2),2:(2*y+2,2*x+1),3:(2*y+1,2*x)}[e]
            seg[k(a)]=k(c)
    def pt(k):
        y,x=k
        if y%2==0: y//=2;x//=2;p,q=f[y,x],f[y,x+1];return x+(iso-p)/(q-p)-1,y-1.
        y//=2;x//=2;p,q=f[y,x],f[y+1,x];return x-1.,y+(iso-p)/(q-p)-1
    out=[]
    while seg:
        s,n=seg.popitem();line=[s,n]
        while n in seg: n=seg.pop(n);line.append(n)
        out.append(np.array([pt(k) for k in line]))
    return out
def rdp(P,eps):
    keep=np.zeros(len(P),bool);keep[[0,-1]]=True;st=[(0,len(P)-1)]
    while st:
        a,b=st.pop()
        if b-a<2: continue
        A,B=P[a],P[b];d=B-A;L=np.hypot(*d);Q=P[a+1:b]-A
        h=np.abs(d[0]*Q[:,1]-d[1]*Q[:,0])/L if L>1e-6 else np.hypot(Q[:,0],Q[:,1])
        i=int(h.argmax())
        if h[i]>eps: keep[a+1+i]=True;st+=[(a,a+1+i),(a+1+i,b)]
    return P[keep]
fmt=lambda v:('%.1f'%v).rstrip('0').rstrip('.')
def path(mask,sig,eps,least):
    d=''
    for c in contours(blur(mask.astype(np.float32),sig)):
        c=(c+.5)/S
        area=abs(np.sum(c[:-1,0]*c[1:,1]-c[1:,0]*c[:-1,1]))/2
        if area<least: continue
        half=len(c)//2;q=np.vstack([rdp(c[:half+1],eps),rdp(c[half:],eps)[1:]])
        prev=None;s=''
        for x,y in q[:-1]:
            x,y=round(float(x),1),round(float(y),1)
            s+=('M'+fmt(x)+' '+fmt(y)) if prev is None else ('l'+fmt(x-prev[0])+(' ' if y-prev[1]>=0 else '')+fmt(y-prev[1]));prev=(x,y)
        d+=s+'z'
    return d
out={}
for v,name in (('front','manFront'),('back','manBack'),('ffront','womanFront'),('fback','womanBack')):
    z=np.load(f'sc_{v}.npz');mus,al=z['mus'],z['al'].astype(np.float32)/255;H,W=mus.shape
    l=z['sh'].astype(np.float32)/170/K;p=z['sp'].astype(np.float32)*.5/255
    a=np.clip(np.maximum(1-l,p),0,1);g=np.clip(p/np.maximum(a,1e-3),0,1)
    im=np.dstack([g*255]*3+[a*al*255]).round().astype(np.uint8)
    Image.fromarray(im,'RGBA').save(f'{APP}/assets/body/{name}.webp',quality=86,alpha_quality=92,method=6)
    body=mus>=0;solid=al>.5
    sh={'skin':path(solid,1.0,.28,30)};where={}
    for i,m in enumerate(MUS):
        if i==0: continue
        k=(mus==i)&solid
        if k.sum()<500: continue
        sh[m]=path(k,1.3,.28,14);ys,xs=np.nonzero(k);where[m]=[round(float(t),1) for t in (xs.min()/S,ys.min()/S,xs.max()/S,ys.max()/S)]
    out[name]={'width':round(W/S),'height':round(H/S),'shapes':sh,'bounds':where}
    print(name,W/S,H/S,{k:len(q) for k,q in sh.items()} if v=='front' else '',sum(len(q) for q in sh.values()))
L=["// Made by scripts/body-map/export.py. Do not edit by hand.","import type { Muscle } from '../engine/profile';","","export interface BodyView {","    width: number;","    height: number;","    /** Outline of the whole body, and of every muscle that shows from this side. */","    skin: string;","    muscles: Partial<Record<Muscle, string>>;","    /** left, top, right, bottom of each muscle. */","    bounds: Partial<Record<Muscle, [number, number, number, number]>>;","}","","export type BodyViewName = 'manFront' | 'manBack' | 'womanFront' | 'womanBack';","","export const BODY_VIEWS: Record<BodyViewName, BodyView> = {"]
for n,o in out.items():
    L+=[f"    {n}: {{",f"        width: {o['width']}, height: {o['height']},",f"        skin: '{o['shapes']['skin']}',","        muscles: {"]
    L+=[f"            {m}: '{d}'," for m,d in o['shapes'].items() if m!='skin']
    L+=["        },","        bounds: {"]+[f"            {m}: [{', '.join(map(str,b))}]," for m,b in o['bounds'].items()]+["        },","    },"]
L+=["};",""]
open(f'{APP}/src/data/bodyShapes.ts','w',encoding='utf8',newline='\n').write('\n'.join(L))
