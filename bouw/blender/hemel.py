import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from paden import *
import bpy

bpy.ops.wm.open_mainfile(filepath=WERK + "/deel1.blend")
S = bpy.context.scene
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
c = bpy.data.cameras.new("p")
o = bpy.data.objects.new("p", c)
S.collection.objects.link(o)
c.type = "PANO"
try:
    c.panorama_type = "EQUIRECTANGULAR"
except Exception:
    c.cycles.panorama_type = "EQUIRECTANGULAR"
o.rotation_euler = (1.5707963, 0, -1.5707963)
S.camera = o
S.use_nodes = False
S.render.use_compositing = False
S.cycles.use_denoising = False
S.cycles.use_adaptive_sampling = False
S.render.film_transparent = False
S.render.use_border = False
S.cycles.samples = 6
S.render.resolution_percentage = 100
S.render.resolution_x = 4096
S.render.resolution_y = 2048
S.render.image_settings.file_format = "PNG"
S.render.image_settings.color_mode = "RGB"
S.render.image_settings.color_depth = "8"
S.render.filepath = WERK + "/hemel.png"
bpy.ops.render.render(write_still=True)
S.cycles.samples = 16
S.render.resolution_x = 512
S.render.resolution_y = 256
S.render.image_settings.file_format = "HDR"
S.view_settings.view_transform = "Raw"
S.view_settings.look = "None"
S.view_settings.exposure = 0
S.render.filepath = WERK + "/hemel.hdr"
bpy.ops.render.render(write_still=True)
