import ezdxf,sys,collections
from ezdxf import recover
from ezdxf.addons.drawing import RenderContext,Frontend
from ezdxf.addons.drawing.matplotlib import MatplotlibBackend
from ezdxf.addons.drawing.config import Configuration,BackgroundPolicy,ColorPolicy,LineweightPolicy
import matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
def rnz(src,wins,layout='A1',ctb='padrao/SENA-ESTRUTURAL.ctb',ppi=100,pdf=None):
    """wins: {arquivo:(x0,y0,x1,y1)} mm de papel"""
    d=ezdxf.readfile(src); l=d.layouts.get(layout); f=plt.figure(figsize=(841/25.4,594/25.4)); a=f.add_axes([0,0,1,1])
    Frontend(RenderContext(d,ctb=ctb),MatplotlibBackend(a),config=Configuration(background_policy=BackgroundPolicy.WHITE,color_policy=ColorPolicy.COLOR,lineweight_policy=LineweightPolicy.ABSOLUTE)).draw_layout(l,finalize=False)
    a.set_axis_off(); a.set_xlim(0,841);a.set_ylim(0,594);a.set_aspect('equal','box')
    if pdf: f.savefig(pdf)
    from matplotlib.transforms import Bbox
    for o,(x0,y0,x1,y1) in wins.items(): f.savefig(o,dpi=ppi,bbox_inches=Bbox([[x0/25.4,y0/25.4],[x1/25.4,y1/25.4]]))
    plt.close(f)
def rn(src,out,layout=None,win=None,w=20,h=14,dpi=100,color=False): rnz(src,{out:win},layout or 'A1')
