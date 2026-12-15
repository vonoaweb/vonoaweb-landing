/* ═══════════════════════════════════════════════════════════════════════════
   VonoaWeb Interactive 3D Clay Dioramas (Blender 5.1 GLB + Three.js WebGL)
   - Self-hosted ESM (zero CDN dependency, fast lazy init via IntersectionObserver)
   - Scroll-linked rotation & parallax + cursor hover tilt + click/touch 360° drag
   - Live 60fps animation of sculpted Blender sub-assemblies (rockets, gears,
     orbiting spheres, floating chat bubbles, coffee steam, QR laser scanner)
   ═══════════════════════════════════════════════════════════════════════════ */
import * as THREE from './assets/vendor/three.module.min.js';
import { GLTFLoader } from './assets/vendor/GLTFLoader.js';
import { RoomEnvironment } from './assets/vendor/RoomEnvironment.js';

const REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const loader = new GLTFLoader();

function initStage(stage) {
  if (stage.dataset.inited) return;
  stage.dataset.inited = '1';

  const modelUrl = stage.dataset.model;
  if (!modelUrl) return;

  const width = stage.clientWidth || 480;
  const height = stage.clientHeight || 420;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    return; // Graceful fallback if WebGL unavailable
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const canvas = renderer.domElement;
  canvas.className = 'svc-3d-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  stage.appendChild(canvas);

  const scene = new THREE.Scene();

  // Soft studio environment map for velvety matte-clay & satin specular highlights
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  if ('environmentIntensity' in scene) scene.environmentIntensity = 0.52;

  // Low-FOV telephoto isometric-feel camera (Spline look — generous headroom for floating props!)
  const camera = new THREE.PerspectiveCamera(27, width / height, 0.1, 60);
  camera.position.set(0, 5.5, 10.6);
  camera.lookAt(0, 1.15, 0);

  // Soft 3-point tactile clay studio lighting
  const hemi = new THREE.HemisphereLight(0xf6f9ff, 0x1e3157, 1.12);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff7ec, 2.15);
  key.position.set(5.5, 9.2, 6.4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 24;
  const d = 3.8;
  key.shadow.camera.left = -d;
  key.shadow.camera.right = d;
  key.shadow.camera.top = d;
  key.shadow.camera.bottom = -d;
  key.shadow.bias = -0.0005;
  key.shadow.radius = 4;
  scene.add(key);

  const fill = new THREE.DirectionalLight(0x95d5ff, 1.18);
  fill.position.set(-6.5, 4.8, 4.0);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0x2ee9b9, 0.85);
  rim.position.set(-2.5, 5.5, -6.5);
  scene.add(rim);

  // Pivot group for scroll + pointer + drag rotation (aligned 1:1 with Blender poster azimuth)
  const pivot = new THREE.Group();
  const baseRotY = -0.74;
  pivot.rotation.y = baseRotY;
  scene.add(pivot);

  // Invisible shadow-catcher plane right under the diorama so it floats over dark navy
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 9),
    new THREE.ShadowMaterial({ opacity: 0.28 })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -0.02;
  shadowPlane.receiveShadow = true;
  pivot.add(shadowPlane);

  // Animated part registry populated on GLB load
  const anims = {
    floats: [],
    bobs: [],
    gears: [],
    pins: [],
    stars: [],
    rockets: [],
    flames: [],
    orbits: [],
    checks: [],
    steams: [],
    scans: [],
  };

  let loaded = false;
  loader.load(
    modelUrl,
    (gltf) => {
      const model = gltf.scene;
      // Auto-center X/Z and normalize bounding scale consistently across all 5 dioramas
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y * 1.12, size.z) || 1;
      const targetSpan = 3.72;
      const sc = targetSpan / maxDim;
      model.scale.setScalar(sc);
      model.position.set(-center.x * sc, -box.min.y * sc + 0.16, -center.z * sc);
      const scaledH = size.y * sc;
      camera.lookAt(0, scaledH * 0.48 + 0.12, 0);

      model.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
        const n = (obj.name || '').toLowerCase();
        if (!n.startsWith('anim_')) return;
        const basePos = obj.position.clone();
        const baseRot = obj.rotation.clone();
        const baseScale = obj.scale.clone();

        if (n.startsWith('anim_float_')) {
          anims.floats.push({ obj, basePos, baseRot, phase: anims.floats.length * 1.45 });
        } else if (n.startsWith('anim_bob_')) {
          anims.bobs.push({ obj, basePos, baseRot });
        } else if (n.startsWith('anim_spin_gear')) {
          anims.gears.push({ obj, baseRot });
        } else if (n.startsWith('anim_spin_pin')) {
          anims.pins.push({ obj, basePos, baseRot });
        } else if (n.startsWith('anim_stars')) {
          anims.stars.push({ obj, basePos, baseRot });
        } else if (n.startsWith('anim_rocket')) {
          anims.rockets.push({ obj, basePos, baseRot });
        } else if (n.startsWith('anim_flame_')) {
          anims.flames.push({ obj, baseScale });
        } else if (n.startsWith('anim_orbit_')) {
          const idx = parseInt(n.replace('anim_orbit_', ''), 10) || (anims.orbits.length + 1);
          anims.orbits.push({ obj, baseY: basePos.y, offset: ((idx - 1) * Math.PI * 2) / 3 });
        } else if (n.startsWith('anim_pulse_')) {
          anims.checks.push({ obj, basePos, baseScale });
        } else if (n.startsWith('anim_steam_')) {
          const idx = parseInt(n.replace('anim_steam_', ''), 10) || (anims.steams.length + 1);
          anims.steams.push({ obj, basePos, baseScale, offset: (idx - 1) * 0.33 });
        } else if (n.startsWith('anim_scan_bar')) {
          anims.scans.push({ obj, basePos });
        }
      });

      pivot.add(model);
      loaded = true;
      stage.classList.add('is-ready');
      renderer.render(scene, camera);
    },
    undefined,
    () => {
      // Keep fallback poster visible if GLB fails to load
      stage.classList.add('is-fallback');
    }
  );

  // Interactive Pointer Tilt & Drag Orbit state
  let hoverX = 0;
  let hoverY = 0;
  let dragRotY = 0;
  let dragRotX = 0;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  stage.addEventListener('pointermove', (e) => {
    const rect = stage.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    hoverX = nx;
    hoverY = ny;
    if (dragging) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      dragRotY += dx * 0.011;
      dragRotX = Math.max(-0.35, Math.min(0.35, dragRotX + dy * 0.006));
      lastX = e.clientX;
      lastY = e.clientY;
    }
  });

  stage.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    stage.classList.add('is-dragging');
    try { stage.setPointerCapture(e.pointerId); } catch {}
  });

  const endDrag = (e) => {
    if (!dragging) return;
    dragging = false;
    stage.classList.remove('is-dragging');
    try { stage.releasePointerCapture(e.pointerId); } catch {}
  };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  stage.addEventListener('pointerleave', () => {
    hoverX = 0;
    hoverY = 0;
  });

  // ResizeObserver for crisp HiDPI responsiveness
  const ro = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const w = Math.max(100, Math.round(entry.contentRect.width));
      const h = Math.max(100, Math.round(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      if (loaded) renderer.render(scene, camera);
    }
  });
  ro.observe(stage);

  // Viewport visibility pause/resume (zero off-screen GPU waste)
  let visible = true;
  const visObs = new IntersectionObserver(
    (entries) => {
      visible = entries[0].isIntersecting;
      if (visible && !rafId) startLoop();
    },
    { rootMargin: '160px 0px' }
  );
  visObs.observe(stage);

  let rafId = 0;
  let curRotY = baseRotY;
  let curRotX = 0;
  let curLiftY = 0;
  const clock = new THREE.Clock();

  function tick() {
    if (!visible) {
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(tick);
    if (!loaded) return;

    const t = clock.getElapsedTime();

    // Scroll-linked progress in viewport [-1 .. +1]
    const rect = stage.getBoundingClientRect();
    const vh = window.innerHeight || 800;
    const centerNorm = ((rect.top + rect.height * 0.5) / vh) * 2 - 1;
    const clamped = Math.max(-1.2, Math.min(1.2, centerNorm));

    // Gently return drag offset toward 0 when user isn't actively dragging
    if (!dragging) {
      dragRotY *= 0.975;
      dragRotX *= 0.96;
    }

    const scrollSpin = REDUCED ? 0 : clamped * 0.42;
    const scrollTilt = REDUCED ? 0 : clamped * 0.08;
    const idleSway = REDUCED ? 0 : Math.sin(t * 0.75) * 0.07;
    const idleFloat = REDUCED ? 0 : Math.sin(t * 1.15) * 0.055;

    const targetRotY = baseRotY + scrollSpin + idleSway + hoverX * 0.28 + dragRotY;
    const targetRotX = scrollTilt + hoverY * 0.14 + dragRotX;
    const targetLiftY = idleFloat - clamped * 0.12;

    curRotY += (targetRotY - curRotY) * 0.08;
    curRotX += (targetRotX - curRotX) * 0.08;
    curLiftY += (targetLiftY - curLiftY) * 0.08;

    pivot.rotation.y = curRotY;
    pivot.rotation.x = curRotX;
    pivot.position.y = curLiftY;

    // Live 60fps animations on sculpted Blender parts
    if (!REDUCED) {
      for (const f of anims.floats) {
        f.obj.position.y = f.basePos.y + Math.sin(t * 2.1 + f.phase) * 0.095;
        f.obj.rotation.z = f.baseRot.z + Math.sin(t * 1.4 + f.phase) * 0.06;
      }
      for (const b of anims.bobs) {
        b.obj.position.y = b.basePos.y + Math.sin(t * 2.4) * 0.055;
        b.obj.rotation.y = b.baseRot.y + Math.sin(t * 1.35) * 0.14;
      }
      for (const g of anims.gears) {
        g.obj.rotation.y = g.baseRot.y + t * 0.75;
      }
      for (const p of anims.pins) {
        p.obj.rotation.y = p.baseRot.y + t * 0.9;
        p.obj.position.y = p.basePos.y + Math.sin(t * 2.3) * 0.07;
      }
      for (const st of anims.stars) {
        st.obj.rotation.y = st.baseRot.y + Math.sin(t * 0.8) * 0.22;
        st.obj.position.y = st.basePos.y + Math.sin(t * 1.8) * 0.06;
      }
      for (const rk of anims.rockets) {
        rk.obj.position.y = rk.basePos.y + Math.sin(t * 2.6) * 0.12;
        rk.obj.rotation.z = rk.baseRot.z + Math.sin(t * 1.7) * 0.05;
      }
      for (const fl of anims.flames) {
        const pulse = 0.88 + Math.sin(t * 16.0) * 0.12 + Math.cos(t * 23.0) * 0.05;
        fl.obj.scale.set(fl.baseScale.x * (0.94 + pulse * 0.08), fl.baseScale.y * pulse, fl.baseScale.z * (0.94 + pulse * 0.08));
      }
      for (const o of anims.orbits) {
        const a = t * 1.15 + o.offset;
        o.obj.position.x = Math.cos(a) * 1.02;
        o.obj.position.z = Math.sin(a) * 0.96;
        o.obj.position.y = o.baseY + Math.abs(Math.sin(a * 1.5)) * 0.12;
      }
      for (const c of anims.checks) {
        const s = 1.0 + Math.sin(t * 2.8) * 0.06;
        c.obj.scale.set(c.baseScale.x * s, c.baseScale.y * s, c.baseScale.z * s);
        c.obj.position.y = c.basePos.y + Math.sin(t * 2.2) * 0.05;
      }
      for (const sm of anims.steams) {
        const cyc = (t * 0.45 + sm.offset) % 1;
        sm.obj.position.y = sm.basePos.y + cyc * 0.34;
        sm.obj.position.x = sm.basePos.x + Math.sin(cyc * Math.PI * 2) * 0.04;
        const sc = Math.sin(cyc * Math.PI) * 1.15;
        sm.obj.scale.setScalar(Math.max(0.01, sc));
      }
      for (const sc of anims.scans) {
        sc.obj.position.y = sc.basePos.y + Math.sin(t * 2.5) * 0.28;
      }
    }

    renderer.render(scene, camera);
  }

  function startLoop() {
    if (!rafId) {
      clock.start();
      rafId = requestAnimationFrame(tick);
    }
  }
  startLoop();
}

function boot() {
  const stages = document.querySelectorAll('[data-scene-3d]');
  if (!stages.length) return;

  const lazyObs = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          initStage(entry.target);
          lazyObs.unobserve(entry.target);
        }
      }
    },
    { rootMargin: '280px 0px' }
  );

  stages.forEach((s) => lazyObs.observe(s));
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
