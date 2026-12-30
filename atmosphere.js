import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const sky = new T.SphereGeometry(525, 24, 16);
const nightSky = new T.Color(0x0e1932);
const daySky = new T.Color(0x579bcf);
const cloudSky = new T.Color(0x687b8f);
const nightHorizon = new T.Color(0x465a81);
const dayHorizon = new T.Color(0xd7e7e9);
const duskHorizon = new T.Color(0xe9a174);
const rainHorizon = new T.Color(0x9ba8b1);
const warmLight = new T.Color(0xffbc79);
const whiteLight = new T.Color(0xfff2dd);

function cloudPattern() {
  const side = 256;
  const data = new Uint8Array(side * side);
  let seed = 18273;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let octave = 0; octave < 5; octave++) {
    const count = 4 << octave;
    const spacing = side / count;
    const field = Array.from({ length: count ** 2 }, random);
    const weight = 113 * .52 ** octave;
    const ease = t => t * t * (3 - 2 * t);
    for (let y = 0; y < side; y++) {
      const row = Math.floor(y / spacing);
      const next = (row + 1) % count;
      const blendY = ease(y / spacing - row);
      for (let x = 0; x < side; x++) {
        const col = Math.floor(x / spacing);
        const right = (col + 1) % count;
        const blendX = ease(x / spacing - col);
        const top = T.MathUtils.lerp(field[row * count + col], field[row * count + right], blendX);
        const bottom = T.MathUtils.lerp(field[next * count + col], field[next * count + right], blendX);
        data[y * side + x] += Math.round(T.MathUtils.lerp(top, bottom, blendY) * weight);
      }
    }
  }
  const texture = new T.DataTexture(data, side, side, T.RedFormat);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function addAtmosphere(scene) {
  scene.fog = new T.FogExp2();
  const dome = new T.Mesh(sky, new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    uniforms: {
      zenith: { value: new T.Color() },
      horizon: { value: new T.Color() },
      clouds: { value: cloudPattern() },
      cloudCover: { value: 0 },
      day: { value: 0 },
      solar: { value: new T.Vector3() },
      cloudDrift: { value: 0 },
    },
    vertexShader: 'varying vec3 direction; void main(){ direction = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
      uniform vec3 zenith, horizon, solar;
      uniform sampler2D clouds;
      uniform float cloudCover, day, cloudDrift;
      varying vec3 direction;
      void main() {
        vec3 d = normalize(direction);
        float height = clamp(d.y * 2.65 + .11, 0., 1.);
        vec3 color = mix(horizon, zenith, smoothstep(0., 1., height));
        vec2 coord = d.xz / (.19 + max(d.y, 0.)) * .29 + vec2(cloudDrift, .22);
        float field = texture2D(clouds, coord).r + (texture2D(clouds, coord * 2.4).r - .40) * .34;
        float cutoff = mix(.44, .31, cloudCover);
        float mask = smoothstep(cutoff - .018, cutoff + .105, field) *
          smoothstep(.006, .14, d.y);
        float lightEdge = texture2D(clouds, coord + solar.xz * .021).r;
        float lit = clamp(.54 + (field - lightEdge) * 3.7 + day * .14, .24, 1.);
        vec3 cloudColor = mix(vec3(.14, .19, .28), mix(vec3(.58, .67, .77),
          vec3(1.23, 1.14, .98), lit), day);
        color = mix(color, cloudColor, mask * mix(.82, 1., cloudCover));
        float facingSun = max(0., dot(d, solar));
        float halo = pow(facingSun, 20.) * .24 + pow(facingSun, 180.) * .62;
        float disc = smoothstep(.99975, .9999, facingSun) * 2.5;
        color += (halo + disc) * vec3(1., .81, .55) * day * (1. - mask * .92) *
          (1. - cloudCover * .54);
        gl_FragColor = vec4(color, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  dome.position.x = 230;
  scene.add(dome);

  const ambient = new T.HemisphereLight(0xd7e7ff, 0x535744);
  const sun = new T.DirectionalLight(0xffe3bb, 2.2);
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 27, bottom: -27, near: .4, far: 132 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = .15;
  sun.shadow.bias = -.00035;
  sun.shadow.radius = 2.25;
  sun.shadow.autoUpdate = false;
  const sunDirection = new T.Vector3();
  let shadowTime = 0;
  scene.add(ambient, sun, sun.target);

  const count = 700;
  const drops = Array.from({ length: count }, () => new T.Vector3(Math.random() * 64 - 32,
    Math.random() * 19, Math.random() * 40 - 20));
  const data = new Float32Array(count * 6);
  const attr = new T.BufferAttribute(data, 3).setUsage(T.DynamicDrawUsage);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', attr);
  const rain = new T.LineSegments(geometry, new T.LineBasicMaterial({
    color: 0xb2c8e0, transparent: true, opacity: .25, depthWrite: false,
  }));
  rain.frustumCulled = false;
  rain.layers.set(1);
  scene.add(rain);

  const nightElements = new T.Group();
  scene.add(nightElements);
  return {
    nightElements,
    setWeather({ daylight, warm, cloud, rain: falling, wet, minute }) {
      const uniforms = dome.material.uniforms;
      uniforms.zenith.value.copy(nightSky).lerp(daySky, daylight)
        .lerp(cloudSky, cloud * (.18 + daylight * .42));
      uniforms.horizon.value.copy(nightHorizon).lerp(dayHorizon, daylight)
        .lerp(duskHorizon, warm * (1 - cloud * .65))
        .lerp(rainHorizon, daylight * falling * .54);
      uniforms.day.value = daylight;
      uniforms.cloudCover.value = cloud;
      scene.fog.color.copy(uniforms.horizon.value).multiplyScalar(.82);
      scene.fog.density = .0022 + cloud * .0016 + falling * .0026;
      ambient.intensity = .50 + daylight * (1.15 + cloud * .41);
      sun.intensity = .055 + daylight * (2.72 - cloud * 1.98);
      sun.color.copy(whiteLight).lerp(warmLight, warm);
      const angle = Math.PI * T.MathUtils.clamp((minute - 340) / 765, 0, 1);
      sunDirection.set(Math.cos(angle) * .94, Math.max(.07, Math.sin(angle)), -.52).normalize();
      uniforms.solar.value.copy(sunDirection);
      sun.castShadow = daylight > .21 && falling < .68;
      const lamp = Math.min(1, (1 - daylight) * 1.17 + falling * .22);
      nightElements.visible = lamp > .065;
      rain.visible = falling > .02;
      rain.material.opacity = falling * .30;
      return { lamp, wet };
    },
    update(dt, camera, focus) {
      dome.position.copy(camera.position);
      dome.material.uniforms.cloudDrift.value += dt * .003;
      shadowTime += dt;
      if (sun.castShadow && (shadowTime >= .045 || !sun.shadow.map)) {
        shadowTime = 0;
        sun.target.position.copy(focus);
        sun.position.copy(focus).addScaledVector(sunDirection, 65);
        sun.shadow.needsUpdate = true;
      } else if (!sun.castShadow) {
        sun.target.position.copy(focus);
        sun.position.copy(focus).addScaledVector(sunDirection, 65);
      }
      if (!rain.visible) return;
      rain.position.set(camera.position.x, camera.position.y - 5, camera.position.z);
      drops.forEach((drop, i) => {
        drop.y = (drop.y - dt * (11 + i % 6) + 19) % 19;
        attr.setXYZ(i * 2, drop.x, drop.y, drop.z);
        attr.setXYZ(i * 2 + 1, drop.x + .075, drop.y - .43, drop.z + .045);
      });
      attr.needsUpdate = true;
    },
  };
}

export function wetReflection(geometry, width, height) {
  const shader = Reflector.ReflectorShader;
  const reflection = new Reflector(geometry, {
    textureWidth: width, textureHeight: height, multisample: 0, clipBias: .002,
    shader: { ...shader,
      vertexShader: shader.vertexShader.replace('varying vec4 vUv;', 'varying vec4 vUv; varying vec3 surface;')
        .replace('vUv = textureMatrix', 'surface = (modelMatrix * vec4(position, 1.)).xyz; vUv = textureMatrix'),
      uniforms: { ...shader.uniforms, wetness: { value: 1 } },
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float wetness;
        varying vec4 vUv;
        varying vec3 surface;
        void main() {
          vec3 view = normalize(cameraPosition - surface);
          vec2 uv = vUv.xy / vUv.w;
          float grain = fract(sin(dot(floor(surface.xz * 45.), vec2(12.9898, 78.233))) * 43758.5453);
          float wet = .65 + .35 * sin(surface.x * 1.8 + surface.z * .7) * sin(surface.z * 2.4);
          uv.x += (grain - .5) * .004;
          vec3 reflected = texture2D(tDiffuse, uv).rgb;
          float strength = mix(.08, .52, pow(1. - abs(view.y), 2.)) * wet;
          gl_FragColor = vec4(reflected, strength * wetness);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    },
  });
  reflection.material.transparent = true;
  reflection.material.depthWrite = false;
  reflection.renderOrder = 1;
  return reflection;
}

const gradingShader = {
  uniforms: { tDiffuse: { value: null }, dusk: { value: 0 }, cloud: { value: 0 } },
  vertexShader: `
    varying vec2 uvScreen;
    void main() { uvScreen = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float dusk, cloud;
    varying vec2 uvScreen;
    void main() {
      vec4 pixel = texture2D(tDiffuse, uvScreen);
      float luma = dot(pixel.rgb, vec3(.2126, .7152, .0722));
      float shadows = (1. - smoothstep(.02, .49, luma)) * dusk;
      float highlights = smoothstep(.32, 1.25, luma) * dusk;
      vec3 graded = mix(vec3(luma), pixel.rgb, 1.04 - .16 * cloud);
      graded *= mix(vec3(1.), vec3(.76, .89, 1.18), shadows);
      graded *= mix(vec3(1.), vec3(1.12, 1.02, .87), highlights);
      vec2 edge = uvScreen * 2. - 1.;
      graded *= 1. - smoothstep(.33, 1.42, dot(edge, edge)) * (.07 + dusk * .12);
      gl_FragColor = vec4(graded, pixel.a);
    }
  `,
};

export function createPost(renderer, scene, camera) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new T.Vector2(1, 1), .33, .40, .87);
  composer.addPass(bloom);
  const grade = new ShaderPass(gradingShader);
  composer.addPass(grade);
  composer.addPass(new OutputPass());
  return {
    resize(width, height) { composer.setSize(width, height); },
    render(lamps, weather) {
      bloom.enabled = lamps > .12;
      bloom.strength = .33 - weather.daylight * .24;
      bloom.threshold = .87 + weather.daylight * .25;
      grade.uniforms.dusk.value = 1 - weather.daylight;
      grade.uniforms.cloud.value = weather.cloud;
      composer.render();
    },
  };
}
