#!/usr/bin/env python3
"""เบลอหน้า/ชื่อคนในรูป: python3 blur.py <ชื่อรูป> x0 y0 x1 y1  (พิกัดบนรูปจริง)"""
import sys
from PIL import Image,ImageFilter
n,*c=sys.argv[1:];b=tuple(map(int,c));p=f'../img/{n}.jpg';im=Image.open(p).convert('RGB')
r=im.crop(b);w,h=r.size;r=r.resize((max(1,w//22),max(1,h//22))).resize((w,h)).filter(ImageFilter.GaussianBlur(8));im.paste(r,b[:2]);im.save(p,quality=78);print('ok',n,b)
