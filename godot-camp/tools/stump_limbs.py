"""Procedural broken limbs and buttress roots for the riven stump.

The function in this module is independent of Blender's ``bpy`` module.  A
Blender-side builder supplies ``ground``, ``ring`` and ``cap`` callbacks:

* ``ground(x, z)`` returns the local Y-up height of the soil.
* ``ring(points, u_span, v, tones, previous=None, reverse=False)`` creates one
  longitudinal row and returns its handle.
* ``cap(handle, center_xyz, tone, reverse=False)`` closes the first or last row.

All design paths, profile coordinates, widths and heights are already in local
Y-up metres/units.  No coordinate-system conversion is performed here.
"""

from __future__ import annotations

import math
import random

from mathutils import Vector

_TWO_PI = math.pi * 2.0
_DARK_CLEFT = 0.22
_TYPICAL_BARK = 0.53
_DRY_RIDGE = 0.66
_CUT_WOOD = 0.83

_MIN_TRIANGLES = 60000
_MAX_TRIANGLES = 140000

_MASK64 = (1 << 64) - 1


def _clamp(value, lo=0.0, hi=1.0):
    if value < lo:
        return lo
    if value > hi:
        return hi
    return value


def _smoothstep(value, lo, hi):
    if hi <= lo:
        return 1.0 if value >= hi else 0.0
    t = _clamp((value - lo) / (hi - lo))
    return t * t * (3.0 - 2.0 * t)


def _lerp(a, b, t):
    return a + (b - a) * t


def _fold_seed(value):
    if isinstance(value, str):
        state = 1469598103934665603
        for byte in value.encode("utf-8"):
            state ^= byte
            state = (state * 1099511628211) & _MASK64
        return state
    try:
        return int(value) & _MASK64
    except (TypeError, ValueError, OverflowError):
        return 0x6A09E667F3BCC909


def _path_seed(base_seed, index, stations):
    """Stable per-path seed; unlike hash() this does not vary by process."""
    state = _fold_seed(base_seed)
    state ^= (index + 1) * 0x9E3779B97F4A7C15
    state &= _MASK64
    for station in stations:
        for component in station:
            iv = int(round(float(component) * 1000.0)) & _MASK64
            state ^= (
                iv + 0x9E3779B97F4A7C15 + ((state << 6) & _MASK64) + (state >> 2)
            ) & _MASK64
            state = (state * 0xBF58476D1CE4E5B9) & _MASK64
    return state or 1


def _catmull_value(p0, p1, p2, p3, u):
    u2 = u * u
    u3 = u2 * u
    return 0.5 * (
        2.0 * p1
        + (-p0 + p2) * u
        + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * u2
        + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * u3
    )


def _eval_path(stations, t):
    """Catmull-Rom evaluation of [x, y, z, w, h] at t in [0, 1]."""
    count = len(stations)
    if count == 1:
        return list(stations[0])

    u = _clamp(t, 0.0, 1.0) * (count - 1)
    seg = int(math.floor(u))
    if seg >= count - 1:
        seg = count - 2
        f = 1.0
    else:
        f = u - seg

    p1 = stations[seg]
    p2 = stations[seg + 1]
    if seg > 0:
        p0 = stations[seg - 1]
    else:
        p0 = tuple(2.0 * p1[k] - p2[k] for k in range(5))
    if seg + 2 < count:
        p3 = stations[seg + 2]
    else:
        p3 = tuple(2.0 * p2[k] - p1[k] for k in range(5))

    out = [_catmull_value(p0[k], p1[k], p2[k], p3[k], f) for k in range(5)]
    out[3] = max(out[3], 1e-4)
    out[4] = max(out[4], 1e-4)
    return out


def _prepare_path(raw_path):
    stations = []
    for station in raw_path:
        vals = [float(station[k]) for k in range(5)]
        vals[3] = max(vals[3], 1e-4)
        vals[4] = max(vals[4], 1e-4)
        stations.append(tuple(vals))
    return stations


def _path_tangent(stations, t, span=0.018):
    lo = _clamp(t - span)
    hi = _clamp(t + span)
    if hi - lo < 1e-8:
        lo = 0.0
        hi = 1.0
    a = _eval_path(stations, lo)
    b = _eval_path(stations, hi)
    direction = Vector((b[0] - a[0], b[1] - a[1], b[2] - a[2]))
    if direction.length_squared < 1e-12 and len(stations) > 1:
        first = stations[0]
        last = stations[-1]
        direction = Vector(
            (last[0] - first[0], last[1] - first[1], last[2] - first[2])
        )
    if direction.length_squared < 1e-12:
        direction = Vector((0.0, 1.0, 0.0))
    return direction.normalized()


def _profile_frame(direction, root, across):
    """Build (up, lateral) using the source's profile/tangent convention."""
    right = None
    if root:
        hx = direction.z
        hz = -direction.x
        if hx * hx + hz * hz > 1e-10:
            right = Vector((hx, 0.0, hz)).normalized()

    if right is None:
        projected = across - direction * across.dot(direction)
        if projected.length_squared < 1e-8:
            alt = Vector((0.0, 0.0, 1.0))
            projected = alt - direction * alt.dot(direction)
            if projected.length_squared < 1e-8:
                alt = Vector((1.0, 0.0, 0.0))
                projected = alt - direction * alt.dot(direction)
        if projected.length_squared < 1e-12:
            projected = Vector((1.0, 0.0, 0.0))
        right = projected.normalized()

    up = direction.cross(right)
    if up.length_squared < 1e-12:
        alt = Vector((0.0, 0.0, 1.0))
        up = direction.cross(alt)
        if up.length_squared < 1e-12:
            alt = Vector((1.0, 0.0, 0.0))
            up = direction.cross(alt)
    up.normalize()
    lateral = up.cross(direction)
    if lateral.length_squared < 1e-12:
        lateral = right.copy()
    lateral.normalize()
    return up, lateral


def _unit_polygon():
    return [
        (
            math.cos(_TWO_PI * k / 16.0),
            math.sin(_TWO_PI * k / 16.0),
        )
        for k in range(16)
    ]


def _signed_area(points):
    area = 0.0
    count = len(points)
    for k in range(count):
        x0, y0 = points[k]
        x1, y1 = points[(k + 1) % count]
        area += x0 * y1 - x1 * y0
    return 0.5 * area


def _resample_polygon(points, n):
    """Uniform arclength samples of a closed CCW polygon, without seam repeat."""
    segments = []
    total = 0.0
    count = len(points)
    for k in range(count):
        ax, ay = points[k]
        bx, by = points[(k + 1) % count]
        length = math.hypot(bx - ax, by - ay)
        if length > 1e-10:
            segments.append((total, total + length, ax, ay, bx, by, length))
            total += length

    if total <= 1e-10 or not segments:
        return _resample_polygon(_unit_polygon(), n)

    samples = []
    seg = 0
    for i in range(n):
        target = total * (i / float(n))
        while seg < len(segments) - 1 and target >= segments[seg][1] - 1e-12:
            seg += 1
        s0, _s1, ax, ay, bx, by, length = segments[seg]
        f = _clamp((target - s0) / length) if length > 1e-12 else 0.0
        px = ax + (bx - ax) * f
        py = ay + (by - ay) * f
        radius = math.hypot(px, py)
        if radius > 1e-8:
            angle = math.atan2(py, px)
        else:
            angle = _TWO_PI * i / float(n)
        samples.append((px, py, angle, i / float(n), radius))
    return samples


def _prepare_profile(raw_shape, n):
    points = []
    for raw in raw_shape or ():
        if len(raw) < 2:
            continue
        px = float(raw[0])
        py = float(raw[1])
        if not points:
            points.append((px, py))
        else:
            qx, qy = points[-1]
            if math.hypot(px - qx, py - qy) > 1e-9:
                points.append((px, py))

    # The guide repeats the first point at the end; work with unique vertices.
    if len(points) > 1:
        qx, qy = points[0]
        px, py = points[-1]
        if math.hypot(px - qx, py - qy) <= 1e-9:
            points.pop()

    if len(points) < 3:
        points = _unit_polygon()
    else:
        area = _signed_area(points)
        if abs(area) < 1e-10:
            points = _unit_polygon()
        elif area < 0.0:
            # Keep the seam start but make the profile CCW in (lateral, up).
            points = [points[0]] + points[:0:-1]

    samples = _resample_polygon(points, n)
    py_min = min(sample[1] for sample in samples)
    py_max = max(sample[1] for sample in samples)
    if abs(py_max - py_min) < 1e-6:
        py_min = -0.5
        py_max = 0.5
    return samples, py_min, py_max


def _wrap01(value):
    return value - math.floor(value)


def _prepare_slips(raw_slips):
    return [
        (u, min(0.09, 0.18 * width), min(1.2, rise * 3), min(a, b), max(a, b))
        for u, a, b, rise, width, tone in (raw_slips or [])
    ]


def _slip_cleft(slips, index, count, t):
    if not slips:
        return 0.0
    fraction = index / float(count)
    total = 0.0
    for center, width, depth, t0, t1 in slips:
        if t <= t0 or t >= t1:
            continue
        distance = abs(fraction - center)
        if distance > 0.5:
            distance = 1.0 - distance
        if distance >= width:
            continue
        span = t1 - t0
        edge = min(0.08, span * 0.3)
        if edge > 1e-6:
            env = _smoothstep(t, t0, t0 + edge) * (
                1.0 - _smoothstep(t, t1 - edge, t1)
            )
        else:
            env = 1.0
        if env <= 0.0:
            continue
        q = 1.0 - distance / width
        total += depth * env * q * q
    return total


def _polygon_perimeter(points):
    if len(points) < 2:
        return 0.0
    total = 0.0
    px, py, pz = points[-1]
    for x, y, z in points:
        dx = x - px
        dy = y - py
        dz = z - pz
        total += math.sqrt(dx * dx + dy * dy + dz * dz)
        px, py, pz = x, y, z
    return total


def _centre_of_points(points):
    if not points:
        return Vector((0.0, 0.0, 0.0))
    inv = 1.0 / float(len(points))
    sx = 0.0
    sy = 0.0
    sz = 0.0
    for x, y, z in points:
        sx += x
        sy += y
        sz += z
    return Vector((sx * inv, sy * inv, sz * inv))


def _planned_counts(items):
    """Use the guide's rows normally, adjusting only when the budget is missed.

    A closed path with caps contributes 2 * n * (steps + 1) triangles.  The
    adjustment changes longitudinal steps (and only reduces n as a last resort)
    so every row within one path keeps one angular count.
    """
    angular = []
    steps = []
    for item in items:
        angular.append(max(3, int(item.get("n", 48))))
        steps.append(max(1, int(item.get("steps", 24))))

    def triangle_count():
        return sum(2 * n * (s + 1) for n, s in zip(angular, steps))

    total = triangle_count()
    if not angular or _MIN_TRIANGLES <= total <= _MAX_TRIANGLES:
        return angular, steps

    if total < _MIN_TRIANGLES:
        target = 65000 if total >= 45000 else 95000
        scale = target / float(max(total, 1))
        for k in range(len(steps)):
            steps[k] = max(1, int(round((steps[k] + 1) * scale)) - 1)
        total = triangle_count()

        guard = 0
        while total < _MIN_TRIANGLES and guard < 200000:
            # Adding a row to a high-count ring needs the fewest iterations.
            k = max(range(len(angular)), key=lambda idx: angular[idx])
            steps[k] += 1
            total += 2 * angular[k]
            guard += 1
        while total > _MAX_TRIANGLES:
            candidates = [k for k, s in enumerate(steps) if s > 1]
            if not candidates:
                break
            k = max(candidates, key=lambda idx: angular[idx])
            steps[k] -= 1
            total -= 2 * angular[k]
        return angular, steps

    # Above the allowed triangle range.
    target = 130000
    scale = target / float(total)
    for k in range(len(steps)):
        steps[k] = max(1, int(round((steps[k] + 1) * scale)) - 1)
    total = triangle_count()

    guard = 0
    while total > _MAX_TRIANGLES and guard < 400000:
        candidates = [k for k, s in enumerate(steps) if s > 1]
        if candidates:
            k = max(candidates, key=lambda idx: angular[idx])
            steps[k] -= 1
            total -= 2 * angular[k]
        else:
            candidates = [k for k, n in enumerate(angular) if n > 3]
            if not candidates:
                break
            k = max(
                candidates,
                key=lambda idx: angular[idx] * (steps[idx] + 1),
            )
            angular[k] -= 1
            total -= 2 * (steps[k] + 1)
        guard += 1

    while total < _MIN_TRIANGLES:
        k = max(range(len(angular)), key=lambda idx: angular[idx])
        steps[k] += 1
        total += 2 * angular[k]
    return angular, steps


def limbs(guide, ground, ring, cap):
    """Generate every broken limb and buttress root in ``guide['paths']``.

    Parameters are intentionally callback based so this file can be imported by
    Blender tools without touching ``bpy``.
    """
    raw_paths = guide["paths"] if "paths" in guide else ()
    items = list(raw_paths)
    if not items:
        return

    counts_n, counts_steps = _planned_counts(items)
    base_seed = guide.get("seed", 0x5253564E) if hasattr(guide, "get") else 0x5253564E
    across = Vector((0.0, 0.0, 1.0))

    for path_index, item in enumerate(items):
        stations = _prepare_path(item.get("path") or ())
        if not stations:
            continue

        n = counts_n[path_index]
        steps = counts_steps[path_index]
        tear = max(0.0, float(item.get("tear", 0.0)))
        root = bool(item.get("root", False))
        samples, py_min, py_max = _prepare_profile(item.get("shape") or (), n)
        if not samples:
            continue

        rng = random.Random(_path_seed(base_seed, path_index, stations))
        phase = rng.uniform(0.0, _TWO_PI)
        ripple = float(item.get("ripple", 1.0))
        grains = [rng.random() for _ in range(n)]
        barks = [rng.uniform(-1.0, 1.0) for _ in range(n)]
        slips = _prepare_slips(item.get("slips"))

        # For roots, these bounds separate the skyward dry ridge from the
        # downward skirt that is pulled into the terrain.
        py_floor = py_min * 0.82
        py_ceiling = max(py_max * 0.08, py_floor + 0.05)
        py_extent = max(py_max, 1e-4)

        handle = None
        first_handle = None
        first_points = None
        last_points = None
        last_direction = Vector((0.0, 1.0, 0.0))
        last_w = 0.1
        last_h = 0.1

        length = 0.0
        previous_centre = None
        ring_data = []

        for j in range(steps + 1):
            t = j / float(steps)
            evaluated = _eval_path(stations, t)
            centre = Vector((evaluated[0], evaluated[1], evaluated[2]))
            w = max(float(evaluated[3]), 1e-4)
            h = max(float(evaluated[4]), 1e-4)

            if previous_centre is not None:
                length += (centre - previous_centre).length
            previous_centre = centre.copy()

            direction = _path_tangent(stations, t)
            up, lateral = _profile_frame(direction, root, across)

            jag = tear * _smoothstep(t, 0.63, 1.0)
            earth = _smoothstep(t, 0.10, 0.71) if root else 0.0
            bank = _smoothstep(t, 0.18, 0.58) if root else 0.0
            tip_pull = _smoothstep(t, 0.88, 1.0) if root else 0.0
            terrain_centre = float(ground(centre.x, centre.z)) if root else 0.0

            points = []
            tones = []

            for i in range(n):
                px, py, angle, _u_profile, radius = samples[i]
                grain = grains[i]
                bark = barks[i]

                # Angular direction follows the source's uneven, twisted frame.
                b = (
                    angle
                    + 0.13 * math.sin(phase + 4.6 * t)
                    + 0.054 * math.cos(phase + 9.6 * t + angle * 3.0)
                )
                cuts = math.sin(
                    5.0 * angle
                    + phase
                    + 0.51 * math.sin(t * 6.0 + 0.17 * phase)
                )

                # Bold incised longitudinal clefts.  Narrow grooves follow the
                # five source cuts and optional slips; they fade in near the
                # attachment rather than starting as a stamp cut.
                main_groove = max(0.0, -cuts) ** 5
                cleft_along = (
                    0.96
                    * (0.72 + 0.28 * math.cos(phase + 5.2 * t + 1.7 * angle))
                    * (0.72 + 0.28 * _smoothstep(t, 0.04, 0.36))
                )
                cleft = main_groove * cleft_along
                cleft += _slip_cleft(slips, i, n, t)
                cleft = _clamp(cleft, 0.0, 1.35)

                if radius > 1e-6:
                    radial_x = px / radius
                    radial_y = py / radius
                else:
                    radial_x = math.cos(angle)
                    radial_y = math.sin(angle)
                incision = (
                    0.15
                    * min(cleft, 1.2)
                    * (0.68 + 0.32 * min(radius, 1.5))
                )
                if radius > 1e-6:
                    incision = min(incision, 0.55 * radius)
                px2 = px - radial_x * incision
                py2 = py - radial_y * incision

                # Slight fluting and organic low-frequency lobes keep the
                # interpolated polygon from looking extruded.
                flute = math.sin(
                    9.0 * angle
                    + phase
                    + 3.7 * t
                    + 0.55 * math.sin(t * 5.0 + phase)
                )
                radial_mod = (
                    1.0
                    + 0.036 * cuts
                    + 0.042 * math.cos(3.0 * angle - phase + 2.3 * t)
                    + 0.022 * flute
                )
                lift = (
                    1.0
                    + 0.060 * math.cos(phase + 7.0 * t + 2.0 * angle)
                    + 0.032 * bark
                )

                if root:
                    ridge = max(0.0, py)
                    hold = 1.0 + 0.145 * ripple * math.cos(
                        3.0 * b + phase + 0.83 * math.cos(t * 7.1)
                    )
                    nick = abs(
                        t - (0.49 + 0.164 * math.sin(phase)) + 0.071 * px
                    )
                    chip = (1.0 - _smoothstep(nick, 0.014, 0.118)) * (
                        0.62 + 0.38 * math.cos(phase + angle)
                    )
                    tilt = (
                        0.15 * math.sin(phase + 4.1 * t)
                        + 0.068 * math.sin(phase + 10.0 * t)
                    )
                    roll = (
                        0.19 * math.sin(phase + 8.9 * t)
                        + 0.10 * math.cos(13.1 * t - 0.6 * phase)
                    )

                    dx = w * (
                        px2 * (1.0 + 0.138 * earth) * hold
                        + 0.060 * (bark + 0.45 + 0.56 * cuts) * ridge
                        + tilt * py2
                        - 0.16 * chip * ridge
                        - roll * py2
                    )
                    dy = h * (
                        py2 * lift * (1.0 + 0.045 * earth)
                        + 0.042 * cuts * ridge
                        + 0.020 * bark
                        - 0.060 * earth
                        - 0.38 * chip * ridge
                        + roll * px2
                    )
                    notch = jag * (
                        0.34 * math.sin(angle + phase)
                        + 0.11 * cuts
                        + 0.76 * grain
                    )
                    v = centre + lateral * dx + up * dy + direction * notch
                    v.y += float(ground(v.x, v.z)) * _smoothstep(t, 0.05, 0.63)

                    # The lower skirt and tip follow the terrain.  Pulling the
                    # flanks to a slightly buried target prevents exposed gaps
                    # on sloping ground while leaving the dry ridge raised.
                    skirt = 1.0 - _smoothstep(py, py_floor, py_ceiling)
                    v.y -= (
                        bank
                        * skirt
                        * max(0.0, centre.y - terrain_centre)
                        * 0.09
                    )
                    terrain = float(ground(v.x, v.z))
                    embed = 0.008 + min(w, h) * (0.12 + 0.20 * grain)
                    target_y = terrain - embed
                    pull = _clamp(
                        earth * skirt + 0.30 * bank * skirt + tip_pull,
                        0.0,
                        1.0,
                    )
                    if v.y > target_y:
                        v.y = v.y * (1.0 - pull) + target_y * pull
                    if j == steps:
                        v.y = min(v.y, target_y)
                else:
                    tip = 1.0 - 0.184 * _smoothstep(t, 0.27, 0.96)
                    twist = (
                        0.113 * math.sin(phase + 6.1 * t)
                        + 0.051 * math.cos(phase + 3.8 * t)
                    )
                    tip_pinch = _clamp(
                        1.0 - jag * (0.10 + 0.20 * grain), 0.35, 1.0
                    )
                    dx = (
                        (px2 - twist * py2)
                        * w
                        * radial_mod
                        * tip
                        * tip_pinch
                    )
                    dy = (
                        (py2 + twist * px2)
                        * h
                        * lift
                        * (1.0 - 0.14 * t)
                        * tip_pinch
                    )
                    # Torn fibre ends extend unevenly along the broken tip.
                    notch = jag * (
                        0.38 * math.sin(angle + phase)
                        + 0.12 * cuts
                        + 0.76 * grain
                    )
                    v = centre + lateral * dx + up * dy + direction * notch

                points.append((float(v.x), float(v.y), float(v.z)))

                # Tone anchors: dark cleft .22, bark .53, dry ridge .66,
                # exposed cut wood .83.  Geometry drives the tone transitions.
                cleft_tone = _clamp(cleft, 0.0, 1.0)
                tone = (
                    _TYPICAL_BARK
                    + 0.020 * bark
                    + 0.012
                    * math.sin(11.0 * t + phase + 4.0 * angle + 0.7 * flute)
                )
                tone = _clamp(tone, 0.46, 0.60)

                dry_wave = 0.5 + 0.5 * math.cos(
                    3.0 * angle - phase + 2.3 * t
                )
                dry_shape = _clamp(py / py_extent, 0.0, 1.0)
                if root:
                    dry = _clamp(0.35 * dry_wave + 0.65 * dry_shape, 0.0, 1.0)
                else:
                    dry = _clamp(0.55 * dry_wave + 0.45 * dry_shape, 0.0, 1.0)
                tone = _lerp(
                    tone, _DRY_RIDGE, dry * (1.0 - cleft_tone)
                )
                tone = _clamp(tone, 0.0, _DRY_RIDGE)
                tone = _lerp(tone, _DARK_CLEFT, cleft_tone)

                if root:
                    skirt_tone = 1.0 - _smoothstep(py, py_floor, py_ceiling)
                    earth_tone = _clamp(earth * skirt_tone, 0.0, 1.0)
                    tone = _lerp(tone, 0.30, 0.42 * earth_tone)
                    tone = _lerp(
                        tone,
                        _DRY_RIDGE,
                        0.22 * earth * (1.0 - skirt_tone) * (1.0 - cleft_tone),
                    )

                cut_band = _smoothstep(t, 0.84, 1.0)
                if cut_band > 0.0:
                    cut_mix = cut_band * _clamp(0.18 + 0.55 * grain, 0.0, 1.0)
                    tone = _lerp(tone, _CUT_WOOD, cut_mix)

                tones.append(float(_clamp(tone, 0.0, 1.0)))

            ring_data.append(
                (points, _polygon_perimeter(points), float(length), tones)
            )

            if j == 0:
                first_points = points
            if j == steps:
                last_points = points
                last_direction = direction
                last_w = w
                last_h = h

        if ring_data:
            common_u = sum(entry[1] for entry in ring_data) / len(ring_data)
            for index, (points, _perimeter, v, tones) in enumerate(ring_data):
                handle = ring(
                    points,
                    float(common_u),
                    v,
                    tones,
                    previous=handle,
                    reverse=False,
                )
                if index == 0:
                    first_handle = handle

        # Close both ends.  The start fan is reversed; the end fan follows the
        # ring's CCW order around +dir.
        if first_handle is not None and first_points is not None:
            start_centre = _centre_of_points(first_points)
            cap(
                first_handle,
                (start_centre.x, start_centre.y, start_centre.z),
                _CUT_WOOD,
                reverse=True,
            )

        if handle is not None and last_points is not None:
            end_centre = _centre_of_points(last_points)
            if root:
                terrain_end = float(ground(end_centre.x, end_centre.z))
                buried_centre = terrain_end - (
                    0.015 + 0.04 * min(last_w, last_h)
                )
                end_centre.y = min(end_centre.y, buried_centre)
            else:
                recess = (
                    0.03
                    * max(last_w, last_h)
                    * (0.35 + min(tear, 1.5))
                )
                end_centre -= last_direction * recess
            cap(
                handle,
                (end_centre.x, end_centre.y, end_centre.z),
                _CUT_WOOD,
                reverse=False,
            )
