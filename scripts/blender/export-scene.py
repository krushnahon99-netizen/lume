"""Export the Cozy Reading Corner .blend to a web-ready GLB + lighting metadata.

Usage:
  blender -b cozy-reading-corner.blend --python scripts/blender/export-scene.py -- <project-root>

The scene's materials are procedural (noise + color ramps), which glTF cannot
represent, so each ramp is flattened to its average colour before export.
Area lights are not part of glTF either, so all lights and the camera are
written to lib/scene-meta.json and recreated in three.js.
"""
import bpy, json, os, sys
from mathutils import Vector

root = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else os.getcwd()
glb_path = os.path.join(root, "public", "models", "cozy-reading-corner.glb")
meta_path = os.path.join(root, "lib", "scene-meta.json")
os.makedirs(os.path.dirname(glb_path), exist_ok=True)

sc = bpy.context.scene


def ramp_avg(node):
    els = node.color_ramp.elements
    c = [0.0, 0.0, 0.0, 0.0]
    for e in els:
        for i in range(4):
            c[i] += e.color[i]
    return [x / len(els) for x in c]


def resolve_color(sock, depth=0):
    if not sock.is_linked or depth > 6:
        v = sock.default_value
        return list(v) if hasattr(v, "__len__") else [v, v, v, 1.0]
    n = sock.links[0].from_node
    t = n.bl_idname
    if t == "ShaderNodeValToRGB":
        return ramp_avg(n)
    if t == "ShaderNodeRGB":
        return list(n.outputs[0].default_value)
    if t in ("ShaderNodeMix", "ShaderNodeMixRGB"):
        cols = [s for s in n.inputs if s.type == "RGBA"]
        vals = [resolve_color(s, depth + 1) for s in cols[:2]]
        return [(a + b) / 2 for a, b in zip(*vals)] if vals else [0.8, 0.8, 0.8, 1]
    for s in n.inputs:
        if s.type == "RGBA":
            return resolve_color(s, depth + 1)
    return [0.8, 0.8, 0.8, 1.0]


def resolve_value(sock):
    if not sock.is_linked:
        return float(sock.default_value)
    n = sock.links[0].from_node
    if n.bl_idname == "ShaderNodeValToRGB":
        c = ramp_avg(n)
        return (c[0] + c[1] + c[2]) / 3
    if n.bl_idname == "ShaderNodeMapRange":
        return (n.inputs["To Min"].default_value + n.inputs["To Max"].default_value) / 2
    return float(sock.default_value)


for m in bpy.data.materials:
    if not (m.use_nodes and m.node_tree):
        continue
    nt = m.node_tree
    for n in nt.nodes:
        if n.bl_idname != "ShaderNodeBsdfPrincipled":
            continue
        bc = n.inputs["Base Color"]
        col = resolve_color(bc)
        for name in ("Roughness", "Metallic"):
            s = n.inputs[name]
            val = resolve_value(s)
            for l in list(s.links):
                nt.links.remove(l)
            s.default_value = val
        for l in list(bc.links):
            nt.links.remove(l)
        bc.default_value = col
        for l in list(n.inputs["Normal"].links):
            nt.links.remove(l)


def to_yup(v):
    return [round(v.x, 4), round(v.z, 4), round(-v.y, 4)]


lights = []
for o in sc.objects:
    if o.type != "LIGHT" or o.hide_render:
        continue
    l = o.data
    d = (o.matrix_world.to_3x3() @ Vector((0, 0, -1))).normalized()
    entry = {
        "name": o.name,
        "type": l.type,
        "pos": to_yup(o.matrix_world.translation),
        "dir": to_yup(d),
        "color": [round(c, 4) for c in l.color],
        "energy": round(l.energy, 4),
    }
    if l.type == "AREA":
        entry["size"] = round(l.size, 4)
        entry["size_y"] = round(l.size_y if l.shape in ("RECTANGLE", "ELLIPSE") else l.size, 4)
    if l.type == "SPOT":
        entry["spot_size"] = round(l.spot_size, 4)
        entry["spot_blend"] = round(l.spot_blend, 4)
    lights.append(entry)

cam = sc.camera
sc.frame_set(sc.frame_start)
camera = {
    "pos": to_yup(cam.matrix_world.translation),
    "dir": to_yup((cam.matrix_world.to_3x3() @ Vector((0, 0, -1))).normalized()),
    "lens": cam.data.lens,
    "sensor": cam.data.sensor_width,
}

world = {}
if sc.world and sc.world.use_nodes:
    for n in sc.world.node_tree.nodes:
        if n.bl_idname == "ShaderNodeBackground":
            world = {"color": [round(c, 4) for c in list(n.inputs[0].default_value)[:3]], "strength": round(n.inputs[1].default_value, 4)}

meta = {
    "lights": lights,
    "camera": camera,
    "world": world,
    "collections": {c.name: len(c.objects) for c in bpy.data.collections},
}
with open(meta_path, "w") as f:
    json.dump(meta, f, indent=2)

bpy.ops.export_scene.gltf(
    filepath=glb_path,
    export_format="GLB",
    use_renderable=True,
    export_apply=True,
    export_cameras=False,
    export_lights=False,
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
    export_yup=True,
)
print("EXPORT_DONE", len(lights), "lights ->", glb_path)
