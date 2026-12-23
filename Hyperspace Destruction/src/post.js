// The camera look: the 3D picture is drawn into an HDR image first (with smooth edges), then finished
// like a real camera would: bright things bloom (glow and bleed light), film-like tone mapping, gentle
// color grading, a soft dark vignette at the edges, and a little film grain.
//
// createPost(renderer) returns { render(scene, camera), setSize(w, h) }. If the browser can't do it,
// it just draws the picture normally.

function createPost(renderer) {
  const gl = renderer.getContext(), webgl2 = renderer.capabilities.isWebGL2;
  const halfFloat = webgl2 || renderer.extensions.has("OES_texture_half_float");
  if (!halfFloat) return { render: (s, c) => renderer.render(s, c), setSize() {}, on: false };

  const opts = { type: THREE.HalfFloatType, depthBuffer: true };
  const main = new THREE.WebGLRenderTarget(4, 4, Object.assign({ samples: webgl2 ? 4 : 0 }, opts));   // smooth edges (MSAA)
  const levels = 4, down = [], tmp = [];
  for (let i = 0; i < levels; i++) {
    down.push(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
    tmp.push(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
  }
  const quadScene = new THREE.Scene(), quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  quadScene.add(quad);
  const vert = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
  const mat = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });

  // 1. Keep only the bright parts (soft knee), at half size.
  const bright = mat(`uniform sampler2D tex; uniform vec2 texel; varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tex, vUv + texel * vec2(-0.5, -0.5)).rgb + texture2D(tex, vUv + texel * vec2(0.5, -0.5)).rgb
             + texture2D(tex, vUv + texel * vec2(-0.5, 0.5)).rgb + texture2D(tex, vUv + texel * vec2(0.5, 0.5)).rgb;
      c *= 0.25;
      float l = max(c.r, max(c.g, c.b));
      float k = clamp((l - 0.85) / 0.6, 0.0, 1.0);
      gl_FragColor = vec4(min(c * k * k, vec3(40.0)), 1.0);
    }`, { tex: { value: null }, texel: { value: new THREE.Vector2() } });
  // 2. Blur it (one direction at a time), smaller and smaller, for a wide soft glow.
  const blur = mat(`uniform sampler2D tex; uniform vec2 dir; varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tex, vUv).rgb * 0.2270;
      c += (texture2D(tex, vUv + dir * 1.3846).rgb + texture2D(tex, vUv - dir * 1.3846).rgb) * 0.3162;
      c += (texture2D(tex, vUv + dir * 3.2308).rgb + texture2D(tex, vUv - dir * 3.2308).rgb) * 0.0703;
      gl_FragColor = vec4(c, 1.0);
    }`, { tex: { value: null }, dir: { value: new THREE.Vector2() } });
  const copy = mat(`uniform sampler2D tex; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(tex, vUv).rgb, 1.0); }`, { tex: { value: null } });
  // 3. Put it all together, like a camera.
  const finish = mat(`uniform sampler2D tex; uniform sampler2D b0; uniform sampler2D b1; uniform sampler2D b2; uniform sampler2D b3;
    uniform float bloom; uniform float time; uniform vec2 res; varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec3 c = texture2D(tex, vUv).rgb;
      vec3 glow = texture2D(b0, vUv).rgb * 0.5 + texture2D(b1, vUv).rgb * 0.7 + texture2D(b2, vUv).rgb * 0.9 + texture2D(b3, vUv).rgb * 1.1;
      c = c + glow * bloom;
      c = ACESFilmicToneMapping(c);                      // the same film look as before (three.js's own)
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, 1.08);                          // a touch more color
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.18);          // and a gentle S-curve (contrast)
      c *= vec3(1.015, 1.0, 0.985);                       // slightly warm, like film
      vec2 d = vUv - 0.5;
      c *= mix(1.0, 1.0 - smoothstep(0.25, 0.85, length(d * vec2(res.x / res.y, 1.0))), 0.38);   // vignette (darker corners)
      c = LinearTosRGB(vec4(clamp(c, 0.0, 1.0), 1.0)).rgb;
      c += (hash(vUv * res + fract(time) * 91.0) - 0.5) * 0.006;   // a whisper of film grain (so smooth colors don't band)
      gl_FragColor = vec4(c, 1.0);
    }`, { tex: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null }, b3: { value: null },
          bloom: { value: 0.55 }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) } });

  function pass(material, target) {
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(quadScene, quadCam);
  }
  let W = 4, H = 4;
  const api = { on: true, bloom: 0.55 };
  api.setSize = (w, h) => {
    const pr = renderer.getPixelRatio();
    W = Math.max(4, Math.floor(w * pr)); H = Math.max(4, Math.floor(h * pr));
    main.setSize(W, H);
    for (let i = 0; i < levels; i++) {
      const s = Math.pow(2, i + 1);
      down[i].setSize(Math.max(2, Math.floor(W / s)), Math.max(2, Math.floor(H / s)));
      tmp[i].setSize(Math.max(2, Math.floor(W / s)), Math.max(2, Math.floor(H / s)));
    }
    finish.uniforms.res.value.set(W, H);
  };
  api.render = (scene, camera) => {
    const old = renderer.getRenderTarget();
    renderer.setRenderTarget(main);
    renderer.render(scene, camera);
    // bloom chain
    bright.uniforms.tex.value = main.texture; bright.uniforms.texel.value.set(1 / W, 1 / H);
    pass(bright, down[0]);
    for (let i = 0; i < levels; i++) {
      if (i > 0) { copy.uniforms.tex.value = down[i - 1].texture; pass(copy, down[i]); }
      const w = down[i].width, h = down[i].height;
      blur.uniforms.tex.value = down[i].texture; blur.uniforms.dir.value.set(1 / w, 0); pass(blur, tmp[i]);
      blur.uniforms.tex.value = tmp[i].texture; blur.uniforms.dir.value.set(0, 1 / h); pass(blur, down[i]);
    }
    const u = finish.uniforms;
    u.tex.value = main.texture; u.b0.value = down[0].texture; u.b1.value = down[1].texture; u.b2.value = down[2].texture; u.b3.value = down[3].texture;
    u.bloom.value = api.bloom; u.time.value = performance.now() / 1000;
    pass(finish, null);
    renderer.setRenderTarget(old);
  };
  return api;
}
