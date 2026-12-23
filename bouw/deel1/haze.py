# ---------- avondnevel: per materiaal, op afstand van de camera ----------
g = bpy.data.node_groups.new("Avondnevel", "ShaderNodeTree")
for n_, t_, io_ in (("Shader", "NodeSocketShader", "INPUT"), ("Shader", "NodeSocketShader", "OUTPUT")):
    g.interface.new_socket(n_, in_out=io_, socket_type=t_)
N, L = g.nodes, g.links
gi = N.new("NodeGroupInput")
go = N.new("NodeGroupOutput")
cd = N.new("ShaderNodeCameraData")
lp = N.new("ShaderNodeLightPath")
em_ = N.new("ShaderNodeEmission")
em_.inputs[0].default_value = (1.0, 0.78, 0.555, 1)
em_.inputs[1].default_value = 1.08
em_.label = "Nevelkleur"


def M_(op, a, b, lab=None):
    q = N.new("ShaderNodeMath")
    q.operation = op
    q.label = lab or ""
    for i_, v_ in enumerate((a, b)):
        if isinstance(v_, (int, float)):
            q.inputs[i_].default_value = v_
        elif v_ is not None:
            L.new(v_, q.inputs[i_])
    return q.outputs[0]


d_ = M_("MAXIMUM", M_("SUBTRACT", cd.outputs["View Distance"], 25.0, "Begin nevel (m)"), 0.0)
f_ = M_("MULTIPLY", M_("SUBTRACT", 1.0, M_("EXPONENT", M_("DIVIDE", d_, -650.0, "Dichtheid"), None)), 0.60, "Maximum")
geo_ = N.new("ShaderNodeNewGeometry")
sP = N.new("ShaderNodeSeparateXYZ")
sI = N.new("ShaderNodeSeparateXYZ")
L.new(geo_.outputs["Position"], sP.inputs[0])
L.new(geo_.outputs["Incoming"], sI.inputs[0])
cz_ = M_("ADD", sP.outputs[2], M_("MULTIPLY", sI.outputs[2], cd.outputs["View Distance"]))
lg_ = M_("DIVIDE", 12.0, M_("MAXIMUM", cz_, 12.0), "Nevellaag (m)")  # grondnevel: van bovenaf dunner
f_ = M_("MULTIPLY", M_("MULTIPLY", f_, lg_), lp.outputs["Is Camera Ray"])
mx_ = N.new("ShaderNodeMixShader")
L.new(f_, mx_.inputs[0])
L.new(gi.outputs[0], mx_.inputs[1])
L.new(em_.outputs[0], mx_.inputs[2])
L.new(mx_.outputs[0], go.inputs[0])
for i_, q in enumerate((gi, cd, lp, em_, mx_, go)):
    q.location = (i_ * 200, 0)
for m_ in bpy.data.materials:
    if not m_.use_nodes:
        continue
    for o_ in [n for n in m_.node_tree.nodes if n.type == "OUTPUT_MATERIAL"]:
        if not o_.inputs[0].is_linked:
            continue
        s_ = o_.inputs[0].links[0].from_socket
        q = m_.node_tree.nodes.new("ShaderNodeGroup")
        q.node_tree = g
        q.location = (o_.location.x - 60, -160)
        m_.node_tree.links.new(s_, q.inputs[0])
        m_.node_tree.links.new(q.outputs[0], o_.inputs[0])
    m_.cycles.emission_sampling = "NONE"
