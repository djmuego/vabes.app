import type { ActionId } from '../components/groundCrewMotion.ts';
import type { CitySignalKind } from './citySignals.ts';

type Reaction = Readonly<{ action: ActionId; paired: boolean }>;

const CHECK: Readonly<Record<string, ActionId>> = {
  '01-vabes': 'blueprint',
  '02-bid': 'checkLevel',
  '03-ada': 'test',
  '04-ori': 'surveyTripod',
  '05-evi': 'inspect',
  '06-sofa': 'blueprint',
  '07-pip': 'probeFoundation',
  '08-patch': 'test',
  '09-adam': 'inspect',
};

const CELEBRATE: Readonly<Record<string, ActionId>> = {
  '01-vabes': 'teamCheer',
  '02-bid': 'fistbump',
  '03-ada': 'highfive',
  '04-ori': 'secretHandshake',
  '05-evi': 'bow',
  '06-sofa': 'shareGingerbread',
  '07-pip': 'dance',
  '08-patch': 'rubberDuck',
  '09-adam': 'point',
};

/** Choose a scene reaction only after a real project signal has been observed. */
export function citySignalReaction(
  kind: CitySignalKind,
  heroId: string,
  hasPartner: boolean,
  soloWork: ActionId,
  workOnly = false,
): Reaction {
  const check = CHECK[heroId] ?? 'inspect';
  if (kind === 'work') return hasPartner ? { action: 'pairCode', paired: true } : { action: soloWork, paired: false };
  if (kind === 'alert') return hasPartner ? { action: 'siteShield', paired: true } : { action: 'inspect', paired: false };
  if (kind === 'handoff') return hasPartner ? { action: 'teamBeam', paired: true } : { action: check, paired: false };
  if (kind === 'deployed') return hasPartner ? { action: 'releaseLever', paired: true } : { action: check, paired: false };
  if (kind === 'complete') {
    if (hasPartner) return { action: workOnly ? 'teamCheer' : CELEBRATE[heroId] ?? 'teamCheer', paired: true };
    return { action: check, paired: false };
  }
  return { action: check, paired: false };
}
