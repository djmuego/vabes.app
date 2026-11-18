type AvailabilityEnvironment = {
  document: Document;
  media: MediaQueryList;
  Mutation: typeof MutationObserver;
  Intersection: typeof IntersectionObserver | null;
};

/** CSS supplies the motion clock; observers only gate whether it can run. */
export function observeSiteMachineryAvailability(
  host: Element,
  report: (available: boolean) => void,
  environment: AvailabilityEnvironment = {
    document,
    media: window.matchMedia('(prefers-reduced-motion: reduce)'),
    Mutation: MutationObserver,
    Intersection: typeof IntersectionObserver === 'undefined' ? null : IntersectionObserver,
  },
): () => void {
  const { document: doc, media, Mutation, Intersection } = environment;
  let visible = !Intersection;
  let previous: boolean | undefined;
  let disposed = false;
  const refresh = () => {
    if (disposed) return;
    const available = visible && !doc.hidden && !media.matches && doc.documentElement.dataset.hubAnimation !== 'off';
    if (available !== previous) { previous = available; report(available); }
  };
  const mutation = new Mutation(refresh);
  mutation.observe(doc.documentElement, { attributes: true, attributeFilter: ['data-hub-animation'] });
  const intersection = Intersection ? new Intersection(entries => {
    for (const entry of entries) if (entry.target === host) visible = entry.isIntersecting;
    refresh();
  }) : null;
  intersection?.observe(host);
  doc.addEventListener('visibilitychange', refresh);
  media.addEventListener('change', refresh);
  refresh();
  return () => {
    disposed = true;
    mutation.disconnect();
    intersection?.disconnect();
    doc.removeEventListener('visibilitychange', refresh);
    media.removeEventListener('change', refresh);
  };
}
