from plan import *
SOL=[]
for e in ELS:
    k=e['t'][0]
    if k=='S':
        d=DS[e['t']] if 'DS' in globals() else None
    if e['pav']=='Fundacao' and k=='P': continue
    if k=='V': SOL.append(dict(k='V',t=e['t'],poly=e['poly'],z1=e['z1'],z0=e['z1']+e['ext'],f=e['pav']))
    if k=='P': SOL.append(dict(k='P',t=e['t'],poly=e['poly'],z1=e['z1'],z0=e['z1']+e['ext'],f=e['pav']))
    if k=='L':
        i=R[e['pav']]['L'][e['t']]; SOL.append(dict(k='L',t=e['t'],poly=e['poly'],z1=e['z1'],z0=e['z1']-i['h'],f=e['pav'],nerv=i['nerv'],capa=i['capa']))
SAP={}
for l,t in [(m,1) for m in re.findall(r"^\s*\d+(S\d+)\s.*\n\s*([\d. ]+)\n",open('T/FUNDAC/S0001.DAT',encoding='cp1252').read().replace('\r',''),re.M)]:
    a=list(map(float,l[1].split())); SAP[l[0]]=dict(A=a[0],B=a[1],H=a[2],h0=a[3],px=a[5],py=a[6])
for e in ELS:
    if e['t'][0]!='S': continue
    i=SAP[e['t']]; H=i['H'];h0=i['h0']; b=list(e['poly'].exterior.coords)[:4]
    P=[q for q in ELS if q['t']=='P'+e['t'][1:] and q['pav']=='TÉRREO'][0]
    # pescoço = pilar + colar 5 cm, mesma orientação da sapata
    r=(lambda a,b_:math.degrees(math.atan2(b_[1]-a[1],b_[0]-a[0])))(b[0],b[1]); pc=C7 if e['t']=='S7' else P['poly'].centroid
    lx=math.dist(b[0],b[1]); 
    pp=affinity.rotate(P['poly'],-r,origin=pc).bounds; nk=affinity.rotate(box(pp[0]-5,pp[1]-5,pp[2]+5,pp[3]+5),r,origin=pc)
    e['neck']=nk; i['poly']=e['poly']; i['neck']=nk; i['c']=pc
    SOL.append(dict(k='S',t=e['t'],poly=e['poly'],z1=-(H-h0),z0=-H,c=(pc.x,pc.y),f='Fundacao'))
    SOL.append(dict(k='S',t=e['t'],pts=[(x,y,-(H-h0)) for x,y in b]+[(x,y,0) for x,y in list(nk.exterior.coords)[:4]],c=(pc.x,pc.y),f='Fundacao'))
for v in STEPS: SOL.append(dict(k='E',t='E',pts=v,f='PAV-SUPERIOR'))
SOL.append(dict(k='E',t='PAT',poly=PATAMAR['poly'],z1=408,z0=398,f='PAV-SUPERIOR'))
from shapely.geometry import MultiPoint
def section(p,q,depth=300,srange=None,zr=(-1e4,1e4),sol=None):
    L=math.dist(p,q); d=((q[0]-p[0])/L,(q[1]-p[1])/L); n=(-d[1],d[0]); S=lambda x,y:((x-p[0])*d[0]+(y-p[1])*d[1],(x-p[0])*n[0]+(y-p[1])*n[1])
    r=srange or(0,L); cut=[];view=[]; ln_=LineString([(p[0]+d[0]*r[0],p[1]+d[1]*r[0]),(p[0]+d[0]*r[1],p[1]+d[1]*r[1])])
    for o in (sol or SOL):
        if 'pts' in o:
            P=[(*S(x,y),z) for x,y,z in o['pts']]; I=[]
            for i in range(len(P)):
                for j in range(i):
                    a,b=P[i],P[j]
                    if (a[1]>0)!=(b[1]>0): t=a[1]/(a[1]-b[1]); I.append((a[0]+(b[0]-a[0])*t,a[2]+(b[2]-a[2])*t))
            if len(I)>=3:
                h=MultiPoint(I).convex_hull
                if h.geom_type=='Polygon' and h.bounds[2]>r[0] and h.bounds[0]<r[1]: cut.append((o,h))
            Q=[a for a in P if a[1]>0]
            if Q and min(a[1] for a in Q)<depth:
                h=MultiPoint([(a[0],a[2]) for a in Q]+I).convex_hull
                if h.geom_type=='Polygon': view.append((max(0,min(a[1] for a in P)),o,h))
        else:
            for l in lines(ln_.intersection(o['poly'])):
                c=[S(*z)[0] for z in l.coords]
                if max(c)-min(c)>.5: cut.append((o,box(min(c),o['z0'],max(c),o['z1'])))
            P=[S(*z) for z in o['poly'].exterior.coords]; g=Polygon(P).buffer(0).intersection(box(-1e5,.5,1e5,depth if o['k']!='S' else depth+400))
            if o['k']=='S' and (g.is_empty or g.bounds[1]>depth): continue
            for a in polys(g):
                if a.area<20: continue
                b=a.bounds; view.append((b[1],o,box(b[0],o['z0'],b[2],o['z1'])))
    W=box(r[0],zr[0],r[1],zr[1])
    return [(o,g.intersection(W)) for o,g in cut],[(a,o,g.intersection(W)) for a,o,g in view]
def draw_section(S,p,q,org,k=50,depth=300,srange=None,zr=(-1e4,1e4),labels=True,fill=True,lab_h=2.0):
    """org: ponto do modelo onde (s=0,z=0) é desenhado"""
    u=k/10; cut,view=section(p,q,depth,srange,zr); T=lambda g:affinity.translate(g,*org)
    ner=[(o,g) for o,g in cut if o['k']=='L' and o.get('nerv')]; sol=[(o,g) for o,g in cut if not(o['k']=='L' and o.get('nerv'))]
    C=clean(unary_union([g for _,g in sol]),.3); N=clean(unary_union([g for _,g in ner]),.3).difference(C)
    mask=unary_union([C,N]).buffer(.05)
    for _,o,g in sorted(view,key=lambda t:((t[1]['c'][0]-p[0])*-(q[1]-p[1])+(t[1]['c'][1]-p[1])*(q[0]-p[0]))/math.dist(p,q) if 'c' in t[1] else t[0]):
        if g.is_empty or g.geom_type!='Polygon': continue
        for l in lines(g.boundary.difference(mask)):
            if l.length>1: S.pl([(x+org[0],y+org[1]) for x,y in l.coords],'EST-CONC-VISTA',lineweight=15,color=8 if False else 256)
        mask=mask.union(g)
    if fill: S.hatch(T(C))
    S.poly(T(C),'EST-CONC-CORTE')
    # lajes treliçadas
    for q_ in polys(N): S.poly(T(q_),'EST-CONC-VISTA')
    done=[]
    for o,g in ner:
        b=g.difference(C)
        for x in polys(b):
            a=x.bounds; S.hatch(T(box(a[0],o['z1']-o['capa'],a[2],o['z1'])).intersection(T(x))); S.ln((a[0]+org[0],o['z1']-o['capa']+org[1]),(a[2]+org[0],o['z1']-o['capa']+org[1]),'EST-CONC-VISTA',lineweight=15)
    if labels:
        occ=[];
        for key in ('V','P','L','S'):
            seen={}
            for o,g in cut:
                if o['k']==key and not g.is_empty: seen.setdefault((o['t'],o['f'],round(o.get('z1',0))) if key!='S' else (o['t'],),[]).append(g)
            for kk,G in seen.items():
                U=unary_union(G)
                for g in polys(clean(U,1)):
                    a=g.bounds
                    if a[2]-a[0]<4 or a[3]-a[1]<4: continue
                    cx=(a[0]+a[2])/2; 
                    if key=='V':
                        i=[x for x in R[kk[1]]['V'][kk[0]]['sec'] if abs(x[1]-(a[3]-a[1]))<1] or R[kk[1]]['V'][kk[0]]['sec']; t=[kk[0],f"{i[0][0]:g}/{i[0][1]:g}"]; ys=[a[1]-2*u,a[1]-6.5*u,a[3]+5*u,a[3]+9.5*u]
                    elif key=='P': t=[kk[0]]; ys=[(a[1]+a[3])/2,(a[1]+a[3])/2-30]
                    elif key=='L': 
                        if a[2]-a[0]<60: continue
                        t=[f"{kk[0]}  h={R[kk[1]]['L'][kk[0]]['h']:g}"]; ys=[a[3]+1.8*u,a[1]-1.8*u]
                    else: t=[kk[0]]; ys=[a[1]-2*u]
                    w=max(map(len,t))*lab_h*u*.62; ok=False
                    for y in ys:
                        for dx in ((0,) if key!='P' else (w/2+(a[2]-a[0])/2+1*u,-(w/2+(a[2]-a[0])/2+1*u))):
                            bb=box(cx+dx-w/2,y-(len(t)-1)*2.3*u-1.2*u,cx+dx+w/2,y+1.2*u)
                            if any(bb.intersects(z) for z in occ) or (key!='S' and bb.intersection(C.boundary).length>8): continue
                            for j,x in enumerate(t): S.tx(x,(cx+dx+org[0],y-j*2.4*u+org[1]),(lab_h if j==0 else lab_h*.85)*u,'MC')
                            occ.append(bb.buffer(.4*u)); ok=True;break
                        if ok: break
    xs=[g.bounds for _,g in cut if not g.is_empty]+[g.bounds for _,_,g in view if not g.is_empty]
    return min(b[0] for b in xs)+org[0],min(b[1] for b in xs)+org[1],max(b[2] for b in xs)+org[0],max(b[3] for b in xs)+org[1],cut
