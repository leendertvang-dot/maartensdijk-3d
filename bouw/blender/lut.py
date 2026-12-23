import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from paden import *
import bpy, numpy as np

bpy.ops.wm.open_mainfile(filepath=WERK + "/deel1.blend")
S = bpy.context.scene
n = 48
a = 2.0 ** (np.arange(n) / (n - 1) * 15 - 9)
r, g, b = np.meshgrid(a, a, a, indexing="ij")  # shaper: log2 -9..6
P = np.ones((n, n * n, 4), np.float32)
# rij = groen, kolom = blauw*n+rood
for k in range(n):
    P[:, k * n : (k + 1) * n, 0] = a[None, :]
    P[:, k * n : (k + 1) * n, 1] = a[:, None]
    P[:, k * n : (k + 1) * n, 2] = a[k]
im = bpy.data.images.new("l", n * n, n, float_buffer=True, alpha=False)
for cs in ("Linear Rec.709", "Linear"):
    try:
        im.colorspace_settings.name = cs
        break
    except Exception:
        pass
im.pixels.foreach_set(P.ravel())
im.update()
S.render.image_settings.file_format = "PNG"
S.render.image_settings.color_mode = "RGB"
S.render.image_settings.color_depth = "16"
S.use_nodes = False
im.save_render(WERK + "/lut.png", scene=S)
print("LUT", im.colorspace_settings.name, S.view_settings.exposure, S.view_settings.look)
