/* ═══════════════════════════════════════════════════════════════════════════
   VonoaWeb Retina HD Interactive 3D Cycles Engine (Blender 5.1 OptiX 960x772)
   - Multi-tile native Retina HD WebP sprites (ZERO upscaling, ZERO WebP mush)
   - Scrubs 24 native 960x772 path-traced Cycles 3D angles + live motion at 60fps
   - Driven smoothly by page scroll, pointer hover, horizontal drag, & idle float
   - Pixel-sharp DPR canvas rendering (NO CSS rotateX/rotateY layer softening!)
   ═══════════════════════════════════════════════════════════════════════════ */
(() => {
  const REDUCED =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function initStage(stage) {
    if (stage.dataset.inited) return;
    stage.dataset.inited = '1';

    const rawSprites = stage.dataset.sprites || stage.dataset.sprite || '';
    const spriteUrls = rawSprites
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!spriteUrls.length) return;

    const totalFrames = parseInt(stage.dataset.frames || '24', 10);
    const cols = parseInt(stage.dataset.cols || '4', 10);
    const rows = parseInt(stage.dataset.rows || '3', 10);
    const perTile = cols * rows;
    const centerFrame = Math.floor(totalFrames / 2); // Frame 12 (exact match to HD poster!)

    const canvas = document.createElement('canvas');
    canvas.className = 'svc-3d-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    stage.appendChild(canvas);

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const tiles = new Array(spriteUrls.length).fill(null);
    let loadedCount = 0;
    let frameW = 0;
    let frameH = 0;
    let ready = false;
    let lastDrawnIdx = -1;

    function syncCanvasSize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.max(120, Math.round(stage.clientWidth || 520));
      const ch = Math.max(100, Math.round(stage.clientHeight || 418));
      const bw = Math.round(cw * dpr);
      const bh = Math.round(ch * dpr);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
        lastDrawnIdx = -1;
      }
    }

    function drawFrame(idx) {
      if (!ready) return;
      const clampedIdx = Math.max(0, Math.min(totalFrames - 1, idx));
      if (clampedIdx === lastDrawnIdx) return;

      const tileIdx = Math.floor(clampedIdx / perTile);
      const tile = tiles[tileIdx];
      if (!tile) return;

      lastDrawnIdx = clampedIdx;
      const localIdx = clampedIdx % perTile;
      const col = localIdx % cols;
      const row = Math.floor(localIdx / cols);
      const sx = col * frameW;
      const sy = row * frameH;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(tile, sx, sy, frameW, frameH, 0, 0, canvas.width, canvas.height);
    }

    // Load all HD sprite tiles in parallel, then decode cleanly before revealing canvas
    spriteUrls.forEach((url, ti) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        tiles[ti] = img;
        if (!frameW) {
          frameW = Math.floor(img.naturalWidth / cols);
          frameH = Math.floor(img.naturalHeight / rows);
        }
        loadedCount += 1;
        if (loadedCount === spriteUrls.length && frameW > 0 && frameH > 0) {
          ready = true;
          syncCanvasSize();
          drawFrame(Math.round(curFrame));
          stage.classList.add('is-ready');
        }
      };
      img.onerror = () => {
        stage.classList.add('is-fallback');
      };
      img.src = url;
    });

    // Interactive state: Scroll + Cursor Hover + Click/Touch Drag
    let hoverX = 0;
    let hovering = false;
    let dragging = false;
    let dragOffset = 0;
    let lastPointerX = 0;

    let curFrame = centerFrame;
    let curLift = 0;

    stage.addEventListener('pointerenter', () => {
      hovering = true;
    });

    stage.addEventListener('pointermove', (e) => {
      const rect = stage.getBoundingClientRect();
      if (rect.width > 0) {
        hoverX = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
      }
      if (dragging) {
        const dx = e.clientX - lastPointerX;
        lastPointerX = e.clientX;
        dragOffset = Math.max(
          -centerFrame,
          Math.min(totalFrames - 1 - centerFrame, dragOffset + dx * 0.075)
        );
      }
    });

    stage.addEventListener('pointerdown', (e) => {
      dragging = true;
      lastPointerX = e.clientX;
      stage.classList.add('is-dragging');
      try {
        stage.setPointerCapture(e.pointerId);
      } catch {}
    });

    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      stage.classList.remove('is-dragging');
      try {
        stage.releasePointerCapture(e.pointerId);
      } catch {}
    };
    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);
    stage.addEventListener('pointerleave', () => {
      hovering = false;
      hoverX = 0;
    });

    const ro = new ResizeObserver(() => {
      syncCanvasSize();
      if (ready) drawFrame(Math.round(curFrame));
    });
    ro.observe(stage);

    let visible = true;
    let rafId = 0;
    const startTime = performance.now();

    const visObs = new IntersectionObserver(
      (entries) => {
        visible = entries[0].isIntersecting;
        if (visible && !rafId) rafId = requestAnimationFrame(tick);
      },
      { rootMargin: '180px 0px' }
    );
    visObs.observe(stage);

    function tick(now) {
      if (!visible) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(tick);
      if (!ready) return;

      const t = (now - startTime) * 0.001;

      const rect = stage.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const vpNorm = Math.max(-1.15, Math.min(1.15, ((rect.top + rect.height * 0.5) / vh) * 2 - 1));

      if (!dragging) {
        dragOffset *= 0.965;
        if (Math.abs(dragOffset) < 0.01) dragOffset = 0;
      }

      // True Cycles camera angles driven by scroll + cursor hover + drag + subtle idle wave
      const scrollFrames = REDUCED ? 0 : -vpNorm * 8.0;
      const hoverFrames = REDUCED ? 0 : hovering ? hoverX * 4.8 : 0;
      const idleFrames = REDUCED ? 0 : Math.sin(t * 0.85) * 1.4;

      const rawTarget = centerFrame + scrollFrames + hoverFrames + dragOffset + idleFrames;
      const targetFrame = Math.max(0, Math.min(totalFrames - 1, rawTarget));

      const lerp = dragging ? 0.28 : 0.11;
      curFrame += (targetFrame - curFrame) * lerp;
      drawFrame(Math.round(curFrame));

      // Pure pixel-aligned vertical float ONLY (zero rotateX/rotateY browser layer blur!)
      if (!REDUCED) {
        const targetLift = Math.sin(t * 1.35) * 4.5 - vpNorm * 8.0;
        curLift += (targetLift - curLift) * 0.1;
        canvas.style.transform = `translate3d(0,${Math.round(curLift * 2) / 2}px,0)`;
      }
    }

    rafId = requestAnimationFrame(tick);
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
      { rootMargin: '360px 0px' }
    );

    stages.forEach((s) => lazyObs.observe(s));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
