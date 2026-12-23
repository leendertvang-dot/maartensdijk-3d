"""Bakt de procedurele avondlucht naar een equirect-HDR (4096x2048), zodat renders sneller gaan."""

import bpy, sys

bpy.ops.wm.open_mainfile(filepath=sys.argv[1])
S = bpy.context.scene
for o in list(bpy.data.objects):
    if o.type != "CAMERA":
        bpy.data.objects.remove(o)
c = bpy.data.cameras.new("p")
o = bpy.data.objects.new("p", c)
S.collection.objects.link(o)
c.type = "PANO"
c.panorama_type = "EQUIRECTANGULAR"
o.rotation_euler = (1.5707963, 0, -1.5707963)
S.camera = o
S.cycles.samples = 6
S.cycles.use_denoising = False
S.cycles.use_adaptive_sampling = False
S.render.resolution_x = 4096
S.render.resolution_y = 2048
S.render.image_settings.file_format = "HDR"
S.view_settings.view_transform = (
    "Raw"
    if "Raw" in [i.identifier for i in S.view_settings.bl_rna.properties["view_transform"].enum_items]
    else S.view_settings.view_transform
)
S.render.filepath = sys.argv[2]
bpy.ops.render.render(write_still=True)
