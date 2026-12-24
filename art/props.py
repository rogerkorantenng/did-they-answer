"""Renders the desk and everything on it. blender -b -P art/props.py -- TEXTURE_DIR OUT_DIR [names]
1 unit = 100 CSS pixels. Everything is lit by the same lamp, up and to the left."""
import bpy, sys, math, os
tex, out, *only = sys.argv[sys.argv.index('--') + 1:]
R = math.radians

def reset(w, h, px, clear=True, samples=64, tilt=0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    p = bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type = 'CUDA'; p.refresh_devices()
    for d in p.devices: d.use = d.type == 'CUDA'
    s.cycles.device = 'GPU'; s.cycles.samples = samples; s.cycles.use_denoising = True
    s.render.resolution_x, s.render.resolution_y = int(w * px), int(h * px)
    s.render.film_transparent = clear
    s.view_settings.view_transform = 'Standard'
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA' if clear else 'RGB'
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = max(w, h)
    o = bpy.data.objects.new('c', c); s.collection.objects.link(o); s.camera = o
    o.location = (0, -20 * math.sin(R(tilt)), 20 * math.cos(R(tilt))); o.rotation_euler = (R(tilt), 0, 0)
    w_ = bpy.data.worlds.new('w'); s.world = w_; w_.use_nodes = True
    w_.node_tree.nodes['Background'].inputs[0].default_value = (.55, .62, .75, 1); w_.node_tree.nodes['Background'].inputs[1].default_value = .35
    return s

def lamp(x=-6, y=6, z=7.5, power=1500, size=1.6, col=(1, .80, .56)):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = power; l.size = size; l.color = col; l.shape = 'DISK'
    o = bpy.data.objects.new('l', l); bpy.context.scene.collection.objects.link(o); o.location = (x, y, z)
    from mathutils import Vector
    o.rotation_euler = (Vector((0, 0, 0)) - o.location).to_track_quat('-Z', 'Y').to_euler()

def mat(name, col, rough=.5, metal=0, coat=0, bump=None, noise=None, img=None, scale=1.0, tint=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; L = t.links.new
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .15
    co = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); L(co.outputs['Object'], mp.inputs[0])
    mp.inputs['Scale'].default_value = (scale,) * 3
    def image(kind, data=False):
        n = t.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(f'{tex}/{img}-{kind}.jpg'); n.projection = 'BOX'; n.projection_blend = .2
        if data: n.image.colorspace_settings.name = 'Non-Color'
        L(mp.outputs[0], n.inputs[0]); return n
    if img:
        nm = t.nodes.new('ShaderNodeNormalMap'); L(image('nor_gl', True).outputs[0], nm.inputs['Color']); nm.inputs['Strength'].default_value = bump or 1; L(nm.outputs[0], b.inputs['Normal'])
        if tint:
            mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1
            hs = t.nodes.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = .62 if img == 'dark_wood' else 1; hs.inputs['Value'].default_value = 1.15; L(image('diff').outputs[0], hs.inputs['Color']); L(hs.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (*tint, 1); L(mx.outputs[2], b.inputs['Base Color'])
    elif bump:
        n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = noise or 8; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = .65
        L(mp.outputs[0], n.inputs[0]); bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .02
        L(n.outputs[0], bp.inputs['Height']); L(bp.outputs[0], b.inputs['Normal'])
        rm = t.nodes.new('ShaderNodeMix'); rm.data_type = 'RGBA'; rm.inputs[6].default_value = (*[c * .82 for c in col], 1); rm.inputs[7].default_value = (*[min(1, c * 1.14) for c in col], 1)
        L(n.outputs[0], rm.inputs['Factor']); L(rm.outputs[2], b.inputs['Base Color'])
    return m

def box(size, at=(0, 0, 0), m=None, bevel=.03, seg=5, rot=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=(0, 0, rot)); o = bpy.context.object; o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg
    if m: o.data.materials.append(m)
    for f in o.data.polygons: f.use_smooth = True
    return o

def poly(pts, z, thick, m, bevel=.006):
    me = bpy.data.meshes.new('p'); me.from_pydata([(x, y, z) for x, y in pts], [], [list(range(len(pts)))]); o = bpy.data.objects.new('p', me)
    bpy.context.scene.collection.objects.link(o); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = thick; s.offset = 1
    b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3; me.materials.append(m); return o

def lathe(prof, m, axis='Z'):
    """prof: (radius, height) pairs"""
    n = 96; v = []; f = []
    for r, h in prof:
        for i in range(n): a = 2 * math.pi * i / n; v.append((r * math.cos(a), r * math.sin(a), h))
    for j in range(len(prof) - 1):
        for i in range(n): f.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
    me = bpy.data.meshes.new('l'); me.from_pydata(v, [], f); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new('l', me); bpy.context.scene.collection.objects.link(o); return o

def smooth(pts, n=14):
    out = []
    for i in range(len(pts) - 1):
        p0, p1, p2, p3 = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(len(pts) - 1, i + 2)]
        for k in range(n):
            t = k / n
            out.append(tuple(.5 * (2 * p1[d] + (p2[d] - p0[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t * t + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * t ** 3) for d in (0, 1)))
    return out + [pts[-1]]

def catcher():
    bpy.ops.mesh.primitive_plane_add(size=60); bpy.context.object.is_shadow_catcher = True

def stamp():
    wood = mat('w', (.2, .07, .025), .28, coat=.6, img='american_walnut_veneer', scale=.5, bump=.3, tint=(1.0, .5, .27))
    black = mat('bl', (.015, .013, .012), .3, coat=.5); brass = mat('br', (.83, .57, .22), .24, 1); rub = mat('rub', (.34, .015, .03), .55)
    a = box((1.9, .82, .3), (0, 0, .27), wood, .05); b = box((1.82, .74, .12), (0, 0, .07), rub, .02)
    c = lathe(smooth([(.0, .42), (.36, .42), (.37, .5), (.24, .6), (.17, .8), (.2, 1.05), (.33, 1.4), (.39, 1.7), (.33, 1.96), (.16, 2.08), (.0, 2.1)]), black)
    d = lathe([(.385, .425), (.4, .45), (.4, .5), (.385, .52), (.3, .52)], brass)
    e = bpy.data.objects.new('stamp', None); bpy.context.scene.collection.objects.link(e)
    for o in (a, b, c, d): o.parent = e
    return e

def render(name): bpy.context.scene.render.filepath = f'{out}/{name}.png'; bpy.ops.render.render(write_still=True)
def want(n): return not only or n in only

if want('desk'):
    reset(19.2, 12, 150, clear=False, samples=128); lamp(-6.5, 5.5, 7, 1900, 3)
    bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = .1
    bpy.ops.mesh.primitive_plane_add(size=40)
    bpy.context.object.data.materials.append(mat('w', (.1, .05, .02), 1, img='dark_wood', scale=.11, bump=1.1, tint=(.60, .50, .38))); render('desk')
if want('marker'):
    reset(2.2, 4, 240); lamp(); catcher()
    y = mat('y', (.95, .70, .02), .3, coat=.7); k = mat('k', (.03, .03, .03), .35); l = mat('l', (.92, .9, .84), .5)
    for prof, m in [(smooth([(0, -1.45), (.17, -1.44), (.2, -1.3), (.21, -.4), (.21, .55)], 10), y), ([(.21, .55), (.225, .56), (.225, .62), (.2, .63)], k), (smooth([(.215, .62), (.22, .8), (.215, 1.35), (.19, 1.47), (0, 1.48)], 10), k)]:
        o = lathe(prof, m); o.rotation_euler = (R(-90), 0, 0); o.scale = (1.35, .95, 1); o.location = (0, 0, .24)
    box((.09, .62, .04), (0, .98, .46), k, .015); render('marker')
if want('leather'):
    reset(19.2, 12, 150, clear=False, samples=48); lamp(-4.6, 3.4, 4.6, 780, 1.3, (1, .84, .62))
    bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = .10
    bpy.ops.mesh.primitive_plane_add(size=40)
    bpy.context.object.data.materials.append(mat('g', (.036, .118, .078), .62, img='brown_leather', scale=.42, bump=.9)); render('leather')
if want('wood'):
    reset(19.2, 1.2, 150, clear=False, samples=96); lamp(-6, 5, 7, 1700, 2)
    bpy.ops.mesh.primitive_plane_add(size=40)
    bpy.context.object.data.materials.append(mat('w', (.1, .05, .02), .4, coat=.25, img='dark_wood', scale=.13, bump=.6, tint=(.62, .40, .27))); render('wood')
if want('paper'):
    reset(8, 10, 150, clear=False, samples=64); lamp(-9, 9, 9, 3300, 1.0, (1, .95, .86))
    bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = .8
    bpy.ops.mesh.primitive_plane_add(size=40)
    bpy.context.object.data.materials.append(mat('p', (.88, .80, .655), 1, bump=.16, noise=26)); render('paper')
if want('envelope'):
    reset(7, 5, 200); lamp(); catcher(); k = mat('k', (.50, .27, .115), .8, bump=.5, noise=7)
    W, H = 3.0, 2.0
    poly([(-W, -H), (W, -H), (W, H), (-W, H)], .01, .02, k)
    poly([(-W, -H), (-W, H), (-.25, .1), (-.25, -.1)], .034, .012, k); poly([(W, H), (W, -H), (.25, -.1), (.25, .1)], .034, .012, k)
    poly([(-W, -H), (-.3, .25), (.3, .25), (W, -H)], .05, .012, k); poly([(-W, H), (W, H), (.45, -.42), (.3, -.5), (-.3, -.5), (-.45, -.42)], .075, .016, k, .012); render('envelope')
if want('pad'):
    reset(4.2, 3, 240); lamp(); catcher()
    tin = mat('t', (.03, .032, .035), .32, .3, coat=.5); ink = mat('i', (.23, .006, .022), .62, bump=1.0, noise=60)
    box((3.1, 2.0, .26), (0, 0, .13), tin, .1, 8); box((2.82, 1.72, .1), (0, 0, .26), mat('e', (.72, .5, .2), .3, 1), .04); box((2.7, 1.6, .13), (0, 0, .275), ink, .05); render('pad')
if want('lying'):
    reset(3, 4, 300, samples=64); lamp(); catcher(); e = stamp(); e.rotation_euler = (R(90), 0, R(180)); e.location = (0, -1.0, .41); render('lying')
if want('stamp'):
    reset(3.2, 3.6, 260, tilt=48); lamp(-6, 3, 8, 1500); e = stamp(); e.location = (0, 0, -1.0); render('stamp')
if want('pen'):
    reset(6.4, 1.2, 200); lamp(); catcher()
    bk = mat('b', (.012, .02, .03), .16, coat=1); g = mat('g', (.86, .6, .25), .2, 1)
    for prof, m in [(smooth([(0, -2.7), (.11, -2.68), (.17, -2.4), (.2, -1.4), (.21, 0), (.215, .2)]), bk), ([(.215, .2), (.235, .2), (.235, .3), (.215, .3)], g), (smooth([(.225, .3), (.235, .8), (.23, 1.8), (.19, 2.4), (.12, 2.62), (0, 2.64)]), bk), ([(.24, .42), (.245, .42), (.245, .47), (.24, .47)], g)]:
        o = lathe(prof, m); o.rotation_euler = (0, R(90), 0); o.location = (0, 0, .24)
    box((1.5, .07, .04), (1.55, 0, .49), g, .018); render('pen')
if want('clip'):
    reset(.8, 2, 300); lamp(); catcher()
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = .026; c.bevel_resolution = 6; c.resolution_u = 24
    def arc(cx, cy, r, a0, a1): return [(cx + r * math.cos(R(a0 + (a1 - a0) * i / 12)), cy + r * math.sin(R(a0 + (a1 - a0) * i / 12))) for i in range(13)]
    pts = [(-.12, -.35)] + arc(0, .45, .12, 180, 0) + arc(-.04, -.55, .16, 360, 180) + arc(0, .7, .2, 180, 0) + [(.2, -.45)]
    s = c.splines.new('POLY'); s.points.add(len(pts) - 1)
    for p, (x, y) in zip(s.points, pts): p.co = (x, y, .05, 1)
    c.materials.append(mat('b', (.85, .6, .27), .22, 1)); o = bpy.data.objects.new('c', c); bpy.context.scene.collection.objects.link(o); render('clip')
