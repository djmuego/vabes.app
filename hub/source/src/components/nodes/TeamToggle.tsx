export function TeamToggle({ open, count, label, onToggle }: { open: boolean; count: number; label: string; onToggle: () => void }) {
  if (!count) return null;
  return (
    <button
      type="button"
      className="gx-team-toggle nodrag nopan"
      aria-expanded={open}
      aria-label={`Состав · «${label}»`}
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
    >
      <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true"><path d="M2 4h2m2 0h8M2 8h2m2 0h8m-12 4h2m2 0h8" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" /></svg>
      <span>Состав</span>
      <b>{count}</b>
      <svg viewBox="0 0 12 12" width="12" height="12" fill="none" aria-hidden="true"><path d="m3 4.5 3 3 3-3" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.4" /></svg>
    </button>
  );
}
