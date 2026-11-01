/** Canonical owl-chat wake list — keep in sync with app/owl-chat.js wakeNames(). */

export function assertOwlChatWakeNamesWiring(owlChatSource) {
  const src = String(owlChatSource || '');
  if (!src.includes('VabesOwlWakeNames') || !src.includes('buildOwlChatWakeNames')) {
    throw new Error('owl-chat wakeNames must delegate to VabesOwlWakeNames.buildOwlChatWakeNames');
  }
  if (/function wakeNames\(\)\{[^}]*['"]вайбис['"]/.test(src)) {
    throw new Error('owl-chat must not duplicate inline вайбис; use buildOwlChatWakeNames');
  }
}
