import { t } from '../i18n.js';
import { getPilotApproval } from '../store.js';
import { escapeHtml } from '../utils/dom.js';

export function renderDraftNotice({ kind = 'learn', draft = true } = {}) {
  if (!draft) return '';
  const pilot = getPilotApproval();
  if (pilot) {
    const key = kind === 'assess' ? 'assess.pilot' : kind === 'scenario' ? 'scen.pilot' : 'learn.pilot';
    const text = t(key, { by: pilot.approvedBy, on: pilot.approvedOn });
    return `
      <div class="mb-5 rounded-2xl border border-amber-400/25 bg-amber-400/10 px-4 py-3 text-sm text-amber-200" role="note">
        <span class="font-semibold text-amber-300">Pilot draft:</span> ${escapeHtml(text)}
      </div>
    `;
  }
  const fallbackKey = kind === 'assess' ? 'assess.draftNote' : kind === 'scenario' ? 'scen.draft' : 'learn.draft';
  return `
    <div class="mb-5 rounded-2xl border border-amber-400/25 bg-amber-400/10 px-4 py-3 text-sm text-amber-200" role="note">
      ${escapeHtml(t(fallbackKey))}
    </div>
  `;
}
