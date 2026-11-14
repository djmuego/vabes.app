/**
 * Knowledge library subsections (W159/W172). Link cards support server preview metadata.
 */

/** @typedef {'repository'|'article'|'link'} KnowledgeLinkKind */

/**
 * @typedef {{
 *   url: string,
 *   title: string,
 *   description?: string,
 *   kind: KnowledgeLinkKind,
 *   subsectionId: string,
 *   previewedAt?: string,
 *   previewSource?: 'og'|'title'|'fallback',
 * }} KnowledgeLinkCardDraft
 */

/** Subsections that accept HTTPS links with auto title/description preview. */
export const KNOWLEDGE_LINK_SUBSECTIONS = Object.freeze([
  {
    id: 'knowledge-repos',
    folder: 'knowledge/repos/',
    labelRu: 'Репозитории',
    labelEn: 'Repositories',
    defaultKind: 'repository',
    wantsDescription: false,
  },
  {
    id: 'knowledge-methodologies',
    folder: 'knowledge/methodologies/',
    labelRu: 'Методики',
    labelEn: 'Methodologies',
    defaultKind: 'article',
    wantsDescription: true,
  },
  {
    id: 'knowledge-stacks',
    folder: 'knowledge/stacks/',
    labelRu: 'Стеки',
    labelEn: 'Stacks',
    defaultKind: 'link',
    wantsDescription: true,
  },
  {
    id: 'knowledge-prompts',
    folder: 'knowledge/prompts/',
    labelRu: 'Промпты',
    labelEn: 'Prompts',
    defaultKind: 'article',
    wantsDescription: true,
  },
]);

export function knowledgeSubsectionById(id) {
  return KNOWLEDGE_LINK_SUBSECTIONS.find((s) => s.id === id) || null;
}

/**
 * Map preview API result into a subsection card draft.
 * @param {string} subsectionId
 * @param {{ url: string, title: string, description?: string, kind: KnowledgeLinkKind }} preview
 */
export function knowledgeLinkCardFromPreview(subsectionId, preview) {
  const sub = knowledgeSubsectionById(subsectionId);
  return {
    url: preview.url,
    title: preview.title,
    description: preview.description,
    kind: preview.kind || sub?.defaultKind || 'link',
    subsectionId,
    previewedAt: new Date().toISOString(),
    previewSource: 'og',
  };
}
