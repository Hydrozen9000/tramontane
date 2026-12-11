# Rend les aiguilles du mode normal semi-transparentes (l'heure numérique reste lisible dessous).
# Usage : python3 tools/transparence.py   (à lancer après la génération des aiguilles)
from PIL import Image
A = 'assets/common.r/hands'
OPACITE = {'hour': 0.55, 'minute': 0.55, 'second': 0.70}
for nom, k in OPACITE.items():
    p = f'{A}/{nom}.png'
    im = Image.open(p).convert('RGBA')
    r, g, b, a = im.split()
    im = Image.merge('RGBA', (r, g, b, a.point(lambda v: int(v * k))))
    im.save(p)
    print(nom, 'opacité', k)
