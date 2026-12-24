/* ==========================================================================
   SIGNAL / STRUCTURE — hero instrument
   A code-built Three.js scene: faceted core, orbital rings, nodes and
   signal routes. Pointer and touch driven with inertia, paused when
   off screen, simplified on phones, static for reduced motion.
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

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
  camera.position.set(0, 0, 7.4);

  /* Lighting: soft studio key from the upper left, pistachio fill, cobalt rim */
  scene.add(new THREE.AmbientLight(0xffffff, 0.62));

  const key = new THREE.DirectionalLight(0xffffff, 2.5);
  key.position.set(-3.4, 4.4, 4.6);
  scene.add(key);

  const fill = new THREE.DirectionalLight(0xc8d9a5, 0.9);
  fill.position.set(4.2, -1.6, 2.8);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0x2457d6, 1.3);
  rim.position.set(0.6, -3.2, -3.6);
  scene.add(rim);

  const instrument = new THREE.Group();
  scene.add(instrument);

  /* Core ----------------------------------------------------------------- */
  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.18, small ? 0 : 1),
    new THREE.MeshStandardMaterial({
      color: 0x2457d6,
      metalness: 0.42,
      roughness: 0.26,
      flatShading: true,
    })
  );
  instrument.add(core);

  const shell = new THREE.LineSegments(
    new THREE.EdgesGeometry(core.geometry),
    new THREE.LineBasicMaterial({
      color: 0x17212b,
      transparent: true,
      opacity: 0.28,
    })
  );
  shell.scale.setScalar(1.006);
  instrument.add(shell);

  /* Rings ---------------------------------------------------------------- */
  const ringSpecs = [
    { radius: 1.85, tube: 0.008, color: 0x17212b, opacity: 0.5, tilt: [1.15, 0.2, 0.1] },
    { radius: 2.24, tube: 0.006, color: 0x2457d6, opacity: 0.75, tilt: [0.35, 1.1, 0.55] },
    { radius: 2.62, tube: 0.01, color: 0xe95335, opacity: 0.8, tilt: [0.75, -0.45, 1.25] },
  ];

  const rings = ringSpecs.map((spec, index) => {
    const group = new THREE.Group();
    group.rotation.set(spec.tilt[0], spec.tilt[1], spec.tilt[2]);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(
        spec.radius,
        spec.tube,
        3,
        small ? 140 : 220
      ),
      new THREE.MeshStandardMaterial({
        color: spec.color,
        metalness: 0.5,
        roughness: 0.35,
        transparent: true,
        opacity: spec.opacity,
      })
    );
    group.add(ring);

    /* Nodes riding each ring */
    const nodeCount = small ? 4 : 7;
    const nodeGeometry = new THREE.SphereGeometry(small ? 0.045 : 0.055, 12, 12);
    const nodeColors = [0xe95335, 0x17212b, 0xc8d9a5, 0x2457d6];

    for (let i = 0; i < nodeCount; i += 1) {
      const angle = (i / nodeCount) * Math.PI * 2 + index * 0.6;
      const node = new THREE.Mesh(
        nodeGeometry,
        new THREE.MeshStandardMaterial({
          color: nodeColors[(i + index) % nodeColors.length],
          metalness: 0.3,
          roughness: 0.4,
        })
      );
      node.position.set(
        Math.cos(angle) * spec.radius,
        Math.sin(angle) * spec.radius,
        0
      );
      group.add(node);
    }

    instrument.add(group);
    return group;
  });

  /* Signal routes: thin curves travelling from the core out to the rings */
  const routeSpecs = [
    { color: 0xe95335, opacity: 0.7, points: [[0.2, 0.1, 0.9], [1.2, 0.9, 1.4], [2.3, 1.5, 0.6], [2.62, 0.9, -0.5]] },
    { color: 0x2457d6, opacity: 0.55, points: [[-0.3, -0.2, 0.8], [-1.4, -0.7, 1.3], [-2.0, -1.4, 0.4], [-1.85, -1.7, -0.6]] },
  ];

  routeSpecs.forEach((spec) => {
    const curve = new THREE.CatmullRomCurve3(
      spec.points.map((p) => new THREE.Vector3(p[0], p[1], p[2]))
    );
    const route = new THREE.Mesh(
      new THREE.TubeGeometry(curve, small ? 40 : 80, 0.006, 6, false),
      new THREE.MeshBasicMaterial({
        color: spec.color,
        transparent: true,
        opacity: spec.opacity,
      })
    );
    instrument.add(route);
  });

  /* Layout --------------------------------------------------------------- */
  function resize() {
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  resize();
  if ("ResizeObserver" in window) {
    new ResizeObserver(resize).observe(host);
  } else {
    window.addEventListener("resize", resize);
  }

  /* Pointer + scroll input ----------------------------------------------- */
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
    const max = document.documentElement.scrollHeight - window.innerHeight;
    scrollTilt = max > 0 ? Math.min(window.scrollY / max, 1) : 0;
  }

  const interactive = !reduceMotion.matches;
  if (interactive) {
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* Render loop, gated by visibility ------------------------------------- */
  const clock = new THREE.Clock();
  let running = false;
  let frame = 0;
  let visible = true;

  function draw(delta) {
    const t = clock.elapsedTime;

    eased.x += (pointer.x - eased.x) * Math.min(delta * 2.4, 1);
    eased.y += (pointer.y - eased.y) * Math.min(delta * 2.4, 1);

    instrument.rotation.y = t * 0.16 + eased.x * 0.55 + scrollTilt * 0.5;
    instrument.rotation.x = eased.y * 0.32 - 0.08 + scrollTilt * 0.22;
    instrument.position.y = Math.sin(t * 0.5) * 0.07;

    rings.forEach((ring, index) => {
      const speed = index === 1 ? -0.2 : 0.13 + index * 0.05;
      ring.rotation.z = t * speed + index;
      ring.rotation.y = ring.rotation.y;
    });

    core.rotation.y = t * 0.1;
    shell.rotation.y = core.rotation.y;
    camera.position.z = 7.4 - scrollTilt * 0.6;

    renderer.render(scene, camera);
  }

  function loop() {
    if (!running) return;
    frame = requestAnimationFrame(loop);
    const delta = Math.min(clock.getDelta(), 0.05);
    draw(delta);
  }

  function start() {
    if (running || !visible || document.hidden) return;
    running = true;
    clock.getDelta();
    loop();
  }

  function stop() {
    running = false;
    cancelAnimationFrame(frame);
  }

  host.classList.add("has-webgl");

  if (reduceMotion.matches) {
    /* Static composition: one frame, no loop, no pointer response */
    draw(0.016);
    renderer.render(scene, camera);
  } else {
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
  }

  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    stop();
    host.classList.remove("has-webgl");
  });

  reduceMotion.addEventListener("change", () => {
    stop();
    draw(0.016);
    if (!reduceMotion.matches) start();
  });
}
