import json,sys,numpy as np
from PIL import Image,ImageDraw
S=1.5
VIEW={'front':(30,76,668,1290,364),'back':(752,76,668,1290,1085),'ffront':(-44,-36,734,1500,312),'fback':(762,-6,752,1460,1142)}
FRONT={'chest':'chest','obliques':'obliques','abs':'abs','biceps':'biceps','triceps':'triceps','trapezius':'traps','deltoids':'*','adductors':'adductors','quadriceps':'quads','calves':'calves','forearm':'forearms'}
REAR={'trapezius':'*','deltoids':'*','upper-back':'*','triceps':'triceps','lower-back':'*','forearm':'forearms','gluteal':'*','adductors':'adductors','hamstring':'*','calves':'calves'}
MUS=['none','chest','lats','upper_back','traps','lower_back','front_delts','side_delts','rear_delts','biceps','triceps','forearms','quads','hamstrings','glutes','calves','adductors','abductors','abs','obliques']
def blur(a,s):
    r=int(3*s+1);k=np.exp(-np.arange(-r,r+1)**2/(2*s*s));k/=k.sum();k=k.astype(np.float32)
    for ax in (0,1):
        p=np.pad(a,[(r,r) if i==ax else (0,0) for i in (0,1)],mode='edge');o=np.zeros_like(a)
        for i,w in enumerate(k): o+=w*(p[i:i+a.shape[0]] if ax==0 else p[:,i:i+a.shape[1]])
        a=o
    return a
def jfa(seed,maxr):
    """nearest seed pixel for every pixel: distance and flat index"""
    h,w=seed.shape;Y,X=np.mgrid[0:h,0:w].astype(np.int32);by=np.where(seed,Y,-30000).astype(np.int32);bx=np.where(seed,X,-30000).astype(np.int32)
    bd=(by-Y).astype(np.float32)**2+(bx-X).astype(np.float32)**2;st=1
    while st*2<=maxr: st*=2
    steps=[]
    while st>=1: steps.append(st);st//=2
    for st in steps+[1]:
        for dy in (-st,0,st):
            for dx in (-st,0,st):
                if not dy and not dx: continue
                sy=slice(max(0,-dy),h-max(0,dy));sx=slice(max(0,-dx),w-max(0,dx));ty=slice(max(0,dy),h-max(0,-dy));tx=slice(max(0,dx),w-max(0,-dx))
                cy=by[sy,sx];cx=bx[sy,sx];d=(cy-Y[ty,tx]).astype(np.float32)**2+(cx-X[ty,tx]).astype(np.float32)**2
                m=d<bd[ty,tx]
                by[ty,tx]=np.where(m,cy,by[ty,tx]);bx[ty,tx]=np.where(m,cx,bx[ty,tx]);bd[ty,tx]=np.where(m,d,bd[ty,tx])
    return np.sqrt(bd),by,bx
def run(view):
    x0,y0,w,h,mid=VIEW[view];W,H=int(w*S),int(h*S);pieces=json.load(open('flat.json'))[view];fem=view[0]=='f' and view!='front';rear='back' in view
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32);ux=xx/S+x0;uy=yy/S+y0
    im=Image.new('I',(W,H),0);dr=ImageDraw.Draw(im);info=[None]
    order=sorted(range(len(pieces)),key=lambda i:{'hair':0,'head':1}.get(pieces[i]['slug'],2) if not rear else {'head':0,'hair':1}.get(pieces[i]['slug'],2))
    for i in order:
        p=pieces[i];info.append(p);dr.polygon([((a-x0)*S,(b-y0)*S) for a,b in p['pts']],fill=len(info)-1)
    def hull(P):
        P=sorted(set(map(tuple,P)));
        def half(P):
            h=[]
            for q in P:
                while len(h)>1 and (h[-1][0]-h[-2][0])*(q[1]-h[-2][1])-(h[-1][1]-h[-2][1])*(q[0]-h[-2][0])<=0: h.pop()
                h.append(q)
            return h[:-1]
        return half(P)+half(P[::-1])
    under=[]
    for sd in ('left','right'):
        fa=[q for p in pieces if p['slug']=='forearm' and p['side']==sd for q in p['pts']];hs=[p['pts'] for p in pieces if p['slug']=='hands' and p['side']==sd]
        if fa and hs:
            palm=max(hs,key=lambda P:np.ptp([q[0] for q in P])*np.ptp([q[1] for q in P]));lo=max(q[1] for q in fa);hi=min(q[1] for q in palm)
            under.append(({'slug':'wrist','side':sd,'pts':palm},hull([q for q in fa if q[1]>lo-16]+[q for q in palm if q[1]<hi+22])))
    base=Image.new('I',(W,H),0);bd=ImageDraw.Draw(base)
    for p,pts in under: info.append(p);bd.polygon([((a-x0)*S,(b-y0)*S) for a,b in pts],fill=len(info)-1)
    lab=np.array(im);lab=np.where(lab==0,np.array(base),lab);n=len(info)
    # mirrored coordinate: everything below thinks in "distance from the middle"
    ax=np.abs(ux-mid)
    U=lab>0;soft=np.zeros(n,bool)
    for i,p in enumerate(info):
        if p and p['slug']=='hands': soft[i]=True
    d,by,bx=jfa(U,32);near=lab[np.clip(by,0,H-1),np.clip(bx,0,W-1)]
    reach=np.where(soft[near],5.5,15.0)*S; D=d<=reach
    d2,_,_=jfa(~D,32); back=np.where(soft[near],4.6,13.5)*S; M=(D&(d2>=back))|U
    # fill anything fully enclosed by the body
    f=Image.fromarray((~np.pad(M,1)).astype(np.uint8)*255).copy();ImageDraw.floodfill(f,(0,0),128);M|=(np.array(f)[1:-1,1:-1]==255)&(np.abs(ux-mid)<60)
    # smooth outline
    M=blur(M.astype(np.float32),2.2)>.5
    lab=np.where(M,np.where(U,lab,near),0)
    # which muscle every piece is; some pieces hold two
    mus=np.zeros((H,W),np.uint8);sub=lab.copy();mid_of=[None]+[(np.mean([q[0] for q in p['pts']]),np.mean([q[1] for q in p['pts']]),max(q[1] for q in p['pts'])-min(q[1] for q in p['pts'])) for p in info[1:]]
    grp={}
    for i in range(1,n):
        p=info[i];sl=p['slug'];m=(REAR if rear else FRONT).get(sl);sel=lab==i
        if not sel.any(): continue
        cx,cy,ht=mid_of[i];ac=abs(cx-mid)
        if m=='*':
            if sl=='deltoids' and not rear:
                if fem: mus[sel]=MUS.index('side_delts' if ac>113 else 'front_delts')
                else:
                    line=126+(uy-300)*.19+10*np.sin(np.clip((uy-300)/100,0,1)*np.pi);o=sel&(ax>line);mus[sel]=MUS.index('front_delts');mus[o]=MUS.index('side_delts');sub[o]=n+i
            elif sl=='deltoids':
                line=((128 if not fem else 114)+(uy-300)*.2+11*np.sin(np.clip((uy-300)/95,0,1)*np.pi));o=sel&(ax>line);mus[sel]=MUS.index('rear_delts');mus[o]=MUS.index('side_delts');sub[o]=n+i
            elif sl=='trapezius':
                cut=(352 if not fem else 326)+np.maximum(0,85-ax)*.35;o=sel&(uy>cut);mus[sel]=MUS.index('traps');mus[o]=MUS.index('upper_back');sub[o]=n+i
            elif sl=='upper-back': mus[sel]=MUS.index('lats' if ht>120 else 'upper_back')
            elif sl=='lower-back': mus[sel]=MUS.index('lower_back' if ac<62 else 'obliques')
            elif sl=='gluteal': mus[sel]=MUS.index('abductors' if ht<100 else 'glutes')
            elif sl=='hamstring': mus[sel]=MUS.index('quads' if ac>99 else 'hamstrings')
        elif m: mus[sel]=MUS.index(m)
    lab=sub
    mus[lab==0]=0
    # distance to the edge of each piece, and to the edge of the body
    e=np.zeros((H,W),bool);e[1:]|=lab[1:]!=lab[:-1];e[:,1:]|=lab[:,1:]!=lab[:,:-1]
    dp,_,_=jfa(e,64);db,_,_=jfa(lab==0,128);dp/=S;db/=S
    me=np.zeros((H,W),bool);me[1:]|=mus[1:]!=mus[:-1];me[:,1:]|=mus[:,1:]!=mus[:,:-1];dm,_,_=jfa(me,16);dm/=S
    rng=np.random.default_rng(3);bump=np.zeros((H,W),np.float32);fib=np.zeros((H,W),np.float32)
    FAN={'chest':(142,330),'lats':(140,372),'traps':(118,318),'upper_back':(150,352),'glutes':(140,730),'abductors':(120,690),'front_delts':(150,418),'side_delts':(150,418),'rear_delts':(152,412)}
    if fem: FAN={'chest':(118,325),'lats':(120,368),'traps':(100,300),'upper_back':(128,345),'glutes':(132,720),'abductors':(118,680),'front_delts':(126,384),'side_delts':(128,384),'rear_delts':(142,396)}
    for i in np.unique(lab):
        if i==0: continue
        sel=lab==i;ys,xs=np.nonzero(sel)
        if len(ys)<30: continue
        a,b,c,dd=ys.min(),ys.max()+1,xs.min(),xs.max()+1;box=(slice(a,b),slice(c,dd));s=sel[box];p=info[i if i<n else i-n];name=MUS[int(np.median(mus[box][s]))]
        R=min(float(dp[box][s].max()),34.);t=np.clip(dp[box]/R,0,1);hgt=np.sqrt(1-(1-t)**2)*R
        k={'head':.75,'hair':.6,'neck':.5,'hands':.45,'feet':.5,'knees':.6,'ankles':.45,'tibialis':.6,'wrist':.35}.get(p['slug'],.62)
        if name=='abs':k=.72
        bump[box]=np.where(s,hgt*k,bump[box])
        if name=='none' and p['slug'] not in('neck','tibialis'): continue
        X=ax[box][s];Y=uy[box][s]
        if name in FAN:
            fx,fy=FAN[name];ang=np.arctan2(Y-fy,X-fx)-np.arctan2(Y.mean()-fy,X.mean()-fx);ang=(ang+np.pi)%(2*np.pi)-np.pi;r=np.hypot(X-fx,Y-fy);v=ang;span=float(ang.max()-ang.min());N=span*float(r.max())/5.2;v=(ang-ang.min())/max(span,1e-3);tt=r/r.max()
        else:
            if name=='abs': axis=np.array([0,1.])
            elif name=='obliques' and not rear: axis=np.array([.55,-.83])
            else:
                q=np.stack([X-X.mean(),Y-Y.mean()]);_,vec=np.linalg.eigh(np.cov(q));axis=vec[:,1]
            tt=X*axis[0]+Y*axis[1];pp=-X*axis[1]+Y*axis[0];tn=(tt-tt.min())/max(np.ptp(tt),1e-3);bi=np.minimum((tn*40).astype(int),39)
            lo=np.full(40,np.inf);hi=np.full(40,-np.inf);np.minimum.at(lo,bi,pp);np.maximum.at(hi,bi,pp);ok=np.isfinite(lo);lo=np.interp(np.arange(40),np.nonzero(ok)[0],lo[ok]);hi=np.interp(np.arange(40),np.nonzero(ok)[0],hi[ok])
            kk=np.ones(7)/7;lo=np.convolve(np.pad(lo,3,'edge'),kk,'valid');hi=np.convolve(np.pad(hi,3,'edge'),kk,'valid');l=np.interp(tn*39,np.arange(40),lo);g=np.interp(tn*39,np.arange(40),hi)
            v=(pp-l)/np.maximum(g-l,1);N=max(4,np.max(hi-lo)/5.0);tt=tn
        tab=rng.random(260);u=np.clip(v,0,1)*N+.18*np.sin(tt*7+i)+20;f=np.floor(u).astype(int);w_=u-f;ridge=np.sin(np.pi*w_)**.8*(.55+.45*tab[f%260])
        fade=np.clip(dp[box][s]/7,0,1)*(.55+.45*np.sin(np.pi*np.clip(tt,0,1)))
        z=fib[box];z[s]=ridge*fade;fib[box]=z
    fib=blur(fib,.8)
    RB=78 if not fem else 70;t=np.clip(db/RB,0,1);body=np.sqrt(1-(1-t)**2)*RB*.78
    Hh=blur(body.astype(np.float32),5)+blur(bump,4.6)*1.12+blur(bump,1.4)*.10+fib*.95
    gy,gx=np.gradient(Hh*S);nz=1/np.sqrt(gx*gx*.55+gy*gy*.55+1);nx=-gx*.74*nz;ny=-gy*.74*nz
    def lit(L): L=np.array(L)/np.linalg.norm(L);return nx*L[0]+ny*L[1]+nz*L[2]
    key=np.clip(lit((-.5,-.62,.72)),0,1);fill=np.clip(lit((.8,-.1,.5)),0,1);h_=lit((-.27,-.34,.9));spec=np.clip(h_,0,1)**26
    crease=1-.30*np.exp(-(dp/1.7)**2)-.26*np.exp(-(dm/1.6)**2);edge=np.clip(db/5,0,1)
    shade=(.20+.86*key+.20*fill)*crease*(.62+.38*edge)
    rim=np.clip(1-nz*1.25,0,1)*np.clip(lit((.9,-.35,.1)),0,1)
    alpha=blur((lab>0).astype(np.float32),.9)
    sh=np.clip(shade/1.5*255,0,255).astype(np.uint8);sp=np.clip((spec*.55+rim*.35)*255*crease,0,255).astype(np.uint8)
    lab8=mus.copy()
    np.savez_compressed(f'sc_{view}.npz',mus=lab8,sh=sh,sp=sp,al=(alpha*255).astype(np.uint8),dm=np.clip(dm*20,0,255).astype(np.uint8))
    print(view,W,H,sorted({MUS[k] for k in np.unique(mus)}))
def paint(view,color,base='#59636F',skin='#39414C',spec=1.):
    z=np.load(f'sc_{view}.npz');hx=lambda c:np.array([int(c[i:i+2],16) for i in(1,3,5)],np.float32);lut=np.stack([hx(skin)]+[hx(color.get(m,base)) for m in MUS[1:]])
    rgb=lut[z['mus']]*(z['sh'].astype(np.float32)/255*1.5)[...,None]+z['sp'][...,None].astype(np.float32)*.55*spec
    return Image.fromarray(np.dstack([np.clip(rgb,0,255).astype(np.uint8),z['al']]),'RGBA')
if __name__=='__main__': run(sys.argv[1])
