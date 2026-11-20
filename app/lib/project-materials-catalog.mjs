/** A presentation projection over an already authorized, project-bound server snapshot.
 * This module performs no I/O and is not an authorization boundary. */
export const MATERIALS_CATEGORIES = Object.freeze(['prompts','skills','methodologies','owner-prompts','repos','stacks']);
const OLD_IDS = Object.freeze(Object.fromEntries(MATERIALS_CATEGORIES.map(id=>[`knowledge-${id}`,id])));
const ID = /^[a-z0-9][a-z0-9_-]{0,63}$/i;
const TOKEN = /^[a-z0-9][a-z0-9._:-]{0,127}$/i;
const STATES = new Set(['available','missing','unavailable']);
const KINDS = new Set(['file','reference']);
const text = (value, max) => typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0,max) : '';

export function materialsCategoryForLegacyId(id) { return typeof id === 'string' && Object.hasOwn(OLD_IDS,id) ? OLD_IDS[id] : null; }

/** The caller must obtain snapshot from a server enforcing project and owner access. */
export function projectMaterialsView({ projectId, snapshot, category = 'all', query = '', includeOwner = false } = {}) {
  const unavailable = () => ({ projectId: ID.test(projectId || '') ? projectId : null, state:'unavailable', items:[] });
  if (typeof projectId !== 'string' || !ID.test(projectId) || !snapshot || snapshot.projectId !== projectId || snapshot.state !== 'ready' || !Array.isArray(snapshot.items)) return unavailable();
  if (category !== 'all' && !MATERIALS_CATEGORIES.includes(category)) return unavailable();
  const selected = [];
  const ids = new Set();
  for (const item of snapshot.items) {
    if (!item || item.projectId !== projectId || (typeof item.id !== 'string' || !ID.test(item.id)) || ids.has(item.id) || !MATERIALS_CATEGORIES.includes(item.category) || !STATES.has(item.sourceState) || !KINDS.has(item.kind)) return unavailable();
    ids.add(item.id);
    const title=text(item.title,160), description=text(item.description,500);
    if (!title || !Array.isArray(item.tags) || item.tags.some(tag=>typeof tag !== 'string')) return unavailable();
    const tags=item.tags.map(tag=>text(tag,60)).filter(Boolean).slice(0,20);
    if (item.sourceState === 'available' && (typeof item.openId !== 'string' || !TOKEN.test(item.openId))) return unavailable();
    const ownerOnly = item.category === 'owner-prompts' || item.visibility === 'owner';
    if (item.visibility !== 'project' && item.visibility !== 'owner') return unavailable();
    if (ownerOnly && !(snapshot.ownerAuthorized === true && includeOwner === true)) continue;
    selected.push({id:item.id,category:item.category,title,description,tags,kind:item.kind,sourceState:item.sourceState,
      open: item.sourceState === 'available' ? {kind:item.kind,id:item.openId} : null});
  }
  const q=typeof query === 'string' ? query.trim().toLocaleLowerCase() : '';
  const visible=selected.filter(item=>(category === 'all' || item.category === category) && (!q || [item.id,item.title,item.description,...item.tags].some(value=>value.toLocaleLowerCase().includes(q))));
  return {projectId,state:visible.length ? 'ready' : selected.length ? 'no-results' : 'empty',items:visible};
}
