"""Renders the desk scene and the falling stamp. blender -b -P art/scene.py -- TEXTURE_DIR OUT_DIR SAMPLES JOB [JOB]
Jobs: desk phone stamp rest. 1 unit = 100 page units. One warm lamp, up and to the left. No photographs, no marks on anything."""
import bpy, sys, math
from mathutils import Vector
tex, out, samples, *jobs = sys.argv[sys.argv.index('--') + 1:]
samples = int(samples); R = math.radians

def on_card(s): s.cycles.denoising_use_gpu = True; s.cycles.denoising_prefilter = 'FAST'; s.cycles.use_adaptive_sampling = True

def reset(w, h, px, clear=True, samples=160, tilt=0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    p = bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type = 'CUDA'; p.refresh_devices()
    for d in p.devices: d.use = d.type == 'CUDA'
    s.cycles.device = 'GPU'; s.cycles.samples = samples; s.cycles.use_denoising = True
    on_card(s); s.render.resolution_x, s.render.resolution_y = int(w * px), int(h * px)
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

def render(name): bpy.context.scene.render.filepath = f'{out}/{name}.png'; bpy.ops.render.render(write_still=True)

def spot(at, to, power, angle=95, size=.7):
    l = bpy.data.lights.new('s', 'SPOT'); l.energy = power; l.spot_size = R(angle); l.spot_blend = 1; l.shadow_soft_size = size; l.color = (1, .76, .50)
    o = bpy.data.objects.new('s', l); bpy.context.scene.collection.objects.link(o); o.location = at
    o.rotation_euler = (Vector(to) - o.location).to_track_quat('-Z', 'Y').to_euler(); return o

def dim(v): bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = v

def turned(m):
    """the same wood with its grain running left to right"""
    n = m.copy(); next(x for x in n.node_tree.nodes if x.type == 'MAPPING').inputs['Rotation'].default_value = (0, 0, R(90)); return n

def surface(P, x0, y0, x1, y1, inset, lines=2):
    """leather let into a dark wood desk, with two tooled gilt lines. P turns page units into scene units."""
    wood = mat('w', (.1, .05, .02), .34, coat=.35, img='dark_wood', scale=.13, bump=.6, tint=(.40, .26, .17))
    hide = mat('g', (.0135, .046, .028), .5, img='brown_leather', scale=.42, bump=1.7); hide.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .42
    gilt = mat('gi', (.80, .53, .20), .34, 1, bump=.25, noise=30)
    a, b = P(x0, y1), P(x1, y0)
    bpy.ops.mesh.primitive_plane_add(size=60); bpy.context.object.data.materials.append(hide)
    H = .16
    for m, (l, r, bo, to) in ((turned(wood), (-15, 15, b[1], b[1] + 6)), (turned(wood), (-15, 15, a[1] - 6, a[1])), (wood, (a[0] - 14, a[0], a[1], b[1])), (wood, (b[0], b[0] + 14, a[1], b[1]))):
        box((r - l, to - bo, H), ((l + r) / 2, (bo + to) / 2, H / 2), m, .05, 6)
    for d, w in ((inset, .032), (inset + .1, .012))[:lines]:
        l, r, bo, to = a[0] + d, b[0] - d, a[1] + d, b[1] - d
        for size, at in (((r - l, w, .008), ((l + r) / 2, bo, .002)), ((r - l, w, .008), ((l + r) / 2, to, .002)), ((w, to - bo, .008), (l, (bo + to) / 2, .002)), ((w, to - bo, .008), (r, (bo + to) / 2, .002))): box(size, at, gilt, .003, 2)

def envelope(at, turn):
    k = mat('k', (.19, .092, .036), .82, bump=.45, noise=7); W, H = 3.1, 2.1; before = set(bpy.data.objects)
    poly([(-W, -H), (W, -H), (W, H), (-W, H)], .01, .025, k)
    poly([(-W, -H), (-W, H), (-.25, .1), (-.25, -.1)], .038, .012, k); poly([(W, H), (W, -H), (.25, -.1), (.25, .1)], .038, .012, k)
    poly([(-W, -H), (-.3, .25), (.3, .25), (W, -H)], .054, .014, k); poly([(-W, H), (W, H), (.45, -.42), (.3, -.5), (-.3, -.5), (-.45, -.42)], .078, .018, k, .012)
    for o in set(bpy.data.objects) - before: o.location = (*at, 0); o.rotation_euler = (0, 0, R(turn))

def pad(at, turn):
    """an open tin, long side up the desk, big enough for the stamp"""
    tin = mat('t', (.03, .032, .035), .3, .4, coat=.6); rim = mat('e', (.72, .5, .2), .3, 1); ink = mat('i', (.20, .006, .018), .5, bump=1.0, noise=60)
    e = bpy.data.objects.new('pad', None); bpy.context.scene.collection.objects.link(e)
    for o in (box((1.5, 3.12, .24), (0, 0, .12), tin, .09, 8), box((1.34, 2.96, .1), (0, 0, .22), rim, .03), box((1.28, 2.9, .1), (0, 0, .235), ink, .05)): o.parent = e
    e.location = (*at, 0); e.rotation_euler = (0, 0, R(turn))

def stamp():
    """the block is the size of the printed mark, 4.00 by 1.24"""
    wood = mat('w', (.2, .07, .025), .42, coat=.18, img='american_walnut_veneer', scale=.42, bump=.3, tint=(1.0, .5, .27))
    black = mat('bl', (.015, .013, .012), .24, coat=.8); brass = mat('br', (.83, .57, .22), .22, 1); rub = mat('rub', (.30, .012, .026), .5)
    k = 1.42
    parts = [box((4.16, 1.4, .5), (0, 0, .45), wood, .08, 7), box((4.0, 1.24, .22), (0, 0, .11), rub, .025)]
    h = lathe(smooth([(.0, 0), (.36, 0), (.37, .08), (.24, .18), (.17, .38), (.2, .63), (.33, .98), (.39, 1.28), (.33, 1.54), (.16, 1.66), (.0, 1.68)]), black)
    d = lathe([(.385, .005), (.40, .03), (.40, .08), (.385, .10), (.3, .10)], brass)
    for o in (h, d): o.scale = (k,) * 3; o.location = (0, 0, .69); parts.append(o)
    e = bpy.data.objects.new('stamp', None); bpy.context.scene.collection.objects.link(e)
    for o in parts: o.parent = e
    return e

def pool(at, power, angle):
    """the lamp's pool on the bare desk. It gives no mirror glare; a weak second light, seen only in gloss, puts the glint on the gilt and the rail."""
    o = spot((*at, 8), (at[0] + .5, at[1] - .5, 0), power, angle); o.visible_glossy = False; o.data.color = (1, .70, .40); dim(.1)
    g = spot((at[0] - 3.5, at[1] + 6.5, 6), (*at, 0), 1500, 150, 2.2); g.visible_diffuse = False

TILT = 24
def look_at(w, h, px, cx, cy, power=1900):
    """tilted camera with the ground point (0, 0) landing at page unit (cx, cy) of the picture"""
    s = reset(w, h, px, samples=samples, tilt=TILT); up = Vector((0, math.cos(R(TILT)), math.sin(R(TILT))))
    s.camera.location += Vector((w / 2 - cx / 100, 0, 0)) + up * (cy / 100 - h / 2); s.render.use_persistent_data = True
    dim(.2); spot((-2.5, 2.6, 9), (0, 0, 0), power, 70, 1.15); catcher(); return s

for job in {'desk', 'desk-wood', 'desk-quick'} & set(jobs):
    reset(22.4, 13, 160 if job != 'desk-quick' and 'quick' not in jobs else 72, clear=False, samples=samples); dim(.07)
    P = lambda x, y: ((x - 720) / 100, (650 - y) / 100)
    if job == 'desk-wood':
        bpy.ops.mesh.primitive_plane_add(size=60); bpy.context.object.data.materials.append(turned(mat('w', (.1, .05, .02), .42, coat=.2, img='dark_wood', scale=.11, bump=.8, tint=(.36, .235, .15))))
    else: surface(P, 22, 66, 1418, 1252, .1)
    pool(P(600, 455), 5200, 118); render(job)
if 'phone' in jobs:
    reset(5, 10, 200, clear=False, samples=samples); dim(.07)
    P = lambda x, y: ((x - 250) / 100, (500 - y) / 100)
    surface(P, 52, 52, 448, 1100, .06, 1); pool(P(225, 480), 4600, 112); render('desk-phone')
if 'stamp' in jobs:
    s = look_at(5.6, 6.4, 150, 280, 360); e = stamp(); lamp_ = next(o.data for o in s.objects if o.type == 'LIGHT')
    def pose(f, z, x=0, y=0, rx=0, ry=0, rz=8):
        k = 1 + .03 * z; e.location = (x, y, z); e.rotation_euler = (R(rx), R(ry), R(rz)); e.scale = (k, k, k)
        lamp_.shadow_soft_size = .8 + .85 * z; lamp_.keyframe_insert('shadow_soft_size', frame=f)  # the shadow tightens as the stamp comes down
        for c in ('location', 'rotation_euler', 'scale'): e.keyframe_insert(c, frame=f)
    for f in range(36):
        if f <= 6: t = f / 6; pose(f, 2.55 + .3 * math.sin(t * math.pi / 2), .22, .12, 4 * t, 3 + t, 6)
        elif f < 18: t = (f - 6) / 12; q = 1 - t ** 2.4; pose(f, 2.85 * q, .22 * q, .12 * q, 4 * q, 4 * q, 8 - 2 * q)
        elif f <= 24: t = (f - 18) / 6; pose(f, 0, 0, 0, 0, .55 * math.sin(t * math.pi * 2) * (1 - t))
        else: t = (f - 24) / 11; q = t * t * (3 - 2 * t); pose(f, 2.9 * q, .26 * q, .1 * q, -5 * math.sin(t * math.pi) * .7, 3 * q, 8 - 1.5 * q)
    s.render.use_motion_blur = True; s.render.motion_blur_shutter = .5
    only = [int(j[1:]) for j in jobs if j[0] == '#']
    for f in only or range(36): s.frame_set(f); render(f'stamp/{f:02d}')
if 'rest' in jobs:
    look_at(3.0, 4.6, 200, 130, 280, 1150); e = stamp(); e.location = (0, 0, .28); e.rotation_euler = (0, 0, R(94)); e.scale = (.68,) * 3; pad((0, 0), -3); render('stamp-rest')
    tin = [o for o in bpy.data.objects if o.parent and o.parent.name == 'pad']
    for o in e.children: o.hide_render = True
    render('pad')
    for o in tin: o.hide_render = True
    for o in e.children: o.hide_render = False
    next(o.data for o in bpy.data.objects if o.type == 'LIGHT').shadow_soft_size = 2; dim(.4); render('stamp-fly')
if 'envelope' in jobs:
    reset(7.2, 5.6, 160, samples=samples); dim(.12); catcher(); spot((-3.4, 6.9, 8), (-.3, 2.5, 0), 3600, 90); envelope((0, 0), 5); render('envelope')
