"""Makes light game versions of the supplied weapons in assets/ref; those files are only read.

  blender -b --factory-startup --python scripts/build-props.py
Each weapon becomes one mesh with one 512 px picture: gold, leather and patterns are baked into it, because
the game shades everything in one cartoon style. Steam, drops and petals that belong to the effects are left out.
"""
import bpy, pathlib, tempfile
from mathutils import Vector

root = pathlib.Path(__file__).resolve().parent.parent
# supplied file, name in the game, triangles, height in units of the game's object size
weapons = [("chai_commander_royal_chai_cup", "chai_cup", 4200, 0.48), ("chai_rival_royal_briefcase", "briefcase", 4200, 0.68), ("didi_dhamaka_floral_power_pot", "flower_pot", 6000, 0.80)]

for source, name, budget, height in weapons:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(root / f"assets/ref/{source}.glb"))
    scene = bpy.context.scene
    for ob in list(scene.objects):
        ob.animation_data_clear()
        if ob.type == "MESH" and ob.name.startswith("VFX"): bpy.data.objects.remove(ob)
    pieces = [ob for ob in scene.objects if ob.type == "MESH"]
    bpy.context.view_layer.update()
    for ob in pieces:
        world = ob.matrix_world.copy()
        ob.parent = None
        ob.matrix_world = world
        ob.data = ob.data.copy()
    for ob in scene.objects: ob.select_set(ob in pieces)
    bpy.context.view_layer.objects.active = pieces[0]
    bpy.ops.object.join()
    ob = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    count = lambda: sum(len(p.vertices) - 2 for p in ob.data.polygons)
    before = count()

    full = ob.copy(); full.data = ob.data.copy(); scene.collection.objects.link(full)
    full.select_set(False)  # or the edits below would change this copy too
    # Weld, thin out, and lay the surface out flat for the one picture.
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.remove_doubles(threshold=0.0002); bpy.ops.object.mode_set(mode="OBJECT")
    thin = ob.modifiers.new("Thin", "DECIMATE"); thin.ratio = budget / count(); thin.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier="Thin")
    # Its own square picture comes first: unwrapping copies the proportions of the picture in use.
    picture = bpy.data.images.new(name, 512, 512)
    look = bpy.data.materials.new("Weapon"); look.use_nodes = True
    image = look.node_tree.nodes.new("ShaderNodeTexImage"); image.image = picture
    look.node_tree.links.new(image.outputs[0], look.node_tree.nodes["Principled BSDF"].inputs["Base Color"])
    ob.data.materials.clear(); ob.data.materials.append(look)
    for p in ob.data.polygons: p.material_index = 0
    look.node_tree.nodes.active = image
    for layer in [l.name for l in ob.data.uv_layers]: ob.data.uv_layers.remove(ob.data.uv_layers[layer])
    ob.data.uv_layers.new(name="Game")
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0)
    bpy.ops.uv.select_all(action="SELECT"); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=True, margin=0.004, shape_method="CONCAVE"); bpy.ops.object.mode_set(mode="OBJECT")

    spread = [max(l.uv[i] for l in ob.data.uv_layers[0].data) - min(l.uv[i] for l in ob.data.uv_layers[0].data) for i in (0, 1)]
    assert min(spread) > 0.7, f"{name}: the picture is not filled {spread}"
    # The colours are painted from the full model, so thinning cannot smear a pattern.
    for slot in full.material_slots:
        nodes, links = slot.material.node_tree.nodes, slot.material.node_tree.links
        paint = next(n for n in nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"]
        glow = nodes.new("ShaderNodeEmission")
        if paint.is_linked: links.new(paint.links[0].from_socket, glow.inputs[0])
        else: glow.inputs[0].default_value = paint.default_value
        links.new(glow.outputs[0], next(n for n in nodes if n.type == "OUTPUT_MATERIAL").inputs["Surface"])
    scene.render.engine = "CYCLES"; scene.cycles.samples = 4; scene.cycles.device = "CPU"
    full.select_set(True); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.bake(type="EMIT", margin=5, use_selected_to_active=True, cage_extrusion=0.012, max_ray_distance=0.03)
    bpy.data.objects.remove(full)

    # The middle of the object is its turning point.
    corners = [Vector(c) for c in ob.bound_box]
    low, high = [Vector(f(c[i] for c in corners) for i in range(3)) for f in (min, max)]
    scale = height / (high.z - low.z)
    for v in ob.data.vertices: v.co = (v.co - (low + high) / 2) * scale
    ob.name = name
    out = root / f"assets/models/props/{name}.glb"
    out.parent.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as folder:
        picture.filepath_raw = f"{folder}/{name}.png"; picture.file_format = "PNG"; picture.save()
        bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", use_selection=True, export_image_format="JPEG", export_image_quality=88, export_animations=False, export_yup=True)
    print("PROP", name, before, "->", count(), "triangles", out.stat().st_size, "bytes, size", [round(x * scale, 2) for x in high - low])
