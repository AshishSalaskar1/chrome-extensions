"""Generate toolbar icons: a bold outlined pen on a light rounded square (supersampled)."""
from PIL import Image, ImageDraw
import math
import os

out = os.path.join(os.path.dirname(__file__), '..', 'public', 'icons')
os.makedirs(out, exist_ok=True)
S = 1024
img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
d.rounded_rectangle((16, 16, S - 16, S - 16), radius=200, fill=(255, 255, 255, 255))

ux, uy = -math.sqrt(0.5), math.sqrt(0.5)  # along the pen, towards the tip
vx, vy = -uy, ux
cx, cy = S / 2 + 10, S / 2 - 10
K = 1.3
INK = (35, 38, 46, 255)
LINE = 44


def poly(pts, fill):
    xy = [(cx + K * (t * ux + s * vx), cy + K * (t * uy + s * vy)) for t, s in pts]
    d.polygon(xy, fill=fill)
    d.line(xy + [xy[0]], fill=INK, width=LINE, joint='curve')
    for x, y in xy:
        d.ellipse((x - LINE / 2, y - LINE / 2, x + LINE / 2, y + LINE / 2), fill=INK)


W = 100
poly([(-390, -W), (-250, -W), (-250, W), (-390, W)], (255, 170, 155, 255))  # eraser
poly([(-250, -W), (110, -W), (110, W), (-250, W)], (255, 90, 70, 255))      # body
poly([(110, -W), (330, -26), (330, 26), (110, W)], (255, 226, 170, 255))    # tip

for size in (16, 32, 48, 128):
    img.resize((size, size), Image.LANCZOS).save(os.path.join(out, f'icon{size}.png'))
