"""MINDINDEX mark: Instrument Serif lowercase 'm' in ink with one petrol dot."""
import json
import re
import sys
from pathlib import Path

from PIL import Image, ImageColor, ImageDraw, ImageFont

FONT = sys.argv[2]
ROOT = Path(__file__).resolve().parents[1]
TOKENS = (ROOT / 'src/design-system/tokens/color.ts').read_text(encoding='utf-8')


def palette(name):
    """Read the runtime palette and fail explicitly if its declaration changes."""
    match = re.search(
        rf'export const {name}Colors\s*=\s*\{{(.*?)\}}\s*as const',
        TOKENS,
        re.S,
    )
    if not match:
        raise ValueError(f'Cannot find {name}Colors in color.ts')
    values = dict(re.findall(
        r"^\s*(bg|text|accent):\s*['\"](#[0-9a-fA-F]{6})['\"]",
        match.group(1),
        re.M,
    ))
    if set(values) != {'bg', 'text', 'accent'}:
        raise ValueError(f'Incomplete {name} brand palette in color.ts')
    return values


light = palette('light')
dark = palette('dark')
PAPER, INK, ACC = (ImageColor.getrgb(light[key]) for key in ('bg', 'text', 'accent'))
NIGHT, NIGHT_INK, NIGHT_ACC = (ImageColor.getrgb(dark[key]) for key in ('bg', 'text', 'accent'))

# Refuse to generate a launch image against a mismatched native canvas.
expo = json.loads((ROOT / 'app.json').read_text(encoding='utf-8'))['expo']
splash = next(
    plugin[1] for plugin in expo['plugins']
    if isinstance(plugin, list) and plugin[0] == 'expo-splash-screen'
)
for label, actual, expected in (
    ('root', expo['backgroundColor'], light['bg']),
    ('adaptive icon', expo['android']['adaptiveIcon']['backgroundColor'], light['bg']),
    ('light splash', splash['backgroundColor'], light['bg']),
    ('dark splash', splash['dark']['backgroundColor'], dark['bg']),
):
    if actual.upper() != expected.upper():
        raise ValueError(f'{label} background in app.json must match {expected}')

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
