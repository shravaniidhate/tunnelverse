import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { t } from '../i18n.js';
import { getDataSaver } from '../store.js';
import { escapeHtml } from '../utils/dom.js';

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

export function renderModelViewerMarkup(model, { compact = false, idPrefix = 'mv' } = {}) {
  if (!model) return '';
  const anims = model.animations ?? [];
  const parts = model.parts ?? [];
  const frames = model.fallback?.frames ?? [];
  const poster = frames[0] ?? '';

  return `
    <div class="tv-model-viewer grid gap-6 ${compact ? '' : 'lg:grid-cols-[minmax(0,1fr)_20rem]'}" data-model-viewer data-model-id="${escapeHtml(model.id)}" data-prefix="${escapeHtml(idPrefix)}">
      <div class="relative flex flex-col">
        <div class="relative aspect-[16/10] w-full overflow-hidden rounded-3xl border border-line bg-bg" role="region" aria-label="${escapeHtml(t('viewer.region', { title: model.title }))}">
          <div data-mv-canvas-host class="absolute inset-0"></div>
          ${
            poster
              ? `<img data-mv-poster src="${escapeHtml(poster)}" alt="" class="pointer-events-none absolute inset-0 h-full w-full object-contain transition-opacity duration-500" />`
              : ''
          }
          <div data-mv-status class="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-muted bg-bg/50">
            ${escapeHtml(t('viewer.loadingViewer'))}
          </div>

          <div data-mv-fallback class="hidden absolute inset-0 flex flex-col bg-bg">
            <p class="m-3 rounded-xl bg-amber-400/10 px-3 py-2 text-xs text-amber-200 ring-1 ring-amber-400/25">
              <span data-mv-fallback-reason>${escapeHtml(t('viewer.fallback.noWebgl'))}</span>
              <button type="button" data-mv-try3d class="ml-2 font-medium underline cursor-pointer">${escapeHtml(t('viewer.fallback.try3d'))}</button>
            </p>
            <div class="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-4">
              <img data-mv-fb-img src="${escapeHtml(poster)}" alt="${escapeHtml(model.title)}" class="h-full w-full object-contain" />
            </div>
            <div class="flex items-center gap-3 px-4 pb-3 pt-2">
              <button type="button" data-mv-fb-prev class="grid h-8 w-8 place-items-center rounded-full bg-surface text-fg ring-1 ring-line-strong hover:border-accent" aria-label="${escapeHtml(t('viewer.fallback.previous'))}">‹</button>
              <input type="range" data-mv-fb-range min="0" max="${Math.max(0, frames.length - 1)}" value="0" class="flex-1 accent-[var(--color-accent)]" aria-label="${escapeHtml(t('viewer.fallback.angle'))}" />
              <button type="button" data-mv-fb-next class="grid h-8 w-8 place-items-center rounded-full bg-surface text-fg ring-1 ring-line-strong hover:border-accent" aria-label="${escapeHtml(t('viewer.fallback.next'))}">›</button>
            </div>
          </div>

          <div data-mv-selected-pill class="hidden absolute left-3 top-3 flex items-center gap-2 rounded-full bg-bg/80 py-1.5 pl-3 pr-2 text-xs ring-1 ring-white/15 backdrop-blur-md">
            <span class="h-2 w-2 rounded-full bg-accent"></span>
            <span data-mv-selected-name class="font-medium text-fg"></span>
            <button type="button" data-mv-clear-part class="rounded-full px-2 py-0.5 text-muted hover:bg-white/10 hover:text-fg">${escapeHtml(t('viewer.clearPart'))}</button>
          </div>
        </div>

        <div class="mt-3 flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface/90 p-1.5">
          <button type="button" data-mv-reset class="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-fg/90 hover:bg-white/10">
            ↺ ${escapeHtml(t('viewer.reset'))}
          </button>
          <button type="button" data-mv-explode aria-pressed="false" class="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-fg/90 hover:bg-white/10 aria-pressed:bg-accent aria-pressed:text-bg">
            ✥ ${escapeHtml(t('viewer.explode'))}
          </button>
          <button type="button" data-mv-cutaway aria-pressed="false" class="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-fg/90 hover:bg-white/10 aria-pressed:bg-accent aria-pressed:text-bg">
            ◧ ${escapeHtml(t('viewer.cutaway'))}
          </button>
          <button type="button" data-mv-toggle-pictures class="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-muted hover:bg-white/10 hover:text-fg">
            🖼 Pictures
          </button>
          ${
            anims.length > 0
              ? `
            <span class="mx-1 hidden h-5 w-px bg-line sm:inline-block"></span>
            ${
              anims.length > 1
                ? `<select data-mv-anim-select aria-label="${escapeHtml(t('viewer.animation'))}" class="rounded-full bg-bg px-3 py-1.5 text-xs text-fg border border-line-strong">
                    ${anims.map((a) => `<option value="${escapeHtml(a.name)}">${escapeHtml(a.label)}</option>`).join('')}
                  </select>`
                : ''
            }
            <button type="button" data-mv-play class="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-fg/90 hover:bg-white/10">
              ▶ ${escapeHtml(t('viewer.play'))}
            </button>
            <button type="button" data-mv-step class="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-fg/90 hover:bg-white/10">
              ⏭ ${escapeHtml(t('viewer.step'))}
            </button>
          `
              : ''
          }
        </div>
      </div>

      <aside class="flex flex-col gap-4">
        ${
          anims.length > 0
            ? `
          <div class="rounded-2xl border border-line bg-surface p-4" data-mv-anim-panel>
            <div class="flex items-center justify-between text-xs text-muted">
              <span data-mv-anim-label>${escapeHtml(anims[0].label)}</span>
              <span data-mv-anim-counter>1/${anims[0].steps?.length ?? 1}</span>
            </div>
            <div class="mt-2 flex gap-1" data-mv-anim-bars></div>
            <p class="mt-2 text-sm text-fg" data-mv-anim-step-text></p>
          </div>
        `
            : ''
        }

        <div class="min-h-24 rounded-2xl border border-line bg-surface p-4" data-mv-part-info>
          <p class="text-sm text-muted">${escapeHtml(t('viewer.tapPart'))}</p>
        </div>

        ${
          parts.length > 0
            ? `
          <div>
            <h3 class="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted">${escapeHtml(t('viewer.parts'))}</h3>
            <ul class="flex flex-wrap gap-2" data-mv-part-pills>
              ${parts
                .map(
                  (p) => `
                <li>
                  <button type="button" data-mv-part-btn="${escapeHtml(p.node)}" aria-pressed="false"
                    class="rounded-full bg-surface px-3 py-1.5 text-xs sm:text-sm text-muted ring-1 ring-inset ring-line transition hover:text-fg hover:ring-line-strong aria-pressed:bg-accent aria-pressed:text-bg aria-pressed:ring-accent">
                    ${escapeHtml(p.label)}
                  </button>
                </li>
              `
                )
                .join('')}
            </ul>
          </div>
        `
            : ''
        }
      </aside>
    </div>
  `;
}

export function mountModelViewer(rootEl, model, { onSelectPart = null } = {}) {
  const container = rootEl.querySelector(`[data-model-viewer][data-model-id="${model.id}"]`);
  if (!container) return () => {};

  const host = container.querySelector('[data-mv-canvas-host]');
  const poster = container.querySelector('[data-mv-poster]');
  const statusEl = container.querySelector('[data-mv-status]');
  const fallbackEl = container.querySelector('[data-mv-fallback]');
  const fallbackReasonEl = container.querySelector('[data-mv-fallback-reason]');
  const fbImg = container.querySelector('[data-mv-fb-img]');
  const fbRange = container.querySelector('[data-mv-fb-range]');
  const partInfoEl = container.querySelector('[data-mv-part-info]');
  const selectedPill = container.querySelector('[data-mv-selected-pill]');
  const selectedNameEl = container.querySelector('[data-mv-selected-name]');

  const frames = model.fallback?.frames ?? [];
  let frameIdx = 0;
  const setFrame = (i) => {
    if (!frames.length) return;
    frameIdx = (i + frames.length) % frames.length;
    if (fbImg) fbImg.src = frames[frameIdx];
    if (fbRange) fbRange.value = String(frameIdx);
  };

  container.querySelector('[data-mv-fb-prev]')?.addEventListener('click', () => setFrame(frameIdx - 1));
  container.querySelector('[data-mv-fb-next]')?.addEventListener('click', () => setFrame(frameIdx + 1));
  fbRange?.addEventListener('input', (e) => setFrame(Number(e.target.value)));

  const showFallback = (reasonKey) => {
    if (fallbackReasonEl) fallbackReasonEl.textContent = t(reasonKey);
    fallbackEl?.classList.remove('hidden');
    statusEl?.classList.add('hidden');
  };

  let selectedPartNode = null;
  const updatePartSelectionUI = (nodeName) => {
    selectedPartNode = nodeName;
    const part = (model.parts ?? []).find((p) => p.node === nodeName) ?? null;
    container.querySelectorAll('[data-mv-part-btn]').forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.getAttribute('data-mv-part-btn') === nodeName ? 'true' : 'false');
    });
    if (part) {
      selectedPill?.classList.remove('hidden');
      if (selectedNameEl) selectedNameEl.textContent = part.label;
      if (partInfoEl) {
        partInfoEl.innerHTML = `
          <div class="animate-rise">
            <h3 class="font-semibold text-fg">${escapeHtml(part.label)}</h3>
            <p class="mt-1 text-sm text-muted">${escapeHtml(part.description)}</p>
          </div>
        `;
      }
    } else {
      selectedPill?.classList.add('hidden');
      if (partInfoEl) {
        partInfoEl.innerHTML = `<p class="text-sm text-muted">${escapeHtml(t('viewer.tapPart'))}</p>`;
      }
    }
    if (onSelectPart) onSelectPart(nodeName);
  };

  container.querySelectorAll('[data-mv-part-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const node = btn.getAttribute('data-mv-part-btn');
      selectPart(selectedPartNode === node ? null : node);
    });
  });
  container.querySelector('[data-mv-clear-part]')?.addEventListener('click', () => selectPart(null));

  // WebGL & Three.js state
  let disposed = false;
  let renderer = null;
  let scene = null;
  let camera = null;
  let controls = null;
  let mixer = null;
  let gltfRoot = null;
  let modelCenter = new THREE.Vector3();
  let defaultCamPos = new THREE.Vector3(4, 2.5, 5);
  let explodeTargets = [];
  let exploded = false;
  let cutaway = false;
  let clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
  let animationsMap = new Map();
  let currentAnimName = model.animations?.[0]?.name ?? null;
  let currentStepIdx = 0;
  let playing = false;
  let rafId = null;
  let clock = new THREE.Clock();

  function updateAnimPanel() {
    const animMeta = (model.animations ?? []).find((a) => a.name === currentAnimName);
    if (!animMeta) return;
    const steps = animMeta.steps ?? [];
    const labelEl = container.querySelector('[data-mv-anim-label]');
    const cntEl = container.querySelector('[data-mv-anim-counter]');
    const barsEl = container.querySelector('[data-mv-anim-bars]');
    const stepTextEl = container.querySelector('[data-mv-anim-step-text]');
    if (labelEl) labelEl.textContent = animMeta.label;
    if (cntEl) cntEl.textContent = `${currentStepIdx + 1}/${Math.max(1, steps.length)}`;
    if (barsEl) {
      barsEl.innerHTML = steps
        .map((_, idx) => `<span class="h-1 flex-1 rounded-full ${idx <= currentStepIdx ? 'bg-accent' : 'bg-line'}"></span>`)
        .join('');
    }
    if (stepTextEl && steps[currentStepIdx]) {
      stepTextEl.textContent = t('viewer.stepOf', {
        n: String(currentStepIdx + 1),
        total: String(steps.length),
        label: steps[currentStepIdx].label,
      });
    }
  }
  updateAnimPanel();

  function highlightSelectedMesh(nodeName) {
    if (!gltfRoot) return;
    const partNames = new Set((model.parts ?? []).map((p) => p.node));
    gltfRoot.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      let cur = obj;
      let matchedPart = null;
      while (cur && cur !== gltfRoot) {
        if (partNames.has(cur.name)) {
          matchedPart = cur.name;
          break;
        }
        cur = cur.parent;
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (!m || !('emissive' in m)) return;
        if (m.userData.__origEmissive === undefined) {
          m.userData.__origEmissive = m.emissive.getHex();
          m.userData.__origEmissiveIntensity = m.emissiveIntensity ?? 1;
        }
        if (nodeName && matchedPart === nodeName) {
          m.emissive.setHex(0xf5a524);
          m.emissiveIntensity = 0.55;
        } else {
          m.emissive.setHex(m.userData.__origEmissive);
          m.emissiveIntensity = m.userData.__origEmissiveIntensity;
        }
      });
    });
  }

  function selectPart(nodeName) {
    updatePartSelectionUI(nodeName);
    highlightSelectedMesh(nodeName);
  }

  function start3D() {
    if (!hasWebGL()) {
      showFallback('viewer.fallback.noWebgl');
      return;
    }
    fallbackEl?.classList.add('hidden');
    statusEl?.classList.remove('hidden');
    if (statusEl) statusEl.textContent = t('viewer.loading', { percent: '0' });

    const width = host.clientWidth || 640;
    const height = host.clientHeight || 400;

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.localClippingEnabled = true;

    host.innerHTML = '';
    host.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.4);
    dirLight.position.set(6, 10, 8);
    scene.add(dirLight);
    scene.add(new THREE.AmbientLight(0xd0ddec, 0.5));

    camera = new THREE.PerspectiveCamera(42, width / height, 0.05, 500);
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;

    const loader = new GLTFLoader();
    const saver = getDataSaver();
    const glbUrl = saver ? model.versions?.lite?.url ?? model.versions?.full?.url : model.versions?.full?.url;

    loader.load(
      glbUrl,
      (gltf) => {
        if (disposed) return;
        gltfRoot = gltf.scene;
        scene.add(gltfRoot);

        // Compute bounds and center camera
        const box = new THREE.Box3().setFromObject(gltfRoot);
        const size = box.getSize(new THREE.Vector3());
        modelCenter = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z, 1);
        defaultCamPos.set(modelCenter.x + maxDim * 1.15, modelCenter.y + maxDim * 0.65, modelCenter.z + maxDim * 1.35);
        camera.position.copy(defaultCamPos);
        camera.near = maxDim * 0.01;
        camera.far = maxDim * 50;
        camera.updateProjectionMatrix();
        controls.target.copy(modelCenter);
        controls.update();

        clipPlane.constant = modelCenter.x;

        // Prepare explode offsets & clone materials per mesh so highlight/clipping don't bleed
        explodeTargets = [];
        gltfRoot.traverse((obj) => {
          if (obj.isMesh && obj.material) {
            obj.material = Array.isArray(obj.material) ? obj.material.map((m) => m.clone()) : obj.material.clone();
          }
        });
        for (const p of model.parts ?? []) {
          const targetObj = gltfRoot.getObjectByName(p.node);
          if (targetObj) {
            const pBox = new THREE.Box3().setFromObject(targetObj);
            const pCenter = pBox.getCenter(new THREE.Vector3());
            const dir = pCenter.clone().sub(modelCenter);
            if (dir.lengthSq() < 0.0001) dir.set(0, 1, 0);
            dir.normalize().multiplyScalar(maxDim * 0.25);
            explodeTargets.push({ obj: targetObj, orig: targetObj.position.clone(), offset: dir });
          }
        }

        // Animations
        if (gltf.animations && gltf.animations.length > 0) {
          mixer = new THREE.AnimationMixer(gltfRoot);
          for (const clip of gltf.animations) {
            animationsMap.set(clip.name, mixer.clipAction(clip));
          }
          if (!animationsMap.has(currentAnimName)) {
            currentAnimName = gltf.animations[0].name;
          }
        }

        poster?.classList.add('opacity-0');
        statusEl?.classList.add('hidden');

        // Raycasting click-to-select
        let downPos = null;
        const raycaster = new THREE.Raycaster();
        const pointer = new THREE.Vector2();
        renderer.domElement.addEventListener('pointerdown', (ev) => {
          downPos = { x: ev.clientX, y: ev.clientY };
        });
        renderer.domElement.addEventListener('pointerup', (ev) => {
          if (!downPos || Math.hypot(ev.clientX - downPos.x, ev.clientY - downPos.y) > 6) return;
          const rect = renderer.domElement.getBoundingClientRect();
          pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
          pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointer, camera);
          const hits = raycaster.intersectObject(gltfRoot, true);
          if (hits.length > 0) {
            const partNames = new Set((model.parts ?? []).map((p) => p.node));
            let cur = hits[0].object;
            while (cur && cur !== gltfRoot) {
              if (partNames.has(cur.name)) {
                selectPart(cur.name);
                return;
              }
              cur = cur.parent;
            }
          }
        });

        const animate = () => {
          if (disposed) return;
          rafId = requestAnimationFrame(animate);
          const dt = clock.getDelta();
          if (mixer && playing) {
            mixer.update(dt);
          }
          for (const item of explodeTargets) {
            const goal = exploded ? item.orig.clone().add(item.offset) : item.orig;
            item.obj.position.lerp(goal, 0.12);
          }
          controls.update();
          renderer.render(scene, camera);
        };
        animate();
      },
      (xhr) => {
        if (xhr.total && statusEl) {
          const pct = Math.min(100, Math.round((xhr.loaded / xhr.total) * 100));
          statusEl.textContent = t('viewer.loading', { percent: String(pct) });
        }
      },
      () => {
        if (!disposed) showFallback('viewer.fallback.loadFailed');
      }
    );
  }

  const ro = new ResizeObserver(() => {
    if (!renderer || !camera || !host) return;
    const w = host.clientWidth || 640;
    const h = host.clientHeight || 400;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });
  ro.observe(host);

  container.querySelector('[data-mv-reset]')?.addEventListener('click', () => {
    exploded = false;
    cutaway = false;
    container.querySelector('[data-mv-explode]')?.setAttribute('aria-pressed', 'false');
    container.querySelector('[data-mv-cutaway]')?.setAttribute('aria-pressed', 'false');
    if (gltfRoot) {
      gltfRoot.traverse((obj) => {
        if (obj.isMesh && obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            m.clippingPlanes = [];
          });
        }
      });
    }
    selectPart(null);
    if (camera && controls) {
      camera.position.copy(defaultCamPos);
      controls.target.copy(modelCenter);
      controls.update();
    }
  });

  container.querySelector('[data-mv-explode]')?.addEventListener('click', (e) => {
    exploded = !exploded;
    e.currentTarget.setAttribute('aria-pressed', exploded ? 'true' : 'false');
  });

  container.querySelector('[data-mv-cutaway]')?.addEventListener('click', (e) => {
    cutaway = !cutaway;
    e.currentTarget.setAttribute('aria-pressed', cutaway ? 'true' : 'false');
    if (gltfRoot) {
      gltfRoot.traverse((obj) => {
        if (obj.isMesh && obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            m.clippingPlanes = cutaway ? [clipPlane] : [];
            m.side = cutaway ? THREE.DoubleSide : THREE.FrontSide;
          });
        }
      });
    }
  });

  container.querySelector('[data-mv-toggle-pictures]')?.addEventListener('click', () => {
    if (fallbackEl?.classList.contains('hidden')) {
      showFallback('viewer.fallback.noWebgl');
      if (fallbackReasonEl) fallbackReasonEl.textContent = 'Viewing 8-angle model pictures.';
    } else {
      fallbackEl?.classList.add('hidden');
    }
  });

  container.querySelector('[data-mv-try3d]')?.addEventListener('click', () => {
    fallbackEl?.classList.add('hidden');
    if (!renderer) start3D();
  });

  const playBtn = container.querySelector('[data-mv-play]');
  const animSelect = container.querySelector('[data-mv-anim-select]');
  const stepBtn = container.querySelector('[data-mv-step]');

  const activateAnimation = (name, seekTime = null) => {
    if (!mixer) return;
    animationsMap.forEach((act, key) => {
      if (key === name) {
        act.reset();
        act.play();
        if (seekTime !== null) {
          mixer.setTime(seekTime);
        }
      } else {
        act.stop();
      }
    });
  };

  animSelect?.addEventListener('change', (e) => {
    currentAnimName = e.target.value;
    currentStepIdx = 0;
    updateAnimPanel();
    if (playing) activateAnimation(currentAnimName);
  });

  playBtn?.addEventListener('click', () => {
    playing = !playing;
    if (playing) {
      activateAnimation(currentAnimName);
      playBtn.innerHTML = `❚❚ ${escapeHtml(t('viewer.pause'))}`;
    } else {
      playBtn.innerHTML = `▶ ${escapeHtml(t('viewer.play'))}`;
    }
  });

  stepBtn?.addEventListener('click', () => {
    const animMeta = (model.animations ?? []).find((a) => a.name === currentAnimName);
    const steps = animMeta?.steps ?? [];
    if (!steps.length) return;
    currentStepIdx = (currentStepIdx + 1) % steps.length;
    playing = false;
    if (playBtn) playBtn.innerHTML = `▶ ${escapeHtml(t('viewer.play'))}`;
    activateAnimation(currentAnimName, steps[currentStepIdx].time ?? 0);
    updateAnimPanel();
  });

  start3D();

  return () => {
    disposed = true;
    if (rafId) cancelAnimationFrame(rafId);
    ro.disconnect();
    controls?.dispose();
    renderer?.dispose();
  };
}
