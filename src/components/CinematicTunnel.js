import { escapeHtml } from '../utils/dom.js';

export const TUNNEL_CYCLE_PHASES = [
  {
    id: 'drill',
    title: 'Drill',
    caption: 'The drill jumbo drills the face to the drill pattern: dozens of holes, each to its planned angle and depth.',
  },
  {
    id: 'charge',
    title: 'Charge',
    caption: 'The jumbo backs away. The holes are charged with explosives and connected; everyone clears the area.',
  },
  {
    id: 'blast',
    title: 'Blast',
    caption: 'The round is fired. Ventilation clears the fumes and dust before anyone goes back in.',
  },
  {
    id: 'muck',
    title: 'Muck out',
    caption: 'The loader removes the blasted rock (the muck) and scales loose rock from the new face.',
  },
  {
    id: 'shotcrete',
    title: 'Shotcrete',
    caption: 'Sprayed concrete seals the freshly exposed rock within the round, before the ground can loosen.',
  },
  {
    id: 'bolt',
    title: 'Rock bolts',
    caption: 'Rock bolts pin the rock around the opening, so the ground supports itself.',
  },
  {
    id: 'advance',
    title: 'Advance',
    caption: 'One round deeper. The cycle starts again at the new face.',
  },
];

function renderTunnelSvgPoster() {
  const scales = [1, 0.78, 0.6, 0.46, 0.35, 0.26, 0.19];
  const archPath = (s) => {
    const x1 = 200 - 190 * s;
    const x2 = 200 + 190 * s;
    const yb = 150 + 150 * s;
    const yt = 150 + 30 * s;
    return `M${x1} ${yb} V${yt} A${190 * s} ${110 * s} 0 0 1 ${x2} ${yt} V${yb}`;
  };
  return `
    <svg viewBox="0 0 400 300" class="absolute inset-0 h-full w-full" aria-hidden="true">
      <defs>
        <radialGradient id="tv-face-glow" cx="50%" cy="50%" r="38%">
          <stop offset="0" stop-color="#f5a524" stop-opacity="0.45" />
          <stop offset="1" stop-color="#f5a524" stop-opacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="300" fill="#080c11" />
      <rect width="400" height="300" fill="url(#tv-face-glow)" />
      <line x1="10" y1="300" x2="200" y2="150" stroke="#33445a" stroke-width="1" />
      <line x1="390" y1="300" x2="200" y2="150" stroke="#33445a" stroke-width="1" />
      <line x1="10" y1="180" x2="200" y2="150" stroke="#33445a" stroke-width="1" />
      <line x1="390" y1="180" x2="200" y2="150" stroke="#33445a" stroke-width="1" />
      ${scales
        .map(
          (s, idx) =>
            `<path class="tunnel-rib" style="animation-delay:${((scales.length - idx) * 0.4).toFixed(1)}s" d="${archPath(s)}" fill="none" stroke="${idx === 0 ? '#33445a' : '#f5a524'}" stroke-opacity="${idx === 0 ? 1 : (0.2 + idx * 0.1).toFixed(2)}" stroke-width="${idx === 0 ? 3 : (2.2 - idx * 0.2).toFixed(1)}" />`
        )
        .join('')}
      <g class="headlamp">
        <path d="M110 300 L200 150 L290 300 Z" fill="#f5a524" fill-opacity="0.06" />
      </g>
    </svg>
  `;
}

export function renderCinematicTunnel() {
  const buttons = TUNNEL_CYCLE_PHASES.filter((p) => p.id !== 'advance');
  return `
    <div class="stage relative aspect-[4/3] overflow-hidden rounded-3xl border border-line bg-bg" data-testid="tunnel-hero" data-cinematic-stage>
      ${renderTunnelSvgPoster()}
      <div class="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_50%,rgb(0_0_0/0.6)_100%)]"></div>
      <p class="pointer-events-none absolute left-3 top-3 rounded-full bg-black/50 px-2.5 py-1 text-[10px] uppercase tracking-[0.18em] text-white/75">
        Drill and blast · one round
      </p>
      <button type="button" data-cycle-play class="absolute right-3 top-3 rounded-full border border-white/25 bg-black/55 px-3 py-1 text-xs font-semibold text-white backdrop-blur hover:border-accent">
        ▶ Auto-cycle
      </button>

      <div class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/65 to-transparent px-4 pb-3.5 pt-10">
        <ol class="flex flex-wrap gap-1.5" aria-label="Steps of the cycle">
          ${buttons
            .map(
              (ph, i) => `
            <li>
              <button type="button" data-cycle-step="${i}" aria-current="${i === 0 ? 'step' : 'false'}"
                class="rounded-full border border-white/20 px-2.5 py-0.5 text-[11px] font-semibold text-white/80 transition hover:border-accent hover:text-white aria-[current=step]:border-accent aria-[current=step]:bg-accent aria-[current=step]:text-bg">
                ${i + 1}. ${escapeHtml(ph.title)}
              </button>
            </li>
          `
            )
            .join('')}
        </ol>
        <p class="mt-2 min-h-[2.6rem] text-sm leading-snug text-white/90" data-testid="cinematic-caption" data-cycle-caption>
          <span class="font-semibold text-accent">${escapeHtml(buttons[0].title)}.</span> ${escapeHtml(buttons[0].caption)}
        </p>
      </div>
    </div>
  `;
}

export function bindCinematicTunnel(rootEl) {
  const stage = rootEl.querySelector('[data-cinematic-stage]');
  if (!stage) return () => {};
  const phases = TUNNEL_CYCLE_PHASES.filter((p) => p.id !== 'advance');
  const captionEl = stage.querySelector('[data-cycle-caption]');
  const playBtn = stage.querySelector('[data-cycle-play]');
  let idx = 0;
  let timer = null;

  const setPhase = (nextIdx) => {
    idx = (nextIdx + phases.length) % phases.length;
    const ph = phases[idx];
    stage.querySelectorAll('[data-cycle-step]').forEach((b) => {
      b.setAttribute('aria-current', Number(b.getAttribute('data-cycle-step')) === idx ? 'step' : 'false');
    });
    if (captionEl) {
      captionEl.innerHTML = `<span class="font-semibold text-accent">${escapeHtml(ph.title)}.</span> ${escapeHtml(ph.caption)}`;
    }
  };

  stage.querySelectorAll('[data-cycle-step]').forEach((b) => {
    b.addEventListener('click', () => {
      setPhase(Number(b.getAttribute('data-cycle-step')));
    });
  });

  const stopAuto = () => {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    if (playBtn) playBtn.textContent = '▶ Auto-cycle';
  };

  playBtn?.addEventListener('click', () => {
    if (timer) {
      stopAuto();
    } else {
      if (playBtn) playBtn.textContent = '❚❚ Pause';
      timer = setInterval(() => setPhase(idx + 1), 3500);
    }
  });

  return stopAuto;
}
