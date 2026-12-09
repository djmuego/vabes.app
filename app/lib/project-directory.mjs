import path from 'node:path';

/**
 * Project root for status, chats and the connector.
 * A saved folder wins. Otherwise the parent of a `.dispatch` status file.
 * A missing stat snapshot is not a missing folder: this does not call stat.
 * @param {{ folder?: string, statusFile?: string } | null | undefined} project
 * @returns {string}
 */
export function projectDirectory(project) {
  const folder = typeof project?.folder === 'string' ? project.folder.trim() : '';
  if (folder) return folder;
  const statusFile = typeof project?.statusFile === 'string' ? project.statusFile.trim() : '';
  if (!statusFile) return '';
  const dispatch = path.dirname(statusFile);
  if (path.basename(dispatch).toLowerCase() !== '.dispatch') return '';
  const root = path.dirname(dispatch);
  return root && root !== dispatch ? root : '';
}
