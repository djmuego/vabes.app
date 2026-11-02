/** W94 / OWL-NAMES: compact four-perch slot labels (name + profession, no side effects). */

/**
 * @param {{ letter?: string, name?: string, role?: string, controller?: boolean }} member
 * @returns {{ nameText: string, roleText: string, ariaLabel: string }}
 */
export function formatFourPerchSlotLabels(member) {
  const letter = String(member?.letter || '').trim();
  const name = String(member?.name || '').trim();
  const role = String(member?.role || '').trim();
  const nameText = name || letter || '—';
  const roleText = role;
  const parts = [];
  if (letter && name) parts.push(`${letter} · ${name}`);
  else if (name) parts.push(name);
  else if (letter) parts.push(letter);
  if (role) parts.push(role);
  if (member?.controller) parts.push('controller');
  const ariaLabel = parts.join(', ') || nameText;
  return Object.freeze({ nameText, roleText, ariaLabel });
}
