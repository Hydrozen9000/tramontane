import cairocffi as cairo, math, sys
from PIL import Image, ImageDraw, ImageFont
A='assets/common'; aod = len(sys.argv)>1 and sys.argv[1]=='aod'
im=Image.open(f'{A}/bg_aod.png' if aod else f'{A}/bg.png').convert('RGBA')
def paste(p,x,y): t=Image.open(p).convert('RGBA'); im.alpha_composite(t,(int(x),int(y)))
d='time_aod' if aod else 'time'; x=152 if aod else 129
for ch in '10': paste(f'{A}/{d}/{ch}.png',x,290); x+=40
paste(f'{A}/{d}/colon.png',x,290); x+=16
for ch in '09': paste(f'{A}/{d}/{ch}.png',x,290); x+=40
if not aod:
    x+=6
    for ch in '36': paste(f'{A}/data/{ch}.png',x,316); x+=20
dr=ImageDraw.Draw(im); f=ImageFont.truetype('/usr/share/fonts/truetype/google-fonts/ofl/roboto/Roboto[wdth,wght].ttf',30)
f=ImageFont.truetype('/usr/share/fonts/truetype/google-fonts/ofl/roboto/Roboto[wdth,wght].ttf',24)
dr.text((370,240),'VEN. 11',font=f,anchor='mm',fill=(110,110,110) if aod else (240,242,247))
if not aod:
    def bloc(cx,icon,txt,unit=None):
        paste(f'{A}/icons/{icon}.png',cx-15,354)
        imgs=[f'{A}/data/{ch}.png' for ch in txt]+([f'{A}/data/percent.png'] if unit else [])
        w=sum(Image.open(p).width for p in imgs); x=cx-w/2
        for p in imgs: paste(p,x,388); x+=Image.open(p).width
    bloc(145,'heart','64'); bloc(238,'battery','78',True); bloc(335,'steps','6240')
    paste(f'{A}/wind_dir/7.png',314,110); paste(f'{A}/wind_kn/3.png',302,146)
    # marée sous le vent (v1.5.0)
    paste(f'{A}/icons/tide.png',292,184); x=338
    for ch in '66': paste(f'{A}/data/{ch}.png',x,180); x+=20
    paste(f'{A}/icons/arrow_down.png',382,188)
    paste(f'{A}/icons/baro.png',222,112); paste(f'{A}/icons/arrow_up.png',254,114); x=178
    for ch in '1018': paste(f'{A}/data/{ch}.png',x,146); x+=20
    paste(f'{A}/data/hpa.png',261,146); paste(f'{A}/icons/compass.png',48,198)
    paste(f'{A}/weather/partly.png',110,107)
    paste(f'{A}/icons/sunset.png',328,266); dr.text((352,277),'17:22',font=ImageFont.truetype('/usr/share/fonts/truetype/google-fonts/ofl/roboto/Roboto[wdth,wght].ttf',22),anchor='lm',fill=(150,150,150))
    imgs=[f'{A}/data/1.png',f'{A}/data/2.png',f'{A}/data/degree.png']; w=sum(Image.open(p).width for p in imgs); x=130-w/2
    for p in imgs: paste(p,x,146); x+=Image.open(p).width
def hand(path,px,py,ang):
    h=Image.open(path).convert('RGBA'); big=Image.new('RGBA',(480,480)); big.alpha_composite(h,(int(240-px),int(240-py)))
    im.alpha_composite(big.rotate(-ang,center=(240,240),resample=Image.BICUBIC))
sfx='_aod' if aod else ''
hand(f'{A}/hands/hour{sfx}.png',Image.open(f'{A}/hands/hour{sfx}.png').width/2,120,304.5); hand(f'{A}/hands/minute{sfx}.png',Image.open(f'{A}/hands/minute{sfx}.png').width/2,188,54)
if not aod:
    hand(f'{A}/hands/second.png',8,206,216); paste(f'{A}/hands/cap.png',228,228)
mask=Image.new('L',(480,480),0); ImageDraw.Draw(mask).ellipse((0,0,479,479),fill=255)
out=Image.new('RGBA',(480,480),(0,0,0,0)); out.paste(im,(0,0),mask)
name='preview_aod.png' if aod else 'preview.png'; out.save(name)
if not aod:
    # Apercu affiche dans le selecteur de cadrans de la montre : 324 x 324 obligatoire (ecran 480).
    # icon.png doit etre a cette taille aussi : en 80 px, il est agrandi et Zepp le refuse (flou).
    from PIL import ImageFilter
    net=out.resize((324,324),Image.LANCZOS)
    alpha=net.getchannel('A'); net=net.convert('RGB').filter(ImageFilter.UnsharpMask(0.8,70,0)); net.putalpha(alpha)
    net.save(f'{A}/cover.png'); net.save(f'{A}/icon.png')
