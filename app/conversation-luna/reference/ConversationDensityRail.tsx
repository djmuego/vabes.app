import type { ReactNode } from 'react';
import type { ThemeColors } from '../theme/tokens';
import { railBlocks, type ConversationRailData, type RailBlock } from './conversation-rail';
import { CONVERSATION_LABELS as L } from './labels';

/**
 * The reference's information density on the Разговор screen (S2-07): sensors, spending,
 * agent slots, hotkeys. Which blocks exist is decided by railBlocks (conversation-rail.ts);
 * this file only draws them, and shows only numbers that came with the data — CLAUDE.md
 * rule 7 forbids both decoration and placeholders, so a block with no data is not drawn at
 * all rather than drawn with a dash, and a rail with no blocks is not drawn either.
 *
 * Width: a px cap only from 1200 up, where the rail sits beside the transcript. Below that
 * it is as wide as the column it is in and its blocks wrap (on a phone one per line, full
 * width), so the rail never widens the page (docs/design/RESPONSIVE.md).
 */
export function ConversationDensityRail({ colors, ...data }: { colors: ThemeColors } & ConversationRailData) {
  const blocks = railBlocks(data);
  if (blocks.length === 0) {
    return null;
  }
  return (
    <div
      className="w-full min-[1200px]:max-w-[560px] flex flex-wrap gap-x-8 gap-y-4 pt-4"
      style={{ borderTop: `1px solid ${colors.dim}26` }}
    >
      {blocks.map((block) => (
        <RailSection key={block.key} title={block.title} colors={colors}>
          <RailBody blockKey={block.key} data={data} colors={colors} />
        </RailSection>
      ))}
    </div>
  );
}

/** The numbers of one block. Every branch guards its own data again, so nothing renders from nothing. */
function RailBody({
  blockKey,
  data,
  colors,
}: {
  blockKey: RailBlock['key'];
  data: ConversationRailData;
  colors: ThemeColors;
}) {
  const { sensors, usage, slots, hotkeys } = data;

  if (blockKey === 'sensors' && sensors) {
    return (
      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
        {sensors.map((sensor) => (
          <span key={sensor.id} className="flex items-center gap-1.5 text-[12px]" style={{ color: colors.muted }}>
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: sensor.active ? colors.primaryAccent : colors.dim }}
            />
            {sensor.label}
          </span>
        ))}
      </div>
    );
  }

  if (blockKey === 'usage' && usage) {
    return (
      <span className="text-[13px]" style={{ color: colors.text }}>
        ${usage.spentUsd.toFixed(2)}
        {usage.limitUsd !== undefined && <span style={{ color: colors.dim }}> / ${usage.limitUsd.toFixed(2)}</span>}
      </span>
    );
  }

  if (blockKey === 'slots' && slots) {
    return (
      <span className="flex flex-wrap items-center gap-2 text-[13px]" style={{ color: colors.text }}>
        {L.slotsOf(slots.busy, slots.total)}
        <span className="flex gap-1">
          {Array.from({ length: slots.total }, (_, index) => (
            <span
              key={index}
              className="w-4 h-1 rounded-full"
              style={{ backgroundColor: index < slots.busy ? colors.primaryAccent : `${colors.dim}66` }}
            />
          ))}
        </span>
      </span>
    );
  }

  if (blockKey === 'hotkeys' && hotkeys) {
    return (
      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
        {hotkeys.map((hotkey) => (
          <span key={hotkey.keys} className="text-[12px]" style={{ color: colors.muted }}>
            <kbd
              className="px-1.5 py-0.5 rounded mr-1.5 text-[11px]"
              style={{ border: `1px solid ${colors.dim}55`, color: colors.text }}
            >
              {hotkey.keys}
            </kbd>
            {hotkey.label}
          </span>
        ))}
      </div>
    );
  }

  return null;
}

/** One titled block. `min-w-0` so a long label shrinks instead of pushing the page sideways. */
function RailSection({ title, colors, children }: { title: string; colors: ThemeColors; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 min-w-0 w-full min-[768px]:w-auto">
      <span
        className="text-[10px] tracking-[0.2em] uppercase"
        style={{ color: colors.dim, fontFamily: 'var(--font-unbounded)', fontWeight: 300 }}
      >
        {title}
      </span>
      {children}
    </div>
  );
}
