import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from paden import *
import bpy, sys, time

a = sys.argv
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
c = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
S.collection.objects.link(c)
S.camera = c
BRON = a[1]
PATCH = a[5] if len(a) > 5 else None
exec(open(DEEL1_BRON + "/comp.py").read())
im = rl.image
w, h = int(a[3]), int(int(a[3]) * 9 / 16)
S.render.resolution_x = w
S.render.resolution_y = h
S.render.resolution_percentage = 100
S.view_settings.view_transform = "AgX"
S.view_settings.look = "AgX - Medium High Contrast"
S.view_settings.exposure = float(a[4]) if len(a) > 4 else 0.70
S.render.filepath = a[2]
t = time.time()
bpy.ops.render.render(write_still=True)
print("STAP2 %.0f s" % (time.time() - t))
