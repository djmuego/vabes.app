/** VS Code–style chat: distinct visual identity per subscription CLI channel. */
export const CHATS_CHANNEL_SKINS = Object.freeze({
  cursor: {
    id: 'cursor',
    accent: '#0078d4',
    composeBorder: '#3794ff',
    railGlow: 'rgba(0, 120, 212, 0.35)',
    glyph: '▣',
    labelRu: 'Cursor',
    labelEn: 'Cursor',
  },
  codex: {
    id: 'codex',
    accent: '#10a37f',
    composeBorder: '#1ed4a8',
    railGlow: 'rgba(16, 163, 127, 0.35)',
    glyph: '◈',
    labelRu: 'Codex',
    labelEn: 'Codex',
  },
  claude: {
    id: 'claude',
    accent: '#d97757',
    composeBorder: '#e8a088',
    railGlow: 'rgba(217, 119, 87, 0.4)',
    glyph: '✳',
    labelRu: 'Claude Code',
    labelEn: 'Claude Code',
  },
});

/** @param {string} [id] */
export function normalizeChatsChannelId(id) {
  const s = String(id || 'cursor').toLowerCase();
  return Object.prototype.hasOwnProperty.call(CHATS_CHANNEL_SKINS, s) ? s : 'cursor';
}

/** @param {string} [id] @param {'ru'|'en'} [language] */
export function chatsChannelSkinLabel(id, language = 'ru') {
  const skin = CHATS_CHANNEL_SKINS[normalizeChatsChannelId(id)];
  return language === 'en' ? skin.labelEn : skin.labelRu;
}
