// Mountain ridge paint pass for the Godot 4.7 Compatibility renderer.
// Globals expected from the including shader:
//   paper, moment, weather (x = time, y = storm, z = gust, w = mist), sun,
//   valley_ground(), meadowInk(), valley_winter(), rockWeight(), paintStep(),
//   brokenPlane(), vnoise().

uniform sampler2D mountain_brush : filter_linear_mipmap_anisotropic, repeat_enable;

// Three independent planar samples of the mountain brush, blended by the
// broad normal weights. Horizontal planes use XZ, X-facing planes use ZY,
// and Z-facing planes use XY.
vec2 ridge_mark(vec3 p, vec3 w, vec2 scale) {
    vec2 flat_mark = texture(mountain_brush, p.xz * scale).rg;
    vec2 cross_x = texture(mountain_brush, p.zy * scale).rg;
    vec2 cross_z = texture(mountain_brush, p.xy * scale).rg;
    return flat_mark * w.y + cross_x * w.x + cross_z * w.z;
}

// Matte grass response used for the valley floor and the small hanging
// fields. The supplied meadowInk() already carries the local colour; this
// adds low-angle warmth, cool skylight and a restrained winter cast.
vec3 ridge_meadow_light(vec3 ink, float facing, float daylight, float winter) {
    float sun_light = clamp(daylight, 0.0, 1.0);
    float side = clamp(facing, -1.0, 1.0);
    float aperture = 0.58 + 0.42 * sun_light;
    vec3 lit = ink * aperture;
    lit += ink * vec3(0.34, 0.29, 0.14) * sun_light * smoothstep(-0.32, 0.82, side);
    lit *= mix(vec3(0.88, 0.94, 1.05), vec3(1.05, 1.015, 0.94), sun_light * 0.58);
    lit = mix(lit, lit * vec3(0.93, 0.97, 1.04), clamp(winter, 0.0, 1.0) * 0.32);
    return lit;
}

// Aerial wash for turf and fields. This stays warmer and greyer than the
// distant ridge shade so the pasture continues to read as ground, not as a
// flat blue silhouette.
vec3 ridge_valley_air(vec3 color, vec3 world, float dist) {
    float d = dist;
    float low = (1.0 - smoothstep(6.0, 54.0, world.y)) * smoothstep(145.0, 390.0, d);
    float air = 0.025 + 0.135 * smoothstep(85.0, 640.0, d) + 0.07 * low;
    vec3 veil = mix(
        vec3(0.55, 0.62, 0.62),
        vec3(0.60, 0.68, 0.73),
        smoothstep(-6.0, 72.0, world.y)
    );
    return mix(color, veil, clamp(air, 0.0, 0.46));
}

// Final display wash. wall is the broad light-facing term. Keep the grade
// gentle so the warm strata and pasture edges survive into the final frame.
vec3 ridge_wash(vec3 color, float wall, float amount) {
    float lum = dot(color, vec3(0.299, 0.587, 0.114));
    vec3 graded = mix(color, vec3(lum), 0.055);
    float face_warmth = smoothstep(-0.13, 0.93, wall);
    graded *= mix(vec3(1.0), vec3(1.028, 1.012, 0.968), 0.5 + 0.5 * face_warmth);
    graded += vec3(0.010, 0.008, 0.002) * face_warmth;
    graded = mix(graded, graded * 1.035, clamp(amount, 0.0, 1.0));
    return clamp(graded, vec3(0.0), vec3(1.0));
}

// ridge.xyzw = band, pigment, soilCover, apron
// depositAt.xyz = incision, fan, shelf
// opening is cloud sunlight in the range 0.09..1.
vec3 ridge_paint(
    vec3 world,
    vec3 n,
    vec3 slopeAt,
    vec3 depositAt,
    vec4 ridge,
    float dist,
    float wet,
    float opening
) {
    float band = ridge.x;
    float pigment = ridge.y;
    float soilCover = ridge.z;
    float apron = ridge.w;

    vec3 beam = normalize(sun);
    float face = dot(n, beam);
    float high = smoothstep(0.11, 0.655, band);

    // A horizontal stroke lays out the pastures. Longer broken loads follow
    // the change in grade where the stone comes through.
    vec3 w = rockWeight(n);
    vec2 p = world.xz;
    vec2 angle = p / max(length(p), 0.0001);
    vec2 block = ridge_mark(world, w, vec2(0.0064, 0.008)) - 0.47;

    // Valleys hold the cool wash. The same crest can catch light from either
    // direction without turning into a continuous pale outline.
    float opposed = smoothstep(-0.22, 0.43, -dot(angle, beam.xz));
    float altitude = smoothstep(6.0, 41.0, world.y);
    float low = (1.0 - altitude) * smoothstep(188.0, 351.0, dist);

    // Vertical dry-brush streaks carried across the mountain shoulders.
    vec2 sweep = vec2(angle.x - 0.13 * world.y / max(dist, 0.0001), world.y / max(dist, 0.0001));
    float veilLoad = texture(
        mountain_brush,
        sweep * vec2(1.17, 0.18) + vec2(-weather.x * 0.009, 0.0)
    ).g;
    float gust = clamp(weather.z, 0.0, 1.0);
    float storm = clamp(weather.y, 0.0, 1.0);
    float curtain = gust * smoothstep(48.0, 156.0, dist) * (0.4 + 0.6 * veilLoad);

    float haze = 0.27 + 0.58 * smoothstep(246.0, 887.0, dist) + 0.055 * opposed + 0.107 * low;
    vec3 shade = mix(
        vec3(0.462, 0.597, 0.681),
        vec3(0.719, 0.806, 0.910),
        smoothstep(1.83, 4.94, band)
    );
    shade = mix(shade, vec3(0.669, 0.769, 0.921), 0.48 * opposed);
    shade = mix(shade, vec3(0.49, 0.61, 0.692) + 0.116 * block.y, storm);
    haze = mix(haze, 0.94, curtain);

    float daylight = clamp(opening, 0.09, 1.0);
    float wall = smoothstep(-0.13, 0.93, face);

    // Paint the distant chain in long sloping beds. Only a small part of
    // the direct light follows the local facet. Match the screen scale of
    // the art by dropping the near turf and rubble samples.
    float distant = smoothstep(1.53, 2.24, band) * smoothstep(165.0, 298.0, dist);
    vec3 massif = vec3(0.0);
    if (distant > 0.0) {
        vec3 slope = normalize(slopeAt + vec3(0.0, 0.00001, 0.0));
        float aspect = dot(slope, beam);
        float rockFace = mix(aspect, face, 0.19);
        float strike = world.y + 0.29 * p.x - 0.16 * p.y;
        vec2 scarp = texture(
            mountain_brush,
            vec2(0.0046 * (p.x + 0.43 * p.y), 0.009 * strike)
        ).rg - 0.47;
        float streak = 0.108 * scarp.x + 0.073 * scarp.y + 0.079 * block.y;
        float direct = daylight * smoothstep(0.04, 0.86, rockFace + streak);
        float ledge = smoothstep(0.53, 0.86, n.y + streak);
        float crest = smoothstep(0.21, 0.55, slope.y + 0.22 * scarp.x);
        float massifSod = ledge * smoothstep(0.26, 0.78, depositAt.z + 0.23 * crest + 0.16 * scarp.x);
        massif = vec3(0.214, 0.326, 0.443) + streak + 0.038 * (slope.y - 0.45);
        massif += vec3(0.018, 0.038, -0.021) * massifSod - 0.042 * depositAt.x;
        massif += direct * (vec3(0.139, 0.143, 0.118) + vec3(0.094, 0.081, 0.044) * ledge * crest);
        haze += distant * (0.071 + 0.045 * low);
        if (distant >= 1.0) {
            return ridge_wash(mix(massif, shade, clamp(haze, 0.1, 0.91)), wall, 0.0);
        }
    }

    vec2 ridge_split = ridge_mark(world, w, vec2(0.015, 0.017)) - 0.47;
    float drag = block.x;
    float dry = block.y;
    float tooth = ridge_split.x;
    vec2 flatMark = texture(mountain_brush, p * 0.067).rg - 0.47;
    float earth = flatMark.y;
    vec2 stipple = ridge_mark(world, w, vec2(0.047, 0.055)) - 0.47;
    float ridge_field = pigment + 0.17 * earth + 0.138 * stipple.y + 0.164 * stipple.x + 0.108 * dry;
    vec3 turf = meadowInk(ridge_field);
    float facing = face;

    // Carry the dale's pasture and vertical slate marks over the join.
    // The upper bank crosses the rim at the western floodplain.
    if (band < 0.41 || apron > 0.0) {
        float contact = max(apron, 1.0 - smoothstep(0.039, 0.41, band));
        vec3 bankInk = valley_ground(
            world,
            n,
            vec3(pigment, 3.0, soilCover),
            0.0,
            0.0
        );
        float chip = vnoise(
            world.xz * 0.071 + vec2(world.y * 0.043, -world.y * 0.031)
        ) - 0.5;
        turf = mix(turf, bankInk, contact);
        facing = mix(face, brokenPlane(face + 0.071 * chip), 0.48 * contact);
    }

    vec3 ridge_grass = ridge_valley_air(
        ridge_meadow_light(turf, facing, daylight, 0.0),
        world,
        dist
    );

    // Three independent samples. The rock beds dip across the range.
    // Long marks follow the bedding. Chutes cut down through the beds.
    float incision = depositAt.x;
    float fan = depositAt.y;
    float shelf = depositAt.z;
    float nearSlope = 1.0 - smoothstep(0.82, 2.15, band);
    float bed = world.y - 0.126 * p.x + 0.064 * p.y;
    vec2 scale = vec2(0.0055, 0.021) * mix(1.0, 2.3, nearSlope);
    vec2 seam = texture(mountain_brush, vec2(p.x, bed) * scale).rg * w.z
        + texture(mountain_brush, vec2(p.y, bed) * scale).rg * w.x
        + block * w.y
        - 0.47 * (1.0 - w.y);
    vec2 scree = ridge_mark(world, w, vec2(0.017, 0.005)) - 0.47;
    vec2 stems = ridge_mark(world, w, vec2(0.021, 0.038)) - 0.48;

    // Thin weathering along contacts, leaving large quiet interior planes.
    float stratum = bed + 0.84 * seam.y + 0.49 * dry;
    float seamA = paintStep(31.0, 0.58, stratum) - paintStep(36.0, 1.23, stratum);
    float seamB = paintStep(52.0, 0.55, stratum) - paintStep(55.0, 0.49, stratum);
    float erosion = smoothstep(0.16, 0.79, incision + 0.14 * scree.x);
    float seamC = paintStep(73.0, 0.57, stratum) - paintStep(78.0, 1.22, stratum);
    float strataWeather = seamA * 0.62 + seamB * 0.89 + seamC;
    float joint = paintStep(0.115, 0.038, scree.y + 0.32 * dry)
        * (1.0 - smoothstep(0.52, 0.92, n.y));
    float fracture = paintStep(0.113, 0.053, seam.g + 0.41 * seam.x);
    float chisel = brokenPlane(face + 0.049 * seam.y + 0.028 * scree.y);

    // A distant bed should read as one lit mass, not a highlight per chip.
    float cliff = smoothstep(2.25, 2.6, band) * (1.0 - smoothstep(0.0, 0.45, soilCover));
    float lit = daylight * smoothstep(-0.074, 0.945, mix(face, chisel, 0.79 - 0.5 * cliff));
    float skyLight = smoothstep(0.39, 0.88, n.y);
    float beamPower = lit * (0.64 + 0.36 * skyLight);
    float plane = paintStep(0.52, 0.074, n.y + 0.083 * seam.x);

    vec3 rock = vec3(0.231, 0.341, 0.452)
        + 0.089 * (n.y - 0.48)
        + 0.056 * (plane - 0.5) * (1.0 - 0.57 * cliff);
    rock += 0.068 * seam.x + 0.051 * seam.y + 0.042 * tooth + 0.047 * stipple.x;
    rock += cliff * (0.055 * seam.x + 0.032 * seam.y + 0.024 * tooth);
    rock += 0.059 * fracture * (0.63 + dry + 0.49 * strataWeather) - 0.056 * joint;
    rock += vec3(0.067, 0.062, 0.045) * strataWeather * (0.83 + seam.x);
    rock -= vec3(0.062, 0.068, 0.071) * erosion * (0.92 + 0.45 * scree.x);
    rock += beamPower * (vec3(0.216, 0.207, 0.15) + vec3(0.148, 0.116, 0.066) * strataWeather);
    float lip = paintStep(0.592, 0.058, face + 0.071 * seam.x + 0.042 * drag);
    rock += vec3(0.162, 0.135, 0.078) * lip * lit * skyLight * (1.0 - 0.55 * cliff);

    // Drainage and shelter control soil retention. Fresh rockfall
    // interrupts the turf just below a cliff, even on level ground.
    float seep = smoothstep(0.04, 0.54, incision) * (1.0 - smoothstep(0.57, 0.94, incision));
    float lee = smoothstep(-0.38, 0.52, 0.91 * n.x + 0.41 * n.z);
    float depth = 0.16 + 0.39 * nearSlope + 0.58 * shelf + 0.27 * seep
        + 0.14 * lee - 0.37 * fan - 0.21 * erosion;
    float sod_binding = smoothstep(0.56, 0.93, n.y);
    float pasture = paintStep(
        0.609,
        0.126,
        depth * sod_binding + 0.21 * stems.x + 0.17 * seam.g + 0.18 * dry
    );
    float fragments = paintStep(0.109, 0.074, 0.72 * stipple.x + 0.28 * scree.x);
    float rubble = paintStep(0.49, 0.123, fan + 0.21 * stipple.x + 0.17 * scree.y);
    vec3 talus = vec3(0.298, 0.387, 0.422) + 0.147 * fragments + 0.08 * scree.x;
    talus += beamPower * vec3(0.22, 0.188, 0.105);
    rock = mix(rock, talus, 0.85 * rubble);
    vec3 moss = vec3(0.251, 0.366, 0.277)
        + 0.163 * stems.x
        + 0.103 * tooth
        + 0.127 * stems.y
        + 0.07 * fracture;
    moss += vec3(0.05, 0.039, 0.016) * shelf - vec3(0.05, 0.034, 0.003) * seep;
    float blades = paintStep(
        0.095,
        0.055,
        stems.g + 0.44 * seam.x + 0.29 * tooth + 0.44 * stipple.x
    );
    moss += lit * vec3(0.39, 0.34, 0.128) + vec3(0.086, 0.071, 0.03) * (blades - 0.31);
    moss -= vec3(0.055, 0.04, 0.015) * erosion;

    // Long strokes follow the bedding, broken across the fall line.
    // Preserve a mass of grass after the last individual tufts fade.
    float fieldEdge = paintStep(0.035, 0.075, stems.x + 0.48 * dry + 0.37 * seam.g);
    float drift = paintStep(0.107, 0.048, stipple.x + 0.74 * stems.g + 0.51 * block.x);
    float loam = clamp(
        0.35 + 0.23 * fieldEdge + 0.14 * drift - 0.19 * fan - 0.15 * incision,
        0.08,
        0.87
    );
    vec3 fieldLit = ridge_meadow_light(meadowInk(loam), facing, daylight, 0.0);
    vec3 fieldLight = ridge_valley_air(fieldLit, world, dist);
    float bankCover = sod_binding * (1.0 - rubble) * (1.0 - erosion) * smoothstep(82.0, 162.0, dist);
    ridge_grass = mix(ridge_grass, fieldLight, 0.71 * bankCover);
    vec3 mineral = mix(rock, moss, pasture);
    float grassland = sod_binding * nearSlope * (1.0 - erosion) * (1.0 - rubble);
    mineral = mix(mineral, fieldLit, 0.62 * grassland);
    mineral = mix(mineral, massif, distant);

    float air = 0.276 + 0.19 * smoothstep(110.0, 256.0, dist) + 0.116 * opposed;
    haze = mix(haze, air, apron * (1.0 - curtain));
    vec3 stone = mix(mineral, shade, clamp(haze, 0.1, 0.91));

    if (apron > 0.0) {
        // A high viewpoint sees a shorter path through the cold valley air.
        float overhead = smoothstep(
            0.069,
            0.34,
            (1.65 - world.y) / max(dist, 0.0001)
        );
        float veil = smoothstep(35.0, 125.0, dist) * (1.0 - 0.88 * overhead);
        high = mix(high, veil, apron);
    }

    return mix(ridge_grass, ridge_wash(stone, wall, 0.0), high);
}
