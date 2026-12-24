/* ==========================================================================
   SIGNAL / STRUCTURE — hero portrait
   A code-built 3D bust: the portrait is cut out and extruded into stacked
   depth layers, ringed by signal orbits. It turns with the pointer and
   touch, drifts on its own, and pauses when it is off screen. Phones get
   fewer layers, reduced motion gets one static frame, and without WebGL
   the CSS portrait fallback stays visible.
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

if (canvas && host && hasWebGL()) {
  const small = isSmall();

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !small,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.6 : 2));
  renderer.setClearAlpha(0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 40);
  camera.position.set(0, 0, 5);

  scene.add(new THREE.AmbientLight(0xffffff, 1));

  const bust = new THREE.Group();
  scene.add(bust);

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
    gradient.addColorStop(0, "rgba(92, 232, 210, 0.55)");
    gradient.addColorStop(0.42, "rgba(92, 232, 210, 0.12)");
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
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  halo.scale.set(4.4, 4.4, 1);
  halo.position.z = -1.1;
  scene.add(halo);

  /* Orbits ---------------------------------------------------------------- */
  const orbits = new THREE.Group();
  scene.add(orbits);

  const orbitRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.2, 0.0035, 3, small ? 90 : 180),
    new THREE.MeshBasicMaterial({
      color: 0x5ce8d2,
      transparent: true,
      opacity: 0.55,
    })
  );
  orbitRing.rotation.set(0.68, 0.28, 0.15);
  orbits.add(orbitRing);

  const dashedPoints = [];
  const dashedSegments = small ? 96 : 160;
  for (let i = 0; i < dashedSegments; i += 1) {
    const angle = (i / dashedSegments) * Math.PI * 2;
    dashedPoints.push(new THREE.Vector3(Math.cos(angle) * 1.36, Math.sin(angle) * 1.36, 0));
  }
  const dashedRing = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(dashedPoints),
    new THREE.LineDashedMaterial({
      color: 0xa9b8ff,
      dashSize: 0.035,
      gapSize: 0.055,
      transparent: true,
      opacity: 0.65,
    })
  );
  dashedRing.computeLineDistances();
  dashedRing.rotation.set(-0.42, 0.5, 0.9);
  orbits.add(dashedRing);

  const nodes = new THREE.Group();
  const nodeGeometry = new THREE.SphereGeometry(0.02, 10, 10);
  const nodeMaterial = new THREE.MeshBasicMaterial({ color: 0x5ce8d2 });
  for (let i = 0; i < (small ? 2 : 3); i += 1) {
    const angle = (i / 3) * Math.PI * 2;
    const node = new THREE.Mesh(nodeGeometry, nodeMaterial);
    node.position.set(Math.cos(angle) * 1.36, Math.sin(angle) * 1.36, 0);
    nodes.add(node);
  }
  nodes.rotation.copy(dashedRing.rotation);
  orbits.add(nodes);

  /* The bust: portrait extruded through stacked depth layers -------------- */
  let ready = false;

  function buildBust(texture) {
    const layers = small ? 4 : 7;
    const step = small ? 0.014 : 0.016;
    const size = 1.92;

    for (let i = layers - 1; i >= 0; i -= 1) {
      const isFront = i === 0;
      const material = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        opacity: isFront ? 1 : 0.92,
      });

      /* Rear layers are tinted into the deep field so the portrait reads as
         a solid object from the side instead of a stack of copies. */
      if (!isFront) {
        material.color = new THREE.Color(0x101d2b).lerp(
          new THREE.Color(0x1b2f42),
          i / layers
        );
      }

      const plane = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
      plane.position.z = -i * step;
      bust.add(plane);
    }
  }

  /* Layout --------------------------------------------------------------- */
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

  /* Pointer, touch and scroll input -------------------------------------- */
  const pointer = { x: 0, y: 0 };
  const eased = { x: 0, y: 0 };
  let scrollTilt = 0;

  function onPointer(event) {
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
  }

  function onTouch(event) {
    const touch = event.touches && event.touches[0];
    if (!touch) return;
    pointer.x = (touch.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (touch.clientY / window.innerHeight) * 2 - 1;
  }

  function onScroll() {
    const hero = host.closest(".hero");
    const height = hero ? hero.offsetHeight : window.innerHeight;
    scrollTilt = Math.min(Math.max(window.scrollY / (height || 1), 0), 1);
  }

  if (!reduceMotion.matches) {
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* Render loop, gated by visibility ------------------------------------- */
  const clock = new THREE.Clock();
  let running = false;
  let frame = 0;
  let visible = true;

  function draw(delta) {
    const t = clock.elapsedTime;

    eased.x += (pointer.x - eased.x) * Math.min(delta * 2.2, 1);
    eased.y += (pointer.y - eased.y) * Math.min(delta * 2.2, 1);

    const intro = Math.max(0, 1 - t / 1.5);

    bust.rotation.y =
      Math.sin(t * 0.32) * 0.3 + eased.x * 0.5 + scrollTilt * 0.25 - intro * 0.6;
    bust.rotation.x = -eased.y * 0.14 + Math.sin(t * 0.45) * 0.02;
    bust.position.y = Math.sin(t * 0.6) * 0.025;

    orbitRing.rotation.z = 0.15 + t * 0.1;
    dashedRing.rotation.z = 0.9 - t * 0.14;
    nodes.rotation.z = 0.9 - t * 0.14;
    halo.material.opacity = 0.72 + Math.sin(t * 0.8) * 0.12;

    renderer.render(scene, camera);
  }

  function drawStatic() {
    bust.rotation.set(-0.04, 0.2, 0);
    bust.position.y = 0;
    renderer.render(scene, camera);
  }

  function loop() {
    if (!running) return;
    frame = requestAnimationFrame(loop);
    const delta = Math.min(clock.getDelta(), 0.05);
    draw(delta);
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

  /* Load the portrait, then reveal the canvas ----------------------------- */
  new THREE.TextureLoader().load(
    new URL("../img/portrait.webp", import.meta.url).href,
    (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      buildBust(texture);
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
