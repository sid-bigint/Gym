import json,sys,numpy as np
from torso import torso,OWN
from PIL import Image,ImageDraw
from sculpt import S,VIEW,FRONT,REAR,MUS,blur,jfa
VIEW=dict(VIEW,ffront=(-44,-36,734,1500,320.5),fback=(762,-44,752,1500,1142))
NEUTRAL={'head':'head','hair':'hair','neck':'neck','hands':'hand','wrist':'hand','feet':'foot','ankles':'foot','knees':'knee','clav':'clav'}
def hull(P):
    P=sorted(set(map(tuple,P)))
    def half(P):
        h=[]
        for q in P:
            while len(h)>1 and (h[-1][0]-h[-2][0])*(q[1]-h[-2][1])-(h[-1][1]-h[-2][1])*(q[0]-h[-2][0])<=0: h.pop()
            h.append(q)
        return h[:-1]
    return half(P)+half(P[::-1])
# legs: how much wider at each height, and where the middle of the leg is
LEG={'m':([640,700,770,840,900,960,1000,1040,1085,1140,1200,1250,1300],[1,1.10,1.28,1.36,1.32,1.24,1.22,1.32,1.48,1.40,1.22,1.16,1.08],[640,880,980,1080,1250],[70,71,69,77,80]),
'ffront':([620,760,860,930,980,1020,1060,1120,1190,1240,1280,1320,1370,1460],[1,1.08,1.15,1.20,1.32,1.34,1.28,1.28,1.32,1.46,1.75,1.65,1.25,1.05],[620,900,1000,1120,1290,1400],[65,62,58,57,52,60]),
'fback':([640,760,880,950,1000,1100,1200,1280,1330,1370,1440],[1,1.06,1.14,1.16,1.20,1.22,1.28,1.36,1.6,1.5,1.2],[640,900,1000,1120,1340,1440],[65,62,50,53,48,48])}
SHIFT={'m':([700,800,900,1000,1300],[0,8,11,7,2]),'f':([700,800,900,1000,1120,1290,1380,1450],[0,5,12,18,19,17,15,13])}
def warp(view,mid,pts):
    ky,k,cy,c=LEG['m' if view in('front','back') else view];out=[]
    for x,y in pts:
        a=abs(x-mid)
        if y>ky[0] and a<175:
            cc=np.interp(y,cy,c);b=cc+np.interp(y,*SHIFT['m' if view in('front','back') else 'f'])+(a-cc)*np.interp(y,ky,k)
            if b<6: b=min(a,6)
            x=mid+(b if x>=mid else -b)
        out.append((float(x),float(y)))
    return out
def inflate(inside):
    """Smooth dome over every region: solves a stretched-skin equation, so there are no ridges or facets."""
    H,W=inside.shape;u=None
    for f in (16,8,4,2,1):
        h,w=H//f,W//f;m=inside[:h*f,:w*f].reshape(h,f,w,f).mean((1,3))>{16:.7,8:.8,4:.86,2:.8,1:.5}[f]
        if u is None: u=np.zeros((h,w),np.float32)
        else: u=np.repeat(np.repeat(u,2,0),2,1);u=np.pad(u,((0,max(0,h-u.shape[0])),(0,max(0,w-u.shape[1]))))[:h,:w]
        m=m.astype(np.float32);src=(f/S)**2
        for _ in range({16:220,8:160,4:110,2:70,1:36}[f]):
            p=np.pad(u,1);u=m*.25*(p[:-2,1:-1]+p[2:,1:-1]+p[1:-1,:-2]+p[1:-1,2:]+src)
    return np.sqrt(2*u)
def run(view):
    x0,y0,w,h,mid=VIEW[view];W,H=int(w*S),int(h*S);pieces=json.load(open('flat.json'))[view]
    for p in pieces:
        if p['slug'] not in('hands','forearm'): p['pts']=warp(view,mid,p['pts'])
        if p['slug']=='neck': p['pts']=[(mid+(x-mid)*(1.16 if view in('front','back') else 1.06),y) for x,y in p['pts']]
    pieces=[p for p in pieces if p['slug'] not in OWN]+torso(view,mid)
    fem=view in('ffront','fback');rear='back' in view
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32);ux=xx/S+x0;uy=yy/S+y0;ax=np.abs(ux-mid)
    im=Image.new('I',(W,H),0);dr=ImageDraw.Draw(im);info=[None]
    pr={'hair':0,'head':1} if not rear else {'head':0,'hair':1}
    T=lambda pts:[((a-x0)*S,(b-y0)*S) for a,b in pts]
    for sd in ('left','right'):
        fa=[q for p in pieces if p['slug']=='forearm' and p['side']==sd for q in p['pts']];hs=[p['pts'] for p in pieces if p['slug']=='hands' and p['side']==sd]
        palm=max(hs,key=lambda P:np.ptp([q[0] for q in P])*np.ptp([q[1] for q in P]));lo=max(q[1] for q in fa);hi=min(q[1] for q in palm)
        info.append({'slug':'wrist','side':sd,'pts':palm});dr.polygon(T(hull([q for q in fa if q[1]>lo-16]+[q for q in palm if q[1]<hi+22])),fill=len(info)-1)
    if fem:
        for sd in ('left','right'):
            G=lambda *k:[q for p in pieces if p['slug'] in k and p['side']==sd for q in p['pts']]
            if not rear: pts=G('knees')
            else:
                up=G('hamstring','adductors');lo=G('calves');mx=max(q[1] for q in up);mn=min(q[1] for q in lo);pts=[q for q in up if q[1]>mx-75]+[q for q in lo if q[1]<mn+45]
            info.append({'slug':'knees','side':sd,'pts':pts});dr.polygon(T(hull(pts)),fill=len(info)-1)
    for p in sorted(pieces,key=lambda p:pr.get(p['slug'],2)): info.append(p);dr.polygon(T(p['pts']),fill=len(info)-1)
    lab=np.array(im);n=len(info);U=lab>0;soft=np.array([bool(p) and p['slug'] in('hands','wrist') for p in info])
    d,by,bx=jfa(U,64);near=lab[np.clip(by,0,H-1),np.clip(bx,0,W-1)]
    legs=(uy>(640 if not rear else 690)) if not fem else (uy>(690 if not rear else 770))
    r=np.where(soft[near],4.5,np.where(legs&(ax<34),6.0,15.0))*S
    r=np.where((uy>(436 if not fem else 410))&(uy<590)&(ax>84)&(ax<200),3.5*S,r)
    hip=(uy>(600 if view in('front','back') else 545))&(uy<(712 if view in('front','back') else 660))&(ax>62)&(ax<150);r=np.where(hip,34*S,r)
    if view=='back': r=np.where((uy>680)&(uy<800)&(ax>92)&(ax<170),30*S,r)
    if fem: r=np.where((uy>(930 if not rear else 960))&(uy<1050)&(ax>26)&(ax<120),24*S,r)
    if view=='fback': r=np.where(uy>1320,24*S,r)
    if view=='ffront': r=np.where((uy>680)&(uy<800),15*S,r)
    D=d<=r;d2,_,_=jfa(~D,64);M=(D&(d2>=r*.92))|U
    f=Image.fromarray((~np.pad(M,1)).astype(np.uint8)*255).copy();ImageDraw.floodfill(f,(0,0),128);M|=np.array(f)[1:-1,1:-1]==255
    # rounder outline, but keep the fingers
    ms=blur(M.astype(np.float32),5.2)>.5;hand=soft[near];M=np.where(hand,blur(M.astype(np.float32),1.8)>.5,ms)
    # always a clear gap between the legs
    c0=(722 if not rear else 712) if not fem else (745 if not rear else 800)
    M&=~((uy>c0)&(ax<np.clip((uy-c0)*.16,0,9.)))
    lab=np.where(U,lab,near)
    names={};key=np.zeros((H,W),np.int32)
    def put(sel,mn,piece): key[sel]=names.setdefault((mn,piece),len(names)+1)
    for i in range(1,n):
        p=info[i];sl=p['slug'];sel=lab==i
        if not sel.any(): continue
        P=np.array(p['pts']);cx=P[:,0].mean();ac=abs(cx-mid);ht=np.ptp(P[:,1]);sd=p['side']
        if sl in NEUTRAL: g=NEUTRAL[sl];put(sel,'none',(g,sd if g in('hand','foot','knee') else ''));continue
        if p.get('mus'): put(sel,p['mus'],(i,));continue
        m=(REAR if rear else FRONT).get(sl)
        if m=='*':
            if sl=='deltoids':
                a,b=('front_delts','side_delts') if not rear else ('rear_delts','side_delts')
                if fem and not rear: put(sel,b if ac>121 else a,(i,));continue
                ln={('front'):126,('back'):128,('fback'):114}[view]+(uy-300)*.19+10*np.sin(np.clip((uy-300)/100,0,1)*np.pi)
                put(sel&(ax<=ln),a,(i,0));put(sel&(ax>ln),b,(i,1))
            elif sl=='trapezius':
                cut=(352 if not fem else 326)+np.maximum(0,85-ax)*.35;put(sel&(uy<=cut),'traps',(i,0));put(sel&(uy>cut),'upper_back',(i,1))
            elif sl=='upper-back': put(sel,'lats' if ht>120 else 'upper_back',(i,))
            elif sl=='lower-back': put(sel,'lower_back' if ac<62 else 'obliques',(i,))
            elif sl=='gluteal': put(sel,'abductors' if ht<100 else 'glutes',(i,))
            elif sl=='hamstring': put(sel,'quads' if ac>106 else 'hamstrings',(i,))
        elif m: put(sel,m,(i,))
        else: put(sel,'none',(sl,sd,i))
    # round every corner: each shape is softened and the strongest one wins
    best=np.zeros((H,W),np.float32);kk=np.zeros((H,W),np.int32)
    inv={v:k for k,v in names.items()}
    for k in range(1,len(names)+1):
        ys,xs=np.nonzero(key==k)
        if not len(ys): continue
        q=26;a,b,c,e=max(ys.min()-q,0),min(ys.max()+q,H),max(xs.min()-q,0),min(xs.max()+q,W);bx_=(slice(a,b),slice(c,e))
        z=blur((key[bx_]==k).astype(np.float32),2.2 if inv[k][1][0]=='hand' else 6.0);w_=z>best[bx_];best[bx_]=np.where(w_,z,best[bx_]);kk[bx_]=np.where(w_,k,kk[bx_])
    kk=np.where(M,kk,0);mus=np.zeros(len(names)+1,np.uint8)
    for (mn,_),k in names.items(): mus[k]=MUS.index(mn)
    mus=mus[kk]
    def edges(a):
        e=np.zeros((H,W),bool);e[1:]|=a[1:]!=a[:-1];e[:-1]|=a[1:]!=a[:-1];e[:,1:]|=a[:,1:]!=a[:,:-1];e[:,:-1]|=a[:,1:]!=a[:,:-1];return e
    e=edges(kk);dm,_,_=jfa(edges(mus),16);dm/=S;db,_,_=jfa(~M,32);db/=S
    piece=inflate(M&~e);body=inflate(M)
    piece=piece*piece/(piece+7.);body=body/(1+body/150.)
    gain=np.array([0]+[{'head':.0,'hair':.35,'neck':.3,'clav':.55,'hand':.12,'foot':.1,'knee':.45}.get(inv[k][1][0],.8 if inv[k][0]!='none' else .5) for k in range(1,len(names)+1)],np.float32)
    bump=piece*blur(gain[kk],5)
    # very light fibres
    FAN={'chest':(160,376),'lats':(168,380),'traps':(154,318),'upper_back':(170,340),'glutes':(140,730),'abductors':(120,690),'front_delts':(178,424),'side_delts':(180,428),'rear_delts':(178,422)}
    if fem: FAN={'chest':(134,358),'lats':(140,354),'traps':(128,294),'upper_back':(142,314),'glutes':(132,720),'abductors':(118,680),'front_delts':(150,408),'side_delts':(152,410),'rear_delts':(150,402)}
    rng=np.random.default_rng(3);fib=np.zeros((H,W),np.float32)
    for k in np.unique(kk):
        if k==0 or inv[k][0]=='none': continue
        name=inv[k][0];s=kk==k;ys,xs=np.nonzero(s)
        if len(ys)<200: continue
        X=ax[s];Y=uy[s]
        if name in FAN:
            fx,fy=FAN[name];ang=np.arctan2(Y-fy,X-fx)-np.arctan2(Y.mean()-fy,X.mean()-fx);ang=(ang+np.pi)%(2*np.pi)-np.pi;rr=np.hypot(X-fx,Y-fy);N=float(np.ptp(ang)*rr.max())/8;v=(ang-ang.min())/max(float(np.ptp(ang)),1e-3)*N*1.35
        else:
            if name=='abs': axis=np.array([0,1.])
            elif name=='obliques' and not rear: axis=np.array([.55,-.83])
            else: _,vec=np.linalg.eigh(np.cov(np.stack([X-X.mean(),Y-Y.mean()])));axis=vec[:,1]
            v=(-X*axis[1]+Y*axis[0])/5.2
        tab=rng.random(900);v=v-v.min();f_=np.floor(v).astype(int)%898;t=v-np.floor(v);t=t*t*(3-2*t);fib[s]=(tab[f_]*(1-t)+tab[f_+1]*t)
    fib=blur(fib,1.25)
    gr=np.zeros((H,W),np.float32)
    Hh=blur(body,7)*1.0+blur(bump,4.4)*1.5-blur(gr,2)+fib*np.clip(piece/14,0,1)*1.55
    gy,gx=np.gradient(Hh*S);nz=1/np.sqrt((gx*gx+gy*gy)*.62+1);nx=-gx*.787*nz;ny=-gy*.787*nz
    def lit(L): L=np.array(L)/np.linalg.norm(L);return nx*L[0]+ny*L[1]+nz*L[2]
    key_=np.clip(lit((-.45,-.6,.78))*.88+.12,0,1);fill=np.clip(lit((.85,-.05,.5)),0,1);spec=np.clip(lit((-.24,-.33,.91)),0,1)
    ao=np.clip(1-np.maximum(blur(Hh,9)-Hh,0)*.050,.45,1)*np.clip(1-np.maximum(blur(Hh,3)-Hh,0)*.10,.6,1)
    line=1-.20*np.exp(-(dm/1.3)**2)
    shade=(.17+.90*key_+.20*fill)*ao*line*(.80+.20*np.clip(db/5,0,1))
    shade=np.clip(shade+(shade-blur(shade.astype(np.float32),9))*.42,0,1.5)
    rim=np.clip(1-nz*1.2,0,1)*np.clip(lit((.9,-.3,.15)),0,1)
    al=blur(M.astype(np.float32),1.0)
    dm8=np.clip(dm*20,0,255).astype(np.uint8);sh8=np.clip(shade/1.5*255,0,255).astype(np.uint8);sp8=np.clip((spec**22*.34+spec**90*.16+rim*.42)*255*ao,0,255).astype(np.uint8);al8=(np.clip(al*1.15-.08,0,1)*255).astype(np.uint8)
    for q,t in((1.,''),(.6,'_s')):
        rz=lambda a,m:np.asarray(Image.fromarray(a).resize((int(W*q),int(H*q)),m)) if q<1 else a
        Image.fromarray(np.dstack([rz(mus,Image.NEAREST)*12,rz(sh8,Image.LANCZOS),rz(sp8,Image.LANCZOS)])).save(f'body_{view}{t}.png',optimize=q<1)
        Image.fromarray(np.dstack([rz(al8,Image.LANCZOS),rz(dm8,Image.BILINEAR),rz(al8,Image.LANCZOS)*0])).save(f'mask_{view}{t}.png',optimize=q<1)
    np.savez_compressed(f'sc_{view}.npz',mus=mus,sh=np.clip(shade/1.5*255,0,255).astype(np.uint8),sp=np.clip((spec**22*.34+spec**90*.16+rim*.42)*255*ao,0,255).astype(np.uint8),al=(np.clip(al*1.15-.08,0,1)*255).astype(np.uint8),dm=np.clip(dm*20,0,255).astype(np.uint8))
    print(view,len(names),[m for m in MUS[1:] if MUS.index(m) in np.unique(mus)])
if __name__=='__main__': run(sys.argv[1])
