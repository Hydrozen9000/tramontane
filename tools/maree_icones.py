# Icônes ajoutées en 1.5.0 : lever du soleil (22x22) et marée (26x26)
# Usage : python3 tools/maree_icones.py <dossier du projet>
import cairocffi as cairo, math, sys, os
A = os.path.join(sys.argv[1], 'assets/common/icons')
def hexc(c): return tuple(v/255 for v in c)
OR = (212, 175, 90); ACCENT = (130, 175, 245)
# lever du soleil : même dessin que le coucher, flèche vers le haut
s = cairo.ImageSurface(cairo.FORMAT_ARGB32, 22, 22); c = cairo.Context(s)
c.set_source_rgb(*hexc(OR)); c.set_line_width(2); c.set_line_cap(cairo.LINE_CAP_ROUND)
c.arc(11, 15, 5, math.pi, 2*math.pi); c.fill()
for a in (180, 225, 270, 315, 360):
    r = math.radians(a); c.move_to(11+7.5*math.cos(r), 15+7.5*math.sin(r)); c.line_to(11+9.5*math.cos(r), 15+9.5*math.sin(r)); c.stroke()
c.move_to(1, 18); c.line_to(21, 18); c.stroke()
c.move_to(11, 6.5); c.line_to(11, 2); c.move_to(8.5, 4.5); c.line_to(11, 2); c.line_to(13.5, 4.5); c.stroke()
s.write_to_png(f'{A}/sunrise.png')
# marée : deux vagues
s = cairo.ImageSurface(cairo.FORMAT_ARGB32, 26, 26); c = cairo.Context(s)
c.set_source_rgb(*hexc(ACCENT)); c.set_line_width(2.6); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND)
for y0 in (9, 17):
    for i in range(41):
        x = 2 + 22*i/40; y = y0 + 3*math.sin(i/40*3*math.pi)
        (c.move_to if i == 0 else c.line_to)(x, y)
    c.stroke()
s.write_to_png(f'{A}/tide.png')
print('icones maree ok')
