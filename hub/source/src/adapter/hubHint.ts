export const HUB_NO_ITERATION_HINT =
  'Сейчас никто не в итерации: циклы ждут задач или паузу между итерациями';

export function hubNoIterationHint(
  working: number | null | undefined,
  idle: number | null | undefined,
): string | null {
  const w = working ?? 0;
  const i = idle ?? 0;
  if (w === 0 && i > 0) return HUB_NO_ITERATION_HINT;
  return null;
}