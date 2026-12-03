import { renderPageHeader } from '../components/PageHeader.js';
import { t } from '../i18n.js';
import {
  createLessonInModule,
  deleteLessonInModule,
  getCurrentUser,
  getLessonWithModule,
  getModels,
  getModules,
  getPaths,
  getScenarios,
  getState,
  resolveErrorReport,
  saveAssessmentEdit,
  saveDatasetToDisk,
  saveLessonEdit,
  saveModelEdit,
  savePathEdit,
  saveScenarioEdit,
  updateDraftStatus,
} from '../store.js';
import { downloadFile, escapeHtml, formatDateTime } from '../utils/dom.js';

export function renderStudioPage(ctx) {
  const user = getCurrentUser();
  const state = getState();
  const initialLessonId = ctx.query.get('lesson');
  const initialScenarioId = ctx.query.get('scenario');
  const initialTab = initialScenarioId ? 'scenarios' : 'lessons';

  return {
    title: t('menu.studio'),
    html: `
      ${renderPageHeader({
        backHref: '/home',
        backLabel: user ? t('path.back') : '← Home',
        kicker: 'Editable CMS',
        title: t('menu.studio'),
        subtitle: 'Edit lessons, steps, scenarios, learning paths, 3D model metadata, and assessments live. Export updated JSON or save directly to data/*.json.',
        actionsHtml: `
          <a href="/studio/reports" class="tv-btn-secondary text-xs">Reports (${state.errorReports.filter((r) => r.status === 'open').length})</a>
          <a href="/review" class="tv-btn-secondary text-xs">${escapeHtml(t('menu.review'))} (${state.drafts.length})</a>
        `,
      })}

      <div class="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <div class="flex flex-wrap gap-1.5" id="studio-tabs">
          ${[
            ['lessons', 'Lessons & Steps'],
            ['scenarios', 'Scenarios'],
            ['paths', 'Paths'],
            ['models', '3D Models'],
            ['assessments', 'Assessments'],
          ]
            .map(
              ([id, label]) => `
            <button type="button" data-st-tab="${id}" aria-pressed="${id === initialTab}"
              class="rounded-full border border-line px-3.5 py-1.5 text-xs font-medium text-muted transition hover:text-fg aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-bg">
              ${escapeHtml(label)}
            </button>
          `
            )
            .join('')}
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" id="st-save-disk" class="tv-btn-secondary text-xs" title="Writes edited JSON back to data/*.json via local server">💾 Save all to data/*.json</button>
          <button type="button" id="st-export-json" class="tv-btn-primary text-xs">⬇ Export current JSON</button>
        </div>
      </div>

      <p id="st-toast" class="hidden mb-4 rounded-xl border border-ok/35 bg-emerald-400/10 px-4 py-2.5 text-sm text-ok"></p>
      <div id="studio-workspace"></div>
    `,
    mount: (rootEl) => {
      let activeTab = initialTab;
      const ws = rootEl.querySelector('#studio-workspace');
      const toastEl = rootEl.querySelector('#st-toast');
      const actorName = user?.name ?? 'Editor';

      const showToast = (msg, isError = false) => {
        toastEl.textContent = msg;
        toastEl.classList.remove('hidden', 'border-ok/35', 'bg-emerald-400/10', 'text-ok', 'border-bad/40', 'bg-red-400/10', 'text-bad');
        if (isError) toastEl.classList.add('border-bad/40', 'bg-red-400/10', 'text-bad');
        else toastEl.classList.add('border-ok/35', 'bg-emerald-400/10', 'text-ok');
      };

      const drawTab = () => {
        if (activeTab === 'lessons') renderLessonsTab();
        else if (activeTab === 'scenarios') renderScenariosTab();
        else if (activeTab === 'paths') renderPathsTab();
        else if (activeTab === 'models') renderModelsTab();
        else if (activeTab === 'assessments') renderAssessmentsTab();
      };

      rootEl.querySelector('#studio-tabs')?.addEventListener('click', (e) => {
        const b = e.target.closest('[data-st-tab]');
        if (!b) return;
        activeTab = b.getAttribute('data-st-tab');
        rootEl.querySelectorAll('[data-st-tab]').forEach((btn) => {
          btn.setAttribute('aria-pressed', btn.getAttribute('data-st-tab') === activeTab ? 'true' : 'false');
        });
        drawTab();
      });

      rootEl.querySelector('#st-export-json')?.addEventListener('click', () => {
        const map = {
          lessons: ['modules.json', state.content.modules],
          scenarios: ['scenarios.json', state.content.scenarios],
          paths: ['paths.json', state.content.paths],
          models: ['models.json', { generatedBy: '@tunnelverse/assets-pipeline', models: state.content.models }],
          assessments: ['assessments.json', state.content.assessments],
        };
        const [fname, data] = map[activeTab] ?? ['modules.json', state.content.modules];
        downloadFile(fname, JSON.stringify(data, null, 2));
        showToast(`Exported ${fname}`);
      });

      rootEl.querySelector('#st-save-disk')?.addEventListener('click', async () => {
        try {
          for (const key of ['paths', 'modules', 'assessments', 'scenarios', 'models']) {
            await saveDatasetToDisk(key);
          }
          showToast('Saved paths.json, modules.json, assessments.json, scenarios.json, and models.json directly to disk!');
        } catch (err) {
          showToast(err.message, true);
        }
      });

      // ---------------- TAB 1: LESSONS & STEPS ----------------
      function renderLessonsTab() {
        const modules = getModules();
        let selectedModId = modules[0]?.id;
        let selectedLessonId = modules[0]?.lessons?.[0]?.id;
        if (initialLessonId) {
          const found = getLessonWithModule(initialLessonId);
          if (found) {
            selectedModId = found.module.id;
            selectedLessonId = found.lesson.id;
          }
        }

        const drawEditor = () => {
          const mod = modules.find((m) => m.id === selectedModId) ?? modules[0];
          const lesson = mod?.lessons.find((l) => l.id === selectedLessonId) ?? mod?.lessons?.[0];
          const steps = lesson?.content?.steps ?? [];

          ws.innerHTML = `
            <div class="grid gap-6 lg:grid-cols-[19rem_minmax(0,1fr)]">
              <aside class="tv-card space-y-4 self-start">
                <div>
                  <label class="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">Module</label>
                  <select id="st-mod-sel" class="tv-select">
                    ${modules.map((m) => `<option value="${escapeHtml(m.id)}" ${m.id === mod?.id ? 'selected' : ''}>${escapeHtml(m.title)}</option>`).join('')}
                  </select>
                </div>
                <div>
                  <div class="mb-2 flex items-center justify-between">
                    <span class="text-xs font-semibold uppercase tracking-wider text-muted">Lessons (${mod?.lessons.length ?? 0})</span>
                    <button type="button" id="st-add-lesson" class="text-xs font-semibold text-accent hover:underline">+ New</button>
                  </div>
                  <ul class="space-y-1 max-h-96 overflow-y-auto">
                    ${(mod?.lessons ?? [])
                      .map(
                        (l, i) => `
                      <li>
                        <button type="button" data-st-lesson="${escapeHtml(l.id)}"
                          class="w-full rounded-lg px-3 py-2 text-left text-xs transition ${l.id === lesson?.id ? 'bg-accent text-bg font-semibold' : 'text-muted hover:bg-raised hover:text-fg'}">
                          ${i + 1}. ${escapeHtml(l.title)}
                        </button>
                      </li>
                    `
                      )
                      .join('')}
                  </ul>
                </div>
              </aside>

              ${
                lesson
                  ? `
                <form id="st-lesson-form" class="tv-card space-y-5">
                  <div class="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                    <div>
                      <div class="text-xs font-mono text-muted">${escapeHtml(lesson.id)}</div>
                      <h2 class="text-lg font-bold">${escapeHtml(lesson.title)}</h2>
                    </div>
                    <div class="flex items-center gap-2">
                      <a href="/learn/${encodeURIComponent(lesson.id)}" class="tv-btn-secondary text-xs">Preview lesson →</a>
                      <button type="button" id="st-del-lesson" class="rounded-lg border border-bad/40 px-2.5 py-1.5 text-xs text-bad hover:bg-red-400/10">Delete</button>
                    </div>
                  </div>

                  <div class="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label class="mb-1 block text-xs font-medium">Lesson Title</label>
                      <input id="stl-title" type="text" value="${escapeHtml(lesson.title)}" required class="tv-input" />
                    </div>
                    <div>
                      <label class="mb-1 block text-xs font-medium">Status</label>
                      <select id="stl-draft" class="tv-select">
                        <option value="true" ${lesson.content?.draft !== false ? 'selected' : ''}>Draft (pilot notice shown)</option>
                        <option value="false" ${lesson.content?.draft === false ? 'selected' : ''}>Approved (no draft notice)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label class="mb-1 block text-xs font-medium">Learning Objective</label>
                    <textarea id="stl-obj" rows="2" class="tv-textarea">${escapeHtml(lesson.objective || '')}</textarea>
                  </div>

                  <div class="space-y-3 border-t border-line pt-4">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <h3 class="font-semibold text-sm">Steps (${steps.length})</h3>
                      <div class="flex flex-wrap gap-1.5">
                        <button type="button" data-add-step="text" class="tv-btn-secondary text-xs py-1 px-2.5">+ Text</button>
                        <button type="button" data-add-step="model3d" class="tv-btn-secondary text-xs py-1 px-2.5">+ 3D Model</button>
                        <button type="button" data-add-step="check" class="tv-btn-secondary text-xs py-1 px-2.5">+ Quick Check</button>
                      </div>
                    </div>

                    <div id="stl-steps" class="space-y-4">
                      ${steps
                        .map(
                          (s, idx) => `
                        <div class="rounded-xl border border-line bg-bg/70 p-4 space-y-3" data-step-box="${idx}">
                          <div class="flex items-center justify-between gap-2">
                            <span class="text-xs font-semibold uppercase tracking-wider text-accent">Step ${idx + 1} · ${escapeHtml(s.type)} (${escapeHtml(s.id)})</span>
                            <button type="button" data-del-step="${idx}" class="text-xs text-bad hover:underline">Remove</button>
                          </div>
                          ${
                            s.type === 'text'
                              ? `
                            <input type="text" data-sf="title" value="${escapeHtml(s.title || '')}" placeholder="Step heading" class="tv-input" />
                            <textarea rows="5" data-sf="body" class="tv-textarea">${escapeHtml(s.body || '')}</textarea>
                          `
                              : s.type === 'video'
                                ? `
                            <input type="text" data-sf="title" value="${escapeHtml(s.title || '')}" placeholder="Video title" class="tv-input" />
                            <input type="text" data-sf="src" value="${escapeHtml(s.src || '')}" placeholder="Video path" class="tv-input" />
                            <textarea rows="4" data-sf="transcript" class="tv-textarea">${escapeHtml(s.transcript || '')}</textarea>
                          `
                                : s.type === 'model3d'
                                  ? `
                            <select data-sf="modelId" class="tv-select">
                              ${getModels().map((m) => `<option value="${escapeHtml(m.id)}" ${m.id === s.modelId ? 'selected' : ''}>${escapeHtml(m.title)} (${escapeHtml(m.id)})</option>`).join('')}
                            </select>
                            <input type="text" data-sf="caption" value="${escapeHtml(s.caption || '')}" placeholder="Caption" class="tv-input" />
                            <textarea rows="2" data-sf="description" placeholder="Scene description" class="tv-textarea">${escapeHtml(s.description || '')}</textarea>
                          `
                                  : s.type === 'check'
                                    ? `
                            <input type="text" data-sf="question" value="${escapeHtml(s.question || '')}" placeholder="Question" class="tv-input" />
                            <div class="text-xs text-muted">Options (JSON array of {id, text}):</div>
                            <textarea rows="4" data-sf="optionsJson" class="tv-textarea font-mono text-xs">${escapeHtml(JSON.stringify(s.options ?? [], null, 2))}</textarea>
                            <div class="grid gap-2 sm:grid-cols-2">
                              <input type="text" data-sf="correctCsv" value="${escapeHtml((s.correct ?? []).join(', '))}" placeholder="Correct option IDs (e.g. a, c)" class="tv-input" />
                              <input type="text" data-sf="explanation" value="${escapeHtml(s.explanation || '')}" placeholder="Explanation" class="tv-input" />
                            </div>
                          `
                                    : `<textarea rows="4" data-sf="rawJson" class="tv-textarea font-mono text-xs">${escapeHtml(JSON.stringify(s, null, 2))}</textarea>`
                          }
                        </div>
                      `
                        )
                        .join('')}
                    </div>
                  </div>

                  <div class="flex items-center justify-end gap-3 pt-2">
                    <button type="submit" class="tv-btn-primary">Save lesson changes</button>
                  </div>
                </form>
              `
                  : ''
              }
            </div>
          `;

          ws.querySelector('#st-mod-sel')?.addEventListener('change', (e) => {
            selectedModId = e.target.value;
            selectedLessonId = modules.find((m) => m.id === selectedModId)?.lessons?.[0]?.id;
            drawEditor();
          });

          ws.querySelectorAll('[data-st-lesson]').forEach((btn) => {
            btn.addEventListener('click', () => {
              selectedLessonId = btn.getAttribute('data-st-lesson');
              drawEditor();
            });
          });

          ws.querySelector('#st-add-lesson')?.addEventListener('click', () => {
            const title = window.prompt('New lesson title:');
            if (!title) return;
            const obj = window.prompt('Learning objective:', '') ?? '';
            const created = createLessonInModule(mod.id, title, obj);
            selectedLessonId = created.id;
            showToast(`Created lesson "${created.title}"`);
            drawEditor();
          });

          ws.querySelector('#st-del-lesson')?.addEventListener('click', () => {
            if (window.confirm(`Delete lesson "${lesson.title}"?`)) {
              if (!deleteLessonInModule(mod.id, lesson.id)) {
                showToast('A module must keep at least one lesson.', true);
                return;
              }
              selectedLessonId = mod.lessons[0]?.id;
              showToast('Lesson deleted.');
              drawEditor();
            }
          });

          const collectCurrentSteps = () => {
            return steps.map((orig, idx) => {
              const box = ws.querySelector(`[data-step-box="${idx}"]`);
              if (!box) return orig;
              const next = { ...orig };
              const val = (name) => box.querySelector(`[data-sf="${name}"]`)?.value;
              if (orig.type === 'text') {
                next.title = val('title');
                next.body = val('body');
              } else if (orig.type === 'video') {
                next.title = val('title');
                next.src = val('src');
                next.transcript = val('transcript');
              } else if (orig.type === 'model3d') {
                next.modelId = val('modelId');
                next.caption = val('caption');
                next.description = val('description');
              } else if (orig.type === 'check') {
                next.question = val('question');
                next.options = JSON.parse(val('optionsJson'));
                next.correct = val('correctCsv')
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean);
                next.multiple = next.correct.length > 1;
                next.explanation = val('explanation');
              }
              return next;
            });
          };

          ws.querySelectorAll('[data-add-step]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const tp = btn.getAttribute('data-add-step');
              const updatedSteps = collectCurrentSteps();
              const sid = `step-${Date.now().toString(36).slice(-4)}`;
              if (tp === 'text') updatedSteps.push({ id: sid, type: 'text', title: 'New section', body: 'Write content here.' });
              else if (tp === 'model3d') updatedSteps.push({ id: sid, type: 'model3d', modelId: getModels()[0]?.id ?? 'drill-jumbo', caption: 'Inspect the 3D model.', description: 'Interactive 3D scene.' });
              else if (tp === 'check') updatedSteps.push({ id: sid, type: 'check', question: 'New quick check question?', options: [{ id: 'a', text: 'Option A' }, { id: 'b', text: 'Option B' }], multiple: false, correct: ['a'], explanation: 'Explanation here.' });
              saveLessonEdit(mod.id, lesson.id, { content: { ...lesson.content, steps: updatedSteps } }, actorName);
              drawEditor();
            });
          });

          ws.querySelectorAll('[data-del-step]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const idx = Number(btn.getAttribute('data-del-step'));
              const updatedSteps = collectCurrentSteps().filter((_, i) => i !== idx);
              if (updatedSteps.length === 0) {
                showToast('A lesson must have at least one step.', true);
                return;
              }
              saveLessonEdit(mod.id, lesson.id, { content: { ...lesson.content, steps: updatedSteps } }, actorName);
              drawEditor();
            });
          });

          ws.querySelector('#st-lesson-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            try {
              const updatedSteps = collectCurrentSteps();
              saveLessonEdit(
                mod.id,
                lesson.id,
                {
                  title: ws.querySelector('#stl-title').value.trim(),
                  objective: ws.querySelector('#stl-obj').value.trim(),
                  content: {
                    ...lesson.content,
                    draft: ws.querySelector('#stl-draft').value === 'true',
                    steps: updatedSteps,
                  },
                },
                actorName
              );
              showToast(`Saved "${lesson.title}" (live across paths and lessons)!`);
              drawEditor();
            } catch (err) {
              showToast(`Check JSON formatting: ${err.message}`, true);
            }
          });
        };

        drawEditor();
      }

      // ---------------- TAB 2: SCENARIOS ----------------
      function renderScenariosTab() {
        const scenarios = getScenarios();
        let selectedId = initialScenarioId && scenarios.some((s) => s.id === initialScenarioId) ? initialScenarioId : scenarios[0]?.id;

        const draw = () => {
          const scen = scenarios.find((s) => s.id === selectedId) ?? scenarios[0];
          ws.innerHTML = `
            <div class="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
              <aside class="tv-card space-y-2 self-start">
                <div class="text-xs font-semibold uppercase tracking-wider text-muted mb-2">Scenarios (${scenarios.length})</div>
                ${scenarios
                  .map(
                    (s) => `
                  <button type="button" data-sc-pick="${escapeHtml(s.id)}"
                    class="w-full rounded-lg px-3 py-2 text-left text-xs transition ${s.id === scen?.id ? 'bg-accent text-bg font-semibold' : 'text-muted hover:bg-raised hover:text-fg'}">
                    ${escapeHtml(s.title)}
                  </button>
                `
                  )
                  .join('')}
              </aside>
              ${
                scen
                  ? `
                <form id="st-scen-form" class="tv-card space-y-4">
                  <div class="flex items-center justify-between border-b border-line pb-3">
                    <h2 class="text-lg font-bold">${escapeHtml(scen.title)}</h2>
                    <a href="/scenarios/${encodeURIComponent(scen.id)}" class="tv-btn-secondary text-xs">Preview scenario →</a>
                  </div>
                  <div class="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label class="mb-1 block text-xs font-medium">Title</label>
                      <input id="sts-title" type="text" value="${escapeHtml(scen.title)}" class="tv-input" />
                    </div>
                    <div>
                      <label class="mb-1 block text-xs font-medium">Area</label>
                      <input id="sts-area" type="text" value="${escapeHtml(scen.area)}" class="tv-input" />
                    </div>
                  </div>
                  <div>
                    <label class="mb-1 block text-xs font-medium">Summary</label>
                    <textarea id="sts-summary" rows="2" class="tv-textarea">${escapeHtml(scen.summary)}</textarea>
                  </div>
                  <div>
                    <label class="mb-1 block text-xs font-medium">Decision Nodes (JSON)</label>
                    <textarea id="sts-nodes" rows="16" class="tv-textarea font-mono text-xs">${escapeHtml(JSON.stringify(scen.nodes, null, 2))}</textarea>
                  </div>
                  <div class="flex justify-end">
                    <button type="submit" class="tv-btn-primary">Save scenario</button>
                  </div>
                </form>
              `
                  : ''
              }
            </div>
          `;

          ws.querySelectorAll('[data-sc-pick]').forEach((b) =>
            b.addEventListener('click', () => {
              selectedId = b.getAttribute('data-sc-pick');
              draw();
            })
          );
          ws.querySelector('#st-scen-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            try {
              const nodes = JSON.parse(ws.querySelector('#sts-nodes').value);
              saveScenarioEdit(
                scen.id,
                {
                  ...scen,
                  title: ws.querySelector('#sts-title').value.trim(),
                  area: ws.querySelector('#sts-area').value.trim(),
                  summary: ws.querySelector('#sts-summary').value.trim(),
                  nodes,
                },
                actorName
              );
              showToast(`Saved scenario "${scen.title}"`);
              draw();
            } catch (err) {
              showToast(`Invalid JSON in nodes: ${err.message}`, true);
            }
          });
        };
        draw();
      }

      // ---------------- TAB 3: PATHS ----------------
      function renderPathsTab() {
        const paths = getPaths();
        let selectedId = paths[0]?.id;
        const draw = () => {
          const path = paths.find((p) => p.id === selectedId) ?? paths[0];
          ws.innerHTML = `
            <div class="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
              <aside class="tv-card space-y-2 self-start">
                ${paths
                  .map(
                    (p) => `
                  <button type="button" data-pa-pick="${escapeHtml(p.id)}"
                    class="w-full rounded-lg px-3 py-2 text-left text-xs transition ${p.id === path?.id ? 'bg-accent text-bg font-semibold' : 'text-muted hover:bg-raised hover:text-fg'}">
                    ${escapeHtml(p.title)}
                  </button>
                `
                  )
                  .join('')}
              </aside>
              <form id="st-path-form" class="tv-card space-y-4">
                <div class="flex items-center justify-between border-b border-line pb-3">
                  <h2 class="text-lg font-bold">${escapeHtml(path.title)}</h2>
                  <a href="/paths/${encodeURIComponent(path.id)}" class="tv-btn-secondary text-xs">Open path →</a>
                </div>
                <div class="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label class="mb-1 block text-xs font-medium">Title</label>
                    <input id="stp-title" type="text" value="${escapeHtml(path.title)}" class="tv-input" />
                  </div>
                  <div>
                    <label class="mb-1 block text-xs font-medium">Audience</label>
                    <input id="stp-aud" type="text" value="${escapeHtml(path.audience)}" class="tv-input" />
                  </div>
                </div>
                <div>
                  <label class="mb-1 block text-xs font-medium">Description</label>
                  <textarea id="stp-desc" rows="3" class="tv-textarea">${escapeHtml(path.description)}</textarea>
                </div>
                <div>
                  <label class="mb-1 block text-xs font-medium">Modules & Prerequisites (JSON)</label>
                  <textarea id="stp-mods" rows="12" class="tv-textarea font-mono text-xs">${escapeHtml(JSON.stringify(path.modules, null, 2))}</textarea>
                </div>
                <div class="flex justify-end"><button type="submit" class="tv-btn-primary">Save path</button></div>
              </form>
            </div>
          `;
          ws.querySelectorAll('[data-pa-pick]').forEach((b) =>
            b.addEventListener('click', () => {
              selectedId = b.getAttribute('data-pa-pick');
              draw();
            })
          );
          ws.querySelector('#st-path-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            try {
              const modulesArr = JSON.parse(ws.querySelector('#stp-mods').value);
              savePathEdit(path.id, {
                ...path,
                title: ws.querySelector('#stp-title').value.trim(),
                audience: ws.querySelector('#stp-aud').value.trim(),
                description: ws.querySelector('#stp-desc').value.trim(),
                modules: modulesArr,
              });
              showToast(`Saved path "${path.title}"`);
              draw();
            } catch (err) {
              showToast(`Invalid JSON: ${err.message}`, true);
            }
          });
        };
        draw();
      }

      // ---------------- TAB 4: 3D MODELS ----------------
      function renderModelsTab() {
        const models = getModels();
        let selectedId = models[0]?.id;
        const draw = () => {
          const m = models.find((x) => x.id === selectedId) ?? models[0];
          ws.innerHTML = `
            <div class="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
              <aside class="tv-card space-y-2 self-start">
                ${models
                  .map(
                    (item) => `
                  <button type="button" data-mo-pick="${escapeHtml(item.id)}"
                    class="w-full rounded-lg px-3 py-2 text-left text-xs transition ${item.id === m?.id ? 'bg-accent text-bg font-semibold' : 'text-muted hover:bg-raised hover:text-fg'}">
                    ${escapeHtml(item.title)}
                  </button>
                `
                  )
                  .join('')}
              </aside>
              <form id="st-model-form" class="tv-card space-y-4">
                <div class="flex items-center justify-between border-b border-line pb-3">
                  <h2 class="text-lg font-bold">${escapeHtml(m.title)}</h2>
                  <a href="/library/${encodeURIComponent(m.id)}" class="tv-btn-secondary text-xs">Open in 3D →</a>
                </div>
                <div>
                  <label class="mb-1 block text-xs font-medium">Title</label>
                  <input id="stm-title" type="text" value="${escapeHtml(m.title)}" class="tv-input" />
                </div>
                <div>
                  <label class="mb-1 block text-xs font-medium">Description</label>
                  <textarea id="stm-desc" rows="3" class="tv-textarea">${escapeHtml(m.description)}</textarea>
                </div>
                <div>
                  <label class="mb-1 block text-xs font-medium">Parts Labels & Descriptions (JSON)</label>
                  <textarea id="stm-parts" rows="12" class="tv-textarea font-mono text-xs">${escapeHtml(JSON.stringify(m.parts, null, 2))}</textarea>
                </div>
                <div class="flex justify-end"><button type="submit" class="tv-btn-primary">Save 3D model metadata</button></div>
              </form>
            </div>
          `;
          ws.querySelectorAll('[data-mo-pick]').forEach((b) =>
            b.addEventListener('click', () => {
              selectedId = b.getAttribute('data-mo-pick');
              draw();
            })
          );
          ws.querySelector('#st-model-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            try {
              const parts = JSON.parse(ws.querySelector('#stm-parts').value);
              saveModelEdit(m.id, {
                ...m,
                title: ws.querySelector('#stm-title').value.trim(),
                description: ws.querySelector('#stm-desc').value.trim(),
                parts,
              });
              showToast(`Saved 3D model "${m.title}"`);
              draw();
            } catch (err) {
              showToast(`Invalid JSON: ${err.message}`, true);
            }
          });
        };
        draw();
      }

      // ---------------- TAB 5: ASSESSMENTS ----------------
      function renderAssessmentsTab() {
        const assessments = state.content.assessments;
        let selectedId = assessments[0]?.id;
        const draw = () => {
          const ass = assessments.find((a) => a.id === selectedId) ?? assessments[0];
          ws.innerHTML = `
            <div class="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
              <aside class="tv-card space-y-2 self-start">
                ${assessments
                  .map(
                    (a) => `
                  <button type="button" data-as-pick="${escapeHtml(a.id)}"
                    class="w-full rounded-lg px-3 py-2 text-left text-xs transition ${a.id === ass?.id ? 'bg-accent text-bg font-semibold' : 'text-muted hover:bg-raised hover:text-fg'}">
                    ${escapeHtml(a.title)}
                  </button>
                `
                  )
                  .join('')}
              </aside>
              <form id="st-ass-form" class="tv-card space-y-4">
                <div class="flex items-center justify-between border-b border-line pb-3">
                  <h2 class="text-lg font-bold">${escapeHtml(ass.title)}</h2>
                  <a href="/assess/${encodeURIComponent(ass.pathId)}" class="tv-btn-secondary text-xs">Open assessment →</a>
                </div>
                <div class="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label class="mb-1 block text-xs font-medium">Pass Mark (%)</label>
                    <input id="sta-pass" type="number" value="${ass.passMark}" class="tv-input" />
                  </div>
                  <div>
                    <label class="mb-1 block text-xs font-medium">Time Limit (min)</label>
                    <input id="sta-time" type="number" value="${ass.timeLimitMinutes}" class="tv-input" />
                  </div>
                  <div>
                    <label class="mb-1 block text-xs font-medium">Max Attempts</label>
                    <input id="sta-max" type="number" value="${ass.maxAttempts}" class="tv-input" />
                  </div>
                </div>
                <div>
                  <label class="mb-1 block text-xs font-medium">Question Bank (${ass.bank?.length ?? 0} questions, JSON)</label>
                  <textarea id="sta-bank" rows="16" class="tv-textarea font-mono text-xs">${escapeHtml(JSON.stringify(ass.bank, null, 2))}</textarea>
                </div>
                <div class="flex justify-end"><button type="submit" class="tv-btn-primary">Save assessment</button></div>
              </form>
            </div>
          `;
          ws.querySelectorAll('[data-as-pick]').forEach((b) =>
            b.addEventListener('click', () => {
              selectedId = b.getAttribute('data-as-pick');
              draw();
            })
          );
          ws.querySelector('#st-ass-form')?.addEventListener('submit', (e) => {
            e.preventDefault();
            try {
              const bank = JSON.parse(ws.querySelector('#sta-bank').value);
              saveAssessmentEdit(ass.id, {
                ...ass,
                passMark: Number(ws.querySelector('#sta-pass').value) || 70,
                timeLimitMinutes: Number(ws.querySelector('#sta-time').value) || 30,
                maxAttempts: Number(ws.querySelector('#sta-max').value) || 3,
                bank,
              });
              showToast(`Saved assessment "${ass.title}"`);
              draw();
            } catch (err) {
              showToast(`Invalid JSON: ${err.message}`, true);
            }
          });
        };
        draw();
      }

      drawTab();
    },
  };
}

export function renderStudioReportsPage() {
  const reports = getState().errorReports;
  return {
    title: 'Step error reports',
    html: `
      ${renderPageHeader({
        backHref: '/studio',
        backLabel: `← ${t('menu.studio')}`,
        title: 'Learner step error reports',
      })}
      <div id="sr-list" class="space-y-3">
        ${
          reports.length === 0
            ? `<div class="tv-card text-sm text-muted">No error reports submitted yet.</div>`
            : reports
                .map(
                  (r) => `
                <div class="tv-card flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div class="text-xs text-muted">${escapeHtml(r.lessonId)} · step ${escapeHtml(r.stepId)} · ${escapeHtml(formatDateTime(r.createdAt))}</div>
                    <p class="mt-1 text-sm">${escapeHtml(r.message)}</p>
                  </div>
                  <div class="flex items-center gap-2">
                    <a href="/studio?lesson=${encodeURIComponent(r.lessonId)}" class="tv-btn-secondary text-xs">Edit lesson</a>
                    ${
                      r.status === 'open'
                        ? `<button type="button" data-res-rep="${escapeHtml(r.id)}" class="tv-btn-primary text-xs">Mark resolved</button>`
                        : `<span class="text-xs font-semibold text-ok">Resolved</span>`
                    }
                  </div>
                </div>
              `
                )
                .join('')
        }
      </div>
    `,
    mount: (rootEl) => {
      rootEl.querySelector('#sr-list')?.addEventListener('click', (e) => {
        const b = e.target.closest('[data-res-rep]');
        if (!b) return;
        resolveErrorReport(b.getAttribute('data-res-rep'));
        b.replaceWith(Object.assign(document.createElement('span'), { className: 'text-xs font-semibold text-ok', textContent: 'Resolved' }));
      });
    },
  };
}

export function renderReviewPage() {
  const drafts = getState().drafts;
  return {
    title: t('menu.review'),
    html: `
      ${renderPageHeader({
        backHref: '/home',
        backLabel: t('path.back'),
        title: t('menu.review'),
        subtitle: 'Approve or request changes on edited lessons and scenarios before learners see them.',
        actionsHtml: `<a href="/review/packs" class="tv-btn-secondary text-xs">Review packs</a>`,
      })}
      <div id="rev-list" class="space-y-3">
        ${
          drafts.length === 0
            ? `<div class="tv-card text-sm text-muted">No pending drafts yet. Edit a lesson or scenario in <a href="/studio" class="text-accent underline">Content studio</a> to create one.</div>`
            : drafts
                .map(
                  (d) => `
                <div class="tv-card flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span class="rounded-full border border-line px-2 py-0.5 text-[11px] uppercase">${escapeHtml(d.kind)} · ${escapeHtml(d.status)}</span>
                    <h2 class="mt-1 font-semibold">${escapeHtml(d.title)}</h2>
                    <div class="text-xs text-muted">Updated by ${escapeHtml(d.updatedBy || 'Editor')} · ${escapeHtml(formatDateTime(d.updatedAt))}</div>
                  </div>
                  <div class="flex items-center gap-2">
                    <button type="button" data-rev-approve="${escapeHtml(d.id)}" class="tv-btn-primary text-xs">Approve</button>
                    <button type="button" data-rev-reject="${escapeHtml(d.id)}" class="tv-btn-secondary text-xs">Needs work</button>
                  </div>
                </div>
              `
                )
                .join('')
        }
      </div>
    `,
    mount: (rootEl) => {
      rootEl.querySelector('#rev-list')?.addEventListener('click', (e) => {
        const app = e.target.closest('[data-rev-approve]');
        const rej = e.target.closest('[data-rev-reject]');
        if (app) {
          updateDraftStatus(app.getAttribute('data-rev-approve'), 'approved');
          window.location.reload();
        } else if (rej) {
          updateDraftStatus(rej.getAttribute('data-rev-reject'), 'changes_requested');
          window.location.reload();
        }
      });
    },
  };
}

export function renderReviewPacksPage(ctx) {
  const paths = getPaths();
  const pathId = ctx.params?.pathId;
  if (pathId) {
    const p = paths.find((x) => x.id === pathId);
    if (!p) return { title: 'Pack not found', html: renderPageHeader({ backHref: '/review/packs', backLabel: '← Packs', title: 'Not found' }) };
    const mods = getModules().filter((m) => p.modules.some((pm) => pm.moduleId === m.id));
    return {
      title: `Review pack: ${p.title}`,
      html: `
        ${renderPageHeader({ backHref: '/review/packs', backLabel: '← Review packs', title: p.title, subtitle: p.description })}
        <div class="space-y-4">
          ${mods
            .map(
              (m) => `
            <div class="tv-card space-y-2">
              <h2 class="font-bold">${escapeHtml(m.title)}</h2>
              <ul class="space-y-1 text-sm text-muted">
                ${m.lessons.map((l) => `<li>• <a href="/learn/${encodeURIComponent(l.id)}" class="text-fg hover:text-accent">${escapeHtml(l.title)}</a> — ${escapeHtml(l.objective || '')}</li>`).join('')}
              </ul>
            </div>
          `
            )
            .join('')}
        </div>
      `,
    };
  }

  return {
    title: 'Review packs',
    html: `
      ${renderPageHeader({ backHref: '/review', backLabel: `← ${t('menu.review')}`, title: 'Curriculum review packs' })}
      <div class="grid gap-4 md:grid-cols-2">
        ${paths
          .map(
            (p) => `
          <a href="/review/packs/${encodeURIComponent(p.id)}" class="tv-card hover:border-line-strong">
            <h2 class="font-bold text-lg">${escapeHtml(p.title)}</h2>
            <p class="mt-1 text-sm text-muted">${escapeHtml(p.description)}</p>
          </a>
        `
          )
          .join('')}
      </div>
    `,
  };
}
