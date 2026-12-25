import math,ezdxf,re,logging
from ezdxf.enums import TextEntityAlignment as TA
from ezdxf import recover,bbox
from ezdxf.addons.importer import Importer
from ezdxf.render import forms
from shapely.geometry import Polygon,LineString,Point,box,MultiPolygon
from shapely.ops import unary_union
from shapely import affinity
logging.disable(50)
from model import ELS,PAV,COTA
STY='SENA'
AL=dict(L=TA.LEFT,C=TA.CENTER,R=TA.RIGHT,MC=TA.MIDDLE_CENTER,ML=TA.MIDDLE_LEFT,MR=TA.MIDDLE_RIGHT)
_lay=ezdxf.readfile('padrao/layers.dxf'); _car=recover.readfile('padrao/carimbo.dxf')[0]
def polys(g):
    if g.is_empty: return []
    if g.geom_type=='Polygon': return [g]
    return [q for q in getattr(g,'geoms',[]) for q in polys(q)]
def lines(g):
    if g.is_empty: return []
    if g.geom_type in('LineString','LinearRing'): return [g]
    return [q for q in getattr(g,'geoms',[]) for q in lines(q)]
def fmt(v,d=2):
    if abs(v)<10**-d/2: v=0
    s=f'{abs(v):.{d}f}'.replace('.',','); return ('+' if v>0 else '-' if v<0 else '')+s
def num(v,d=1): return f'{v:.{d}f}'.replace('.',',')
class Sheet:
    def __init__(s,campos):
        d=s.doc=ezdxf.new('R2013',setup=['linetypes']); d.units=5; d.header['$INSUNITS']=5; d.header['$LTSCALE']=1; d.header['$PSLTSCALE']=1;d.header['$MEASUREMENT']=1
        d.styles.add(STY,font='arial.ttf')
        for l in _lay.layers:
            n=l.dxf.name
            if n[:3] in('GER','EST') or n=='SENA_BASE':
                q=d.layers.add(n,color=l.dxf.color,linetype=l.dxf.linetype if l.dxf.linetype in d.linetypes else 'Continuous',lineweight=l.dxf.lineweight); q.description=l.description
                if n=='GER-VPORT': q.dxf.plot=0
        s.m=d.modelspace(); s.p=d.layout('Layout1'); d.layouts.rename('Layout1','A1'); s.p=d.layout('A1')
        s.p.page_setup(size=(841,594),margins=(0,0,0,0),units='mm'); s.p.reset_main_viewport() if hasattr(s.p,'reset_main_viewport') else None
        s.p.dxf.current_style_sheet='SENA-ESTRUTURAL.ctb'
        s.p.dxf.plot_layout_flags|=32|128; s.m.dxf.current_style_sheet='SENA-ESTRUTURAL.ctb'; s.m.dxf.plot_layout_flags|=32
        for k in(50,25,10):
            ds=d.dimstyles.new(f'SENA-{k}'); u=k/10
            ds.dxf.dimtxsty=STY; ds.dxf.dimtxt=1.8*u; ds.dxf.dimasz=1.0*u; ds.dxf.dimtsz=0.9*u; ds.dxf.dimexe=1.0*u; ds.dxf.dimexo=0.8*u; ds.dxf.dimgap=0.5*u
            ds.dxf.dimdec=1; ds.dxf.dimrnd=.5; ds.dxf.dimzin=8; ds.dxf.dimdsep=44; ds.dxf.dimtad=1; ds.dxf.dimtih=0; ds.dxf.dimtoh=0; ds.dxf.dimtix=1; ds.dxf.dimtmove=0; ds.dxf.dimclrt=2;ds.dxf.dimscale=1
        s.frame(); s.carimbo(campos)
    # primitivas ---------
    def pl(s,pts,layer,close=False,sp=None,**k):
        return (sp or s.m).add_lwpolyline([(p[0],p[1]) for p in pts],close=close,dxfattribs=dict(layer=layer,**k))
    def ln(s,a,b,layer,sp=None,**k): return (sp or s.m).add_line(a,b,dxfattribs=dict(layer=layer,**k))
    def tx(s,t,p,h,al='L',rot=0,layer='GER-TEXTO',sp=None,**k):
        return (sp or s.m).add_text(t,height=h,rotation=rot,dxfattribs=dict(layer=layer,style=STY,**k)).set_placement(p,align=AL[al])
    def poly(s,g,layer,**k):
        for q in polys(g):
            for r in [q.exterior,*q.interiors]:
                c=list(r.coords)[:-1]
                if len(c)>2: s.pl(c,layer,True,**k)
    def hatch(s,g,layer='GER-HACHURA',pat=None,sc=1,ang=0,sp=None,**k):
        for q in polys(g):
            if q.area<1: continue
            h=(sp or s.m).add_hatch(color=256,dxfattribs=dict(layer=layer,**k))
            if pat: h.set_pattern_fill(pat,scale=sc,angle=ang)
            h.paths.add_polyline_path(list(q.exterior.coords)[:-1],is_closed=True,flags=1)
            for r in q.interiors: h.paths.add_polyline_path(list(r.coords)[:-1],is_closed=True,flags=16)
    def dim(s,a,b,off,k=50,text=None):
        L=math.dist(a,b)
        if L<.6: return
        st=f'SENA-{k}'; o={}
        t=text or '<>'
        d=s.m.add_aligned_dim(p1=a,p2=b,distance=off,text=t,dimstyle=st,override=o,dxfattribs=dict(layer='GER-COTA')); d.render()
    def level(s,x,y,z,k=50,right=True,txt=None):
        u=k/10; q=1 if right else -1
        s.pl([(x,y),(x-1.5*u,y+2.4*u),(x+1.5*u,y+2.4*u)],'GER-COTA',True); s.hatch(Polygon([(x,y),(x,y+2.4*u),(x+1.5*u,y+2.4*u)]),layer='GER-COTA')
        s.ln((x-1.5*u,y+2.4*u),(x+q*15*u,y+2.4*u),'GER-COTA'); s.ln((x-3*u,y),(x+q*15*u,y),'GER-COTA')
        s.tx(txt or fmt(z),(x+q*2.4*u,y+3*u),2.2*u,'L' if right else 'R')
    # papel ------------
    def frame(s):
        p=s.p; L='GER-FOLHA-MARGEM'
        s.pl([(0,0),(841,0),(841,594),(0,594)],'GER-HACHURA',True,sp=p); s.pl([(25,10),(831,10),(831,584),(25,584)],L,True,sp=p)
        for i in range(1,8): 
            x=841*i/8
            for a,b in((0,10),(584,594)): s.ln((x,a),(x,b),'GER-HACHURA',sp=p)
        for i in range(1,6):
            y=594*i/6
            for a,b in((0,25),(831,841)): s.ln((a,y),(b,y),'GER-HACHURA',sp=p)
    def vp(s,x0,y0,x1,y1,mc,k):
        v=s.p.add_viewport(center=((x0+x1)/2,(y0+y1)/2),size=(x1-x0,y1-y0),view_center_point=mc,view_height=(y1-y0)*k/10,status=2); v.dxf.layer='GER-VPORT'; v.dxf.flags|=16384
        return v
    def title(s,n,t,esc,x,y,sub=None):
        p=s.p; p.add_circle((x+5,y),5,dxfattribs=dict(layer='GER-TITULO')); s.tx(str(n),(x+5,y),4,'MC',sp=p,layer='GER-TITULO')
        s.tx(t,(x+12.5,y+1.3),3.5,sp=p,layer='GER-TITULO'); w=max(len(t)*2.75,50); s.ln((x+10,y),(x+12.5+w,y),'GER-TITULO',sp=p)
        s.tx(esc+(('   |   '+sub) if sub else ''),(x+12.5,y-3.6),2.2,sp=p)
    def notes(s,x,y,head,L,h=2.0,gap=3.6,w=176):
        p=s.p; s.tx(head,(x,y),2.8,sp=p,layer='GER-TITULO'); y-=gap+1.2
        import textwrap
        for t in L:
            ww=int(w/(h*.56)); 
            for i,r in enumerate(textwrap.wrap(t,ww,subsequent_indent='    ')): s.tx(r.replace('    ','',1) if i else r,(x+(4 if i else 0),y),h,sp=p); y-=gap
            y-=.5
        return y
    def table(s,x,y,cols,rows,title=None,rh=4.6,h=2.0):
        """y = topo; cols=[(nome,largura)]"""
        p=s.p; W=sum(c[1] for c in cols)
        if title: s.tx(title,(x,y+1.6),2.8,sp=p,layer='GER-TITULO')
        n=len(rows)+1; s.pl([(x,y),(x+W,y),(x+W,y-n*rh),(x,y-n*rh)],'GER-TITULO',True,sp=p)
        s.hatch(box(x,y-rh,x+W,y),sp=p,transparency=ezdxf.colors.float2transparency(.6))
        X=x
        for i,(c,w) in enumerate(cols):
            s.tx(c,(X+w/2,y-rh/2),h,'MC',sp=p)
            if i: s.ln((X,y),(X,y-n*rh),'GER-COTA',sp=p)
            for j,r in enumerate(rows): s.tx(str(r[i]),(X+w/2,y-rh*(j+1.5)),h,'MC',sp=p)
            X+=w
        for j in range(1,n): s.ln((x,y-j*rh),(x+W,y-j*rh),'GER-COTA' if j>1 else 'GER-TITULO',sp=p)
        return y-n*rh
    def carimbo(s,C):
        d=s.doc; blk=d.blocks.new('CARIMBO_SENA',base_point=(2128.4,369.9)); src=_car.layouts.get('Térreo'); imp=Importer(_car,d); keep=[];att=[]
        for e in src:
            if e.dxftype() in('INSERT','VIEWPORT'): continue
            try:b=bbox.extents([e])
            except Exception: continue
            if not(b.has_data and 1945<b.extmin.x and b.extmax.x<2135 and 365<b.extmin.y and b.extmax.y<525): continue
            t=e.dxf.text if e.dxftype()=='TEXT' else e.plain_text() if e.dxftype()=='MTEXT' else None
            tag=None
            if t:
                x,y=e.dxf.insert.x,e.dxf.insert.y
                for tg,(tt,ax,ay) in TAGS.items():
                    if t.strip()==tt and abs(x-ax)<3 and abs(y-ay)<3: tag=tg
            if tag: att.append((tag,e,b)); 
            else: keep.append(e)
        imp.import_entities(keep,blk); imp.finalize()
        for e in blk:
            if e.dxftype() in('TEXT','MTEXT'): e.dxf.style=STY
            if e.has_extension_dict: e.discard_extension_dict()
        assert len(att)==len(TAGS),[a[0] for a in att]
        ref=s.p.add_blockref('CARIMBO_SENA',(831,10),dxfattribs=dict(layer='GER-FOLHA-MARGEM')); 
        for tag,e,b in att:
            h=e.dxf.height if e.dxftype()=='TEXT' else e.dxf.char_height; x=b.extmin.x; y=b.extmin.y; al='L'
            v=C.get(tag,''); 
            if tag in CENT: al='C'; x=CENT[tag]
            wmax=WID.get(tag); 
            if tag=='FOLHA': h=3.9; y-=.3
            if tag=='REVISAO': y+=.9
            k=min(1,wmax/(len(v)*h*.6)) if wmax and v else 1
            ks=dict(layer='CARIMBO-TEXTO',style=STY); 
            if e.rgb is not None: ks['true_color']=ezdxf.colors.rgb2int(e.rgb)
            elif e.dxf.color not in(256,): ks['color']=e.dxf.color
            if tag=='PROJETO': h=4.4
            if tag=='ENDERECO': h=2.8
            if tag=='FORMATO': h=2.4;x=2085
            L=v.split('|') if tag=='ASSUNTO' else [v]
            for i in range(5 if tag=='ASSUNTO' else 1):
                tg=tag if len(L)==1 and tag!='ASSUNTO' else f'{tag}{i+1}'
                hh=2.7 if tag=='ASSUNTO' else h*k; yy=y-i*4.6 if tag=='ASSUNTO' else y
                vv=L[i] if i<len(L) else ''
                blk.add_attdef(tg,(x,yy),dxfattribs=dict(height=hh,prompt=tg,**ks)).set_placement((x,yy),align=AL[al])
                a=ref.add_attrib(tg,vv,dxfattribs=dict(height=hh,**ks)); a.set_placement((831+x-2128.4,10+yy-369.9),align=AL[al])
        # revisão 00 na tabela fica para preenchimento
    def save(s,fn):
        s.doc.set_modelspace_vport(height=1500,center=(-2131,1000)); a=s.doc.audit(); s.doc.saveas(fn); return len(a.errors)
TAGS={'DATA':('XX/XX/XXXX',1951.7,409.8),'ESCALA':('1:XX',1992.8,409.8),'UNIDADE':('m',2022.8,409.8),'IDIOMA':('pt-BR',2054.8,409.8),'FORMATO':('XX',2090.6,409.8),
'RT_NOME':('Xxxxxxxxx',1965.3,387.4),'VAL_NOME':('Xxxxxxxxx',2031.7,387.4),'DES_NOME':('Xxxxxxxxx',2091.7,387.4),'RT_REG':('XXXXXXXX',1964.9,384.4),'VAL_REG':('XXXXXXXX',2031.4,384.4),'DES_REG':('XXXXXXXX',2091.4,384.4),
'CLIENTE':('Xxxxxxxxxxxxxx',1951,447.9),'AREA':('Xxxxxxxxxxxxxx',2057.1,447.9),'FASE':('Xxxxxxxxxxxxxx',2099,447.9),'CODIGO':('XX/XX/XXXXXXXXXXXXXXXXXXXXX',1951.4,373.4),'REVISAO':('00',2079.9,372.9),
'PROJETO':('Nome do projeto',2012,479.8),'ENDERECO':('Endereço',2009.4,463.8),'ASSUNTO':('Xxxxxxxxxxxdsaadxxxxxxxxx',1954.2,439.1),'FOLHA':('01/XX',2102.2,377.1)}
CENT={'RT_NOME':1978.5,'RT_REG':1978.5,'VAL_NOME':2038.5,'VAL_REG':2038.5,'DES_NOME':2098.5,'DES_REG':2098.5}
WID={'CLIENTE':100,'AREA':36,'FASE':26,'CODIGO':100,'PROJETO':84,'ENDERECO':84}
