"""Regenerate the embedded artwork with Python, Pillow and NumPy. Not needed at runtime."""

from pathlib import Path
import math
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageColor

ROOT = Path(__file__).resolve().parent
W, H, PAD, S = 312, 140, 10, 6


def rgb(color):
    return ImageColor.getrgb('#' + color)


def sky(night):
    y, x = np.mgrid[0:H*S, 0:W*S].astype('f') / S
    high, low, halo = ('111e3c', '366697', '6095c4') if night else ('214865', '80b0ac', 'ffb562')
    t = (y / 110).clip(0, 1)[..., None]
    field = (1 - t) * rgb(high) + t * rgb(low)
    r = ((x - 253) / 61)**2 + ((y - 65) / 52)**2
    glow = (.82 * np.exp(-r))[..., None]
    field += (rgb(halo) - field) * glow
    light = np.exp(-((x - 253)**2 + (y - 56)**2) / 720)[..., None]
    field += light * ([32, 43, 46] if night else [53, 40, 56])
    return Image.fromarray(field.clip(0, 255).astype('uint8'))


def landscape(night):
    rng = random.Random(1508)
    im = sky(night)
    pen = ImageDraw.Draw(im, 'RGBA')

    def coords(points):
        return [(round(x*S), round(y*S)) for x, y in points]

    def poly(points, color):
        pen.polygon(coords(points), fill=color)

    def line(points, color, size):
        pen.line(coords(points), fill=color, width=max(1, round(size*S)), joint='curve')

    def dot(x, y, r, color):
        pen.ellipse(coords([(x-r, y-r), (x+r, y+r)]), fill=color)

    if night:
        for _ in range(64):
            x, y = rng.uniform(128, W), rng.uniform(1, 69)
            if (x-253)**2 + (y-56)**2 > 23**2 and (x-287)**2 + (y-24)**2 > 19**2:
                dot(x, y, rng.uniform(.24, .85), (241, 252, 255, rng.randint(80, 215)))
        for x, y in [(210, 35), (272, 18)]:
            poly([(x,y-2.5),(x+.5,y-.5),(x+2,y),(x+.5,y+.5),(x,y+2.5),
                  (x-.5,y+.5),(x-2,y),(x-.5,y-.5)], '#d6faff')
        mask = Image.new('L', im.size, 0)
        moon = ImageDraw.Draw(mask)
        moon.ellipse(coords([(238, 40), (268, 70)]), 255)
        moon.ellipse(coords([(245, 34), (273, 62)]), 0)
        im.paste('#e1f9ff', mask=mask)
    else:
        dot(253, 56, 15.5, '#fff2bc')
        for x, y, size in [(222,46,3.9), (230,41,2.8), (232,50,2.1)]:
            poly([(x-size,y-.9),(x-.6,y-.4),(x,y+.4),(x+.5,y-.8),(x+size,y-2),
                  (x+.8,y),(x,y+1.65),(x-.8,y+.2)], '#253f50')

    haze = (167, 221, 255) if night else (255, 233, 176)
    for x, y in [(268,38),(239,64),(280,72),(200,58),(243,74),(293,44)]:
        for i in range(7):
            u, v = x + rng.uniform(-12,12), y + rng.uniform(-3,3)
            line([(u,v), (u+rng.uniform(4,26),v)], (*haze, rng.randint(25,65)), rng.uniform(.2,1))

    # Roughen a hand-drawn ridge by recursively splitting each segment.
    def ridge(points, color, floor=110):
        for _ in range(5):
            result = []
            for (x,y), (u,v) in zip(points, points[1:]):
                mid = (y+v)/2 + rng.uniform(-.13,.13) * abs(u-x)
                result.extend([(x,y), ((x+u)/2, mid)])
            points = result + [points[-1]]
        poly(points + [(points[-1][0],floor), (points[0][0],floor)], color)

    ridge([(0,38),(170,46),(201,68),(210,62),(226,74),(236,70),(249,80),(265,71),
           (274,76),(300,57),(W,63)], '#416794' if night else '#8e9990')
    ridge([(0,63),(188,66),(204,78),(211,73),(218,77),(232,86),(246,82),(263,91),
           (282,75),(W,79)], '#2c5681' if night else '#547d82')
    ridge([(0,50),(181,69),(201,84),(209,82),(229,91),(251,101),(275,104),(W,87)],
          '#183f65' if night else '#2b6070')

    # Backlit water and the broken reflection of the sun or moon.
    for i in range((H-102)*S):
        t = i/((H-102)*S)
        color = rgb('4d7ca1' if night else '76a8a6')
        base = rgb('163957' if night else '1b5261')
        mix = tuple(round(a + (b-a)*t**.52) for a, b in zip(color, base))
        pen.line((0,102*S+i,W*S,102*S+i), fill=mix)
    for _ in range(275):
        y = rng.uniform(102, H)
        x = rng.uniform(170, W)
        color = (10,35,69) if rng.random() < .5 else haze
        line([(x,y), (x+rng.uniform(2,16),y)], (*color,rng.randint(16,68)), rng.uniform(.2,.68))
    for _ in range(66):
        y = rng.uniform(102, 133)
        x = rng.gauss(253, 3+(y-102)*.17)
        width = rng.uniform(.6, 10-(y-102)*.19)
        line([(x-width/2,y), (x+width/2,y)], (*haze,round((135-y)*5.4)), rng.uniform(.25,1.1))

    def pine(x,y,h,color):
        line([(x,y), (x,y-h)], color, h*.06)
        for n in range(5):
            top, width = y-h+n*h*.148, h*(.088+.024*n)
            poly([(x,top),(x-width,top+.31*h),(x,top+.27*h),(x+width,top+.31*h)], color)

    far = '#152f4f' if night else '#214954'
    close = '#0a192f' if night else '#0d2b37'
    ridge([(146,78),(190,80),(211,90),(219,97),(237,103),(245,107)], far, 107)
    ridge([(253,104),(266,98),(271,90),(284,85),(295,75),(W,71)], far, 105)
    for _ in range(56):
        x = rng.uniform(270,315)
        pine(x, 94 - (x-270)*.53 + rng.uniform(-1.5,2), rng.uniform(3,12), far)

    # Small pagoda on a wooded hill.
    x = 285
    line([(x,51), (x,76)], close, 1)
    dot(x, 53.6, .89, close)
    for n in range(4):
        y, w = 55+n*5, 5+n*1.18
        poly([(x-w*.46,y+2),(x+w*.46,y+2),(x+w*.52,y+9),(x-w*.52,y+9)],close)
        poly([(x,y),(x-w*.72,y+3.2),(x-w,y+2.75),(x-w*.8,y+4),(x-w*.4,y+4.6),
              (x+w*.4,y+4.6),(x+w*.8,y+4),(x+w,y+2.75),(x+w*.72,y+3.2)],close)
        for dx in [-.25,0,.25]:
            line([(x+dx*w,y+4.6),(x+dx*w,y+6.35)], '#ffd298' if night else '#b9aaa0', .72)
    ridge([(264,107),(274,94),(281,82),(285,78),(292,79),(302,73),(W,71)], close, 108)
    for _ in range(24):
        x = rng.uniform(296,319)
        pine(x, 86-(x-296)*.52, rng.uniform(9,26), close)
    ridge([(0,82),(193,94),(210,104),(219,111),(231,114)], close, 114)
    ridge([(0,107),(198,115),(218,129),(248,140)], close, 140)
    ridge([(257,140),(276,134),(286,122),(300,119),(W,111)], close, 140)
    for x in range(288,318,2):
        pine(x, 129-(x-288)*.55, rng.uniform(8,24),close)

    # A tiny skiff in the pool of light.
    poly([(237,118),(243,119.2),(254,119),(259,117.5),(256,120.2),(242,121)], close)
    line([(248,119),(246,114),(245,113)], close, 1.35)
    dot(245,112,.96,close)
    poly([(243,112),(245,110.7),(247,112)],close)
    line([(239,121),(245,115.7),(248,115)], close, .62)

    # Let the art fade to a nearly opaque ink field behind the time.
    t = np.linspace(0, 1, H*S)[:,None,None]
    top, bottom = ('111c34','0a1528') if night else ('10293b','0b1d2d')
    ink = np.broadcast_to(rgb(top) * (1-t) + rgb(bottom) * t, (H*S,W*S,3))
    stops = [0, 120, 165, 196, 218, 233, 249, W]
    opacity = np.interp(np.arange(W*S)/S, stops, [1,.99,.94,.81,.44,.1,0,0])[None,:,None]
    panel = Image.fromarray((ink*opacity + np.asarray(im)*(1-opacity)).astype('uint8'))
    full = ((W+PAD*2)*S, (H+PAD*2)*S)
    outer = Image.new('L', full)
    box = (PAD*S,PAD*S,(PAD+W)*S-1,(PAD+H)*S-1)
    ImageDraw.Draw(outer).rounded_rectangle(box, radius=18*S, fill=255)
    shadow = Image.new('RGBA', full, (1,8,19,0))
    alpha = Image.new('L',full)
    alpha.paste(outer, (0,2*S))
    shadow.putalpha(alpha.filter(ImageFilter.GaussianBlur(3.1*S)).point(lambda n:n*.37))
    shadow.paste(panel, (PAD*S, PAD*S))
    rim = Image.new('RGBA',full)
    ImageDraw.Draw(rim).rounded_rectangle(box, radius=18*S, outline=(222,246,255,53), width=5)
    shadow = Image.alpha_composite(shadow, rim)
    corners = Image.new('RGBA',full, (0,0,0,0))
    corners.putalpha(alpha.filter(ImageFilter.GaussianBlur(3.1*S)).point(lambda n:n*.37))
    result = Image.composite(shadow, corners, outer)
    result.resize((full[0]//2, full[1]//2), Image.Resampling.LANCZOS).save(
        ROOT / ('night.png' if night else 'day.png'), optimize=True)


def icon():
    im = Image.new('RGBA',(512,512))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((8,8,503,503),radius=124,fill='#103046',outline='#537988',width=8)
    d.ellipse((68,68,444,444), fill='#163c52',outline='#e1f5ff',width=32)
    for angle, length, color in [(-86,113,'#f0fbff'),(26,100,'#ffbf70')]:
        x = 256 + math.cos(math.radians(angle))*length
        y = 256 + math.sin(math.radians(angle))*length
        d.line((256,256,x,y), fill=color, width=34)
        d.ellipse((x-17,y-17,x+17,y+17), fill=color)
    d.ellipse((224,224,288,288), fill='#ffbf70')
    im.save(ROOT / 'clock.ico', sizes=[(s,s) for s in (16,20,24,32,40,48,64,128,256)])


if __name__ == '__main__':
    landscape(False)
    landscape(True)
    icon()
