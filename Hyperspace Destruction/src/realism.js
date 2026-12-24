// Extra realism for the planet you play on:
//  - the ground gets real bumps (a normal map), big patches of color so it never looks like a repeating
//    pattern, and stony rock texture on the slopes;
//  - grass: thousands of blades swaying in the wind on green planets (and small pebbles everywhere);
//  - clouds in the sky, lit by the sun;
//  - water with moving ripples that reflects the sky and sparkles in the sun.
//
// addRealism(scene, renderer, world) returns { update(dt, camera) }.

function addRealism(scene, renderer, world) {
  const P = PLANET, W = CFG.world;
  const lin = (hex) => new THREE.Color(hex);               // (colors are converted to true-to-life light automatically)
  let time = 0;
  const updates = [];

  // A normal map (which way each tiny spot of a surface faces) from a height pattern.
  function normalTexture(size, heightFn, strength, repeat) {
    const h = new Float32Array(size * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = heightFn(x / size, y / size);
    const c = document.createElement("canvas"); c.width = c.height = size;
    const ctx = c.getContext("2d"), img = ctx.createImageData(size, size);
    const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const l = Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
      img.data[i] = (-dx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 16;
    return t;
  }

  // ---- 1. The ground ----
  const gm = world.ground.material;
  const PG = 8, grain = (u, v) => fbm(u * PG, v * PG, 6, PG) * 0.7 + hash2(Math.floor(u * 512), Math.floor(v * 512)) * 0.3;
  gm.normalMap = P.metal ? normalTexture(512, (u, v) => metalPanel(u, v)[0], 6, world.groundRepeat) : normalTexture(512, grain, 2.2, world.groundRepeat);   // (BASE: grooves and rivets in the metal plates)
  gm.normalScale.set(1, 1);
  gm.bumpMap = null;
  const macro = noiseTexture(256, (u, v) => { const n = fbm(u * 6, v * 6, 5, 6) * 255; return [n, n, n]; }, 1);
  const rockDetail = rockTexture([1, 1, 1]);
  rockDetail.wrapS = rockDetail.wrapT = THREE.RepeatWrapping;
  gm.onBeforeCompile = (sh) => {
    sh.uniforms.uMacro = { value: macro };
    sh.uniforms.uRock = { value: rockDetail };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWP; varying vec3 vWN;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform sampler2D uMacro; uniform sampler2D uRock;")
      .replace("#include <map_fragment>", `#include <map_fragment>
        // big soft patches (lighter and darker), so the ground never looks like a repeating pattern
        float macroN = texture2D(uMacro, vWP.xz * 0.0021).r * 0.6 + texture2D(uMacro, vWP.xz * 0.011).r * 0.4;
        diffuseColor.rgb *= 0.72 + macroN * 0.56;
        ${P.metal ? "" : "diffuseColor.rgb *= mix(vec3(1.0), texture2D(map, vWP.xz * 0.019).rgb * 1.35, 0.4);"}
        // stony rock on the slopes
        float rockK = ${P.metal ? "0.0" : "smoothstep(0.16, 0.4, 1.0 - vWN.y)"};
        vec3 bw = abs(vWN); bw /= (bw.x + bw.y + bw.z);
        vec3 rk = texture2D(uRock, vWP.zy * 0.09).rgb * bw.x + texture2D(uRock, vWP.xz * 0.09).rgb * bw.y + texture2D(uRock, vWP.xy * 0.09).rgb * bw.z;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * rk * 2.1, rockK);`);
  };
  gm.needsUpdate = true;

  // ---- 2. Grass (green planets) and pebbles (everywhere) ----
  // The ground's height, as a picture the graphics card can read (one value per ground point).
  const HN = W.segments + 1, hdata = new Float32Array(HN * HN);
  for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) hdata[j * HN + i] = heightAt(-W.size / 2 + i * W.size / W.segments, -W.size / 2 + j * W.size / W.segments);
  const htex = new THREE.DataTexture(hdata, HN, HN, THREE.RedFormat, THREE.FloatType);
  htex.needsUpdate = true;
  const lowest = P.lake != null ? (P.lakeType === "deep" ? P.water : P.lake) + (P.lakeType === "ice" ? 0.1 : 0.5) : -1e4;
  const heightGLSL = `
    uniform sampler2D uHeight; uniform float uHN; uniform float uWorld; uniform vec2 uCenter; uniform float uS; uniform float uTime; uniform float uLow;
    float hAt(vec2 xz) {
      vec2 t = clamp((xz + uWorld * 0.5) / uWorld, 0.0, 1.0) * (uHN - 1.0), i = floor(t), f = t - i;
      float a = texture2D(uHeight, (i + vec2(0.5, 0.5)) / uHN).r, b = texture2D(uHeight, (i + vec2(1.5, 0.5)) / uHN).r;
      float c = texture2D(uHeight, (i + vec2(0.5, 1.5)) / uHN).r, d = texture2D(uHeight, (i + vec2(1.5, 1.5)) / uHN).r;
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }`;
  // Things that stay put in the world but are only drawn in a square around you (it moves with you).
  function field({ geo, count, size, material, normal, place }) {
    const ig = new THREE.InstancedBufferGeometry();
    ig.index = geo.index; ig.attributes.position = geo.attributes.position; ig.attributes.normal = geo.attributes.normal;
    if (geo.attributes.aY) ig.attributes.aY = geo.attributes.aY;
    const off = new Float32Array(count * 4), rnd = mulberry(P.seed * 7 + count);
    for (let i = 0; i < count; i++) off.set([(rnd() - 0.5) * size, (rnd() - 0.5) * size, rnd(), rnd()], i * 4);
    ig.setAttribute("aOff", new THREE.InstancedBufferAttribute(off, 4));
    ig.instanceCount = count;
    const u = { uHeight: { value: htex }, uHN: { value: HN }, uWorld: { value: W.size }, uCenter: { value: new THREE.Vector2() }, uS: { value: size }, uTime: { value: 0 }, uLow: { value: lowest } };
    material.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec4 aOff; attribute float aY; varying float vH; varying float vR;" + heightGLSL)
        .replace("#include <beginnormal_vertex>", standGLSL + "vec3 objectNormal = vec3(normal);" + normal)
        .replace("#include <begin_vertex>", place);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vH; varying float vR;");
      if (material.userData.frag) sh.fragmentShader = sh.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n" + material.userData.frag);
    };
    const mesh = new THREE.Mesh(ig, material);
    mesh.frustumCulled = false; mesh.receiveShadow = true;
    scene.add(mesh);
    updates.push((dt, cam) => { u.uCenter.value.set(cam.x, cam.z); u.uTime.value = time; });
    return mesh;
  }
  // (shared: where a thing stands, and whether it is drawn: not in water, not on cliffs, fading out at the edge of the square)
  const standGLSL = `
    vec2 wp = uCenter + mod(aOff.xy - uCenter + uS * 0.5, uS) - uS * 0.5;
    float h = hAt(wp);
    float slope = length(vec2(hAt(wp + vec2(0.8, 0.0)) - h, hAt(wp + vec2(0.0, 0.8)) - h)) / 0.8;
    float keep = (1.0 - smoothstep(uS * 0.36, uS * 0.5, length(wp - uCenter))) * (1.0 - smoothstep(0.5, 0.8, slope)) * step(uLow, h)
               * step(abs(wp.x), uWorld * 0.47) * step(abs(wp.y), uWorld * 0.47);
    float ang = aOff.z * 6.2831853, ca = cos(ang), sa = sin(ang);`;

  const sandC = lin(P.sand), grassy = sandC.g > sandC.r * 1.12 && sandC.g > sandC.b;
  if (grassy) {
    // A blade: a thin curved strip, wide at the bottom and pointed at the top.
    const pos = [], aY = [], idx = [], nrm = [], SEG = 4;
    for (let k = 0; k <= SEG; k++) {
      const t = k / SEG, w = 0.016 * (1 - t * 0.85);
      pos.push(-w, t, t * t * 0.12, w, t, t * t * 0.12); aY.push(t, t); nrm.push(0, 0.6, -1, 0, 0.6, -1);
      if (k < SEG) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
    }
    const blade = new THREE.BufferGeometry();
    blade.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); blade.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
    blade.setAttribute("aY", new THREE.Float32BufferAttribute(aY, 1)); blade.setIndex(idx);
    const grassMat = new THREE.MeshStandardMaterial({ color: sandC.clone().lerp(lin(P.dust), 0.5).multiplyScalar(1.25), roughness: 0.82, side: THREE.DoubleSide });
    grassMat.userData.frag = "diffuseColor.rgb *= mix(0.35, 1.0, vH) * (0.8 + vR * 0.35);";   // dark at the roots, bright tips, every blade a bit different
    const tall = (P.plantSize || 1) > 1.5 ? 1.3 : 1;
    field({ geo: blade, count: 140000, size: 64, material: grassMat, normal: "objectNormal = normalize(vec3(sa * 0.25, 1.0, ca * 0.25));", place: `
      vH = aY; vR = aOff.w;
      float sc = (0.16 + aOff.w * aOff.w * 0.34) * keep * ${tall.toFixed(2)};   // 16 to 50 cm tall
      vec3 p = vec3(position.x * (0.8 + aOff.w * 0.6), position.y * sc, position.z * sc);
      // the wind: gusts roll across the field, tips move most
      float gust = sin(uTime * 1.6 + wp.x * 0.21 + wp.y * 0.13) * 0.6 + sin(uTime * 3.7 + wp.x * 0.7 + wp.y * 0.5) * 0.25;
      p = vec3(p.x * ca + p.z * sa, p.y, -p.x * sa + p.z * ca);
      p.xz += vec2(0.9, 0.45) * gust * aY * aY * 0.35 * sc;
      vec3 transformed = p + vec3(wp.x, h - 0.04, wp.y);` });
  }
  // Pebbles and small stones.
  const pg = new THREE.IcosahedronGeometry(1, 1), pp = pg.attributes.position;
  for (let i = 0; i < pp.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(pp, i); v.multiplyScalar(0.75 + hash2(Math.round(v.x * 50), Math.round(v.y * 50 + v.z * 30)) * 0.5); pp.setXYZ(i, v.x * 1.2, v.y * 0.55, v.z); }
  pg.computeVertexNormals();
  const pebbleMat = new THREE.MeshStandardMaterial({ color: lin(P.rockColor).multiplyScalar(0.55), roughness: 0.9, flatShading: true });
  pebbleMat.userData.frag = "diffuseColor.rgb *= 0.65 + vR * 0.7;";
  if (!P.metal) field({ geo: pg, count: grassy ? 2500 : 7000, size: 56, material: pebbleMat, normal: "", place: `
    vH = 1.0; vR = aOff.w;
    float sc = (0.03 + pow(aOff.w, 3.0) * 0.22) * keep;
    vec3 p = position * sc;
    p = vec3(p.x * ca + p.z * sa, p.y, -p.x * sa + p.z * ca);
    vec3 transformed = p + vec3(wp.x, h - sc * 0.15, wp.y);` });

  // ---- 3. Clouds, lit by the sun ----
  if ((P.gravity || 1) >= 1 && P.clouds !== false) {
    const sunDir = new THREE.Vector3(...P.sunDir).normalize();
    const toLin = (a) => new THREE.Vector3(...a.map((v) => Math.pow(v, 2.2) * 1.35));
    const storm = P.lightning ? 0.42 : P.lakeType === "lava" ? 0.38 : 1;
    const sunC = new THREE.Color(P.sun), power = P.sunPower / 2.6;
    const cloudMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { time: { value: 0 }, sunDir: { value: sunDir }, cover: { value: P.cloudCover ?? (P.lightning ? 0.38 : 0.5) },
        cLit: { value: new THREE.Vector3(sunC.r, sunC.g, sunC.b).multiplyScalar(1.5 * power * storm) },
        cShade: { value: toLin(P.sky.mid).lerp(toLin(P.sky.horizon), 0.5).multiplyScalar(0.75 * storm) } },
      vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: `varying vec3 vW; uniform float time; uniform vec3 sunDir; uniform float cover; uniform vec3 cLit; uniform vec3 cShade;
        float hsh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float nse(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
          return mix(mix(hsh(i), hsh(i + vec2(1.0, 0.0)), u.x), mix(hsh(i + vec2(0.0, 1.0)), hsh(i + vec2(1.0, 1.0)), u.x), u.y); }
        float fbm6(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { s += a * nse(p); p = p * 2.03 + 17.0; a *= 0.5; } return s; }
        void main() {
          vec2 p = vW.xz * 0.0019 + vec2(time * 0.005, time * 0.002);
          float n = fbm6(p), d = smoothstep(cover, cover + 0.28, n);
          float n2 = fbm6(p + normalize(sunDir.xz + 0.0001) * 0.05);
          float lit = clamp(0.62 + (n - n2) * 4.0, 0.0, 1.0);                 // the side facing the sun is bright, the rest is shadowed
          vec3 col = mix(cShade, cLit, lit) * (1.0 - d * 0.25);                 // thick clouds are darker underneath
          float far = length(vW.xz - cameraPosition.xz);
          float fade = 1.0 - smoothstep(1300.0, 2700.0, far);
          gl_FragColor = vec4(col, d * fade * 0.93);
        }`
    });
    const clouds = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), cloudMat);
    clouds.rotation.x = Math.PI / 2;                                         // (facing down, so you see it from below)
    clouds.position.y = 420;
    clouds.renderOrder = -1;
    scene.add(clouds);
    const lit0 = cloudMat.uniforms.cLit.value.clone(), shade0 = cloudMat.uniforms.cShade.value.clone();
    updates.push((dt, cam) => {
      clouds.position.x = cam.x; clouds.position.z = cam.z; cloudMat.uniforms.time.value = time;
      if (P.dayNight) {                                   // darker clouds at night (BASE has day and night)
        const k = 1 - world.night * 0.92;
        cloudMat.uniforms.cLit.value.copy(lit0).multiplyScalar(k); cloudMat.uniforms.cShade.value.copy(shade0).multiplyScalar(k);
      }
    });
  }

  // ---- 4. Water with ripples ----
  if (world.lake && (world.lakeType === "water" || world.lakeType === "deep" || world.lakeType === "acid")) {
    const m = world.lake.material, TAU = Math.PI * 2;
    const waves = (u, v) => Math.sin(u * TAU * 3 + Math.sin(v * TAU * 2) * 1.5) * 0.3 + Math.sin(v * TAU * 5 + u * TAU * 2) * 0.2 + fbm(u * 16, v * 16, 4, 16) * 0.9;
    m.normalMap = normalTexture(512, waves, 3.2, 70 * W.size / 900);   // (the ripples stay the same size in a bigger world)
    m.normalScale.set(0.45, 0.45);
    m.roughness = 0.03; m.metalness = 0; m.envMapIntensity = 1.1;
    m.opacity = world.lakeType === "deep" ? 1 : 0.86;
    if (world.lakeType === "deep") m.transparent = false;      // (deep seas are solid: things far beyond the horizon must not show through)
    m.needsUpdate = true;
    updates.push(() => m.normalMap.offset.set(time * 0.006, time * 0.0035));
  }

  return {
    update(dt, cam) {
      time += dt;
      for (const f of updates) f(dt, cam);
    }
  };
}
