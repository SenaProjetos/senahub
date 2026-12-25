"""Descartavel: .E3D (biblioteca oficial TQS) -> JSON"""
import sys,os,json,shutil
from TQS import TQSM3d as T
src,out=sys.argv[1],sys.argv[2]
# caminho curto sem acento: so le a copia
m=T.Model3D(); st=m.file.ReadFileE3D(src.replace('/','\\')); assert st==0,st
N={getattr(T,k):k[4:] for k in dir(T) if k.startswith('E3D_') and k!='E3D_NUMTIPOS'}
it=m.iterator; it.ReadBegin(); R=[]
def g(o,k):
    v=getattr(o,k); return v() if callable(v) else v
import math
def pts(f):
    q=[]
    for k in range(f.NumVertices()):
        v,_,arco=f.ReadVertex(k); q.append((v.x,v.y,v.z,arco))
    o=[]; n=len(q)
    for k,(x,y,z,arco) in enumerate(q):
        if not arco: o.append((round(x,3),round(y,3),round(z,3))); continue
        p,s_=q[k-1],q[(k+1)%n]; r=math.hypot(p[0]-x,p[1]-y); a0=math.atan2(p[1]-y,p[0]-x); a1=math.atan2(s_[1]-y,s_[0]-x); d=(a1-a0)%(2*math.pi) if arco>0 else -((a0-a1)%(2*math.pi))
        m=max(2,int(abs(d)/math.radians(7.5)))
        for i in range(1,m): t=a0+d*i/m; o.append((round(x+r*math.cos(t),3),round(y+r*math.sin(t),3),round(z,3)))
    return o
first={}
while (o:=it.ReadNext()) is not None:
    a=g(o,'attrib'); c=type(o).__name__
    if c not in first: first[c]=[x for x in dir(o) if not x.startswith('_')]
    d=dict(cls=c,tipo=N.get(a.elemType,a.elemType),pav=a.floorName,lev=a.level,t=a.title)
    try:
        if isinstance(o,T._Prism): d['faces']=[pts(g(o,'face'))]
        elif hasattr(o,'NumFaces'): d['faces']=[pts(o.GetFace(k)) for k in range(o.NumFaces())]
        if hasattr(o,'heightVector'):
            v=g(o,'heightVector'); d['hz']=round(v.z,3)
    except Exception as e: d['erro']=str(e)
    R.append(d)
json.dump(R,open(out,'w',encoding='utf8'),ensure_ascii=False)
print(first); print(len(R),'erros',[r for r in R if 'erro' in r][:2]); sys.stdout.flush(); os._exit(0)
