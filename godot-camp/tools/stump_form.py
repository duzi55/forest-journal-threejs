import math
import random

_TAU = 2.0 * math.pi
_N = 216
_U_SPAN = 38.0
_BASE_Y = -0.68
_OUTER_STEPS = 36
_INNER_STEPS = 11
_BOWL_STEPS = 4
_BEVEL = 0.414
_PEAK = 1.0 / math.hypot(1.0, _BEVEL)


def _clamp(value, low=0.0, high=1.0):
    if value < low:
        return low
    if value > high:
        return high
    return value


def _lerp(a, b, t):
    return a + (b - a) * t


def _smoothstep(x, edge0, edge1):
    if edge0 == edge1:
        return 0.0 if x < edge0 else 1.0
    t = _clamp((x - edge0) / (edge1 - edge0))
    return t * t * (3.0 - 2.0 * t)


def _lean(y):
    return (-1.19 + 0.073 * y + 0.61 * math.sin(0.3 * y - 1.3)
            + 0.18 * max(y - 16.0, 0.0))


def _z_axis(y):
    return -0.34 + 0.41 * math.sin(y * 0.37)


def _channel(groove):
    # A narrow split inside a flute: most samples are unaffected and the
    # samples nearest zero carry the full depth of the grain crack.
    return _clamp(1.0 - 5.0 * groove)


def _break_height(break_line, angle):
    if not break_line:
        return 14.0
    if len(break_line) == 1 or angle <= break_line[0][0]:
        return break_line[0][1]
    if angle >= break_line[-1][0]:
        return break_line[-1][1]

    lo = 0
    hi = len(break_line) - 1
    while lo + 1 < hi:
        mid = (lo + hi) // 2
        if break_line[mid][0] <= angle:
            lo = mid
        else:
            hi = mid

    a0, h0 = break_line[lo]
    a1, h1 = break_line[hi]
    if a1 == a0:
        return h1
    return _lerp(h0, h1, (angle - a0) / (a1 - a0))


def _advance_v(previous_points, previous_v, points):
    result = []
    for i, (x, y, z) in enumerate(points):
        px, py, pz = previous_points[i]
        dx = x - px
        dy = y - py
        dz = z - pz
        result.append(previous_v[i] + math.sqrt(dx * dx + dy * dy + dz * dz))
    return result


def bole(guide, ground, ring, cap):
    rng = random.Random(guide["seed"])
    phase = _TAU * rng.random()

    raw_break = guide.get("breakLine")
    if raw_break:
        break_line = sorted((float(a), float(h)) for a, h in raw_break)
    else:
        break_line = [(-90.0, 14.0), (270.0, 14.0)]

    # Irregular riven teeth are laid onto the source break line. Keeping each
    # tooth only a few angular samples wide gives the crown sharp splinters,
    # with long broken faces between them.
    tooth_rise = [0.0] * _N
    tooth_count = 17
    for tooth in range(tooth_count):
        center = int((tooth + 0.15 + 0.70 * rng.random())
                     * _N / tooth_count) % _N
        amplitude = 0.42 + 0.62 * rng.random()
        left = 2 + int(3.0 * rng.random())
        right = 2 + int(3.0 * rng.random())
        for offset in range(-left, right + 1):
            if offset < 0:
                weight = 1.0 - (-offset) / float(left + 1)
            elif offset > 0:
                weight = 1.0 - offset / float(right + 1)
            else:
                weight = 1.0
            weight = max(0.0, weight)
            value = amplitude * (weight ** 1.35)
            index = (center + offset) % _N
            if value > tooth_rise[index]:
                tooth_rise[index] = value
    tooth_norm = [_clamp(value / 1.04) for value in tooth_rise]

    rays = []
    for i in range(_N):
        degrees = -90.0 + 360.0 * i / _N
        angle = math.radians(degrees)
        tip = _break_height(break_line, degrees)
        tip += 0.60 * (rng.random() - 0.5)
        tip += tooth_rise[i]
        bend = rng.random() - 0.5
        shift = rng.random() - 0.5
        groove = rng.random()
        rays.append((angle, tip, bend, shift, groove))

    def surface_local(i, t):
        a, tip, bend, shift, groove = rays[i]
        y = _lerp(_BASE_Y, tip, t)
        twist = 0.036 * math.sin(y * 0.26 - 0.2) + 0.06 * _smoothstep(y, 10.0, 23.0)
        phi = (a + twist + 0.018 * math.cos(9.0 * a + y * 0.47)
               + 0.018 * bend)
        fold = 11.0 * a - 0.06 * y + phase
        ridge = math.cos(fold)
        split = _channel(groove)

        # Broad buttress lobes rise out of the ground and settle into long
        # flutes. The beveled fold gives a short crest and quiet broad faces.
        buttress = 2.07 + 0.34 * math.cos(5.0 * a + phase * 1.3)
        flare = buttress * (1.0 - _smoothstep(y, -4.0, 8.0))
        radial = (
            6.12
            + flare
            + 0.26 * math.sin(y * 0.37)
            + 0.49 * math.sin(a * 5.0 + phase + y * 0.07)
            + 0.41 * math.asin(_clamp(_PEAK * ridge, -1.0, 1.0))
            + 0.085 * math.sin(19.0 * a + phase + 0.21 * y)
            + 0.15 * bend
            - 0.42 * split
            + 0.050 * math.sin(y * 1.3 + 23.0 * a)
            + 0.035 * math.sin(y * 1.9 - 7.0 * a + phase)
            + 0.26 * tooth_norm[i] * _smoothstep(t, 0.82, 1.0)
        )

        lean = _lean(y)
        x = (lean + math.cos(phi) * radial
             + 0.55 * shift * _smoothstep(y, 11.0, 19.0))
        z = _z_axis(y) + math.sin(phi) * radial * 1.15
        z += 0.26 * shift * _smoothstep(y, 12.0, 20.0)
        return x, y, z, ridge, split, phi, twist

    def bark_tone(ridge, split, t, a, y):
        tone = 0.53 + 0.13 * ridge
        tone += 0.018 * math.sin(23.0 * a + phase * 1.7 + y * 0.21)
        tone += 0.012 * math.sin(7.0 * a - y * 0.37 + phase)
        tone = _clamp(tone, 0.28, 0.66)
        tone -= 0.04 * (1.0 - _smoothstep(t, 0.0, 0.08))
        tone = _clamp(tone, 0.12, 0.66)
        tone = _lerp(tone, 0.12, _clamp(split * 1.35))
        cut = _smoothstep(t, 0.94, 1.0)
        tone = _lerp(tone, 0.85, 0.60 * cut)
        return _clamp(tone, 0.12, 0.85)

    base_cx = _lean(_BASE_Y)
    base_cz = _z_axis(_BASE_Y)
    ground_ref = float(ground(base_cx, base_cz))

    previous = None
    previous_points = None
    previous_v = None
    bottom_points = None
    top_points = None
    top_v = None
    top_info = None

    # Closed, ground-hugging foot and the long fluted outer wall.
    for station in range(_OUTER_STEPS + 1):
        t = station / float(_OUTER_STEPS)
        contact = 1.0 - _smoothstep(t, 0.05, 0.36)
        points = []
        tones = []
        info = []
        growth = []

        for i in range(_N):
            a, tip, bend, shift, groove = rays[i]
            x, y_local, z, ridge, split, phi, twist = surface_local(i, t)
            if contact > 1e-7:
                terrain = float(ground(x, z))
                y = y_local + ground_ref + (terrain - ground_ref) * contact
            else:
                y = y_local + ground_ref
            points.append((x, y, z))
            tones.append(bark_tone(ridge, split, t, a, y_local))
            info.append((ridge, split, phi, twist))
            s = math.sin(11.0 * a - 0.06 * y_local + phase)
            face = a + 0.235 * s / math.hypot(_BEVEL, s)
            growth.append((math.cos(face), 0.04, math.sin(face)))

        if station == 0:
            v_values = [0.0] * _N
            bottom_points = points
        else:
            v_values = _advance_v(previous_points, previous_v, points)

        previous = ring(
            points, _U_SPAN, v_values, tones,
            previous=previous, reverse=True, growth=growth,
        )

        if station == 0:
            center_x = sum(p[0] for p in points) / _N
            center_z = sum(p[2] for p in points) / _N
            center_y = min(p[1] for p in points) - 0.08
            cap(previous, (center_x, center_y, center_z), 0.85, reverse=False)

        previous_points = points
        previous_v = v_values
        if station == _OUTER_STEPS:
            top_points = points
            top_v = v_values
            top_info = info

    # A short, bright cut bevel turns over the riven crown.
    bevel_points = []
    bevel_tones = []
    for i in range(_N):
        tx, ty, tz = top_points[i]
        a, tip, bend, shift, groove = rays[i]
        ridge, split, phi, twist = top_info[i]
        outward = 0.040 + 0.040 * tooth_norm[i]
        bx = tx + math.cos(phi) * outward
        bz = tz + math.sin(phi) * outward * 1.15
        by = ty + 0.030 + 0.055 * tooth_norm[i]
        bevel_points.append((bx, by, bz))
        tone = 0.85 + 0.018 * math.sin(17.0 * a + phase * 1.4)
        tone += 0.012 * bend
        bevel_tones.append(_clamp(tone, 0.78, 0.90))

    bevel_v = _advance_v(top_points, top_v, bevel_points)
    previous = ring(
        bevel_points, _U_SPAN, bevel_v, bevel_tones,
        previous=previous, reverse=True,
    )

    # The inside edge of the broken shell. Its width and fall vary around the
    # crown so the wall reads as split wood rather than a turned rim.
    lip_points = []
    lip_tones = []
    for i in range(_N):
        bx, by, bz = bevel_points[i]
        a, tip, bend, shift, groove = rays[i]
        ridge, split, phi, twist = top_info[i]
        thickness = (0.76 + 0.40 * bend + 0.12 * math.cos(4.0 * a)
                     + 0.05 * math.sin(7.0 * a + phase)
                     + 0.07 * tooth_norm[i])
        drop = (0.29 + 0.30 * shift + 0.055 * math.cos(3.0 * a + phase)
                + 0.045 * tooth_norm[i])
        direction = a + twist * 0.75
        lx = bx - thickness * math.cos(direction)
        lz = bz - thickness * math.sin(direction)
        ly = by - drop
        lip_points.append((lx, ly, lz))
        tone = 0.85 + 0.018 * math.sin(19.0 * a + phase * 0.7)
        tone += 0.012 * math.sin(5.0 * a - 2.0 * phase)
        lip_tones.append(_clamp(tone, 0.79, 0.90))

    lip_v = _advance_v(bevel_points, bevel_v, lip_points)
    previous = ring(
        lip_points, _U_SPAN, lip_v, lip_tones,
        previous=previous, reverse=True,
    )

    # Rounded inner edge of the lip, just before the cavity wall drops away.
    under_points = []
    under_tones = []
    for i in range(_N):
        lx, ly, lz = lip_points[i]
        a, tip, bend, shift, groove = rays[i]
        ridge, split, phi, twist = top_info[i]
        direction = a + twist * 0.75
        under_width = (0.15 + 0.07 * (0.5 - bend)
                       + 0.035 * math.sin(9.0 * a - phase))
        under_drop = (0.19 + 0.13 * (0.5 + shift)
                      + 0.035 * math.cos(5.0 * a + phase * 0.4))
        ux = lx - under_width * math.cos(direction)
        uz = lz - under_width * math.sin(direction)
        uy = ly - under_drop
        under_points.append((ux, uy, uz))
        tone = 0.71 + 0.045 * math.sin(11.0 * a + phase * 0.6)
        tone += 0.025 * bend
        under_tones.append(_clamp(tone, 0.64, 0.80))

    under_v = _advance_v(lip_points, lip_v, under_points)
    previous = ring(
        under_points, _U_SPAN, under_v, under_tones,
        previous=previous, reverse=True,
    )

    # Hollow wall: it follows the outside flutes for part of its travel,
    # contracts toward the bowl, and darkens into the cavity. The source
    # proportions keep the floor at the same height and lean as the giant.
    inner_goals = []
    for i in range(_N):
        a, tip, bend, shift, groove = rays[i]
        under_rel = under_points[i][1] - ground_ref
        goal = (6.4 + 0.27 * math.sin(9.0 * a)
                + 0.12 * math.sin(3.0 * a + phase) + 0.10 * bend)
        inner_goals.append(min(goal, under_rel - 0.72))

    for station in range(1, _INNER_STEPS + 1):
        t = station / float(_INNER_STEPS)
        points = []
        tones = []
        for i in range(_N):
            a, tip, bend, shift, groove = rays[i]
            split = _channel(groove)
            ux, uy, uz = under_points[i]
            y_rel = _lerp(uy - ground_ref, inner_goals[i], t)
            denominator = max(tip - _BASE_Y, 1e-4)
            surface_t = _clamp((y_rel - _BASE_Y) / denominator, 0.0, 1.0)
            ox, oy, oz, ridge, outer_split, phi, twist = surface_local(i, surface_t)
            blend = t * 0.45
            x = _lerp(ux, ox, blend) * (1.0 - 0.51 * t)
            z = _lerp(uz, oz, blend) * (1.0 - 0.49 * t)
            y = y_rel + ground_ref
            points.append((x, y, z))

            tone = _lerp(0.58, 0.12, _smoothstep(t, 0.0, 0.78))
            tone -= 0.025 * split
            tones.append(_clamp(tone, 0.12, 0.62))

        v_values = _advance_v(previous_points, previous_v, points)
        previous = ring(
            points, _U_SPAN, v_values, tones,
            previous=previous, reverse=True,
        )
        previous_points = points
        previous_v = v_values

    # Spalled, sloping sides above the small bowl floor. Lobes collect on the
    # flanks while the last ring settles around the recessed end grain.
    for station in range(1, _BOWL_STEPS + 1):
        t = station / float(_BOWL_STEPS)
        points = []
        tones = []
        for i in range(_N):
            a, tip, bend, shift, groove = rays[i]
            split = _channel(groove)
            radius = (3.21 - 1.92 * t + 0.15 * math.sin(9.0 * a + phase * 0.3)
                      + 0.21 * bend + 0.055 * math.sin(13.0 * a + phase))
            radius = max(radius, 0.42)
            arch = max(0.0, math.sin(8.0 * a)) * math.sin(t * math.pi)
            height = (
                6.24
                + 0.38 * math.sin(3.0 * a + 2.0 * t + phase * 0.35)
                + 0.25 * shift
                + 0.81 * arch
                - 0.84 * t
                + 0.07 * math.sin(5.0 * a + phase + 3.0 * t)
            )
            belly = math.sin(math.pi * t)
            center_x = -0.31 + 0.050 * belly * math.sin(2.0 * a + phase * 0.5)
            center_z = 0.020 * belly * math.cos(3.0 * a + phase * 0.4)
            x = center_x + math.cos(a) * radius
            z = center_z + math.sin(a) * radius * 1.04
            y = height + ground_ref
            points.append((x, y, z))

            tone = 0.14 - 0.02 * t + 0.022 * arch
            tone += 0.012 * math.sin(11.0 * a + phase * 0.5)
            tone -= 0.02 * split
            tones.append(_clamp(tone, 0.12, 0.18))

        v_values = _advance_v(previous_points, previous_v, points)
        previous = ring(
            points, _U_SPAN, v_values, tones,
            previous=previous, reverse=True,
        )
        previous_points = points
        previous_v = v_values

    # Hollow floor faces upward into the bowl, opposite the closed foot.
    cap(previous, (-0.30, 5.21 + ground_ref, 0.0), 0.12, reverse=True)
