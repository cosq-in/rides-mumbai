// How surfaces look: baked light, procedural texture, shine and glow, added to the ordinary materials with a few shader lines.
//   light.webp (made by tools/bake.mjs): red = height below which a spot is in a building's shadow, green = open sky, blue = street lamp light
//   the fourth number of every vertex colour says what a part is made of: see FX
import * as T from './vendor/three.js';
import * as M from './shared/map.js';

export const FX = { matte: 1, paint: .8, glass: .6, metal: .4, lamp: .2, tail: 0 };
const rnd = M.rng(77), N = 256, C = T.ShaderChunk;
// one small repeating picture made of noise: red = clouds, green = long streaks, blue = fine grain
function noise() {
  const lat = (n, m) => { const a = Float32Array.from({ length: n * m }, rnd); return (x, y) => { x *= n / N; y *= m / N; const i = x | 0, j = y | 0, f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), p = (a, b) => (b % m) * n + a % n; return (a[p(i, j)] * (1 - u) + a[p(i + 1, j)] * u) * (1 - v) + (a[p(i, j + 1)] * (1 - u) + a[p(i + 1, j + 1)] * u) * v; }; };
  const A = [4, 8, 16, 32, 64].map(n => lat(n, n)), S = [lat(32, 3), lat(64, 5), lat(128, 9)], G = [lat(128, 128), lat(64, 64)], c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), d = g.createImageData(N, N);
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i += 4) { let v = 0, w = .5; for (const f of A) { v += f(x, y) * w; w /= 2; } d.data[i] = (v - .25) * 510; d.data[i + 1] = (S[0](x, y) * .45 + S[1](x, y) * .35 + S[2](x, y) * .2) * 255; d.data[i + 2] = (rnd() * .5 + G[0](x, y) * .3 + G[1](x, y) * .2) * 255; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); const t = new T.CanvasTexture(c); t.colorSpace = ''; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; t.onUpdate = () => { c.width = c.height = 0; t.onUpdate = null; }; return t;
}
const bake = new T.TextureLoader().load('light.webp'); bake.colorSpace = ''; bake.generateMipmaps = false; bake.minFilter = T.LinearFilter; bake.flipY = false;
// shared by every material; game.js sets these once a frame
export const env = { bake: { value: bake }, noise: { value: noise() }, night: { value: 0 }, wet: { value: 0 }, time: { value: 0 }, sunD: { value: new T.Vector3(-90, 150, 80).normalize() }, skyA: { value: new T.Color() }, skyB: { value: new T.Color() }, glint: { value: new T.Color() }, me: { value: new T.Vector3() }, live: { value: 0 } };
const HEAD = `varying vec3 vW; uniform sampler2D bake, noise; uniform float night, wet, time, live; uniform vec3 sunD, skyA, skyB, glint, me; float gLit, gSky, gLamp, gShine;
vec3 heaven(vec3 r, float s) { vec3 c = mix(skyB, skyA, pow(max(r.y, 0.), .55)); float roofs = .05 + .2 * s; return mix(skyB * vec3(.34, .36, .42), c, smoothstep(roofs - .04, roofs + .04, r.y)); }
`;
const COLOR = {
  wall: `{ vec3 wN = (vec4(vNormal, 0.) * viewMatrix).xyz; vec2 tn = floor(wN.xz * 64. + .5); tn /= max(length(tn), .5); vec2 q = vec2(dot(vW.xz, vec2(-tn.y, tn.x)), vW.y); vec3 a = texture2D(noise, q * .013).rgb; float st = texture2D(noise, vec2(q.x * .045, q.y * .008)).g, up = step(abs(fN.y), .5);
    diffuseColor.rgb *= .86 + .28 * a.r; diffuseColor.rgb *= 1. - up * .3 * smoothstep(.5, .8, st) * (1. - gShine); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.62, .55, .48), up * (1. - smoothstep(.0, 3.2 + 3. * a.r, vW.y)) * .7);
    #ifdef FINE
    diffuseColor.rgb *= .93 + .14 * texture2D(noise, q * .16).b;
    #endif
    }`,
  road: `{ float a = texture2D(noise, vW.xz * .009).r, b = texture2D(noise, vW.xz * .11).b; diffuseColor.rgb *= (.82 + .36 * a) * (.92 + .16 * b); diffuseColor.rgb *= 1. - .16 * smoothstep(.6, .66, texture2D(noise, vW.xz * .021 + .37).r); gShine = wet * smoothstep(.35, .7, a + b * .15) * .8; diffuseColor.rgb *= 1. - wet * .35; }`,
  ground: `{ float a = texture2D(noise, vW.xz * .012).r, b = texture2D(noise, vW.xz * .09).b; float leaf = smoothstep(.0, .12, diffuseColor.g - max(diffuseColor.r, diffuseColor.b)); diffuseColor.rgb *= (.84 + .32 * a) * mix(.92 + .16 * b, .7 + .6 * b, leaf); }`,
  prop: `{ vec2 q = abs(fN.y) > .6 ? vW.xz : vec2(vW.x + vW.z, vW.y); float a = texture2D(noise, q * .02).r, b = texture2D(noise, q * .17).b, leaf = smoothstep(.02, .14, diffuseColor.g - max(diffuseColor.r, diffuseColor.b)); diffuseColor.rgb *= mix((.9 + .2 * a) * (.94 + .12 * b), .55 + .9 * b * (.6 + .8 * a), leaf); }`,
  body: '', fur: `diffuseColor.rgb *= .9 + .2 * texture2D(noise, vO.xy * .9 + vO.z * .7).b;`,
  sea: `{ vec3 a = texture2D(noise, vW.xz * .013 + time * vec2(.006, .009)).rgb, b = texture2D(noise, vW.xz * .021 - time * vec2(.008, .004)).rgb; diffuseColor.rgb *= .93 + .14 * smoothstep(.25, .75, (a.r + b.r) * .5); diffuseColor.rgb += .3 * smoothstep(1.32, 1.5, a.b + b.b); gShine = .22; wave = vec3(a.r - .5, 0., b.r - .5) * .7; }`
};
// phones: the same idea with a single look at the noise picture
const LIGHT = {
  wall: `{ vec3 wN = (vec4(vNormal, 0.) * viewMatrix).xyz; vec2 tn = floor(wN.xz * 64. + .5); tn /= max(length(tn), .5); vec3 a = texture2D(noise, vec2(dot(vW.xz, vec2(-tn.y, tn.x)) * .04, vW.y * .012)).rgb; diffuseColor.rgb *= (.88 + .24 * a.r) * (1. - .28 * smoothstep(.5, .8, a.g) * (1. - gShine)); diffuseColor.rgb *= mix(vec3(.72, .66, .6), vec3(1.), smoothstep(0., 4.5, vW.y)); }`,
  road: `{ vec3 a = texture2D(noise, vW.xz * .035).rgb; diffuseColor.rgb *= (.86 + .28 * a.r) * (.93 + .14 * a.b) * (1. - wet * .35); gShine = wet * smoothstep(.4, .7, a.r) * .7; }`,
  ground: `{ vec3 a = texture2D(noise, vW.xz * .04).rgb; diffuseColor.rgb *= .84 + .2 * a.r + .12 * a.b; }`,
  prop: `{ vec3 a = texture2D(noise, vec2(vW.x + vW.y * .7, vW.z + vW.y) * .09).rgb; float leaf = smoothstep(.02, .14, diffuseColor.g - max(diffuseColor.r, diffuseColor.b)); diffuseColor.rgb *= mix(.92 + .16 * a.r, .6 + .8 * a.b * (.6 + .8 * a.r), leaf); }`
};
const phone = typeof window !== 'undefined' && !!window.TOUCH, all = []; let plain = false;
export function setPlain(v) { if (v === plain) return; plain = v; for (const m of all) m.needsUpdate = true; } // for devices that struggle: baked light stays, texture and shine go
// kind: wall, road, ground, prop (city), body (vehicles and people), fur (animals), sea. swim: bend the body like a swimming animal
export function dress(m, kind, { fine = false, swim = 0, code = false } = {}) {
  const obj = kind === 'fur'; all.push(m); const shine = () => !plain && (!phone || kind !== 'ground' && kind !== 'prop');
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, env); const V = `varying vec3 vW; ${obj ? 'varying vec3 vO;' : ''} uniform float time;\n`;
    s.vertexShader = V + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${obj ? 'vO = position;' : ''}${swim ? `{ float ph = time * ${swim.toFixed(2)};\n#ifdef USE_INSTANCING\nph += instanceMatrix[3].x * .3;\n#endif\nfloat k = smoothstep(1., -1., position.z / ${(swim > 3 ? 1.8 : 8).toFixed(1)}); transformed.y += sin(ph + position.z * ${(swim > 3 ? 1.5 : .32).toFixed(2)}) * k * ${(swim > 3 ? .2 : .75).toFixed(2)}; }` : ''}`)
      .replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 w = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nw = instanceMatrix * w;\n#endif\nvW = (modelMatrix * w).xyz; }');
    const sun = C.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= gLit;');
    s.fragmentShader = (obj ? 'varying vec3 vO;\n' : '') + HEAD + (fine ? '#define FINE\n' : '') + s.fragmentShader.replace('#include <color_fragment>', `gShine = 0.; vec3 wave = vec3(0.); float made = 1.;
#ifdef USE_MAP
gShine = 1. - sampledDiffuseColor.a;
#endif
#include <color_fragment>
#ifdef USE_COLOR_ALPHA
made = vColor.a;
#endif
vec3 fN = normalize(cross(dFdx(vW), dFdy(vW)));
{ vec3 k = texture2D(bake, (vW.xz + fN.xz * 4.) / vec2(${M.WX}., ${M.WZ}.)).rgb; float sh = k.r * k.r * 160.; gLit = ${kind === 'sea' ? '1.' : 'smoothstep(-1.3, .5, vW.y - sh)'}; ${phone ? '' : 'gLit = mix(gLit, 1., live * (1. - smoothstep(70., 92., distance(vW, me))));'} gSky = ${kind === 'sea' ? '1.' : 'mix(.42 + .58 * k.g, 1., clamp(vW.y / 34., 0., 1.))'}; gLamp = ${kind === 'sea' ? '0.' : 'k.b * night * clamp(1.15 - vW.y / 9., 0., 1.)'}; }
${plain && kind !== 'sea' ? '' : phone && LIGHT[kind] || COLOR[kind]}
${code ? 'float glow = 0.; if (made < .1) glow = .45 + night * 1.5; else if (made < .3) glow = .25 + night * 2.6; else if (made < .5) gShine = .75; else if (made < .7) gShine = 1.; else if (made < .9) gShine = .2;' : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${code ? 'totalEmissiveRadiance += diffuseColor.rgb * glow;' : ''}${m.userData.neon ? 'totalEmissiveRadiance *= vColor.rgb;' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${fine && !plain && kind === 'road' ? `{ float h = texture2D(noise, ${kind === 'wall' ? 'vec2(dot(vW.xz, vec2(-fN.z, fN.x)), vW.y) * .09' : 'vW.xz * .09'}).b * (1. - gShine); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), a = cross(sy, normal), b = cross(normal, sx); float d = dot(sx, a); normal = normalize(abs(d) * normal - sign(d) * (dFdx(h) * a + dFdy(h) * b) * ${kind === 'wall' ? '.012' : '.022'}); }` : ''}`)
      .replace('#include <lights_fragment_begin>', sun)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= gSky; reflectedLight.indirectDiffuse += diffuseColor.rgb * gLamp * vec3(2.7, 1.8, .85);')
      .replace('#include <opaque_fragment>', !shine() ? '#include <opaque_fragment>' : `if (gShine > .02) { vec3 E = normalize(cameraPosition - vW), n = normalize((vec4(normal, 0.) * viewMatrix).xyz + wave * .5), R = reflect(-E, n); float f = gShine * (.16 + .84 * pow(1. - max(dot(E, n), 0.), ${kind === 'sea' ? '4.' : '3.'})); outgoingLight = mix(outgoingLight, heaven(R, texture2D(noise, R.xz * .4 + vW.xz * .002).r), f * (.45 + .55 * gSky)); outgoingLight += glint * gLit * pow(max(dot(R, sunD), 0.), 70.) * gShine * 1.3; }
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => [kind, fine, swim, code, !!m.userData.neon, plain].join(); return m;
}
