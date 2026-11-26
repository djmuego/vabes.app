const previousKeys = new Set(['pulsatoria', 'katusha.halp']);
export const targetKey = 'katusha-help';
const displayName = 'Катюша Help';
const appearancePrefix = 'tb6.chats.project.appearance.v1.';
const scopeVariables = [
  'VABES_MCP_ALLOWED_PROJECTS',
  'VABES_MCP_STATUS_PROJECTS',
  'VABES_MCP_WORKSPACE_PROJECT',
];

function projectKey(value) {
  return previousKeys.has(value) ? targetKey : value;
}

function updateScope(value) {
  return typeof value === 'string'
    ? value.split(',').map(part => {
        const key = part.trim();
        return previousKeys.has(key) ? part.replace(key, targetKey) : part;
      }).join(',')
    : value;
}

function migrateUiSettings(settings) {
  const migrated = { ...settings };
  for (const key of previousKeys) {
    const oldSetting = appearancePrefix + encodeURIComponent(key);
    if (!Object.hasOwn(migrated, oldSetting)) continue;
    const newSetting = appearancePrefix + targetKey;
    if (Object.hasOwn(migrated, newSetting) && migrated[newSetting] !== migrated[oldSetting]) {
      throw new Error('conflicting Katusha Help appearance settings');
    }
    migrated[newSetting] = migrated[oldSetting];
    delete migrated[oldSetting];
  }
  for (const key of ['project.key', 'chats.project.key']) {
    if (Object.hasOwn(migrated, key)) migrated[key] = projectKey(migrated[key]);
  }
  return migrated;
}

/** Rehearse on explicit snapshots. This module has no runtime or filesystem entry point. */
export function migrateFixture(bundle) {
  const { lanes: snapshot, chats, uiSettings, mcpEnv, userRegistry } = bundle;
  const projects = { ...snapshot.projects };
  if (!Object.hasOwn(projects, 'pulsatoria') || Object.hasOwn(projects, targetKey)) {
    throw new Error('expected one legacy Katusha Help entry and no target entry');
  }
  if (Object.hasOwn(projects, 'katusha.halp') || userRegistry.projects.some(p => p.key === targetKey)) {
    throw new Error('conflicting Katusha Help project key');
  }
  projects[targetKey] = { ...projects.pulsatoria, name: displayName };
  delete projects.pulsatoria;

  const overlayProjects = userRegistry.projects.map(p => {
    const key = projectKey(p.key);
    return key === p.key ? p : { ...p, key, name: displayName };
  });
  if (new Set(overlayProjects.map(p => p.key)).size !== overlayProjects.length) {
    throw new Error('conflicting Katusha Help overlay entries');
  }
  const env = { ...mcpEnv };
  for (const name of scopeVariables) {
    if (Object.hasOwn(env, name)) env[name] = updateScope(env[name]);
  }

  return {
    ...bundle,
    lanes: {
      ...snapshot,
      projects,
      lanes: snapshot.lanes.map(lane => {
        const key = projectKey(lane.key);
        return key === lane.key ? lane : { ...lane, key, project: displayName };
      }),
    },
    chats: chats.map(chat => ({ ...chat, project: projectKey(chat.project) })),
    uiSettings: migrateUiSettings(uiSettings),
    mcpEnv: env,
    userRegistry: {
      ...userRegistry,
      projects: overlayProjects,
      cycles: userRegistry.cycles.map(cycle => ({ ...cycle, project: projectKey(cycle.project) })),
    },
  };
}
