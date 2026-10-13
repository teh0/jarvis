# L'icône de Jarvis.app : la mascotte (build/logo.png, fond transparent) posée sur
# la plaque d'une icône Mac — carré aux coins arrondis de 824 px dans 1024, bleu nuit.
# Usage : python3 scripts/icon.py (il faut Pillow) → build/icon.png
from PIL import Image, ImageDraw, ImageFilter
import os

here = os.path.join(os.path.dirname(__file__), '..', 'build')
SIZE, PLATE, RADIUS = 1024, 824, 186
off = (SIZE - PLATE) // 2

# La plaque : un dégradé vertical bleu nuit, un liseré bleu.
grad = Image.new('RGBA', (PLATE, PLATE))
top, bottom = (16, 28, 96), (5, 9, 40)
for y in range(PLATE):
    t = y / (PLATE - 1)
    c = tuple(round(top[i] + (bottom[i] - top[i]) * t) for i in range(3)) + (255,)
    ImageDraw.Draw(grad).line([(0, y), (PLATE, y)], fill=c)
mask = Image.new('L', (PLATE, PLATE), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, PLATE - 1, PLATE - 1], RADIUS, fill=255)
icon = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
# Une ombre douce sous la plaque, comme les icônes du Mac.
shadow = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
ImageDraw.Draw(shadow).rounded_rectangle([off, off + 12, off + PLATE, off + PLATE + 12], RADIUS, fill=(0, 0, 0, 110))
icon.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(14)))
icon.paste(grad, (off, off), mask)
ImageDraw.Draw(icon).rounded_rectangle([off, off, off + PLATE - 1, off + PLATE - 1], RADIUS, outline=(60, 95, 255, 170), width=3)

# La mascotte, rognée à son contenu, centrée sur la plaque.
logo = Image.open(os.path.join(here, 'logo.png')).convert('RGBA')
logo = logo.crop(logo.getchannel('A').point(lambda a: 255 if a > 20 else 0).getbbox())
w = 640
logo = logo.resize((w, round(logo.height * w / logo.width)), Image.LANCZOS)
plate_only = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
plate_only.alpha_composite(logo, ((SIZE - logo.width) // 2, (SIZE - logo.height) // 2 + 10))
clip = Image.new('L', (SIZE, SIZE), 0)
ImageDraw.Draw(clip).rounded_rectangle([off, off, off + PLATE - 1, off + PLATE - 1], RADIUS, fill=255)
plate_only.putalpha(Image.composite(plate_only.getchannel('A'), Image.new('L', (SIZE, SIZE), 0), clip))
icon.alpha_composite(plate_only)
icon.save(os.path.join(here, 'icon.png'))
print('build/icon.png')
