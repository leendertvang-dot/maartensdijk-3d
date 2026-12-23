import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from paden import *

# nabewerking: gloed, kleurbalans, lichte vignettering (nevel zit in de materialen)
S.use_nodes = True
ct = S.node_tree
ct.nodes.clear()
cn = lambda n, x, y=0: (lambda q: (setattr(q, "location", (x, y)), q)[1])(ct.nodes.new(n))
cl_ = ct.links.new
rl = globals().get("BRON") and cn("CompositorNodeImage", -300) or cn("CompositorNodeRLayers", 0)
if globals().get("BRON"):
    rl.image = bpy.data.images.load(BRON)
    dn = cn("CompositorNodeDenoise", 0)
    dn.prefilter = "ACCURATE"
    dn.use_hdr = True
    q3 = [(k, rl.outputs[k]) for k in ("Combined", "Denoising Normal", "Denoising Albedo")]
    if globals().get("PATCH"):
        pi = cn("CompositorNodeImage", -300, -500)
        pi.image = bpy.data.images.load(PATCH)
        sa = cn("CompositorNodeSeparateColor", -150, -500)
        cl_(pi.outputs["Combined"], sa.inputs[0])
        r3 = []
        for k, o_ in q3:
            mm = cn("CompositorNodeMixRGB", -60)
            cl_(sa.outputs[3], mm.inputs[0])
            cl_(o_, mm.inputs[1])
            cl_(pi.outputs[k], mm.inputs[2])
            r3.append((k, mm.outputs[0]))
        q3 = r3
    for (k, o_), t_ in zip(q3, (0, "Normal", "Albedo")):
        cl_(o_, dn.inputs[t_])
    beeld = dn.outputs[0]
else:
    beeld = rl.outputs["Image"]
co = cn("CompositorNodeComposite", 1500)
gl = cn("CompositorNodeGlare", 780)
gl.glare_type = "FOG_GLOW"
gl.inputs["Threshold"].default_value = 1.4
gl.inputs["Strength"].default_value = 0.16
gl.inputs["Size"].default_value = 0.55
gl.inputs["Tint"].default_value = (1, 0.86, 0.68, 1)
cl_(beeld, gl.inputs[0])
cb_ = cn("CompositorNodeColorBalance", 1000)
cb_.correction_method = "LIFT_GAMMA_GAIN"
cols = [i for i in cb_.inputs if i.type == "RGBA"]
cols[1].default_value = (0.985, 0.995, 1.02, 1)
cols[2].default_value = (1.0, 1.0, 0.985, 1)
cols[3].default_value = (1.03, 1.0, 0.955, 1)
cl_(gl.outputs[0], cb_.inputs["Image"])
em = cn("CompositorNodeEllipseMask", 780, -420)
em.inputs["Size"].default_value = (1.05, 1.05)
bl = cn("CompositorNodeBlur", 980, -420)
bl.filter_type = "FAST_GAUSS"
bl.inputs["Size"].default_value = (380, 240)
cl_(em.outputs[0], bl.inputs[0])
mr = cn("CompositorNodeMapRange", 1140, -420)
mr.inputs[1].default_value = 0
mr.inputs[2].default_value = 1
mr.inputs[3].default_value = 0.72
mr.inputs[4].default_value = 1.0
cl_(bl.outputs[0], mr.inputs[0])
vm = cn("CompositorNodeMixRGB", 1280)
vm.blend_type = "MULTIPLY"
vm.inputs[0].default_value = 1.0
cl_(cb_.outputs[0], vm.inputs[1])
cl_(mr.outputs[0], vm.inputs[2])
cl_(vm.outputs[0], co.inputs[0])
vm.label = "Vignet"
