/** Canonical CSS fragments for the project page header (embed must match exactly). */

export const PPL_HEADER_RULE =
  '.ppl-header{display:grid;grid-template-columns:minmax(320px,1fr) fit-content(50%);gap:16px 24px;padding:18px 20px;border:1px solid var(--line);border-radius:14px;background:var(--card)}';

export const PPL_HEADER_STATS_RULE =
  '.ppl-header-stats{display:flex;flex-wrap:wrap;min-width:0;gap:8px 18px;margin:0;font-size:12px}';

export const PPL_HEADER_STATS_ITEM_RULE = '.ppl-header-stats>div{min-width:0}';

export const PPL_HEADER_STATS_DD_RULE =
  '.ppl-header-stats dd{margin:0;font:600 15px/1.2 var(--sans);overflow-wrap:break-word;max-width:48ch}';

export const PPL_PROJECT_NAME_WRAP_RULE = '.ppl-project-name{overflow-wrap:break-word}';

export const PPL_PROJECT_INSTRUCTIONS_WRAP_RULE =
  '.ppl-project-instructions{margin:10px 0 0;font-size:13px;line-height:1.65;color:var(--ink);overflow-wrap:break-word;white-space:pre-wrap}';

/** Grid/flex rows under .ppl-* that still use an auto-sized column with owner text (audit only). */
export const PPL_SIMILAR_AUTO_TEXT_LAYOUTS = [
  '.project-head — grid minmax(0,1fr) auto; identity block can shrink like the old .ppl-header',
  '.ppl-planning-msg — grid minmax(0,1fr) auto; second column is metadata, not a long sentence',
  '.ppl-cycle — mixed auto columns; values are short status chips',
];