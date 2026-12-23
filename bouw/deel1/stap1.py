import bpy, sys, time

a = sys.argv
bpy.ops.wm.open_mainfile(filepath=a[1])
S = bpy.context.scene
S.camera = [o for o in bpy.data.objects if o.type == "CAMERA" and a[2] in o.name][0]
S.use_nodes = False
S.cycles.use_denoising = False
S.cycles.use_adaptive_sampling = False
vl = bpy.context.view_layer
vl.cycles.denoising_store_passes = True
vl.use_pass_mist = True
S.render.resolution_x = int(a[4])
S.render.resolution_y = int(int(a[4]) * 9 / 16)
S.cycles.samples = int(a[5])
im = S.render.image_settings
im.file_format = "OPEN_EXR_MULTILAYER"
im.color_depth = "16"
im.exr_codec = "ZIP"
S.render.filepath = a[3]
if len(a) > 6:
    x0, x1, y0, y1 = eval(a[6])
    S.render.use_border = True
    S.render.use_crop_to_border = False
    S.render.border_min_x, S.render.border_max_x, S.render.border_min_y, S.render.border_max_y = x0, x1, y0, y1
t = time.time()
bpy.ops.render.render(write_still=True)
import resource

print(
    "STAP1 %s %.0f s, piek %.0f MB"
    % (a[2], time.time() - t, resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024),
    flush=True,
)
