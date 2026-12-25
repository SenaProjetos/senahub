from lib import *
import struct
from model import find_solid,ints
import e4
_p=[m.start() for m in re.finditer(rb'Escada-\d+',e4.b)]
_s=find_solid(_p[0],_p[0]+700)[0]; PATAMAR=dict(poly=Polygon(_s[2]),z1=408.,z0=398.)
STEPS=[]
for o in _p[1:]:
    for q in range(o,o+200):
        if ints(q,1)[0]==8:
            w=struct.unpack_from('<24d',e4.b,q+4); v=[(w[k],w[8+k],w[16+k]) for k in range(8)]
            if all(-4000<t[0]<-1000 for t in v): STEPS.append(v); break
def ldf(f):
    t=open(f'ldf/{f}.ldf').read(); g=t[:t.index('DIMENSOES')]; t=t[t.index('DIMENSOES'):]; j=lambda q:re.sub(r'-\n\s+',' ',q)
    return j(g),j(t[:t.index('\nFIM')])
R={}
for f in PAV:
    g,t=ldf(f); V={};P={};L={}
    for m in re.finditer(r'^\s+(V\d+)\s+(S1 .*)$',t,re.M):
        se=re.findall(r'S\d+\s+([\d.]+)/([\d.]+)',m[2]); df=re.search(r'DFS\s+([\d.]+)',m[2])
        V[m[1]]=dict(sec=list(dict.fromkeys((float(a),float(b)) for a,b in se)))
    for m in re.finditer(r'^\s+(P\d+)\s+(R|C)\s+([\d./]+)(?:\s+ANG\s+([\d.]+))?',t,re.M): P[m[1]]=dict(sec=tuple(float(q) for q in m[3].split('/')),ang=float(m[4] or 0),tipo=m[2])
    for m in re.finditer(r"^\s+(L\d+)\s+(NERV CAPA ([\d.]+) HN ([\d.]+)|[\d.]+)(.*)$",t,re.M):
        L[m[1]]=dict(h=float(m[3])+float(m[4]) if m[3] else float(m[2]),nerv=bool(m[3]),capa=float(m[3] or 0))
    for m in re.finditer(r'^\s+(L\d+)\s.*?ANG\s+(-?[\d.]+)',g,re.M):
        if m[1] in L: L[m[1]]['ang']=float(m[2])
    R[f]=dict(V=V,P=P,L=L)
C7=[e for e in ELS if e['t']=='S7'][0]['poly'].centroid
for e in ELS:
    if e['t']=='P7' and not e['poly'].is_valid: e['poly']=C7.buffer(20,quad_segs=16); e['circ']=True
def el(f,k): return [e for e in ELS if e['pav']==f and e['t'][0]==k]
def pil(f): return {e['t']:e for e in el(f,'P')} if f in PAV else {}
def sec(t): return '/'.join('%g'%q for q in t)
def pstxt(p): return ('D=%g'%p['sec'][0]) if p['tipo']=='C' else sec(p['sec'])
def clean(g,b=.35): return g.buffer(b,join_style=2).buffer(-b,join_style=2)
def up(a):
    a=(a+90)%180-90
    return 90 if abs(a+90)<.01 else a
def tbox(t,p,h,rot,al='MC'):
    w=len(t)*h*.62; b=box(-w/2,-h*.6,w/2,h*.6); return affinity.translate(affinity.rotate(b,rot,origin=(0,0)),*p)
def aoff(a,u,low):
    a=abs(a); w=5.5*u; h=(3.4 if not low else 6)*u; r=math.radians(a)
    return (w+9*u*math.cos(r)*0,0) if a>60 else (0,-h-9*u*math.sin(r)*.62-(1.6*u if a<20 else .4*u))
class Plan:
    def __init__(s,S,f,k=50):
        s.S,s.f,s.k,s.u=S,f,k,k/10; s.occ=[]; s.F=F=R[f]; S=s.S
        nf=PAV[PAV.index(f)+1] if f!='ÁTICO' else None
        s.P=pil(f); s.N=pil(nf); s.PU=unary_union([e['poly'] for e in s.P.values()]); NU=unary_union([e['poly'] for t,e in s.N.items() if t not in s.P]) if nf else Polygon()
        s.V=el(f,'V'); s.L=el(f,'L')
        lv={}
        for e in s.V: lv.setdefault(round(e['z1'],1),[]).append(e['poly'])
        s.stair=[z for z in lv if f=='PAV-SUPERIOR' and z<560]
        main=COTA[f]; s.VU=clean(unary_union(lv[main]),1.2); above=s.VU
        for z in sorted(lv,reverse=True):
            g=clean(unary_union(lv[z]))
            if z!=main: vis=g.difference(above.buffer(.2)); above=above.union(g)
            else: vis=g
            for q in polys(vis.difference(s.PU)):
                if z in s.stair:
                    for l in lines(q.boundary): S.pl(l.coords,'EST-CONC-OCULTA',ltscale=3)
                else: S.poly(q,'EST-CONC-VISTA')
        s.VA=above
        s.all=clean(unary_union([s.VU,s.PU]+[e['poly'] for e in s.L]+[g for z in lv if z!=main for g in polys(unary_union(lv[z]))]))
        s.voids()
        s.pillars(nf)
    def voids(s):
        for q in polys(s.all):
            for i in q.interiors:
                g=Polygon(i)
                if g.area<3000: continue
                if s.f=='PAV-SUPERIOR' and g.contains(Point(-2524,1087)): s.vstair=g; continue
                c=g.representative_point(); r=g.minimum_rotated_rectangle; v=list(r.exterior.coords)
                for a,b in((0,2),(1,3)):
                    for l in lines(LineString([v[a],v[b]]).intersection(g)): s.S.pl(l.coords,'GER-HACHURA')
                p=g.centroid; s.S.tx('VAZIO',(p.x,p.y),2*s.u,'MC'); s.occ.append(tbox('VAZIO',(p.x,p.y),2*s.u,0))
    def pillars(s,nf):
        S=s.S;u=s.u
        def out(e,lay,**k):
            if e.get('circ') or e['t']=='P7' and len(e['poly'].exterior.coords)>10: c=e['poly'].centroid; S.m.add_circle((c.x,c.y),20,dxfattribs=dict(layer=lay,**k))
            else: S.poly(e['poly'],lay,**k)
        for t,e in s.P.items():
            out(e,'EST-CONC-CORTE'); seg=t in s.N
            if seg: S.hatch(e['poly'].intersection(s.N[t]['poly']) if s.N[t]['poly'].area<e['poly'].area*.98 else e['poly'],'EST-CONC-CORTE')
            else: S.hatch(e['poly'],pat='ANSI31',sc=1.1*u/5*4)
            if seg and s.N[t]['poly'].area<e['poly'].area*.98: S.poly(s.N[t]['poly'],'EST-CONC-OCULTA',ltscale=2)
            s.occ.append(e['poly'].buffer(1))
        for t,e in s.N.items():
            if t in s.P: continue
            out(e,'EST-CONC-CORTE'); v=list(e['poly'].exterior.coords); S.ln(v[0],v[2],'GER-COTA'); S.ln(v[1],v[3],'GER-COTA'); s.occ.append(e['poly'].buffer(1))
    def put(s,cands,ws,al='MC'):
        """cands [(lista de (txt,p,h,rot,layer), custo)] escolhe menor colisão"""
        best=None
        for items,cost in cands:
            bx=[tbox(t,p,h,r) for t,p,h,r,_ in items]
            c=cost+sum(b.intersection(o).area for b in bx for o in s.occ if b.intersects(o))*5
            c+=sum(b.intersection(ws).area for b in bx if ws is not None and b.intersects(ws))*.6
            if best is None or c<best[0]: best=(c,items,bx)
        for t,p,h,r,l in best[1]: s.S.tx(t,p,h,'MC',up(r),l)
        s.occ+= [b.buffer(.6) for b in best[2]]; return best
    def plab(s):
        u=s.u; ws=s.S and s.VA.boundary.buffer(.8)
        A={**{t:(s.F['P'][t],True) for t in s.P},**{t:(R[PAV[PAV.index(s.f)+1]]['P'][t],False) for t in s.N if t not in s.P}}
        for t,(p,here) in A.items():
            e=(s.P if here else s.N)[t]; c=e['poly'].centroid; x0,y0,x1,y1=e['poly'].bounds
            l2=pstxt(p)
            if here and t in s.N:
                q=R[PAV[PAV.index(s.f)+1]]['P'][t]
                if q['sec']!=p['sec'] : l2+=f' ({pstxt(q)} acima)'
            w=max(len(t)*2.5,len(l2.replace('%%c','O'))*1.8)*u*.62/2
            cs=[]
            for dx in(0,-1,1,-1.6,1.6):
                for dy in(-1,1,0):
                    if dx==0 and dy==0: continue
                    for ex in(0,6,14):
                        X=c.x+(dx and (math.copysign((x1-x0)/2+w+2+ex,dx) if dy==0 or abs(dx)>1.2 else dx*((x1-x0)/2+w*.7)));Y=c.y+dy*((y1-y0)/2+3.4*u+ex)+(.0 if dy else 0)
                        cs.append(([(t,(X,Y+1.4*u),2.5*u,0,'GER-TITULO'),(l2,(X,Y-1.3*u),1.8*u,0,'GER-TEXTO')],math.dist((X,Y),(c.x,c.y))*.8))
            s.put(cs,ws)
    def vlab(s):
        u=s.u; ws=s.VA.boundary.buffer(.8); 
        T={}
        for e in s.V: T.setdefault(e['t'],[]).append(e)
        def key(t): return int(t[1:])
        for t in sorted(T,key=key):
            secs=s.F['V'][t]['sec']; duo=None
            if t=='V10' and s.f=='TÉRREO': duo='V10 15/115 (-35) e 15/75 (-75)'; secs=[secs[1]]
            for (b,h) in secs:
                E=[e for e in T[t] if abs(-e['ext']-h)<.6]
                if not E: print('??',s.f,t,h);continue
                # trechos contínuos
                U=clean(unary_union([e['poly'] for e in E]),.6); g=max(polys(U),key=lambda q:q.area)
                main=max(E,key=lambda e:e['poly'].area)
                z=main['z1']-COTA[s.f]; stair=round(main['z1'],1) in s.stair
                lab=f'{t} {b:g}/{h:g}'+(f' ({z:g})' if abs(z)>1 else '')
                lab=duo or lab
                segs=sorted(E,key=lambda e:-e['poly'].area)[:4]; cs=[]
                for i,e in enumerate(segs):
                    r=e['poly'].minimum_rotated_rectangle; v=list(r.exterior.coords); a,bb=(0,1) if math.dist(v[0],v[1])>math.dist(v[1],v[2]) else (1,2)
                    L=math.dist(v[a],v[bb]); an=math.degrees(math.atan2(v[bb][1]-v[a][1],v[bb][0]-v[a][0])); c=r.centroid; d=(math.cos(math.radians(an)),math.sin(math.radians(an))); n=(-d[1],d[0]); W=min(math.dist(v[0],v[1]),math.dist(v[1],v[2]))
                    tw=len(lab)*2.2*u*.62
                    for f in(0,-.15,.15,-.28,.28,-.38,.38):
                        for sd,xt in((1,0),(-1,0),(1,3.2*u),(-1,3.2*u)):
                            q=(c.x+d[0]*f*L+n[0]*sd*(W/2+1.9*u+xt),c.y+d[1]*f*L+n[1]*sd*(W/2+1.9*u+xt))
                            cs.append(([(lab,q,2.2*u,an,'GER-TEXTO')],xt*6+i*60+abs(f)*60+max(0,tw-L)*1.5))
                s.put(cs,ws)
    def slabs(s,hatchlow=True,skip=()):
        u=s.u;S=s.S; ws=s.VA.boundary.buffer(.8)
        for e in sorted(s.L,key=lambda e:e['poly'].area):
            i=s.F['L'][e['t']]; z=e['z1']; p=e['poly']; low=abs(z-COTA[s.f])>1
            if low: s.low=getattr(s,'low',[])+[(p.difference(s.VA),0 if e['t']!='L5' else 90)]
            l1=f"{e['t']}"; l2=f"h={i['h']:g}"
            small=p.area<12000
            x0,y0,x1,y1=p.bounds; cs=[]; n=14
            c=p.centroid
            for a in range(1,n):
                for b in range(1,n):
                    q=(x0+(x1-x0)*a/n,y0+(y1-y0)*b/n)
                    if not p.contains(Point(q)): continue
                    it=[(l1,(q[0],q[1]+1.6*u),2.8*u,0,'GER-TITULO'),(l2,(q[0],q[1]-1.6*u),2*u,0,'GER-TEXTO')]
                    if low: it.append((fmt((z)/100),(q[0],q[1]-4.6*u),2*u,0,'GER-TEXTO'))
                    if i['nerv'] and not small: # seta
                        an=math.radians(up(i['ang'])); 
                        off=aoff(math.degrees(an),u,low); ar=affinity.translate(affinity.rotate(box(-9*u,-1.4*u,9*u,1.4*u),math.degrees(an),origin=(0,0)),q[0]+off[0],q[1]+off[1])
                        out=ar.difference(p).area; col=sum(ar.intersection(o).area for o in s.occ if ar.intersects(o))
                    else: out=col=0
                    cs.append((it,math.dist(q,(c.x,c.y))*.25+out*3+col*2+sum(tbox(*t[:4]).difference(p).area for t in it)*3))
            if not cs: q=(c.x,c.y); cs=[([(l1+' '+l2,q,1.6*u,0,'GER-TEXTO')],0)]
            b=s.put(cs,ws)
            if i['nerv'] and not small:
                q=b[1][0][1]; an=math.radians(up(i['ang'])); off=aoff(math.degrees(an),u,low); q=(q[0]+off[0],q[1]-1.6*u+off[1]); d=(math.cos(an),math.sin(an)); m=(-d[1],d[0]); K=9*u
                A=(q[0]-d[0]*K,q[1]-d[1]*K);B=(q[0]+d[0]*K,q[1]+d[1]*K); S.ln(A,B,'GER-TEXTO')
                for (X,sg) in((A,1),(B,-1)):
                    S.ln(X,(X[0]+sg*d[0]*2.2*u+sg*m[0]*1.1*u,X[1]+sg*d[1]*2.2*u+sg*m[1]*1.1*u),'GER-TEXTO')
                s.occ.append(affinity.translate(affinity.rotate(box(-K,-1.3*u,K,1.3*u),math.degrees(an),origin=(0,0)),*q))
    def chain(s,p,ang,off=0,rng=None,geom=None,mn=1,overall=False):
        """cotas ao longo da reta por p"""
        g=s.VU if geom is None else geom; a=math.radians(ang); d=(math.cos(a),math.sin(a)); at=lambda t:(p[0]+d[0]*t,p[1]+d[1]*t)
        T=5000; r=rng or(-T,T); l=LineString([at(r[0]),at(r[1])]); iv=[]
        for q in lines(l.intersection(g)):
            c=[(x-p[0])*d[0]+(y-p[1])*d[1] for x,y in q.coords]; iv.append((min(c),max(c)))
        iv=[i for i in iv if off or any(abs(i[1]-i[0]-w)<.7 for w in(15,20,30,40))]; iv.sort(); m=[]
        for i in iv:
            if m and i[0]-m[-1][1]<mn: m[-1]=(m[-1][0],max(m[-1][1],i[1]))
            else: m.append(i)
        ts=[t for i in m for t in i]
        ts=[t for i,t in enumerate(ts) if i==0 or t-ts[i-1]>=1]
        for x,y in zip(ts,ts[1:]): s.S.dim(at(x),at(y),off,s.k)
        n=(-d[1],d[0])
        if ts:
            A,B=at(ts[0]),at(ts[-1]); q=[(X[0]+n[0]*o,X[1]+n[1]*o) for X,o in((A,off-1.5),(B,off-1.5),(B,off+2.6*s.u),(A,off+2.6*s.u))]; s.occ.append(Polygon(q) if Polygon(q).is_valid else Polygon(q).buffer(0))
            if overall and len(ts)>2: s.S.dim(at(ts[0]),at(ts[-1]),off+math.copysign(6*s.u,off or 1),s.k)
        return ts
    def finish(s):
        O=unary_union([o.buffer(.8*s.u) for o in s.occ])
        for g,a in getattr(s,'low',[]): s.S.hatch(clean(g.difference(O).buffer(-.1),.1),pat='ANSI31',sc=6*s.u/5,ang=a)
    def escada_sobe(s):
        S=s.S
        for q in STEPS:
            if q[0][2]<=399 and math.dist(q[0],q[1])>5 and math.dist(q[1],q[2])>5: S.pl([p[:2] for p in q[:4]],'EST-CONC-OCULTA',True,ltscale=2)
        S.ln((-2410,1032),(-2490,1147),'GER-COTA'); 
        for z in(2.7,-2.7): a=math.atan2(115,-80)+z; S.ln((-2490,1147),(-2490+11*math.cos(a),1147+11*math.sin(a)),'GER-COTA')
        p=(-2433,1100); S.tx('ESCADA - SOBE',p,1.8*s.u,'MC',-55); s.occ+=[tbox('ESCADA - SOBE',p,2*s.u,-55),LineString([(-2410,1032),(-2490,1147)]).buffer(6)]
    def escada(s,txt=True):
        S=s.S
        for q in STEPS: S.pl([p[:2] for p in q[:4]],'EST-CONC-VISTA',True,lineweight=18)
        S.poly(PATAMAR['poly'],'EST-CONC-VISTA')
        for A,B in (((-2399,1017),(-2505,1168)),((-2590,1050),(-2495,915))):
            S.ln(A,B,'GER-COTA'); an=math.atan2(B[1]-A[1],B[0]-A[0]); 
            for z in(2.7,-2.7): S.ln(B,(B[0]+2.2*s.u*math.cos(an+z),B[1]+2.2*s.u*math.sin(an+z)),'GER-COTA')
            s.occ.append(LineString([A,B]).buffer(8))
        c=PATAMAR['poly'].centroid; 
        if txt:
            for t,dy in(('PATAMAR',8),('h=10  +4,08',-6)): S.tx(t,(c.x+dy*.57*-1,c.y+dy*.82),1.7*s.u,'MC',35)
            s.occ.append(Point(c.x,c.y).buffer(32))
    def radii(s):
        for q in polys(s.all):
            for r in [q.exterior,*q.interiors]:
                c=list(r.simplify(.05).coords)[:-1]; n=len(c); L=[math.dist(c[i],c[(i+1)%n]) for i in range(n)]
                st=next((i for i in range(n) if L[i]>45),0); run=[]
                for k in range(n+1):
                    i=(st+k)%n
                    if L[i]<45 and k<n: run.append(i)
                    else:
                        if len(run)>=5:
                            P=[c[j] for j in run]+[c[(run[-1]+1)%n]]; P=P[1:-1]
                            import numpy as np
                            A=np.array([[2*x,2*y,1] for x,y in P]); b=np.array([x*x+y*y for x,y in P]); sol=np.linalg.lstsq(A,b,rcond=None)[0]; R_=math.sqrt(sol[2]+sol[0]**2+sol[1]**2)
                            err=max(abs(math.dist(p,sol[:2])-R_) for p in P)
                            if err<2 and R_<900:
                                m=P[len(P)//2]; v=(sol[0]-m[0],sol[1]-m[1]); l=math.hypot(*v); v=(v[0]/l,v[1]/l); 
                                inside=q.contains(Point(m[0]+v[0]*3,m[1]+v[1]*3)); sg=1 if not inside else -1
                                e=(m[0]+v[0]*sg*9*s.u,m[1]+v[1]*sg*9*s.u); s.S.ln(m,e,'GER-COTA'); t=f'R={R_:.0f}'
                                rr=up(math.degrees(math.atan2(v[1],v[0]))); s.S.tx(t,(e[0]+v[0]*sg*4*s.u,e[1]+v[1]*sg*4*s.u),1.8*s.u,'MC',rr); s.occ.append(tbox(t,(e[0]+v[0]*sg*4*s.u,e[1]+v[1]*sg*4*s.u),2*s.u,rr))
                        run=[]
    def cutmark(s,n,p,q):
        u=s.u; L=math.dist(p,q); d=((q[0]-p[0])/L,(q[1]-p[1])/L); m=CUTDIR*0 if False else (-d[1],d[0])
        for X,sg in((p,1),(q,-1)):
            Y=(X[0]+sg*d[0]*8*u,X[1]+sg*d[1]*8*u); s.S.ln(X,Y,'GER-TITULO',lineweight=50)
            t=(X[0]+m[0]*3*u,X[1]+m[1]*3*u); s.S.pl([(X[0]-d[0]*1.3*u+sg*d[0]*1.3*u,X[1]-d[1]*1.3*u+sg*d[1]*1.3*u),(X[0]+d[0]*1.3*u+sg*d[0]*1.3*u,X[1]+d[1]*1.3*u+sg*d[1]*1.3*u),(t[0]+sg*d[0]*1.3*u,t[1]+sg*d[1]*1.3*u)],'GER-TITULO',True)
            a=(X[0]-sg*d[0]*4*u,X[1]-sg*d[1]*4*u); s.S.tx(n,a,4*u,'MC',layer='GER-TITULO'); s.occ+=[tbox(n,a,5*u,0),LineString([X,Y]).buffer(2*u)]
