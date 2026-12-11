import cairocffi as cairo, math, os, sys
from PIL import Image, ImageDraw, ImageFont
OUT = sys.argv[1]
A = os.path.join(OUT, 'assets/common'); os.makedirs(A, exist_ok=True)
for d in ['time','time_aod','data','icons','hands']: os.makedirs(f'{A}/{d}', exist_ok=True)
import shutil; shutil.rmtree(f'{A}/time_m', ignore_errors=True)
ROBOTO='/usr/share/fonts/truetype/google-fonts/ofl/roboto/Roboto[wdth,wght].ttf'
ACCENT=(130,175,245)  # bleu clair (plus d'orange)
WHITE=(245,245,245); GRAY=(150,150,150); DATA=(220,220,220)
def hexc(c): return tuple(v/255 for v in c)

def font(size, wght, wdth):
    f=ImageFont.truetype(ROBOTO, size)
    f.set_variation_by_axes([wght, wdth])
    return f

def glyph(ch, f, w, h, color, path, dy=0):
    im=Image.new('RGBA',(w,h),(0,0,0,0)); d=ImageDraw.Draw(im)
    l,t,r,b=d.textbbox((0,0),ch,font=f)
    d.text(((w-(r-l))/2-l, (h-(b-t))/2-t+dy), ch, font=f, fill=color+(255,))
    im.save(path)

# --- chiffres de l'heure digitale (taille moyenne, blancs ; gris en AOD)
DW,DH,CW=40,64,16
fb=font(70,600,80); fa=font(70,300,80)
for i in range(10):
    glyph(str(i),fb,DW,DH,WHITE,f'{A}/time/{i}.png')
    glyph(str(i),fa,DW,DH,GRAY,f'{A}/time_aod/{i}.png')
def colon(color,path,r=4):
    s=cairo.ImageSurface(cairo.FORMAT_ARGB32,CW,DH); c=cairo.Context(s); c.set_source_rgb(*hexc(color))
    for y in (DH*0.36,DH*0.70): c.arc(CW/2,y,r,0,2*math.pi); c.fill()
    s.write_to_png(path)
colon(GRAY,f'{A}/time/colon.png'); colon((90,90,90),f'{A}/time_aod/colon.png',3)

# --- petits chiffres des données
SW,SH=20,34
fs=font(36,600,85)
for i in range(10): glyph(str(i),fs,SW,SH,DATA,f'{A}/data/{i}.png')
glyph('%',font(28,600,85),22,SH,GRAY,f'{A}/data/percent.png',dy=1)
glyph('-',fs,SW,SH,GRAY,f'{A}/data/dash.png')

# --- icônes 30x30
def icon(name, draw):
    s=cairo.ImageSurface(cairo.FORMAT_ARGB32,30,30); c=cairo.Context(s); draw(c); s.write_to_png(f'{A}/icons/{name}.png')
def heart(c):
    c.set_source_rgb(*hexc((235,70,70)))
    c.move_to(15,26); c.curve_to(2,17,2,6,9,5); c.curve_to(12,4.5,14,6,15,9)
    c.curve_to(16,6,18,4.5,21,5); c.curve_to(28,6,28,17,15,26); c.fill()
def steps(c):
    c.set_source_rgb(*hexc(ACCENT))
    for (x,y,s) in ((10,11,1),(20,19,1)):
        c.save(); c.translate(x,y); c.scale(4.2,6.5); c.arc(0,0,1,0,2*math.pi); c.restore(); c.fill()
        c.arc(x,y+(10 if s else 0)-0.5,2.8,0,2*math.pi); c.fill()
def batt(c):
    c.set_source_rgb(*hexc(DATA)); c.set_line_width(2.2)
    c.rectangle(4,9,20,12); c.stroke(); c.rectangle(24.5,12.5,3,5); c.fill(); c.rectangle(7,12,10,6); c.fill()
icon('heart',heart); icon('steps',steps); icon('battery',batt)

# --- fonds : bleu nuit soleillé (actif), noir (AOD)
import numpy as np
def sunburst():
    y,x=np.mgrid[0:480,0:480].astype(np.float32); dx,dy=x-240,y-240
    r=np.sqrt(dx*dx+dy*dy)/240; a=np.arctan2(dy,dx)
    t=np.clip(r,0,1)
    c0=np.array([34,58,112],np.float32); c1=np.array([6,12,34],np.float32)   # centre / bord
    base=c0*(1-t[...,None]**1.3)+c1*(t[...,None]**1.3)
    rays=1+0.10*np.cos(2*a)*(0.3+0.7*t)+0.025*np.sin(240*a)*t   # reflet + stries fines
    img=np.clip(base*rays[...,None],0,255).astype(np.uint8)
    Image.fromarray(img,'RGB').convert('RGBA').save('/tmp/sun.png')
sunburst()
def bg(path, aod=False):
    if aod:
        s=cairo.ImageSurface(cairo.FORMAT_ARGB32,480,480); c=cairo.Context(s); c.set_source_rgb(0,0,0); c.paint()
    else:
        s=cairo.ImageSurface.create_from_png('/tmp/sun.png'); c=cairo.Context(s)
    cx=cy=240
    for i in range(60):
        a=math.radians(i*6); hour=i%5==0
        if aod and not hour: continue
        r0 = 212 if hour else 226; r1=236
        if aod: r0=222
        col = (255,255,255) if i==0 and not aod else ((235,238,245) if hour else (120,135,170))
        if aod: col=(80,80,80)
        c.set_source_rgb(*hexc(col)); c.set_line_width((12 if i==0 else 6) if hour else 2); c.set_line_cap(cairo.LINE_CAP_ROUND if hour else cairo.LINE_CAP_BUTT)
        c.move_to(cx+r0*math.sin(a), cy-r0*math.cos(a)); c.line_to(cx+r1*math.sin(a), cy-r1*math.cos(a)); c.stroke()
    # guichet de date à 3 h
    def rrect(x,y,w,h,r):
        c.new_sub_path(); c.arc(x+w-r,y+r,r,-math.pi/2,0); c.arc(x+w-r,y+h-r,r,0,math.pi/2)
        c.arc(x+r,y+h-r,r,math.pi/2,math.pi); c.arc(x+r,y+r,r,math.pi,1.5*math.pi); c.close_path()
    for gx in (322,):   # guichet de date à 3 h
        rrect(gx,221,96,38,6)
        c.set_source_rgba(0,0,0,0.45 if not aod else 1); c.fill_preserve()
        c.set_source_rgb(*hexc((170,180,205) if not aod else (70,70,70))); c.set_line_width(2); c.stroke()
    s.write_to_png(path)
bg(f'{A}/bg.png'); bg(f'{A}/bg_aod.png',aod=True)

# --- météo : icônes 40x40, signe moins, degré
os.makedirs(f'{A}/weather',exist_ok=True)
W=(235,238,245)
def cloud(c,x=0,y=0,k=1.0,col=W):
    c.set_source_rgb(*hexc(col))
    for (ax,ay,r) in ((13,24,7),(20,18,9),(28,23,7)):
        c.arc(x+ax*k,y+ay*k,r*k,0,2*math.pi); c.fill()
    c.rectangle(x+13*k,y+23*k,15*k,8*k); c.fill()
def sun(c,x=20,y=20,r=7):
    c.set_source_rgb(*hexc((255,200,70))); c.arc(x,y,r,0,2*math.pi); c.fill(); c.set_line_width(2.5); c.set_line_cap(cairo.LINE_CAP_ROUND)
    for i in range(8):
        a=i*math.pi/4; c.move_to(x+(r+3)*math.cos(a),y+(r+3)*math.sin(a)); c.line_to(x+(r+7)*math.cos(a),y+(r+7)*math.sin(a)); c.stroke()
def moon(c,x=20,y=20):
    c.set_source_rgb(*hexc((230,230,200))); c.arc(x,y,10,0,2*math.pi); c.fill()
    c.set_operator(cairo.OPERATOR_CLEAR); c.arc(x+6,y-5,9,0,2*math.pi); c.fill(); c.set_operator(cairo.OPERATOR_OVER)
def drops(c,col=(110,170,255),n=3):
    c.set_source_rgb(*hexc(col)); c.set_line_width(2.5); c.set_line_cap(cairo.LINE_CAP_ROUND)
    for i in range(n): x=12+i*8; c.move_to(x,33); c.line_to(x-2,38); c.stroke()
def flakes(c):
    c.set_source_rgb(*hexc(W))
    for i in range(3): c.arc(12+i*8,36,2,0,2*math.pi); c.fill()
def bolt(c):
    c.set_source_rgb(*hexc((255,210,60))); c.move_to(21,28); c.line_to(16,36); c.line_to(20,36); c.line_to(17,40); c.line_to(25,32); c.line_to(21,32); c.line_to(23,28); c.fill()
def fog(c):
    c.set_source_rgb(*hexc((180,190,210))); c.set_line_width(3); c.set_line_cap(cairo.LINE_CAP_ROUND)
    for i,(a,b) in enumerate(((8,32),(5,35),(10,30))): c.move_to(a,12+i*8); c.line_to(b,12+i*8); c.stroke()
def wicon(name,fn):
    s=cairo.ImageSurface(cairo.FORMAT_ARGB32,40,40); c=cairo.Context(s); fn(c); s.write_to_png(f'{A}/weather/{name}.png')
wicon('sunny',lambda c: sun(c))
wicon('clear-night',lambda c: moon(c))
wicon('partly',lambda c:(sun(c,14,13,5),cloud(c,4,6,1.0)))
wicon('partly-night',lambda c:(moon(c,14,12),cloud(c,4,6,1.0)))
wicon('overcast',lambda c: cloud(c,0,2,1.0,(190,198,215)))
wicon('rain',lambda c:(cloud(c,0,-4,1.0,(190,198,215)),drops(c)))
wicon('snow',lambda c:(cloud(c,0,-4,1.0),flakes(c)))
wicon('storm',lambda c:(cloud(c,0,-6,1.0,(170,178,195)),bolt(c)))
wicon('fog',fog)
glyph('-',fs,14,SH,DATA,f'{A}/data/minus.png')
glyph('°',fs,14,SH,DATA,f'{A}/data/degree.png')

print('ok')

# --- icône vent 30x30
def wind(c):
    c.set_source_rgb(*hexc((170,200,240))); c.set_line_width(2.6); c.set_line_cap(cairo.LINE_CAP_ROUND)
    c.move_to(3,10); c.line_to(19,10); c.arc(19,6.5,3.5,math.pi/2,math.pi*1.6+math.pi*0.3); c.stroke()
    c.move_to(3,16); c.line_to(24,16); c.arc_negative(24,19.5,3.5,-math.pi/2,math.pi*0.4); c.stroke()
    c.move_to(3,22); c.line_to(14,22); c.stroke()
icon('wind',wind)

# --- vent en nœuds : une image par force Beaufort (0 à 12), vitesse moyenne de la classe
os.makedirs(f'{A}/wind_kn',exist_ok=True)
KN=['0','2','5','9','13','19','24','30','37','44','52','60','64+']
fu=font(22,600,85)
for i,v in enumerate(KN):
    im=Image.new('RGBA',(96,SH),(0,0,0,0)); d=ImageDraw.Draw(im)
    w=d.textlength(v,font=fs); tot=w+5+d.textlength('nd',font=fu); x0=(96-tot)/2   # centré
    d.text((x0,SH-4),v,font=fs,fill=DATA+(255,),anchor='ls')
    d.text((x0+w+5,SH-4),'nd',font=fu,fill=GRAY+(255,),anchor='ls')
    im.save(f'{A}/wind_kn/{i}.png')
# version anglaise (unité kn)
os.makedirs(f'{A}/wind_kn_en',exist_ok=True)
for i,v in enumerate(KN):
    im=Image.new('RGBA',(96,SH),(0,0,0,0)); d=ImageDraw.Draw(im)
    w=d.textlength(v,font=fs); tot=w+5+d.textlength('kn',font=fu); x0=(96-tot)/2
    d.text((x0,SH-4),v,font=fs,fill=DATA+(255,),anchor='ls')
    d.text((x0+w+5,SH-4),'kn',font=fu,fill=GRAY+(255,),anchor='ls')
    im.save(f'{A}/wind_kn_en/{i}.png')

# --- aiguilles (image étroite, pivot = centre du cadran)
def hand(name, w, length, tail, body, line=None, aod=False):
    H=length+tail; s=cairo.ImageSurface(cairo.FORMAT_ARGB32,w,H); c=cairo.Context(s); cx=w/2
    c.set_source_rgb(*hexc(body))
    c.move_to(cx-w*0.32,H); c.line_to(cx-w/2,length*0.25); c.line_to(cx,0); c.line_to(cx+w/2,length*0.25); c.line_to(cx+w*0.32,H); c.close_path(); c.fill()
    if line:
        c.set_source_rgb(*hexc(line)); c.move_to(cx-w*0.17,length-14); c.line_to(cx-w*0.22,length*0.28); c.line_to(cx,length*0.1); c.line_to(cx+w*0.22,length*0.28); c.line_to(cx+w*0.17,length-14); c.close_path(); c.fill()
    s.write_to_png(f'{A}/hands/{name}.png'); return (w/2, length)
import subprocess; subprocess.run([sys.executable, os.path.join(os.path.dirname(__file__),'styles.py'), 'dauphine'], cwd=OUT, check=True)  # aiguilles Feuille (Dauphine)
# trotteuse fine dorée avec contrepoids
L,T=206,44; s=cairo.ImageSurface(cairo.FORMAT_ARGB32,16,L+T); c=cairo.Context(s)
c.set_source_rgb(*hexc((212,175,90))); c.rectangle(7,0,2,L+T-8); c.fill(); c.arc(8,L+T-10,6,0,2*math.pi); c.fill()
s.write_to_png(f'{A}/hands/second.png')
# cache central
s=cairo.ImageSurface(cairo.FORMAT_ARGB32,24,24); c=cairo.Context(s)
c.set_source_rgb(*hexc((235,238,245))); c.arc(12,12,10,0,2*math.pi); c.fill()
c.set_source_rgb(*hexc((25,45,90))); c.arc(12,12,4,0,2*math.pi); c.fill(); s.write_to_png(f'{A}/hands/cap.png')
print('aiguilles ok')

# --- baromètre, boussole, zone cliquable
def baro(c):
    c.set_source_rgb(*hexc((170,200,240))); c.set_line_width(2.4)
    c.arc(15,16,11,math.radians(150),math.radians(390)); c.stroke()
    for a in (150,210,270,330,390):
        r=math.radians(a); c.move_to(15+8*math.cos(r),16+8*math.sin(r)); c.line_to(15+11*math.cos(r),16+11*math.sin(r)); c.stroke()
    c.set_source_rgb(*hexc((212,175,90))); c.move_to(15,16); c.line_to(21,9); c.stroke(); c.arc(15,16,2.2,0,2*math.pi); c.fill()
icon('baro',baro)
im=Image.new('RGBA',(36,SH),(0,0,0,0)); d=ImageDraw.Draw(im); d.text((0,SH-4),'hPa',font=font(20,600,85),fill=GRAY+(255,),anchor='ls'); im.save(f'{A}/data/hpa.png')
# boussole ronde 84 px (diamètre ~ 2 chiffres de l'heure digitale)
S=84; s2=cairo.ImageSurface(cairo.FORMAT_ARGB32,S,S); c=cairo.Context(s2); cx=cy=S/2; R=40
c.set_source_rgba(0,0,0,0.35); c.arc(cx,cy,R,0,2*math.pi); c.fill()
c.set_source_rgb(*hexc((235,238,245))); c.set_line_width(2.4); c.arc(cx,cy,R,0,2*math.pi); c.stroke()
for k in range(16):
    a_=k*math.pi/8; r0=R-9 if k%4==0 else (R-6 if k%2==0 else R-4)
    c.set_line_width(2.4 if k%4==0 else 1.3); c.move_to(cx+r0*math.sin(a_),cy-r0*math.cos(a_)); c.line_to(cx+(R-1.5)*math.sin(a_),cy-(R-1.5)*math.cos(a_)); c.stroke()
c.set_source_rgb(*hexc((225,60,60))); c.move_to(cx,cy-27); c.line_to(cx+8,cy); c.line_to(cx-8,cy); c.fill()
c.set_source_rgb(*hexc((235,238,245))); c.move_to(cx,cy+27); c.line_to(cx+8,cy); c.line_to(cx-8,cy); c.fill()
c.set_source_rgb(*hexc((25,45,90))); c.arc(cx,cy,3,0,2*math.pi); c.fill()
s2.write_to_png(f'{A}/icons/compass.png')
Image.new('RGBA',(1,1),(0,0,0,0)).save(f'{A}/empty.png')
print('boussole ok')

# --- flèches de tendance de pression (18x18)
for nom,up in (('up',True),('down',False)):
    s3=cairo.ImageSurface(cairo.FORMAT_ARGB32,18,18); c=cairo.Context(s3)
    c.set_source_rgb(*hexc((212,175,90))); c.set_line_width(2.4); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND)
    if up: c.move_to(9,16); c.line_to(9,3); c.move_to(4,8); c.line_to(9,3); c.line_to(14,8)
    else: c.move_to(9,2); c.line_to(9,15); c.move_to(4,10); c.line_to(9,15); c.line_to(14,10)
    c.stroke(); s3.write_to_png(f'{A}/icons/arrow_{nom}.png')
# flèches de baisse rapide sur 3 h : orange (3 hPa ou plus), rouge (6 hPa ou plus)
for nom,col in (('down_orange',(255,150,40)),('down_red',(235,50,50))):
    s3=cairo.ImageSurface(cairo.FORMAT_ARGB32,18,18); c=cairo.Context(s3)
    c.set_source_rgb(*hexc(col)); c.set_line_width(3); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND)
    c.move_to(9,2); c.line_to(9,15); c.move_to(4,10); c.line_to(9,15); c.line_to(14,10)
    c.stroke(); s3.write_to_png(f'{A}/icons/arrow_{nom}.png')
# coucher du soleil (22x22) : demi-soleil sur l'horizon et flèche vers le bas
s3=cairo.ImageSurface(cairo.FORMAT_ARGB32,22,22); c=cairo.Context(s3)
c.set_source_rgb(*hexc((212,175,90))); c.set_line_width(2); c.set_line_cap(cairo.LINE_CAP_ROUND)
c.arc(11,15,5,math.pi,2*math.pi); c.fill()
for a_ in (180,225,270,315,360):
    r_=math.radians(a_); c.move_to(11+7.5*math.cos(r_),15+7.5*math.sin(r_)); c.line_to(11+9.5*math.cos(r_),15+9.5*math.sin(r_)); c.stroke()
c.move_to(1,18); c.line_to(21,18); c.stroke()
c.move_to(11,1.5); c.line_to(11,6); c.move_to(8.5,4); c.line_to(11,6.5); c.line_to(13.5,4); c.stroke()
s3.write_to_png(f'{A}/icons/sunset.png')
print('fleches ok')

# --- direction du vent : 8 secteurs (0 = vent du N ... 7 = vent du NO), flèche vers où souffle le vent + lettres FR
os.makedirs(f'{A}/wind_dir',exist_ok=True)
LET=['N','NE','E','SE','S','SO','O','NO']
fl=font(22,700,85)
for i,l in enumerate(LET):
    S2=cairo.ImageSurface(cairo.FORMAT_ARGB32,72,34); c=cairo.Context(S2)
    c.translate(15,17); c.rotate(math.radians(i*45+180))   # flèche orientée vers l'aval du vent
    c.set_source_rgb(*hexc((170,200,240))); c.set_line_width(3); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND)
    c.move_to(0,11); c.line_to(0,-11); c.stroke()
    c.move_to(-6,-4); c.line_to(0,-12); c.line_to(6,-4); c.stroke()
    S2.write_to_png('/tmp/wd.png')
    im=Image.open('/tmp/wd.png').convert('RGBA'); d=ImageDraw.Draw(im)
    d.text((34,17),l,font=fl,fill=(170,200,240,255),anchor='lm'); im.save(f'{A}/wind_dir/{i}.png')
    # version anglaise (W au lieu de O)
    im=Image.open('/tmp/wd.png').convert('RGBA'); d=ImageDraw.Draw(im)
    d.text((34,17),l.replace('O','W'),font=fl,fill=(170,200,240,255),anchor='lm')
    os.makedirs(f'{A}/wind_dir_en',exist_ok=True); im.save(f'{A}/wind_dir_en/{i}.png')
print('direction ok')
