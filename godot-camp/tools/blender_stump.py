#!/usr/bin/env python3
"""Build the editable/exportable giant stump mesh in Blender 4.3.2."""

import sys

sys.dont_write_bytecode = True

import json
import math
from pathlib import Path

import bpy
from mathutils import Vector


_PROJECT_DIR = Path(__file__).resolve().parents[1]
_GODOT_DIR = _PROJECT_DIR / ".godot"
_TOOLS_DIR = Path(__file__).resolve().parent
_GUIDE_PATH = _GODOT_DIR / "stump-guides.json"
_BLEND_PATH = _GODOT_DIR / "giant.blend"
_GLB_PATH = _GODOT_DIR / "giant.glb"

if str(_TOOLS_DIR) not in sys.path:
    sys.path.insert(0, str(_TOOLS_DIR))

from stump_form import bole
from stump_limbs import limbs


_GRID_SIZE = 161
_GRID_MIN = -40.0
_GRID_STEP = 0.5
_GRID_MAX = _GRID_MIN + (_GRID_SIZE - 1) * _GRID_STEP
_SHARP_ANGLE = 0.78


def _finite_float(value, label):
    try:
        result = float(value)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"{label} must be a finite number") from exc
    if not math.isfinite(result):
        raise ValueError(f"{label} must be a finite number")
    return result


def _clamp01(value):
    if value < 0.0:
        return 0.0
    if value > 1.0:
        return 1.0
    return value


def _smoothstep(value, edge0, edge1):
    if edge0 == edge1:
        return 0.0 if value < edge0 else 1.0
    t = _clamp01((value - edge0) / (edge1 - edge0))
    return t * t * (3.0 - 2.0 * t)


def _load_guide():
    with _GUIDE_PATH.open("r", encoding="utf-8") as handle:
        guide = json.load(handle)

    if not isinstance(guide, dict):
        raise ValueError("stump-guides.json must contain an object")

    heights = guide.get("heights")
    if not isinstance(heights, list) or len(heights) != _GRID_SIZE:
        raise ValueError("guide['heights'] must have 161 rows")

    grid = []
    for z, row in enumerate(heights):
        if not isinstance(row, list) or len(row) != _GRID_SIZE:
            raise ValueError(f"guide['heights'][{z}] must have 161 columns")
        grid_row = []
        for x, value in enumerate(row):
            grid_row.append(_finite_float(value, f"heights[{z}][{x}]"))
        grid.append(grid_row)

    return guide, grid


def _make_ground(grid):
    max_index = _GRID_SIZE - 1

    def ground(x, z):
        gx = _finite_float(x, "x")
        gz = _finite_float(z, "z")

        fx = (gx - _GRID_MIN) / _GRID_STEP
        fz = (gz - _GRID_MIN) / _GRID_STEP
        fx = min(max(fx, 0.0), float(max_index))
        fz = min(max(fz, 0.0), float(max_index))

        x0 = int(math.floor(fx))
        z0 = int(math.floor(fz))
        x1 = min(x0 + 1, max_index)
        z1 = min(z0 + 1, max_index)
        tx = fx - x0
        tz = fz - z0

        h00 = grid[z0][x0]
        h10 = grid[z0][x1]
        h01 = grid[z1][x0]
        h11 = grid[z1][x1]

        low = h00 + (h10 - h00) * tx
        high = h01 + (h11 - h01) * tx
        return low + (high - low) * tz

    return ground


class _RingHandle:
    __slots__ = ("indices", "points", "u_span", "v_values", "n")

    def __init__(self, indices, points, u_span, v_values, n):
        self.indices = indices
        self.points = points
        self.u_span = u_span
        self.v_values = v_values
        self.n = n


class _MeshBuilder:
    def __init__(self, ground):
        self._ground = ground
        self.vertices = []
        self.colors = []
        self.faces = []
        self.face_uvs = []
        self.growth = {}

    @staticmethod
    def _read_point(value, label):
        try:
            coords = tuple(value)
        except TypeError as exc:
            raise ValueError(f"{label} must be an xyz triple") from exc
        if len(coords) != 3:
            raise ValueError(f"{label} must be an xyz triple")
        return tuple(
            _finite_float(coord, f"{label}[{index}]")
            for index, coord in enumerate(coords)
        )

    def _append_vertex(self, point, tone):
        x, y, z = point
        red = _clamp01(_finite_float(tone, "tone"))
        green = _clamp01((y - self._ground(x, z)) / 8.0)

        index = len(self.vertices)
        self.vertices.append((x, -z, y))
        self.colors.append((red, green, 0.5, 1.0))
        return index

    def ring(self, points, u_span, v, tones, previous=None, reverse=False,
             growth=None):
        try:
            point_seq = list(points)
        except TypeError as exc:
            raise ValueError("points must be an iterable of xyz triples") from exc

        n = len(point_seq)
        if n < 3:
            raise ValueError("a ring requires at least 3 points")

        local_points = tuple(
            self._read_point(point, f"points[{index}]")
            for index, point in enumerate(point_seq)
        )

        u_span = _finite_float(u_span, "u_span")
        if u_span <= 0.0:
            raise ValueError("u_span must be positive")

        if hasattr(v, "__iter__") and not isinstance(v, (str, bytes)):
            try:
                raw_v = list(v)
            except TypeError as exc:
                raise ValueError("v must be a float or a sequence of n floats") from exc
            if len(raw_v) != n:
                raise ValueError("v must contain one value per ring point")
        else:
            raw_v = [v] * n

        v_values = tuple(
            _finite_float(value, f"v[{index}]")
            for index, value in enumerate(raw_v)
        )

        if isinstance(tones, (str, bytes)):
            raise TypeError("tones must be a sequence of n floats")
        try:
            raw_tones = list(tones)
        except TypeError as exc:
            raise TypeError("tones must be a sequence of n floats") from exc
        if len(raw_tones) != n:
            raise ValueError("tones must contain one value per ring point")

        tone_values = tuple(
            _finite_float(value, f"tones[{index}]")
            for index, value in enumerate(raw_tones)
        )

        growth_hints = {}
        if growth is not None:
            if isinstance(growth, (str, bytes)):
                raise TypeError("growth must be a sequence of xyz triples or None")
            try:
                raw_growth = list(growth)
            except TypeError as exc:
                raise TypeError("growth must be a sequence of xyz triples or None") from exc
            if len(raw_growth) != n:
                raise ValueError("growth must contain one value per ring point")
            for index, hint in enumerate(raw_growth):
                if hint is None:
                    continue
                coords = self._read_point(hint, f"growth[{index}]")
                if any(abs(coord) > 1e-12 for coord in coords):
                    growth_hints[index] = (coords[0], -coords[2], coords[1])

        if previous is not None:
            if not isinstance(previous, _RingHandle):
                raise TypeError("previous must be a ring handle or None")
            if previous.n != n:
                raise ValueError("previous and current rings must have the same point count")

        indices = tuple(
            self._append_vertex(local_points[index], tone_values[index])
            for index in range(n)
        )
        for index, hint in growth_hints.items():
            self.growth[indices[index]] = hint
        handle = _RingHandle(indices, local_points, u_span, v_values, n)

        if previous is not None:
            prev = previous
            for i in range(n):
                i1 = (i + 1) % n

                face = [
                    prev.indices[i],
                    prev.indices[i1],
                    handle.indices[i1],
                    handle.indices[i],
                ]
                uv = [
                    (i / n * prev.u_span, prev.v_values[i]),
                    ((i + 1) / n * prev.u_span, prev.v_values[i1]),
                    ((i + 1) / n * handle.u_span, handle.v_values[i1]),
                    (i / n * handle.u_span, handle.v_values[i]),
                ]

                if reverse:
                    face.reverse()
                    uv.reverse()

                self.faces.append(tuple(face))
                self.face_uvs.append(tuple(uv))

        return handle

    def cap(self, handle, center_xyz, tone, reverse=False):
        if not isinstance(handle, _RingHandle):
            raise TypeError("handle must be a ring handle")

        center = self._read_point(center_xyz, "center_xyz")
        _finite_float(tone, "tone")

        uv_for = self._cap_uv_mapper(handle)
        rim_uvs = [uv_for(point) for point in handle.points]
        center_uv = uv_for(center)
        center_index = self._append_vertex(center, tone)

        n = handle.n
        for i in range(n):
            i1 = (i + 1) % n
            face = [handle.indices[i], handle.indices[i1], center_index]
            uv = [rim_uvs[i], rim_uvs[i1], center_uv]

            if reverse:
                face.reverse()
                uv.reverse()

            self.faces.append(tuple(face))
            self.face_uvs.append(tuple(uv))

    @staticmethod
    def _cap_uv_mapper(handle):
        points = handle.points
        n = handle.n

        mx = sum(point[0] for point in points) / n
        my = sum(point[1] for point in points) / n
        mz = sum(point[2] for point in points) / n

        nx = 0.0
        ny = 0.0
        nz = 0.0
        for i in range(n):
            px, py, pz = points[i]
            qx, qy, qz = points[(i + 1) % n]
            nx += (py - qy) * (pz + qz)
            ny += (pz - qz) * (px + qx)
            nz += (px - qx) * (py + qy)

        normal_len = math.sqrt(nx * nx + ny * ny + nz * nz)
        if normal_len > 1e-12:
            nx /= normal_len
            ny /= normal_len
            nz /= normal_len
        else:
            nx, ny, nz = 0.0, 1.0, 0.0

        tx = 0.0
        ty = 0.0
        tz = 0.0
        tangent_found = False
        for px, py, pz in points:
            rx = px - mx
            ry = py - my
            rz = pz - mz
            distance = rx * nx + ry * ny + rz * nz
            rx -= distance * nx
            ry -= distance * ny
            rz -= distance * nz
            tangent_len = math.sqrt(rx * rx + ry * ry + rz * rz)
            if tangent_len > 1e-12:
                tx = rx / tangent_len
                ty = ry / tangent_len
                tz = rz / tangent_len
                tangent_found = True
                break

        if not tangent_found:
            if abs(nx) < 0.9:
                hx, hy, hz = 1.0, 0.0, 0.0
            else:
                hx, hy, hz = 0.0, 1.0, 0.0
            tx = hy * nz - hz * ny
            ty = hz * nx - hx * nz
            tz = hx * ny - hy * nx
            tangent_len = math.sqrt(tx * tx + ty * ty + tz * tz)
            if tangent_len > 1e-12:
                tx /= tangent_len
                ty /= tangent_len
                tz /= tangent_len
            else:
                tx, ty, tz = 1.0, 0.0, 0.0

        bx = ny * tz - nz * ty
        by = nz * tx - nx * tz
        bz = nx * ty - ny * tx
        binormal_len = math.sqrt(bx * bx + by * by + bz * bz)
        if binormal_len > 1e-12:
            bx /= binormal_len
            by /= binormal_len
            bz /= binormal_len
        else:
            bx, by, bz = 0.0, 0.0, 1.0

        def project(point):
            rx = point[0] - mx
            ry = point[1] - my
            rz = point[2] - mz
            return (
                rx * tx + ry * ty + rz * tz,
                rx * bx + ry * by + rz * bz,
            )

        return project


def _validate_geometry(builder):
    vertex_count = len(builder.vertices)
    if vertex_count == 0:
        raise ValueError("generated mesh has no vertices")
    if not builder.faces:
        raise ValueError("generated mesh has no faces")
    if len(builder.colors) != vertex_count:
        raise ValueError("vertex color count does not match vertex count")
    if len(builder.face_uvs) != len(builder.faces):
        raise ValueError("face UV count does not match face count")

    for index, vertex in enumerate(builder.vertices):
        if len(vertex) != 3 or not all(math.isfinite(value) for value in vertex):
            raise ValueError(f"vertex {index} is invalid")

    for index, color in enumerate(builder.colors):
        if len(color) != 4 or not all(math.isfinite(value) for value in color):
            raise ValueError(f"color {index} is invalid")
        if any(value < 0.0 or value > 1.0 for value in color):
            raise ValueError(f"color {index} is out of range")

    for face_index, (face, uvs) in enumerate(zip(builder.faces, builder.face_uvs)):
        if len(face) not in (3, 4):
            raise ValueError(f"face {face_index} has an invalid vertex count")
        if len(set(face)) != len(face):
            raise ValueError(f"face {face_index} repeats a vertex")
        if len(uvs) != len(face):
            raise ValueError(f"face {face_index} UV count does not match vertex count")
        for vertex_index in face:
            if vertex_index < 0 or vertex_index >= vertex_count:
                raise ValueError(f"face {face_index} references an invalid vertex")
        for uv in uvs:
            if len(uv) != 2 or not all(math.isfinite(value) for value in uv):
                raise ValueError(f"face {face_index} has an invalid UV")


def _idprop_value(value):
    if isinstance(value, bool):
        return value
    if isinstance(value, int):
        return value
    if isinstance(value, float):
        if not math.isfinite(value):
            raise ValueError("non-finite custom property value")
        return value
    if isinstance(value, str):
        return value
    if isinstance(value, dict):
        return {str(key): _idprop_value(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_idprop_value(item) for item in value]
    raise TypeError(f"unsupported custom property value: {type(value)!r}")


def _set_custom_property(obj, name, value):
    try:
        obj[name] = _idprop_value(value)
    except Exception:
        obj[name] = json.dumps(value, sort_keys=True, ensure_ascii=False)


def _attach_metadata(obj, guide, builder):
    if "origin" in guide and guide["origin"] is not None:
        origin = guide["origin"]
    elif "hero_origin" in guide and guide["hero_origin"] is not None:
        origin = guide["hero_origin"]
    else:
        origin = [0.0, 0.0, 0.0]
    _set_custom_property(obj, "origin", origin)

    if "params" in guide and guide["params"] is not None:
        params = guide["params"]
    else:
        params = {
            key: value
            for key, value in guide.items()
            if key not in ("heights", "origin", "hero_origin")
        }
        if not params:
            params = {
                "generator": Path(__file__).name,
                "grid": {
                    "min": _GRID_MIN,
                    "max": _GRID_MAX,
                    "step": _GRID_STEP,
                    "size": _GRID_SIZE,
                },
                "sharp_angle": _SHARP_ANGLE,
                "vertices": len(builder.vertices),
                "faces": len(builder.faces),
            }
    _set_custom_property(obj, "params", params)


def _apply_growth_normals(mesh, builder):
    if not builder.growth:
        return

    corner_normals = mesh.corner_normals
    custom_normals = [(0.0, 0.0, 0.0)] * len(mesh.loops)

    for loop_index, loop in enumerate(mesh.loops):
        hint = builder.growth.get(loop.vertex_index)
        if hint is None:
            continue

        growth = Vector(hint)
        growth_len = growth.length
        if growth_len <= 1e-12:
            continue
        growth /= growth_len

        geometric = Vector(corner_normals[loop_index].vector)
        geometric_len = geometric.length
        if geometric_len <= 1e-12:
            continue
        geometric /= geometric_len

        tone = builder.colors[loop.vertex_index][0]
        cut_fade = 1.0 - _smoothstep(tone, 0.66, 0.78)
        if cut_fade <= 0.0:
            continue

        alignment = growth.dot(geometric)
        if alignment <= 0.0:
            continue
        compatible = _smoothstep(alignment, 0.0, 0.25)

        ridge = _smoothstep(1.0 - alignment, 0.019, 0.18)
        weight = (0.36 + 0.28 * ridge) * cut_fade * compatible
        if weight <= 0.0:
            continue

        blended = geometric.lerp(growth, weight)
        blended_len = blended.length
        if blended_len <= 1e-12:
            continue
        blended /= blended_len
        custom_normals[loop_index] = (blended.x, blended.y, blended.z)

    mesh.normals_split_custom_set(custom_normals)
    mesh.update()


def _create_mesh_object(builder, guide):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    mesh = bpy.data.meshes.new("GiantStumpMesh")
    mesh.from_pydata(builder.vertices, [], builder.faces)
    mesh.update(calc_edges=True)

    if mesh.validate(verbose=True, clean_customdata=False):
        raise RuntimeError("Blender mesh validation modified generated geometry")

    uv_layer = mesh.uv_layers.new(name="UVMap")
    uv_flat = []
    for uvs in builder.face_uvs:
        for u, v in uvs:
            uv_flat.append(float(u))
            uv_flat.append(float(v))
    uv_layer.data.foreach_set("uv", uv_flat)

    color_attr = mesh.color_attributes.new(
        name="COLOR_0",
        type="FLOAT_COLOR",
        domain="POINT",
    )
    color_flat = []
    for red, green, blue, alpha in builder.colors:
        color_flat.extend((float(red), float(green), float(blue), float(alpha)))
    color_attr.data.foreach_set("color", color_flat)

    mesh.update()

    try:
        mesh.color_attributes.active_color = color_attr
    except Exception:
        pass
    try:
        mesh.color_attributes.active_color_index = 0
    except Exception:
        pass
    try:
        mesh.color_attributes.render_color_index = 0
    except Exception:
        pass

    for polygon in mesh.polygons:
        polygon.use_smooth = True
    mesh.update()
    mesh.set_sharp_from_angle(angle=_SHARP_ANGLE)
    mesh.update()
    _apply_growth_normals(mesh, builder)

    obj = bpy.data.objects.new("GiantStump", mesh)
    scene.collection.objects.link(obj)
    obj.location = (0.0, 0.0, 0.0)
    obj.rotation_mode = "XYZ"
    obj.rotation_euler = (0.0, 0.0, 0.0)
    obj.scale = (1.0, 1.0, 1.0)

    _attach_metadata(obj, guide, builder)
    return obj


def _configure_viewports():
    screen = getattr(bpy.context, "screen", None)
    if screen is None:
        return

    for area in screen.areas:
        if area.type != "VIEW_3D":
            continue
        space = area.spaces.active
        space.region_3d.view_distance = 55.0
        space.region_3d.view_location = (0.0, 0.0, 10.0)
        space.region_3d.view_rotation = Vector((0.21, 1.0, -0.16)).to_track_quat("-Z", "Y")
        space.shading.color_type = "SINGLE"
        space.shading.single_color = (0.56, 0.63, 0.74)
        space.overlay.show_overlays = False


def _save_and_export(obj):
    _GODOT_DIR.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene

    for other in scene.objects:
        other.select_set(False)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.context.view_layer.update()

    try:
        bpy.context.preferences.filepaths.save_version = 0
    except Exception:
        pass

    _configure_viewports()
    bpy.ops.wm.save_as_mainfile(
        filepath=str(_BLEND_PATH),
        check_existing=False,
    )
    bpy.ops.export_scene.gltf(
        filepath=str(_GLB_PATH),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_normals=True,
        export_texcoords=True,
        export_vertex_color="ACTIVE",
        export_active_vertex_color_when_no_material=True,
        export_materials="NONE",
        export_cameras=False,
        export_lights=False,
        export_animations=False,
    )


def main():
    guide, grid = _load_guide()
    ground = _make_ground(grid)
    builder = _MeshBuilder(ground)

    bole(guide, ground, builder.ring, builder.cap)
    limbs(guide, ground, builder.ring, builder.cap)

    _validate_geometry(builder)
    obj = _create_mesh_object(builder, guide)
    _save_and_export(obj)


if __name__ == "__main__":
    main()
