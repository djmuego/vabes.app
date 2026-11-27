import { diskFeedAlertFromEvent } from './monitor-disk-watch.mjs';

/** Warn/clear crossings go to the lane event feed; alarm crossings and active alarm use the attention channel. */
export function partitionDiskDrainedEvents(drained, now) {
  const feed = [];
  const attention = [];
  for (const ev of drained) {
    const alert = diskFeedAlertFromEvent(ev);
    if (ev.event === 'alarm') {
      attention.push({ ...alert, who: 'Компьютер', n: null });
      continue;
    }
    if (ev.event === 'warn' || ev.event === 'clear') {
      feed.push({
        t: ev.at ?? now,
        type: 'disk',
        text: alert.text,
        level: alert.level,
        n: null,
        project: 'disk',
        lane: 'disk',
        vendor: 'monitor',
      });
    }
  }
  return { feed, attention };
}

/** Standing alarm line for the attention channel while the sampler stays at alarm. */
export function diskAttentionStanding(statusRow) {
  if (statusRow?.level !== 'alarm') return null;
  const freeGb = typeof statusRow.freeGb === 'number' ? statusRow.freeGb.toFixed(1) : '?';
  return {
    level: 'red',
    text: `диск: свободно ${freeGb} ГБ — аварийный порог, нужна уборка`,
    action: null,
    who: 'Компьютер',
    n: null,
  };
}

/** Standing warn line for the event feed while level is warn (not the attention channel). */
export function diskFeedStandingWarn(statusRow, now) {
  if (statusRow?.level !== 'warn') return null;
  const freeGb = typeof statusRow.freeGb === 'number' ? statusRow.freeGb.toFixed(1) : '?';
  return {
    t: statusRow.at ?? now,
    type: 'disk',
    level: 'orange',
    text: `диск: свободно ${freeGb} ГБ — мало места`,
    n: null,
    project: 'disk',
    lane: 'disk',
    vendor: 'monitor',
  };
}

export function buildDiskStatusSlice(statusRow, drained, now) {
  const { feed, attention } = partitionDiskDrainedEvents(drained, now);
  const standingFeed = diskFeedStandingWarn(statusRow, now);
  if (standingFeed) feed.push(standingFeed);
  const standingAttention = diskAttentionStanding(statusRow);
  if (standingAttention) attention.push(standingAttention);
  return { feed, attention };
}