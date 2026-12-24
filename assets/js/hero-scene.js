/* ==========================================================================
   SIGNAL / STRUCTURE — hero portrait
   The portrait is turned into a real 3D object: its silhouette is read into
   a depth field, that field displaces a dense mesh, and the result is lit
   from three sides so it reads as a sculpted bust instead of a flat image.
   It turns with the pointer and with touch, drifts on its own, and pauses
   when it is off screen. Phones get a lighter mesh, reduced motion gets one
   static frame, and without WebGL the CSS portrait fallback stays visible.
   ========================================================================== */

import * as THREE from "../vendor/three.module.min.js";

const canvas = document.querySelector("#signal-canvas");
const host = canvas ? canvas.closest(".hero-visual") : null;

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const isSmall = () => window.matchMedia("(max-width: 760px)").matches;

function hasWebGL() {
  try {
    const probe = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (probe.getContext("webgl2") || probe.getContext("webgl"))
    );
  } catch (error) {
    return false;
  }
}

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

/* Silhouette → depth field ------------------------------------------------
   The portrait is a transparent cutout. Blurring its alpha turns the head
   into a smooth dome — dense in the middle, thin at the edges — and a light
   luminance term lets features (eyes, jaw, hairline) sink slightly, which is
   what makes the surface look carved rather than inflated.
   ------------------------------------------------------------------------ */

function boxBlur(source, size, radius) {
  if (radius < 1) return Float32Array.from(source);
  const pass = new Float32Array(source.length);
  const out = new Float32Array(source.length);
  const span = radius * 2 + 1;

  for (let y = 0; y < size; y += 1) {
    const row = y * size;
    let sum = 0;
    for (let k = -radius; k <= radius; k += 1) sum += source[row + clamp(k, 0, size - 1)];
    for (let x = 0; x < size; x += 1) {
      pass[row + x] = sum / span;
      sum += source[row + clamp(x + radius + 1, 0, size - 1)];
      sum -= source[row + clamp(x - radius, 0, size - 1)];
    }
  }

  for (let x = 0; x < size; x += 1) {
    let sum = 0;
    for (let k = -radius; k <= radius; k += 1) sum += pass[clamp(k, 0, size - 1) * size + x];
    for (let y = 0; y < size; y += 1) {
      out[y * size + x] = sum / span;
      sum += pass[clamp(y + radius + 1, 0, size - 1) * size + x];
      sum -= pass[clamp(y - radius, 0, size - 1) * size + x];
    }
  }

  return out;
}

function depthField(image, size) {
  const surface = document.createElement("canvas");
  surface.width = size;
  surface.height = size;

  const context = surface.getContext("2d", { willReadFrequently: true });
  context.drawImage(image, 0, 0, size, size);

  const { data } = context.getImageData(0, 0, size, size);
  const alpha = new Float32Array(size * size);
  const shade = new Float32Array(size * size);

  for (let i = 0; i < alpha.length; i += 1) {
    const r = data[i * 4] / 255;
    const g = data[i * 4 + 1] / 255;
    const b = data[i * 4 + 2] / 255;
    alpha[i] = data[i * 4 + 3] / 255;
    shade[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  const radius = Math.max(2, Math.round(size * 0.055));
  const smooth = boxBlur(boxBlur(alpha, size, radius), size, radius);
  const depth = new Float32Array(size * size);

  for (let i = 0; i < depth.length; i += 1) {
    const dome = Math.pow(clamp(smooth[i] * 1.45, 0, 1), 0.78);
    const relief = (0.5 - shade[i]) * 0.4;
    depth[i] = Math.max(0, dome * (0.92 + relief));
  }

  return depth;
}

function reliefGeometry(depth, size, segments, width, height, amplitude) {
  const geometry = new THREE.PlaneGeometry(width, height, segments, segments);
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;

  for (let i = 0; i < position.count; i += 1) {
    const px = clamp(Math.round(uv.getX(i) * (size - 1)), 0, size - 1);
    const py = clamp(Math.round((1 - uv.getY(i)) * (size - 1)), 0, size - 1);
    position.setZ(i, depth[py * size + px] * amplitude);
  }

  position.needsUpdate = true;
  geometry.computeVertexNormals();

  /* Shade the steep walls of the relief dark. Without this the photograph
     smears into vertical streaks when the bust turns past profile; with it
     the silhouette stays carved and solid through the whole revolution. */
  const normal = geometry.attributes.normal;
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 1) {
    const facing = clamp(normal.getZ(i), 0, 1);
    const shade = 0.22 + Math.pow(facing, 0.5) * 0.78;
    colors[i * 3] = shade;
    colors[i * 3 + 1] = shade;
    colors[i * 3 + 2] = shade;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  return geometry;
}

if (canvas && host && hasWebGL()) {
  const small = isSmall();

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !small,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.7 : 2));
  renderer.setClearAlpha(0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
  camera.position.set(0, 0, 4.6);

  const bust = new THREE.Group();
  scene.add(bust);

  /* The pivot sits in the middle of the head's volume rather than on the
     face plane, so the solid core turns with the face instead of swinging
     away from it at profile. */
  const head = new THREE.Group();
  head.position.z = 0.3;
  bust.add(head);

  /* Lighting: soft fill so the photograph stays legible, a warm-white key
     from the upper left, and two coloured rims that trace the silhouette. */
  scene.add(new THREE.AmbientLight(0xdfeaff, 1.45));
  scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x060c14, 0.55));

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.75);
  keyLight.position.set(2.4, 2.8, 3.4);
  scene.add(keyLight);

  const mintRim = new THREE.DirectionalLight(0x5ce8d2, 2.1);
  mintRim.position.set(-3, 1.2, -2.2);
  scene.add(mintRim);

  const periRim = new THREE.DirectionalLight(0xa9b8ff, 1.35);
  periRim.position.set(2.8, -1.8, -2.4);
  scene.add(periRim);

  /* Signal halo: soft mint bloom behind the bust ------------------------- */
  function glowTexture() {
    const size = 256;
    const surface = document.createElement("canvas");
    surface.width = size;
    surface.height = size;
    const context = surface.getContext("2d");
    const gradient = context.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2
    );
    gradient.addColorStop(0, "rgba(92, 232, 210, 0.5)");
    gradient.addColorStop(0.42, "rgba(92, 232, 210, 0.11)");
    gradient.addColorStop(1, "rgba(92, 232, 210, 0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
    const texture = new THREE.CanvasTexture(surface);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture(),
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  halo.scale.set(4.2, 4.2, 1);
  halo.position.z = -1.3;
  scene.add(halo);

  /* Orbits ---------------------------------------------------------------- */
  const orbits = new THREE.Group();
  scene.add(orbits);

  const orbitRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.18, 0.0035, 3, small ? 90 : 180),
    new THREE.MeshBasicMaterial({
      color: 0x5ce8d2,
      transparent: true,
      opacity: 0.5,
    })
  );
  orbitRing.rotation.set(0.68, 0.28, 0.15);
  orbits.add(orbitRing);

  const dashedPoints = [];
  const dashedSegments = small ? 96 : 160;
  for (let i = 0; i < dashedSegments; i += 1) {
    const angle = (i / dashedSegments) * Math.PI * 2;
    dashedPoints.push(new THREE.Vector3(Math.cos(angle) * 1.34, Math.sin(angle) * 1.34, 0));
  }
  const dashedRing = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(dashedPoints),
    new THREE.LineDashedMaterial({
      color: 0xa9b8ff,
      dashSize: 0.035,
      gapSize: 0.055,
      transparent: true,
      opacity: 0.6,
    })
  );
  dashedRing.computeLineDistances();
  dashedRing.rotation.set(-0.42, 0.5, 0.9);
  orbits.add(dashedRing);

  const nodeGeometry = new THREE.SphereGeometry(0.019, 10, 10);
  const nodeMaterial = new THREE.MeshBasicMaterial({ color: 0x5ce8d2 });
  const nodes = new THREE.Group();
  for (let i = 0; i < (small ? 2 : 3); i += 1) {
    const angle = (i / 3) * Math.PI * 2;
    const node = new THREE.Mesh(nodeGeometry, nodeMaterial);
    node.position.set(Math.cos(angle) * 1.34, Math.sin(angle) * 1.34, 0);
    nodes.add(node);
  }
  nodes.rotation.copy(dashedRing.rotation);
  orbits.add(nodes);

  /* Dust: a sparse shell of points that gives the turn some parallax ----- */
  const dustCount = small ? 46 : 110;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i += 1) {
    const radius = 1.5 + Math.random() * 1.1;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    dustPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    dustPositions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta) * 0.72;
    dustPositions[i * 3 + 2] = radius * Math.cos(phi);
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
  const dust = new THREE.Points(
    dustGeometry,
    new THREE.PointsMaterial({
      color: 0x9fe9dd,
      size: 0.014,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  scene.add(dust);

  /* Layout --------------------------------------------------------------- */
  let ready = false;
  let faceMesh = null;

  function resize() {
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (reduceMotion.matches && ready) drawStatic();
  }

  resize();
  if ("ResizeObserver" in window) {
    new ResizeObserver(resize).observe(host);
  } else {
    window.addEventListener("resize", resize);
  }

  /* Pointer and touch input ----------------------------------------------
     A sweep across the viewport width drives one full revolution, so the
     bust can be turned all the way round instead of only nudging at the
     edges. Pitch stays shallow to keep the face readable. */
  const TURN = Math.PI;
  const aim = { yaw: 0, pitch: 0 };
  const turn = { yaw: 0, pitch: 0 };
  let interacted = false;

  function aimAt(clientX, clientY) {
    const rect = host.getBoundingClientRect();
    const halfH = Math.max(window.innerHeight * 0.5, 1);
    const across = (clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
    aim.yaw = clamp(across, -1, 1) * TURN;
    aim.pitch = clamp((clientY - (rect.top + rect.height / 2)) / halfH, -1, 1) * 0.16;
    interacted = true;
  }

  if (!reduceMotion.matches) {
    window.addEventListener(
      "pointermove",
      (event) => aimAt(event.clientX, event.clientY),
      { passive: true }
    );
    window.addEventListener(
      "touchmove",
      (event) => {
        const touch = event.touches && event.touches[0];
        if (touch) aimAt(touch.clientX, touch.clientY);
      },
      { passive: true }
    );
    window.addEventListener(
      "touchend",
      () => {
        aim.yaw = 0;
        aim.pitch = 0;
      },
      { passive: true }
    );
  }

  /* Render loop, gated by visibility ------------------------------------- */
  const clock = new THREE.Clock();
  let running = false;
  let frame = 0;
  let visible = true;
  let scrollTilt = 0;

  function draw(delta) {
    const t = clock.elapsedTime;
    const ease = Math.min(delta * 4.6, 1);

    const hero = host.closest(".hero");
    scrollTilt = clamp(window.scrollY / (hero ? hero.offsetHeight || 1 : 1), 0, 1);

    /* Idle drift keeps the bust alive before anyone touches it. */
    const idleYaw = Math.sin(t * 0.34) * (interacted ? 0.1 : 0.28);
    const idlePitch = Math.sin(t * 0.46) * 0.03;

    turn.yaw += (aim.yaw + idleYaw - turn.yaw) * ease;
    turn.pitch += (aim.pitch + idlePitch - turn.pitch) * ease;

    const intro = Math.max(0, 1 - t / 1.6);

    bust.rotation.y = turn.yaw + scrollTilt * 0.3 - intro * 0.7;
    bust.rotation.x = turn.pitch;

    /* The photograph is a flat relief, so its edge frays once it is seen
       from the side. Fade it into the solid dark head as it turns away and
       back in as it comes round, keeping every angle clean. */
    if (faceMesh) {
      const facing = Math.abs(Math.cos(bust.rotation.y));
      faceMesh.material.opacity = THREE.MathUtils.smoothstep(facing, 0.24, 0.66);
      faceMesh.visible = faceMesh.material.opacity > 0.02;
    }
    bust.position.y = Math.sin(t * 0.6) * 0.02;
    bust.position.z = Math.sin(t * 0.42) * 0.04;

    orbitRing.rotation.z = 0.15 + t * 0.1;
    dashedRing.rotation.z = 0.9 - t * 0.14;
    nodes.rotation.z = 0.9 - t * 0.14;
    dust.rotation.y = t * 0.06;
    dust.rotation.x = Math.sin(t * 0.2) * 0.08;

    halo.material.opacity = 0.66 + Math.sin(t * 0.8) * 0.1;
    mintRim.intensity = 1.45 + Math.sin(t * 0.9) * 0.3;
    periRim.intensity = 0.95 + Math.cos(t * 0.7) * 0.25;

    renderer.render(scene, camera);
  }

  function drawStatic() {
    bust.rotation.set(-0.04, 0.26, 0);
    bust.position.set(0, 0, 0);
    if (faceMesh) {
      faceMesh.material.opacity = 1;
      faceMesh.visible = true;
    }
    renderer.render(scene, camera);
  }

  function loop() {
    if (!running) return;
    frame = requestAnimationFrame(loop);
    draw(Math.min(clock.getDelta(), 0.05));
  }

  function start() {
    if (running || !visible || document.hidden || reduceMotion.matches) return;
    running = true;
    clock.getDelta();
    loop();
  }

  function stop() {
    running = false;
    cancelAnimationFrame(frame);
  }

  /* Load the portrait, sculpt it, then reveal the canvas ------------------ */
  new THREE.TextureLoader().load(
    new URL("../img/portrait.webp", import.meta.url).href,
    (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      /* Mipmaps blur the cut-out's alpha at grazing angles, which punches
         holes in the silhouette as the bust turns. Keep the alpha crisp. */
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;

      const fieldSize = small ? 160 : 256;
      const depth = depthField(texture.image, fieldSize);
      const geometry = reliefGeometry(
        depth,
        fieldSize,
        small ? 76 : 168,
        1.94,
        1.94,
        small ? 0.44 : 0.56
      );

      const face = new THREE.Mesh(
        geometry,
        new THREE.MeshStandardMaterial({
          map: texture,
          transparent: true,
          alphaTest: 0.2,
          roughness: 0.6,
          metalness: 0.06,
          vertexColors: true,
        })
      );
      head.add(face);
      faceMesh = face;

      /* A solid dark core fills the head. The photograph on its own is a
         shell, so without this the background shows straight through it at
         profile; the core is also what carries the silhouette once the
         portrait has turned away. */
      const coreGeometry = new THREE.SphereGeometry(1, small ? 24 : 48, small ? 18 : 32);
      coreGeometry.scale(0.6, 0.74, 0.46);
      const core = new THREE.Mesh(
        coreGeometry,
        new THREE.MeshStandardMaterial({ color: 0x101f2e, roughness: 0.95, metalness: 0.05 })
      );
      /* Kept a little behind the face's own plane: any closer and the two
         surfaces fight at the silhouette as the bust turns. */
      core.position.set(0, 0.02, -0.58);
      head.add(core);

      ready = true;
      host.classList.add("has-webgl");

      if (reduceMotion.matches) {
        drawStatic();
        return;
      }

      if ("IntersectionObserver" in window) {
        new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              visible = entry.isIntersecting;
              if (visible) start();
              else stop();
            });
          },
          { threshold: 0 }
        ).observe(host);
      } else {
        start();
      }

      document.addEventListener("visibilitychange", () => {
        if (document.hidden) stop();
        else start();
      });

      start();
    },
    undefined,
    () => {
      /* Texture failed: the CSS portrait fallback stays in place. */
    }
  );

  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    stop();
    host.classList.remove("has-webgl");
  });

  reduceMotion.addEventListener("change", () => {
    if (!ready) return;
    if (reduceMotion.matches) {
      stop();
      drawStatic();
    } else {
      start();
    }
  });
}
