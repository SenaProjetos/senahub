from plan import *; from ezdxf import recover
# compara com o desenho de formas do próprio TQS
for k,f in (('FOR0003','TÉRREO'),('FOR0004','PAV-SUPERIOR')):
    m=recover.readfile(f'conferencia/{k}.dxf')[0].modelspace(); B=unary_union([e['poly'].boundary for e in ELS if e['pav']==f]); d=[]
    for e in m.query('POLYLINE'):
        if e.dxf.layer in('1','2','3'):
            for v in e.vertices: d.append((B.distance(Point(v.dxf.location.x,v.dxf.location.y)),e.dxf.layer,round(v.dxf.location.x),round(v.dxf.location.y)))
    d.sort(reverse=True); print(f,len(d),'vértices; >1cm:',sum(x[0]>1 for x in d),d[:8])
    T={e.dxf.text for e in m.query('TEXT') if e.dxf.layer in('8','9','10')}
    M={e['t'] for e in ELS if e['pav']==f}; print(' só TQS',T-M,' só DXF',M-T)
import glob
for g in sorted(glob.glob('out/*.dxf')):
    d=ezdxf.readfile(g); tx={e.dxf.text.split()[0] for e in d.modelspace().query('TEXT') if e.dxf.text.strip()}
    for f,n in (('TÉRREO','TERREO'),('PAV-SUPERIOR','SUPERIOR'),('COBERTA','COBERTA')):
        if n in g: print(g,'sem rótulo:',{e['t'] for e in ELS if e['pav']==f}-tx)
