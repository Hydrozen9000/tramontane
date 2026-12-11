import cairocffi as cairo, math, os, sys
A='assets/common.r/hands'
W=(236,239,246); LUME=(250,250,245); EDGE=(150,160,185); NAVY=(25,45,90); SHADE=(150,160,180)
def rgb(c): return tuple(v/255 for v in c)
def surf(w,H): s=cairo.ImageSurface(cairo.FORMAT_ARGB32,w,H); return s,cairo.Context(s)

def glaive(name,w,L,T,col=W):
    H=L+T; s,c=surf(w,H); cx=w/2
    c.set_source_rgb(*rgb(col))
    c.move_to(cx-w*0.18,H); c.line_to(cx-w*0.18,L+4); c.line_to(cx-w/2,L*0.42); c.line_to(cx,0); c.line_to(cx+w/2,L*0.42); c.line_to(cx+w*0.18,L+4); c.line_to(cx+w*0.18,H); c.close_path(); c.fill()
    # bande luminescente
    c.set_source_rgb(*rgb(NAVY)); c.move_to(cx,L*0.12); c.line_to(cx+w*0.3,L*0.42); c.line_to(cx+w*0.06,L-12); c.line_to(cx-w*0.06,L-12); c.line_to(cx-w*0.3,L*0.42); c.close_path(); c.fill()
    c.set_source_rgb(*rgb(LUME)); c.move_to(cx,L*0.18); c.line_to(cx+w*0.2,L*0.43); c.line_to(cx+w*0.03,L-16); c.line_to(cx-w*0.03,L-16); c.line_to(cx-w*0.2,L*0.43); c.close_path(); c.fill()
    s.write_to_png(f'{A}/{name}.png')

def baton(name,w,L,T,col=W):
    H=L+T; s,c=surf(w,H)
    c.set_source_rgb(*rgb(col)); c.rectangle(0,0,w,H); c.fill()
    c.set_source_rgb(*rgb(NAVY)); c.rectangle(w*0.25,6,w*0.5,L-24); c.fill()
    c.set_source_rgb(*rgb(LUME)); c.rectangle(w*0.32,9,w*0.36,L-30); c.fill()
    s.write_to_png(f'{A}/{name}.png')

def dauphine(name,w,L,T,col=W,shade=SHADE):
    H=L+T; s,c=surf(w,H); cx=w/2; mid=L*0.88
    c.set_source_rgb(*rgb(col)); c.move_to(cx,0); c.line_to(cx-w/2,mid); c.line_to(cx-w*0.25,H); c.line_to(cx,H); c.close_path(); c.fill()
    c.set_source_rgb(*rgb(shade)); c.move_to(cx,0); c.line_to(cx+w/2,mid); c.line_to(cx+w*0.25,H); c.line_to(cx,H); c.close_path(); c.fill()
    s.write_to_png(f'{A}/{name}.png')

style=sys.argv[1]; aodc=(110,110,110)
f={'glaive':glaive,'baton':baton,'dauphine':dauphine}[style]
if style=='dauphine':
    f('hour',22,120,22); f('minute',16,188,26)
    f('hour_aod',22,120,22,aodc,(80,80,80)); f('minute_aod',16,188,26,aodc,(80,80,80))
else:
    f('hour',22 if style=='glaive' else 14,120,22); f('minute',16 if style=='glaive' else 10,188,26)
    f('hour_aod',22 if style=='glaive' else 14,120,22,aodc); f('minute_aod',16 if style=='glaive' else 10,188,26,aodc)
