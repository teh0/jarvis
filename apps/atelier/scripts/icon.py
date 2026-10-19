# L'icône de Jarvis.app : le logo — le planeur du jeu de la vie dans la phase qui se lit comme un J
# (components/design/jarvisMark.tsx) — posé sur la plaque d'une icône Mac : carré aux coins arrondis
# de 824 px dans 1024, presque noir, une trame de cases à peine visible comme le fond vivant de Jarvis.
# Usage : python3 scripts/icon.py (il faut Pillow) → build/icon.png
from PIL import Image, ImageDraw, ImageFilter
import os

here = os.path.join(os.path.dirname(__file__), '..', 'build')
SIZE, PLATE, RADIUS = 1024, 824, 186
off = (SIZE - PLATE) // 2

# La plaque : un dégradé vertical presque noir.
grad = Image.new('RGBA', (PLATE, PLATE))
top, bottom = (30, 30, 32), (8, 8, 9)
for y in range(PLATE):
    t = y / (PLATE - 1)
    c = tuple(round(top[i] + (bottom[i] - top[i]) * t) for i in range(3)) + (255,)
    ImageDraw.Draw(grad).line([(0, y), (PLATE, y)], fill=c)

# La trame : des cases carrées à l'encre du texte, à peine là, plus claires vers le centre.
texture = Image.new('RGBA', (PLATE, PLATE), (0, 0, 0, 0))
grid = ImageDraw.Draw(texture)
CELL, GAP = 14, 4
for y in range(0, PLATE, CELL + GAP):
    for x in range(0, PLATE, CELL + GAP):
        d = ((x - PLATE / 2) ** 2 + (y - PLATE / 2) ** 2) ** 0.5 / (PLATE / 2)
        a = max(0, round(14 * (1 - d)))
        if a:
            grid.rectangle([x, y, x + CELL - 1, y + CELL - 1], fill=(255, 255, 255, a))
grad.alpha_composite(texture)

mask = Image.new('L', (PLATE, PLATE), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, PLATE - 1, PLATE - 1], RADIUS, fill=255)
icon = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
# Une ombre douce sous la plaque, comme les icônes du Mac.
shadow = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
ImageDraw.Draw(shadow).rounded_rectangle([off, off + 12, off + PLATE, off + PLATE + 12], RADIUS, fill=(0, 0, 0, 110))
icon.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(14)))
icon.paste(grad, (off, off), mask)
ImageDraw.Draw(icon).rounded_rectangle([off, off, off + PLATE - 1, off + PLATE - 1], RADIUS, outline=(255, 255, 255, 28), width=3)

# Le J : ses cinq cases, aux proportions du logo (une case de 4 sur un pas de 5, un arrondi de 0,8).
J = [(0, 2), (1, 0), (1, 2), (2, 1), (2, 2)]
unit = 440 / 14
start = (SIZE - 14 * unit) / 2
mark = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
draw = ImageDraw.Draw(mark)
for r, c in J:
    x, y = start + c * 5 * unit, start + r * 5 * unit
    draw.rounded_rectangle([x, y, x + 4 * unit, y + 4 * unit], 0.8 * unit, fill=(242, 242, 240, 255))
# Une lueur légère sous les cases, pour qu'elles se détachent de la plaque.
glow = mark.filter(ImageFilter.GaussianBlur(22))
glow.putalpha(glow.getchannel('A').point(lambda a: a * 0.35))
icon.alpha_composite(glow)
icon.alpha_composite(mark)
icon.save(os.path.join(here, 'icon.png'))
print('build/icon.png')
