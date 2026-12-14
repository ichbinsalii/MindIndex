"""MINDINDEX mark: Instrument Serif lowercase 'm' with one accent point (today's reading)."""
import sys
from PIL import Image, ImageDraw, ImageFont
FONT = sys.argv[2]
PAPER=(244,242,237); INK=(14,20,28); ACC=(45,91,168)
NIGHT=(11,16,24); NIGHT_INK=(244,247,251); NIGHT_ACC=(140,183,255)
def mark(size, bg, ink, acc, scale=1.0):
    S=size*4
    im=Image.new('RGBA',(S,S),bg+(255,) if bg else (0,0,0,0)); d=ImageDraw.Draw(im)
    f=ImageFont.truetype(FONT,int(S*0.74*scale))
    b=d.textbbox((0,0),'m',font=f); w=b[2]-b[0]; h=b[3]-b[1]
    r=S*0.043*scale; gap=S*0.02*scale
    total=w+gap+2*r
    x=(S-total)/2-b[0]; y=(S-h)/2-b[1]
    d.text((x,y),'m',font=f,fill=ink)
    cx=x+b[2]+gap+r; cy=y+b[1]+r*0.2
    d.ellipse([cx-r,cy-r,cx+r,cy+r],fill=acc)
    return im.resize((size,size),Image.LANCZOS)
o=sys.argv[1]
mark(1024,PAPER,INK,ACC).convert('RGB').save(f'{o}/icon.png')
mark(512,None,INK,ACC,scale=0.62).save(f'{o}/android-icon-foreground.png')
Image.new('RGB',(512,512),PAPER).save(f'{o}/android-icon-background.png')
mark(512,None,(255,255,255),(255,255,255),scale=0.62).save(f'{o}/android-icon-monochrome.png')
mark(1024,None,INK,ACC).save(f'{o}/splash-icon.png')
mark(1024,None,NIGHT_INK,NIGHT_ACC).save(f'{o}/splash-icon-dark.png')
mark(48,PAPER,INK,ACC).convert('RGB').save(f'{o}/favicon.png')
