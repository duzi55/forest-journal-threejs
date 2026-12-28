import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const srcDir = resolve(root, 'src/materials');
const outFile = resolve(root, 'godot-camp/shaders/stump_paint.gdshaderinc');

const readSegs = (file, ...ranges) => {
  const lines = readFileSync(resolve(srcDir, file), 'utf8').split(/\r?\n/);
  return ranges.map(([a, b]) => {
    const seg = lines.slice(a - 1, b);
    if (seg.length !== b - a + 1) throw new Error(`short read: ${file} ${a}-${b}`);
    return seg.join('\n');
  });
};
const hasFn = (s) => /(?:function\s+[A-Za-z_]\w*\s*\()|(?:\b(?:void|float|int|bool|vec[234]|ivec[234]|mat[234])\s+[A-Za-z_]\w*\s*\()/.test(s);

const chunks = [
  ['grain.js', readSegs('grain.js', [2, 9])],
  ['bark-strokes.js', readSegs('bark-strokes.js', [141, 145])],
  ['riven-wood.js', readSegs('riven-wood.js', [80, 103], [107, 110], [147, 170])],
];
for (const [file, segs] of chunks) for (const seg of segs)
  if (!hasFn(seg)) throw new Error(`source drift: no function definition in ${file}`);

const bodyRanges = [[180,186],[190,198],[212,212],[218,220],[222,228],[235,240],[242,244],[249,251],[270,270],[272,274],[281,284],[288,289],[291,292],[304,305]];
const defs = chunks.map(([, segs]) => segs.join('\n')).join('\n\n');
const body = readSegs('riven-wood.js', ...bodyRanges).join('\n');

const port = (text) => text
  .replaceAll('texture2D', 'texture')
  .replace(/isOrthographic\s*\?\s*0\.\s*:/g, '')
  .replaceAll('beam', 'sun');

const sig = 'void riven_paint(vec3 world, vec3 local, vec3 basis, vec3 tangent, vec3 age, vec2 fibre, float range, out vec3 albedo_out, out vec3 normal_out, out float facing_out, out float sky_out) {\n  float h=age.x;\n  vec3 n=basis;\n';
const tail = '  albedo_out=albedo;\n  normal_out=n;\n  facing_out=facing;\n  sky_out=skyView;\n}\n';
const out = `${port(defs)}\n\n${sig}${port(body)}\n${tail}`;
if (out.includes('#')) throw new Error('source drift: preprocessor directives/macros are not allowed');
writeFileSync(outFile, out);
