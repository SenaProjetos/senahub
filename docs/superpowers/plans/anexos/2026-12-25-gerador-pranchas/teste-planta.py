"""Descartavel. Planta de formas SEM posicao digitada: python planta.py modelo.json pasta_ldf pavimento saida"""
import sys,json,re,math,collections,time,os
from lib import *
from shapely import STRtree
t0=time.time()
MOD,LDFD,PV,OUT=sys.argv[1:5]
R=json.load(open(MOD,encoding='utf8')); E=[]; SUM=[]
for r in R:
    k={'TIPOVIGA':'V','TIPOPILAR':'P','TIPOLAJE':'L','TIPORAMPA':'R','TIPOESCADA':'E'}.get(r['tipo'])
    if not k or r['cls']=='_GenericSolid' or not r.get('faces'): continue
    ps=[Polygon([q[:2] for q in f]) for f in r['faces'] if len(f)>2]; ps=[p if p.is_valid else p.buffer(0) for p in ps]
    if not ps: continue
    p=max(ps,key=lambda q:q.area); z=[q[2] for f in r['faces'] for q in f]; hz=r.get('hz',0)
    if p.area<1: SUM.append((r['t'],r['pav'],r['tipo'])); continue
    E.append(dict(k=k,t=r['t'].strip(),pav=r['pav'],lev=r['lev'],poly=p,z1=max(max(z),max(z)+hz),z0=min(min(z),min(z)+hz)))
lev={e['pav']:e['lev'] for e in E}; LV=lev[PV]
V,PI,L,RA=[[e for e in E if e['pav']==PV and e['k']==k] for k in'VPLR']
gl_=collections.defaultdict(list)
for e in L: gl_[e['t']].append(e)
L=[]
for t,q in gl_.items():
    for g in polys(unary_union([e['poly'].buffer(.3,join_style=2) for e in q]).buffer(-.3,join_style=2)):
        m=[e for e in q if e['poly'].intersects(g.buffer(-.5))]
        if m: L.append(dict(k='L',t=t,pav=PV,lev=LV,poly=g,z1=max(e['z1'] for e in m),z0=min(e['z0'] for e in m)))
ct=collections.Counter()
for e in V: ct[round(e['z1'],1)]+=e['poly'].area
Z=ct.most_common(1)[0][0]
# ---- LDF: secoes e lajes, nomes quaisquer
raw=open([os.path.join(LDFD,f) for f in os.listdir(LDFD) if f.lower().endswith('.ldf')][0],encoding='cp1252').read(); i=raw.index('\nDIMENSOES'); j=lambda q:re.sub(r'-\n\s+',' ',q); G,D=j(raw[:i]),j(raw[i:])
SEC={};LA={};PS={}
for m in re.finditer(r'^\s{1,4}(\S.*?)\s+(S1\s+[\d.]+/.*)$',D,re.M): SEC[m[1].strip()]=list(dict.fromkeys((float(a),float(b)) for a,b in re.findall(r'S\d+\s+([\d.]+)/([\d.]+)',m[2])))
for m in re.finditer(r'^\s{1,4}(\S+)\s+(R|C|U|L|P\w*)\s+([\d./]+)\s',D,re.M):
    if m[2] in 'RC': PS[m[1]]=(m[2],[float(q) for q in m[3].split('/') if q])
for m in re.finditer(r'^\s{1,4}(L\S+)\s+(NERV CAPA ([\d.]+) HN ([\d.]+)|[\d.]+)(?=\s)',D,re.M): LA[m[1]]=dict(h=float(m[3])+float(m[4]) if m[3] else float(m[2]),nerv=bool(m[3]))
for m in re.finditer(r'^\s+(L\S+)\s.*?ANG\s+(-?[\d.]+)',G,re.M):
    if m[1] in LA: LA[m[1]]['ang']=float(m[2])
# ---- pilares: segue / morre / nasce pelos niveis, nao pelo pavimento seguinte
byP=collections.defaultdict(list)
for e in E:
    if e['k']=='P': byP[e['t']].append(e)
aqui={e['t']:e for e in PI}; nasce={}
for t,q in byP.items():
    q.sort(key=lambda e:e['lev'])
    if t not in aqui and q[0]['lev']>LV and abs(q[0]['z0']-Z)<80: nasce[t]=q[0]
segue={t:min((x for x in byP[t] if x['lev']>LV),key=lambda x:x['lev'],default=None) for t in aqui}
def clean(g,b=.35): return g.buffer(b,join_style=2).buffer(-b,join_style=2)
def up(a):
    a=(a+90)%180-90; return 90 if abs(a+90)<.01 else a
def tbox(t,p,h,rot):
    w=len(t)*h*.60; return affinity.translate(affinity.rotate(box(-w/2,-h*.6,w/2,h*.6),rot,origin=(0,0)),*p)
VU=clean(unary_union([e['poly'] for e in V if abs(e['z1']-Z)<=1]),1.2); PU=unary_union([e['poly'] for e in PI]); VA=clean(unary_union([e['poly'] for e in V])); LU=unary_union([e['poly'] for e in L]) if L else Polygon()
ALL=clean(unary_union([VA,PU,LU]+[e['poly'] for e in RA]),1)
x0,y0,x1,y1=ALL.bounds
# ---- escala e janela: a maior escala que cabe
AREAS=[('faixa',(28,322,828,578)),('coluna',(28,60,648,578)),('inteira',(28,30,828,578))]
mcL=None
for K in(50,75,100):
    ok=[a for a in AREAS if (x1-x0)*10/K+36<a[1][2]-a[1][0] and (y1-y0)*10/K+36<a[1][3]-a[1][1]]
    if ok and ok[0][0]=='inteira':
        w=ok[0][1]; g=ALL.buffer(1.6*K); livre=None; mm=.1*K  # cm por mm de papel
        for fx in(.5,0,1,.25,.75):
            for fy in(.5,1,0,.75,.25):
                fxm,fym=(w[2]-w[0])-(x1-x0)/mm-36,(w[3]-w[1])-(y1-y0)/mm-36; ox,oy=w[0]+18+fxm*fx,w[1]+18+fym*fy
                c=box(x0+(645-ox)*mm,y0+(5-oy)*mm,x0+(832-ox)*mm,y0+(165-oy)*mm)
                if not c.intersects(g) and livre is None: livre=(x0+((w[0]+w[2])/2-ox)*mm,y0+((w[1]+w[3])/2-oy)*mm)
        if livre is None: ok=[]
        else: mcL=livre
    if ok: break
else: ok=[AREAS[1]]; NC=True; print('NAO CABE nem em 1:100')
W=ok[0][1]; u=K/10
S=Sheet(dict(DATA='-',ESCALA=f'1:{K}',UNIDADE='cm',IDIOMA='pt-BR',FORMATO='A1 (841x594)',CLIENTE='TESTE',AREA='Estrutura',FASE='TESTE',CODIGO='TESTE - NAO EMITIR',REVISAO='00',PROJETO='TESTE DO GERADOR',ENDERECO='-',ASSUNTO=f'Planta de formas - {PV}|TESTE DESCARTAVEL, SEM VALOR DE PROJETO',FOLHA='01/01'))
# ---- desenho
above=None; LIN=[]
for z in sorted({round(e['z1'],1) for e in V},reverse=True):
    if abs(z-Z)<=1: continue
    g=clean(unary_union([e['poly'] for e in V if round(e['z1'],1)==z]))
    for q in polys(g.difference(VU.buffer(.2)).difference(PU)): S.poly(q,'EST-CONC-VISTA' if z<Z+1 else 'EST-CONC-CORTE'); LIN+=lines(q.boundary)
for q in polys(VU.difference(PU)): S.poly(q,'EST-CONC-VISTA'); LIN+=lines(q.boundary)
for e in RA: S.poly(e['poly'],'EST-CONC-VISTA',lineweight=15); LIN+=lines(e['poly'].boundary)
OCC=[]; 
for e in L:
    for l in lines(e['poly'].boundary.difference(unary_union([VA,PU]).buffer(1))):
        if l.length>10: S.pl(l.coords,'EST-CONC-VISTA'); LIN.append(l)
def ocupa(g): OCC.append(g)
for t,e in aqui.items():
    S.poly(e['poly'],'EST-CONC-CORTE'); n=segue[t]
    if n: S.hatch(e['poly'],'EST-CONC-CORTE')
    else: S.hatch(e['poly'],pat='ANSI31',sc=.9*u/5*4)
    ocupa(e['poly'].buffer(1)); LIN+=lines(e['poly'].boundary)
for t,e in nasce.items():
    S.poly(e['poly'],'EST-CONC-CORTE'); v=list(e['poly'].minimum_rotated_rectangle.exterior.coords); S.ln(v[0],v[2],'GER-COTA'); S.ln(v[1],v[3],'GER-COTA'); ocupa(e['poly'].buffer(1)); LIN+=lines(e['poly'].boundary)
vaz=0
for q in polys(ALL):
    for i in q.interiors:
        g=Polygon(i)
        if g.area<3000: continue
        vaz+=1; v=list(g.minimum_rotated_rectangle.exterior.coords)
        for a,b in((0,2),(1,3)):
            for l in lines(LineString([v[a],v[b]]).intersection(g)): S.pl(l.coords,'GER-HACHURA')
# ---- textos
TX=[]; SEG=[]
for l in LIN:
    c=list(l.coords); SEG+=[LineString(c[a:a+2]) for a in range(len(c)-1) if math.dist(c[a],c[a+1])>.5]
TREE=STRtree(SEG)
def custo(b,occ):
    c=0
    for o in occ:
        if b.intersects(o): c+=b.intersection(o).area*5
    q=TREE.query(b,predicate='intersects'); return c+sum(SEG[int(a)].intersection(b).length for a in q)*u*.35
def perto(cx,cy,r):
    w=box(cx-r,cy-r,cx+r,cy+r); return [o for o in OCC if o.bounds[0]<=w.bounds[2] and o.bounds[2]>=w.bounds[0] and o.bounds[1]<=w.bounds[3] and o.bounds[3]>=w.bounds[1]]
def put(c,nome):
    xs=[p[0] for it,_ in c for _,p,*_ in it]; ys=[p[1] for it,_ in c for _,p,*_ in it]; cx,cy=(min(xs)+max(xs))/2,(min(ys)+max(ys))/2; occ=perto(cx,cy,max(max(xs)-min(xs),max(ys)-min(ys))/2+20*u); best=None
    for it,k in sorted(c,key=lambda z:z[1]):
        if best and k>=best[0]: break
        bx=[tbox(*q[:4]) for q in it]; v=k+sum(custo(b,occ) for b in bx)
        if best is None or v<best[0]: best=(v,it,bx)
    for t,p,h,r,l in best[1]: S.tx(t,p,h,'MC',up(r),l)
    OCC.extend(b.buffer(.4*u) for b in best[2]); TX.extend((nome,b) for b in best[2]); return best
# ---- COTAS AUTOMATICAS ------------------------------------------------------
def eixo(p):
    v=list(p.minimum_rotated_rectangle.exterior.coords); a,b=(0,1) if math.dist(v[0],v[1])>=math.dist(v[1],v[2]) else (1,2); return math.degrees(math.atan2(v[b][1]-v[a][1],v[b][0]-v[a][0]))%180,math.dist(v[a],v[b])
ang=collections.Counter()
for e in V: a,l=eixo(e['poly']); ang[round(a%90)%90]+=l
dirs=[]
for a,l in ang.most_common():
    if l>.04*sum(ang.values()) and all(min(abs(a-d),90-abs(a-d))>4 for d in dirs): dirs.append(a)
GR=collections.defaultdict(list)
for e in L:
    if e['poly'].area<9000: continue
    a=eixo(e['poly'])[0]%90; GR[min(dirs,key=lambda d:min(abs(a-d),90-abs(a-d)))].append(e)
SOL=clean(unary_union([VA,PU]),.6); COB=collections.defaultdict(set); ncot=0; CTX=[]
def corta(at,d,p,r,geo):
    iv=[]
    for q in lines(LineString([at(r[0]),at(r[1])]).intersection(geo)):
        c=[(x-p[0])*d[0]+(y-p[1])*d[1] for x,y in q.coords]; iv.append((min(c),max(c)))
    iv.sort(); m=[]
    for a in iv:
        if m and a[0]-m[-1][1]<1: m[-1]=(m[-1][0],max(m[-1][1],a[1]))
        else: m.append(a)
    return m
def cota(a,b,off=0):
    global ncot
    L_=math.dist(a,b)
    if L_<.6: return
    S.dim(a,b,off,K); ncot+=1; an=up(math.degrees(math.atan2(b[1]-a[1],b[0]-a[0]))); n=(-(b[1]-a[1])/L_,(b[0]-a[0])/L_); tn=(-math.sin(math.radians(an)),math.cos(math.radians(an))); c=((a[0]+b[0])/2+n[0]*off+tn[0]*1.4*u,(a[1]+b[1])/2+n[1]*off+tn[1]*1.4*u); t=f'{round(L_*2)/2:g}'
    TX.append(('cota',tbox(t,c,1.8*u,an))); CTX.append((L_,len(t)*1.8*u*.6))
for d0,g in GR.items():
    for ang_ in(d0,d0+90):
        d=(math.cos(math.radians(ang_)),math.sin(math.radians(ang_))); n=(-d[1],d[0]); falta={id(e):e for e in g}; pr=lambda x,y:(x*d[0]+y*d[1],x*n[0]+y*n[1])
        cand=set()
        for e in g:
            q=[pr(x,y)[1] for x,y in e['poly'].exterior.coords]; a,b=min(q),max(q)
            for f in(.18,.25,.32,.68,.75,.82,.4,.6): cand.add(round(a+(b-a)*f,0))
        B=[pr(x,y) for e in g for x,y in e['poly'].exterior.coords]; lo,hi=min(b[0] for b in B)-60,max(b[0] for b in B)+60
        info={}
        for o in cand:
            p=(n[0]*o,n[1]*o); at=lambda t,p=p:(p[0]+d[0]*t,p[1]+d[1]*t); ln_=LineString([at(lo),at(hi)]); hit=[]
            for e in g:
                l=ln_.intersection(e['poly'])
                if l.is_empty or l.length<20: continue
                q=[pr(x,y) for x,y in e['poly'].exterior.coords]; w=max(z[0] for z in q)-min(z[0] for z in q)
                c=[pr(*z)[0] for s_ in lines(l) for z in s_.coords]
                if c and l.length>.8*w: hit.append((min(c),max(c),id(e)))
            hit.sort(); runs=[]
            for h in hit:
                if runs and h[0]-runs[-1][-1][1]<70: runs[-1].append(h)
                else: runs.append([h])
            info[o]=(at,p,runs)
        while falta:
            best=None
            for o,(at,p,runs) in info.items():
                for r in runs:
                    nv=[h for h in r if h[2] in falta]
                    if not nv: continue
                    # so o trecho necessario
                    a,b=min(h[0] for h in nv)-45,max(h[1] for h in nv)+45; iv=corta(at,d,p,(a,b),SOL)
                    ruim=sum(1 for i_ in iv if i_[1]-i_[0]>75); l=LineString([at(a),at(b)]).buffer(1.5*u); ov=sum(l.intersection(q).area for q in OCC if q.intersects(l))/(l.area)
                    v=len(nv)-1.5*ruim-3*ov-.15*(b-a)/1000-.4*(len(r)-len(nv)>0 and 0)
                    if best is None or v>best[0]: best=(v,at,p,(a,b),nv,iv)
            if best is None or best[0]<-2: break
            _,at,p,(a,b),nv,iv=best
            m0,m1=min(h[0] for h in nv),max(h[1] for h in nv); iv=[i_ for i_ in iv if i_[1]>m0-2 and i_[0]<m1+2 and i_[1]-i_[0]<=75]
            ts=sorted({round(t,2) for i_ in iv for t in i_}|{round(m0,2),round(m1,2)}); ts=[t for k_,t in enumerate(ts) if k_==0 or t-ts[k_-1]>=1]
            for x,y in zip(ts,ts[1:]): cota(at(x),at(y))
            A,B_=at(ts[0]),at(ts[-1]); OCC.append(Polygon([(X[0]+n[0]*k_,X[1]+n[1]*k_) for X,k_ in((A,-.4*u),(B_,-.4*u),(B_,2.6*u),(A,2.6*u))]).buffer(0))
            for h in nv: falta.pop(h[2]); COB[h[2]].add(ang_)
# contorno: pilares da faixa externa, 4 lados do retangulo do edificio na direcao principal
d0=dirs[0]; cx,cy=ALL.centroid.x,ALL.centroid.y; rot=lambda g,a:affinity.rotate(g,a,origin=(cx,cy)); bk=lambda p,a:rot(Point(p),a).coords[0]
AR=rot(ALL,-d0).bounds; PR=[rot(e['poly'],-d0).bounds for e in PI]
def ext(lado):
    if lado in'BT': pos=lambda b:abs(b[1]-AR[1]) if lado=='B' else abs(AR[3]-b[3]); iv=[(b[0],b[2]) for b in PR if pos(b)<160]
    else: pos=lambda b:abs(b[0]-AR[0]) if lado=='L' else abs(AR[2]-b[2]); iv=[(b[1],b[3]) for b in PR if pos(b)<160]
    iv.sort(); m=[]
    for a in iv:
        if m and a[0]-m[-1][1]<1: m[-1]=(m[-1][0],max(m[-1][1],a[1]))
        else: m.append(a)
    if len(m)<2: return
    ts=[t for a in m for t in a]; f={'B':AR[1]-9*u,'T':AR[3]+9*u,'L':AR[0]-9*u,'R':AR[2]+9*u}[lado]; sg={'B':-1,'T':1,'L':-1,'R':1}[lado]
    pt=(lambda t,o:bk((t,o),d0)) if lado in'BT' else (lambda t,o:bk((o,t),d0))
    for a,b in zip(ts,ts[1:]): cota(pt(a,f),pt(b,f))
    cota(pt(ts[0],f+sg*6*u),pt(ts[-1],f+sg*6*u))
for l in'BL': ext(l)
# ---- rotulos
def pst(t):
    q=PS.get(t); 
    if q: return ('D=%g'%q[1][0]) if q[0]=='C' else '/'.join('%g'%z for z in q[1])
    b=(aqui.get(t) or nasce[t])['poly'].bounds; return f'{b[2]-b[0]:.0f}/{b[3]-b[1]:.0f}*'
for t,e in {**aqui,**nasce}.items():
    c=e['poly'].centroid; a0,b0,a1,b1=e['poly'].bounds; l2=pst(t); w=max(len(t)*2.5,len(l2)*1.8)*u*.6/2; cs=[]
    for dx in(0,-1,1):
        for dy in(-1,1,0):
            if not(dx or dy): continue
            for ex in(0,6,14,24):
                X=c.x+dx*((a1-a0)/2+w+2+ex); Y=c.y+dy*((b1-b0)/2+3.4*u+ex); cs.append(([(t,(X,Y+1.4*u),2.5*u,0,'GER-TITULO'),(l2,(X,Y-1.3*u),1.8*u,0,'GER-TEXTO')],math.dist((X,Y),(c.x,c.y))*.8))
    put(cs,'pilar')

def larg(q):
    m=max(q,key=lambda e:e['poly'].area)['poly']; v=list(m.minimum_rotated_rectangle.exterior.coords); return round(min(math.dist(v[0],v[1]),math.dist(v[1],v[2]))*2)/2
rv=set(); NOS=0; T=collections.defaultdict(list)
for e in V: T[(e['t'],round(e['z1']-e['z0'],1),round(e['z1']-Z))].append(e)
for (t,h,z),q in sorted(T.items(),key=lambda k:str(k[0])):
    s=[x for x in SEC.get(re.sub(r'\s*\[.*','',t),SEC.get(t,[])) if abs(x[1]-h)<.6]; lab=f'{t} '+(f'{s[0][0]:g}/{s[0][1]:g}' if s else f'{larg(q):g}/{h:g}*')+(f' ({z:+g})' if abs(z)>1 else '')
    if not s and sum(e['poly'].area for e in q)<.12*sum(e['poly'].area for e in V if e['t']==t): NOS+=1; continue
    G_=sorted(polys(clean(unary_union([e['poly'] for e in q]),.6)),key=lambda g:-g.area)[:4]; cs=[]
    for i_,g in enumerate(G_):
        an,le=eixo(g); c=g.minimum_rotated_rectangle.centroid; d=(math.cos(math.radians(an)),math.sin(math.radians(an))); n=(-d[1],d[0]); wd=min(s[0][0] if s else 15,60); tw=len(lab)*2.2*u*.6; N=max(3,min(25,int(le/(6*u))))
        for k_ in range(N+1):
            f=(k_/N-.5)*max(0,le-tw*.9)
            for sd in(1,-1):
                for xt in(0,3*u): o=wd/2+1.9*u+xt; cs.append(([(lab,(c.x+d[0]*f+n[0]*sd*o,c.y+d[1]*f+n[1]*sd*o),2.2*u,an,'GER-TEXTO')],xt*5+i_*40+abs(f)/max(le,1)*40+max(0,tw-le)*1.2))
    if cs: put(cs,'viga'); rv.add(t)
rl=set()
for e in sorted(L,key=lambda e:e['poly'].area):
    i=LA.get(e['t']); p=e['poly']; z=e['z1']-Z; low=abs(z)>1; a0,b0,a1,b1=p.bounds; c=p.centroid; cs=[]; l2=f"h={i['h']:g}" if i else 'h=?'; peq=p.area<(24*u)*(12*u)
    for a in range(1,14):
        for b in range(1,14):
            q=(a0+(a1-a0)*a/14,b0+(b1-b0)*b/14)
            if not p.contains(Point(q)): continue
            it=[(e['t'],(q[0],q[1]+1.6*u),2.8*u,0,'GER-TITULO'),(l2,(q[0],q[1]-1.6*u),2*u,0,'GER-TEXTO')] if not peq else [(e['t'],(q[0],q[1]+1.2*u),2*u,0,'GER-TITULO'),(l2,(q[0],q[1]-1.2*u),1.6*u,0,'GER-TEXTO')]
            if low: it.append((fmt(z/100),(q[0],q[1]-4.6*u),2*u,0,'GER-TEXTO'))
            cs.append((it,math.dist(q,(c.x,c.y))*.25+sum(tbox(*k_[:4]).difference(p).area for k_ in it)*3))
    if not cs: r=p.representative_point(); cs=[([(e['t']+' '+l2,(r.x,r.y),1.6*u,0,'GER-TEXTO')],0)]
    b=put(cs,'laje'); rl.add(e['t'])
    if i and i['nerv'] and not peq and 'ang' in i:
        an=up(i['ang']); d=(math.cos(math.radians(an)),math.sin(math.radians(an))); K9=min(9*u,.3*math.sqrt(p.area)); m=(-d[1],d[0]); mel=None; q0=b[1][0][1]
        for ox,oy in [(0,-6.5*u-(3*u if low else 0)),(0,6*u),(7*u,0),(-7*u,0),(10*u,-4*u),(-10*u,-4*u),(0,-11*u),(0,10*u),(12*u,3*u),(-12*u,3*u)]:
            q=(q0[0]+ox,q0[1]-1.6*u+oy); ar=affinity.translate(affinity.rotate(box(-K9,-1.3*u,K9,1.3*u),an,origin=(0,0)),*q); v=custo(ar,perto(*q,14*u))+ar.difference(p).area*3+math.hypot(ox,oy)
            if mel is None or v<mel[0]: mel=(v,q,ar)
        q=mel[1]; OCC.append(mel[2]); A,B_=((q[0]-d[0]*K9,q[1]-d[1]*K9),(q[0]+d[0]*K9,q[1]+d[1]*K9)); S.ln(A,B_,'GER-TEXTO')
        for X,sg in((A,1),(B_,-1)): S.ln(X,(X[0]+sg*d[0]*2.2*u+sg*m[0]*1.1*u,X[1]+sg*d[1]*2.2*u+sg*m[1]*1.1*u),'GER-TEXTO')
for e in RA: r=e['poly'].representative_point(); put([([(e['t'],(r.x+a*6*u,r.y+b*4*u),2.5*u,0,'GER-TITULO')],abs(a)+abs(b)) for a in(0,1,-1,2,-2) for b in(0,1,-1)],'rampa')
mc=mcL or ((x0+x1)/2-3*u,(y0+y1)/2-4*u); S.vp(*W,mc,K); S.title(1,f'FORMAS - {PV}',f'ESC. 1:{K}',40,W[1]-8 if W[1]>100 else 48,f'Nível {fmt(Z/100)}')
S.notes(*((655,300) if not mcL else (445,22)),'TESTE DESCARTÁVEL',['Folha gerada para testar a colocação automática de cotas e textos. Sem valor de projeto.','* = seção medida no contorno, não lida do LDF.'],w=172)
er=S.save(OUT+'.dxf')
# ---- medidas de qualidade
bb=[b for _,b in TX]; tr=STRtree(bb); par=set()
for a,b in enumerate(bb):
    for c in tr.query(b,predicate='intersects'):
        c=int(c)
        if c>a and b.intersection(bb[c]).area>.12*min(b.area,bb[c].area): par.add((a,c))
NL=dict(collections.Counter(n for n,b in TX if n!='cota' and sum(SEG[int(a)].intersection(b.buffer(-.25*u)).length for a in TREE.query(b,predicate='intersects'))>1.2*u)); tp=collections.Counter('+'.join(sorted((TX[a][0],TX[b][0]))) for a,b in par); ruim={k for p in par for k in p}
gl=[e for e in L if e['poly'].area>=9000]
pt=[p for p in {TX[k][0] for k in ruim}]
print(json.dumps(dict(pav=PV,nivel=Z,escala=K,area=ok[0][0],pil=len(aqui),nasce=len(nasce),vigas=len({e['t'] for e in V}),lajes=len(L),dirs=dirs,cotas=ncot,textos=len(TX),pares_sobrepostos=len(par),tipos=dict(tp),textos_afetados=len(ruim),sem_rotulo=dict(V=sorted({e['t'] for e in V}-rv),L=sorted({e['t'] for e in L}-rl)),secao_faltando=sorted({e['t'] for e in V if not SEC.get(re.sub(r'\s*\[.*','',e['t']),SEC.get(e['t']))})[:6],descartados=[q for q in SUM if q[1]==PV],pilares_ldf=len(PS),nos=NOS,texto_na_linha=NL,lajes_2dir=f"{sum(len(COB[id(e)])==2 for e in gl)}/{len(gl)}",erros=er,seg=round(time.time()-t0,1)),ensure_ascii=False),flush=True)
from rn import rnz
rnz(OUT+'.dxf',{OUT+'.png':(0,0,841,594)},ppi=100,pdf=OUT+'.pdf')
