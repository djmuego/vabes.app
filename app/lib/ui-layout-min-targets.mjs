/** AUD-21 part 1: minimum interactive target sizes for dashboard sections. */

export const AUD21_MIN_TARGET_PX = 32;
export const AUD21_COARSE_TARGET_PX = 40;

/** CSS appended to index.html (scoped to dashboard shell, not home frozen). */
export const AUD21_MIN_TARGET_CSS = `/* AUD-21-P1 min interactive targets */
#dock .seg button,.pg .pw,.abar input[type=text],.jrn .btn,.batch-dialog .btn,.settings-tab,.settings-toggle input[type=checkbox]{min-height:32px}
.top-actions .ibtn,.header-sys-sensor,.chats-vsc-sidebar-voice .chats-vsc-sidebar-voice-btn{min-width:32px;min-height:32px}
.chats-vsc-editor .ppl-planning-attach-btn,.chats-vsc-compose-overflow-btn,.chats-vsc-agent-add-btn,.chats-vsc-thread-chip,.chats-vsc-cli-btn,.chats-terminal-icon,.ppl-hub-cycle-cell{min-height:32px;min-width:32px}
.ppl-hub-cycle-cell--empty{min-height:32px}
body.dashboard-sec-chats .chats-vsc-sidebar .chats-vsc-orchestrator-row{padding-left:8px;padding-right:8px}
body.dashboard-sec-chats .chats-vsc-bottom-dock__compose .ppl-planning-compose-bar{padding-left:8px;padding-right:8px}
.header-sys-sensor[data-sensor="disk"].header-sys-sensor--warn{color:var(--warn,#e6b450)}
@media (pointer:coarse){
 #dock .seg button,.pg .pw,.chats-vsc-editor .ppl-planning-attach-btn,.top-actions .ibtn{min-height:40px;min-width:40px}
}`;

/**
 * @param {string} cssText
 */
export function findSubMinTargetRules(cssText, minPx = AUD21_MIN_TARGET_PX) {
  const hits = [];
  const re = /([^{]+)\{([^}]+)\}/g;
  let m;
  while ((m = re.exec(cssText))) {
    const block = m[2];
    if (/pointer:\s*coarse/i.test(m[0])) continue;
    const minH = block.match(/min-height:\s*(\d+)px/);
    const h = block.match(/(?:^|;)height:\s*(\d+)px/);
    const w = block.match(/(?:^|;)width:\s*(\d+)px/);
    for (const [, v] of [minH, h].filter(Boolean)) {
      if (Number(v) > 0 && Number(v) < minPx) hits.push({ selector: m[1].trim().slice(0, 80), px: Number(v), kind: 'height' });
    }
    if (w && Number(w[1]) > 0 && Number(w[1]) < minPx && /btn|button|ibtn/i.test(m[1])) {
      hits.push({ selector: m[1].trim().slice(0, 80), px: Number(w[1]), kind: 'width' });
    }
  }
  return hits;
}