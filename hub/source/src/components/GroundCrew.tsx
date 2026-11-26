import { ViewportPortal, useViewport } from '@xyflow/react';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import '../../../../app/mascot/hand-rig.js';
import '../../../../app/mascot/team-art.js';
import { projectWorkAnchor } from '../layout/construction';
import { depotJourneyStep, planDepotJourney, projectDepotCargo } from '../layout/projectDepot';
import { freeCrewStops } from '../layout/freeCrewStops';
import { SIZE, type XY } from '../layout/galaxyLayout';
import { onStreet, routeStreet, streetBlock, type StreetBlock } from '../layout/groundStreets';
import { clearBuildingActivity, pulseBuilding } from '../live/buildingActivity';
import type { GalaxyFlowNode } from './graph';
import type { GalaxyView, LaneView } from '../adapter/types';
import { CityThought } from './CityThought';
import { CrewPopover, type CrewPrompt, type CrewTarget } from './CrewPopover';
import { getCitySkin, subscribeCitySkin, type CitySkin } from '../live/citySkin';
import { CityAmenities } from './CityAmenities';
import { amenityPathClear, cityAmenityBlock, placeCityAmenity, planCityAmenities, type CityAmenity, type CityAmenityId, type CityAmenityPreferences } from '../layout/cityAmenities';
import { getCityAmenityPreferences, subscribeCityAmenities } from '../persistence/cityAmenityStore';
import { yardAssignments } from '../live/yardAssignments';
import { BREAK_ACTIONS, BREAK_ACTION_IDS } from './groundCrewBreak';
import { citySpeechInterval, dismissCityHeroCues, emitCityCue, getCityPreferences, observeCityActiveWork, subscribeCityPreferences } from '../live/cityPerformance';
import { getCityChief, subscribeCityChief, type CityChief } from '../live/cityChief';
import { clubComedyAction, clubComedyCooldown, crewReadableScale } from '../live/cityMischief';
import { createCitySignalTracker, type CitySignalKind } from '../live/citySignals';
import { citySignalReaction } from '../live/citySignalReactions';
import { cityIdleVignette, idleCompanionTilt, idleStopClearOfWork } from '../live/cityIdleVignettes';
import { createCrewFrameGate } from '../live/crewFrameGate';
import { truckDeliveryCooldown, truckDeliveryDue } from '../live/truckDelivery';
import {
  ACTIONS, GAITS, GAIT_IDS, PEER_ACTIONS, SOLO_PROJECT_ACTIONS, TEAM_PROJECT_ACTIONS, GARDEN_PROJECT_ACTIONS, VIGNETTE_TOOL_ART,
  carryPose, groundPoint, neutralPose, truckDriverPose, vehicleTravelPose, walkPose, workPose,
  type ActionId, type Channels, type GaitId, type GroundPath, type WorkPose,
} from './groundCrewMotion';
import { drawCrewMachine, IMPACT_ART, TOOL_ART } from './groundCrewTools';
import './ground-crew.css';
import './ground-streets.css';

const CREW = [
  { id: '01-vabes', name: 'Vabes', district: 'vabes' },
  { id: '03-ada', name: 'Ada', district: 'luna' },
  { id: '02-bid', name: 'Bik', district: 'redhub' },
  { id: '05-evi', name: 'Evi', district: 'webmoon' },
  { id: '06-sofa', name: 'Sofa', district: 'vabes' },
  { id: '04-ori', name: 'Ori', district: 'webmoon' },
  { id: '09-adam', name: 'Adam', district: 'pulsatoria' },
  { id: '07-pip', name: 'Pip', district: 'luna' },
  { id: '08-patch', name: 'Patch', district: 'redhub' },
] as const;
const COMEDY_FIRST: ActionId[] = ['bananaToss', 'dance', 'playBump', 'snowball', 'prankBox', 'tapeTrap', 'shieldBuddy', 'spar', 'shareGingerbread', 'bananaSlip', 'rubberDuck'];
const COMEDY = [...COMEDY_FIRST, ...PEER_ACTIONS.filter(id => !COMEDY_FIRST.includes(id) && !(BREAK_ACTION_IDS as readonly string[]).includes(id))];
const MISCHIEF: ActionId[] = ['snowball', 'bananaToss', 'prankBox', 'spar', 'tapeTrap', 'playBump', 'rubberDuck', 'secretHandshake', 'dance', 'shareGingerbread'];
const RESPECTFUL: ActionId[] = ['fistbump', 'handoff', 'teamCheer', 'bow', 'point', 'shareGingerbread', 'highfive'];
const PROFESSIONAL: ActionId[] = ['handoff', 'point'];
const TEAM_FIRST: ActionId[] = ['calibrateGate', 'releaseLever', 'hoistGirder', 'pourFoundation', 'prefab', 'teamSaw', 'pairCode', 'teamBeam'];
const TEAM_WORK = [...TEAM_FIRST, ...TEAM_PROJECT_ACTIONS.filter(id => id !== 'liftModule' && !TEAM_FIRST.includes(id))];
const SOLO_FIRST: ActionId[] = ['probeFoundation', 'patchPanel', 'hammer', 'saw', 'drill', 'weld', 'excavate', 'brick', 'compactRoad', 'loadAggregate', 'mixConcrete', 'paintStencil', 'cutTile', 'cable', 'ladderWork', 'tractorInspect', 'surveyTripod', 'rollAsphalt', 'checkLevel', 'sprayWash', 'sealJoint'];
const SOLO_WORK = [...SOLO_FIRST, ...SOLO_PROJECT_ACTIONS.filter(id => !SOLO_FIRST.includes(id))];
const BAY_OFFSETS = [0, -62, 62, -124, 124, -186, 186] as const;
const SVG_NS = 'http://www.w3.org/2000/svg';
const FRAME_MS = 1000 / 28;
const CALM_GAITS = GAIT_IDS.filter(id=>!['boxer','lunge','wobble','rebound'].includes(id));
type Hero = (typeof CREW)[number];
const FAMILY = new Set<Hero['id']>(['09-adam','07-pip','08-patch']);
const PERSONA: Record<Hero['id'], { gaits:GaitId[]; task:ActionId; pause:number }> = {
  '01-vabes': {gaits:['stroll','strut','march'],task:'blueprint',pause:.2},
  '03-ada': {gaits:['trot','heeltoe','sidestep'],task:'test',pause:0},
  '02-bid': {gaits:['march','heavy','lunge'],task:'weld',pause:.18},
  '05-evi': {gaits:['escort','heeltoe','stroll'],task:'inspect',pause:.25},
  '06-sofa': {gaits:['stroll','skip','sidestep'],task:'paintStencil',pause:.14},
  '04-ori': {gaits:['trot','tiptoe','stroll'],task:'surveyTripod',pause:.05},
  '09-adam': {gaits:['march','stroll','escort'],task:'tractorInspect',pause:.19},
  '07-pip': {gaits:['rebound','skip','bunny'],task:'sweep',pause:0},
  '08-patch': {gaits:['sneak','sidestep','wobble'],task:'sealJoint',pause:.03},
};
type CrewLane = Pick<LaneView,'id'|'vendorLabel'|'title'|'model'>;
const enhancedLane = (lane: CrewLane | null) => !!lane && /opus|composer[ -]?2\.[5-9]|turbo|xhigh/i.test(lane.model);
type Facing = 'left' | 'right';
type HandRig = {
  install: (svg: SVGSVGElement) => unknown;
  pose: (svg: SVGSVGElement, channels: Channels, time: number) => void;
  handPosition: (svg: SVGSVGElement, side: Facing) => XY | null;
  destroy: (svg: SVGSVGElement) => void;
};
const shared = globalThis as typeof globalThis & {
  VabesHandRig?: HandRig;
  VabesTeamArt?: { svg: (id: string, namespace: string) => string | null };
};

type Lot = { id: string; key: string; name: string; entry: XY; streetX: number; running: number; readiness: number | null; camp: XY | null; warehouse: XY | null; perimeter: XY[]; sides: XY[]; lanes: CrewLane[] };
type Notice = { kind: CitySignalKind; until: number };
type CrewSequence = { work: Map<string, number>; team: Map<string, number>; deliveries: Map<string, number>; nextDelivery: number; peer: number; gait: number; group: number; nextCafe: number; nextClub: number; clubBeat: number; nextRestorative: number; restorativeBeat: number; notices: Map<string, Notice> };
type Stage = { skin: CitySkin; live: boolean; lanes: GalaxyView['lanes']; lots: Lot[]; amenities: CityAmenity[]; blocks: StreetBlock[]; baseBlocks: StreetBlock[]; protectedStops: XY[]; plaza: XY; streetY: number; geometry: string; amenityGeometry: string };
type Phase = 'rest' | 'approach' | 'action' | 'departure';
type Actor = {
  host: HTMLDivElement;
  body: HTMLDivElement;
  machineLayer: SVGSVGElement;
  machine: SVGGElement;
  signal: HTMLSpanElement;
  provider: HTMLSpanElement;
  lane: CrewLane | null;
  chief: boolean;
  svg: SVGSVGElement;
  head: SVGElement | null;
  headBase: string;
  pivot: XY;
  lids: SVGElement[];
  prop: SVGGElement;
  sharedProp: SVGGElement;
  shownShared: string;
  spark: SVGGElement;
  shownTool: string;
  hero: Hero;
  district: string | null;
  assignment: string | null;
  at: XY;
  home: XY;
  nextMeet: number;
  next: number;
  index: number;
  turn: number;
  job: Job | null;
};
type Job = {
  action: ActionId | null;
  mode: 'work' | 'break' | 'patrol' | 'visit' | 'rivalry' | 'prompt';
  flight: boolean;
  group: number;
  gait: GaitId;
  lot?: Lot;
  amenity?: CityAmenity['id'];
  cue: CitySignalKind | 'peer';
  cycleStart?: boolean;
  partnerId?: string;
  crewSize: number;
  road: GroundPath;
  walkingTime: number;
  workTime: number;
  waitTime: number;
  began: number;
  facing: number;
  partner: boolean;
  announced: boolean;
  meet?: XY;
  pickupDistance?: number;
  pickupPause?: number;
  cargo?: string;
  exitRoad?: GroundPath;
  exitTime?: number;
};
type CrewProps = {
  nodes: GalaxyFlowNode[];
  view: GalaxyView;
  live: boolean;
  activity: boolean;
  animated: boolean;
  expressive: boolean;
};

function makeStage(nodes: GalaxyFlowNode[], view: GalaxyView, live: boolean, skin: CitySkin, workOnly: boolean, amenityPreferences: CityAmenityPreferences): Stage {
  const visible = nodes.filter(node => !node.hidden);
  const hub = visible.find(node => node.type === 'hub')?.position ?? { x: 0, y: 0 };
  const blocks = visible.map(node => streetBlock(node.position, {
    w: node.measured?.width ?? SIZE[node.type ?? 'lane'].w,
    h: node.measured?.height ?? SIZE[node.type ?? 'lane'].h,
  }));
  const streetY = hub.y + SIZE.hub.h + 65;
  const plaza = { x: hub.x + SIZE.hub.w / 2, y: streetY };
  const laneGroups = new Map<string,CrewLane[]>();
  if (live) for (const lane of view.lanes) if (lane.inIteration) {
    const group = laneGroups.get(lane.parentId) ?? [];
    group.push(lane);
    laneGroups.set(lane.parentId,group);
  }
  const lots = visible.flatMap(node => {
    if (node.type !== 'building') return [];
    const { id, key, name, readiness } = node.data.project;
    const at = node.position;
    const work = projectWorkAnchor(at);
    const streetX = at.x + SIZE.building.w + 38;
    const y = at.y + SIZE.building.h + 58;
    const entries = [{ x: work.x, y }, { x: streetX, y }, { x: at.x - 38, y }, { x: streetX, y: work.y }];
    const entry = entries.find(p => onStreet(p, blocks));
    const left = at.x - 41, right = at.x + SIZE.building.w + 42, back = at.y - 28;
    const perimeter = [{x:left,y}, {x:right,y}, {x:right,y:back}, {x:left,y:back}].filter(p => onStreet(p, blocks));
    const mid = at.y + SIZE.building.h * .68;
    const sides = [
      {x:work.x,y}, {x:right,y:mid}, {x:left,y:mid}, {x:work.x,y:back},
    ].filter(p => onStreet(p,blocks));
    const campStop = {x:at.x+SIZE.building.w-46,y:at.y+SIZE.building.h+58};
    const camp = !workOnly && onStreet(campStop,blocks) ? campStop : null;
    const warehouseStop = {x:at.x+48,y:at.y+SIZE.building.h+58};
    const warehouse = onStreet(warehouseStop,blocks) ? warehouseStop : null;
    const lanes = laneGroups.get(id) ?? [];
    return entry ? [{ id,key,name,entry,streetX,readiness,camp,warehouse,perimeter,sides,lanes,running:lanes.length }] : [];
  });
  const protectedStops = lots.flatMap(lot => [lot.entry, ...lot.perimeter, ...lot.sides, ...(lot.camp ? [lot.camp] : []), ...(lot.warehouse ? [lot.warehouse] : [])]);
  const baseBlocks = [...blocks];
  const amenities = workOnly ? [] : planCityAmenities(plaza, blocks, protectedStops, amenityPreferences);
  for (const amenity of amenities) {
    const { stop } = amenity;
    const bounds = cityAmenityBlock(amenity);
    if (onStreet(stop, [bounds]) && lots.every(lot => onStreet(lot.entry, [bounds]))) blocks.push(bounds);
  }
  return { skin, live, lanes: view.lanes, lots, amenities, blocks, baseBlocks, protectedStops, plaza, streetY, geometry: JSON.stringify(visible.map(({id, position, measured}) => [id, position.x, position.y, measured?.width, measured?.height])), amenityGeometry: JSON.stringify(amenities) };
}

const SOCIAL_AMENITIES = ['club', 'table', 'kiosk', 'water', 'toilet'] as const;

function socialStops(stage: Stage, offset: number): XY[] {
  const ordered = SOCIAL_AMENITIES.map(id => stage.amenities.find(amenity => amenity.id === id));
  return ordered.flatMap((_, index) => {
    const amenity = ordered[(index + offset) % ordered.length];
    if (!amenity) return [];
    return [0, -62, 62, -124, 124].map(dx => ({
      x: amenity.stop.x + dx,
      y: amenity.stop.y + (dx ? 54 : 0),
    })).filter(point => onStreet(point,stage.blocks));
  });
}

function freeCrewRestStops(stage: Stage, preferred: XY[], actorIndex: number, occupied: XY[]): XY[] {
  const clear = (point: XY) => idleStopClearOfWork(point, stage.lots);
  const preferredStops = freeCrewStops(preferred, stage.plaza, actorIndex, stage.blocks, occupied).filter(clear);
  return preferredStops.length ? preferredStops : freeCrewStops([], stage.plaza, actorIndex, stage.blocks, occupied).filter(clear);
}

function updateDistricts(actors: Actor[], stage: Stage) {
  for (const actor of actors) {
    const lot = stage.lots.find(site => site.key === actor.hero.district) ?? stage.lots[Math.floor(actor.index / 2) % stage.lots.length];
    actor.district = lot?.id ?? null;
    actor.host.dataset.groundDistrict = actor.district ?? '';
  }
}

function placeCrew(actors: Actor[], stage: Stage, now: number, preservePosition: boolean) {
  const assigned: XY[] = [];
  const place = (p: XY) => onStreet(p, stage.blocks) && assigned.every(other => Math.hypot(other.x - p.x, other.y - p.y) >= 50);
  for (const actor of actors) {
    const lot = stage.lots.find(site => site.id === actor.assignment);
    const center = lot?.entry ?? stage.plaza;
    const side = actor.index % 2 ? -1 : 1;
    const nearby = [42, 67, 92].flatMap(dy => [52 * side, -52 * side, 0, 103 * side, -103 * side].map(dx => ({ x: center.x + dx, y: center.y + dy })));
    const far = { x: stage.plaza.x + (actor.index % 3 - 1) * 62, y: stage.plaza.y + 84 + Math.floor(actor.index / 3) * 54 };
    const homes = lot ? nearby : freeCrewRestStops(stage, socialStops(stage,actor.index), actor.index,
      [...assigned, ...actors.filter(other => other !== actor && other.assignment).map(other => other.at)]);
    actor.home = homes.find(place) ?? far;
    assigned.push(actor.home);
    actor.next = now + .38 + actor.index * .29;
    actor.nextMeet = now + 3 + actor.index * .16;
    actor.job = null;
    const at = preservePosition && onStreet(actor.at, stage.blocks) ? actor.at : actor.home;
    draw(actor, at, emptyWork, 1, 0, 'rest', null);
  }
}

function CrewStreets({ stage }: { stage: Stage }) {
  const paths = useMemo(() => stage.lots.flatMap(lot => {
    const route = routeStreet(stage.plaza, lot.entry, stage.blocks, stage.streetY, lot.streetX);
    return route ? [{lot, points: route.points.map(p => p.x + ',' + p.y).join(' ')}] : [];
  }), [stage]);
  const loops = useMemo(() => stage.lots.flatMap(lot => lot.perimeter.length < 3 ? [] :
    lot.perimeter.flatMap((from, index, stops) => {
      const to = stops[(index+1) % stops.length];
      const route = routeStreet(from,to,stage.blocks,from.y,to.x);
      return route ? [{id:lot.id+':'+index,points:route.points.map(p=>p.x+','+p.y).join(' ')}] : [];
    })), [stage]);
  const servicePaths = useMemo(() => stage.amenities.flatMap(amenity => {
    const route = routeStreet(stage.plaza, amenity.stop, stage.blocks, stage.streetY, amenity.stop.x);
    return route ? [{ id:amenity.id, points:route.points.map(p => p.x + ',' + p.y).join(' ') }] : [];
  }), [stage]);
  return (
    <svg className="gx-ground-streets" aria-hidden="true">
      {loops.map(({id,points}) => <polyline key={id} className="gx-ground-street gx-ground-street--perimeter" points={points} />)}
      {servicePaths.map(({id,points}) => <polyline key={id} className="gx-ground-street gx-ground-street--amenity" points={points} />)}
      {paths.map(({lot, points}) => <g key={lot.id}>
        <polyline className="gx-ground-street" points={points}/>
        <polyline className="gx-ground-street__mark" points={points}/>
        <ellipse className="gx-ground-apron" cx={lot.entry.x} cy={lot.entry.y - 2} rx="29" ry="12"/>
      </g>)}
    </svg>
  );
}

function createActor(host: HTMLDivElement, hero: Hero, index: number, chiefId: CityChief): Actor | null {
  const markup = shared.VabesTeamArt?.svg(hero.id, 'gx-ground-' + hero.id);
  if (!markup) return null;
  const body = document.createElement('div');
  body.className = 'gx-ground-actor__body';
  body.innerHTML = markup;
  const svg = body.querySelector('svg');
  if (!svg) return null;
  svg.removeAttribute('aria-labelledby');
  svg.setAttribute('aria-hidden', 'true');
  const machineLayer = document.createElementNS(SVG_NS, 'svg');
  machineLayer.setAttribute('viewBox', '-50 -54 100 100');
  machineLayer.setAttribute('aria-hidden', 'true');
  machineLayer.setAttribute('class', 'gx-ground-machine');
  const machine = document.createElementNS(SVG_NS, 'g');
  machineLayer.append(machine);
  const signal = document.createElement('span');
  signal.className = 'gx-crew-signal';
  const provider = document.createElement('span');
  provider.className = 'gx-crew-signal__provider';
  signal.append(provider);
  host.append(machineLayer, body, signal);
  const chief = hero.id === chiefId;
  host.dataset.groundChief = String(chief);
  shared.VabesHandRig?.install(svg);
  const head = svg.querySelector<SVGGraphicsElement>('[data-part="head-lift"], [data-part="head"], [id$="-head"]');
  const box = head?.getBBox();
  const pivot = box?.width ? { x: box.x + box.width / 2, y: box.y + box.height * .83 } : { x: 160, y: 156 };
  const lids = Array.from(svg.querySelectorAll<SVGElement>('[data-part="lid-left"],[data-part="lid-right"],[id$="-lids"]'));
  const prop = document.createElementNS(SVG_NS, 'g');
  const sharedProp = document.createElementNS(SVG_NS, 'g');
  const spark = document.createElementNS(SVG_NS, 'g');
  spark.innerHTML = IMPACT_ART;
  svg.append(sharedProp, prop, spark);
  return {
    host, body, machineLayer, machine, signal, provider, lane:null, chief, svg, head, pivot, lids, prop, spark, headBase: head?.getAttribute('transform') || '',
    sharedProp, shownShared: '', shownTool: '', hero, district: null, assignment: null, at: { x: 0, y: 0 }, home: { x: 0, y: 0 }, nextMeet: 0, next: 0, index, turn: index === 3 ? 2 : 0, job: null,
  };
}

const emptyWork: WorkPose = { ...neutralPose, tool: '', angle: 0, impact: 0, airborne: 0 };
const setAttr = (el: Element, key: string, value: string) => { if (el.getAttribute(key) !== value) el.setAttribute(key, value); };
const round = (n: number) => Math.round(n * 100) / 100;
const settled = (p: number) => Math.min(1, p * 9, (1 - p) * 9);

function draw(actor: Actor, at: XY, pose: WorkPose, facing: number, time: number, phase: Phase, job: Job | null) {
  const { host, body, svg, head, headBase, pivot, lids, prop, sharedProp, spark } = actor;
  actor.at = at;
  host.style.transform = `translate3d(${round(at.x)}px,${round(at.y)}px,0)`;
  const size = ((actor.chief ? 1.32 : actor.assignment ? 1.24 : 1.15) + (enhancedLane(actor.lane) ? .085 : 0)) * (pose.machine?.id === 'gravelTruck' ? .66 : 1);
  body.style.transform = `translate(${round(pose.shiftX ?? 0)}px,${round(pose.bob)}px) rotate(${round(pose.roll)}deg) scale(${round((1 + pose.squash * .4) * size)},${round((1 - pose.squash) * size)})`;
  host.dataset.groundPhase = phase;
  host.dataset.groundGait = job && phase === 'approach' ? job.gait : '';
  host.dataset.groundGroup = job && phase === 'approach' ? String(job.group) : '';
  host.dataset.groundAction = phase === 'action' ? job?.action ?? '' : '';
  host.dataset.groundOperation = job?.action && actor.assignment ? ACTIONS[job.action].title : '';
  host.dataset.groundTarget = job?.lot?.id ?? '';
  host.dataset.groundMode = job?.mode ?? 'idle';
  host.dataset.groundAmenity = job?.amenity ?? '';
  host.dataset.groundFlight = String(phase === 'approach' && Boolean(job?.flight));
  host.dataset.groundCargo = pose.tool === 'codeBundle' ? job?.cargo ?? '' : '';
  const machinery = job && !job.partner && (job.mode === 'work' || job.action === 'cycleRide') ? pose.machine : undefined;
  if (machinery) {
    const machineX = ['inspectionTractor','cityBike','gravelTruck'].includes(machinery.id) ? 0 : machinery.id === 'siteLadder' ? facing * 11 : -facing * 50;
    setAttr(actor.machine, 'transform', 'translate(' + machineX + ' 4)');
    host.dataset.groundMachine = machinery.id;
  } else if (host.dataset.groundMachine) host.dataset.groundMachine = '';
  drawCrewMachine(actor.machine, machinery, facing);
  host.dataset.groundCrewSize = job ? String(job.crewSize) : '';
  host.dataset.groundCue = phase === 'action' ? job?.cue ?? '' : '';
  if (head) setAttr(head, 'transform', `${headBase} rotate(${round(pose.head)} ${round(pivot.x)} ${round(pivot.y)})`.trim());
  const blinkClock = (time + actor.index * 1.1) % 4.9;
  const blink = Math.max(pose.blink, phase === 'rest' ? Math.max(0, 1 - Math.abs(blinkClock - 4.7) / .075) : 0);
  for (const lid of lids) setAttr(lid, 'opacity', String(round(blink)));
  shared.VabesHandRig?.pose(svg, pose.rig, time);
  const sharedTool = job?.meet && pose.sharedTool ? (job.partner ? '' : pose.sharedTool) : '';
  const tool = pose.tool;
  if (actor.shownShared !== sharedTool) {
    sharedProp.innerHTML = VIGNETTE_TOOL_ART[sharedTool] ?? TOOL_ART[sharedTool] ?? '';
    actor.shownShared = sharedTool;
  }
  host.dataset.groundSharedTool = sharedTool;
  if (actor.shownTool !== tool) {
    prop.innerHTML = VIGNETTE_TOOL_ART[tool] ?? TOOL_ART[tool] ?? '';
    actor.shownTool = tool;
  }
  const side: Facing = facing < 0 ? 'left' : 'right';
  const point = tool || pose.impact > .03 ? shared.VabesHandRig?.handPosition(svg, side) : null;
  if (sharedTool && job?.meet) {
    const box = svg.viewBox.baseVal;
    const x = box.x + box.width * (.5 + (job.meet.x - at.x) / 59);
    const height = job.action === 'prefab' || job.action === 'pairCode' ? -pose.bob : Math.min(0, pose.bob) * .7;
    const y = box.y + box.height * ((34 + job.meet.y - at.y + height) / 59);
    const scale = job.crewSize === 5 ? 3.8 : 2.55;
    setAttr(sharedProp, 'transform', 'translate(' + round(x) + ' ' + round(y) + ') rotate(' + round(pose.angle) + ') scale(' + scale + ')');
    setAttr(sharedProp, 'visibility', 'visible');
  } else setAttr(sharedProp, 'visibility', 'hidden');
  if (point && tool) {
    const twoHands = ['crate', 'codeBundle', 'brick', 'blueprint', 'wheel', 'coil', 'surprise', 'module', 'beam', 'prefabTablet', 'foldoutPlan', 'lunchPail'].includes(tool);
    const opposite = twoHands ? shared.VabesHandRig?.handPosition(svg, side === 'right' ? 'left' : 'right') : null;
    const x = opposite ? (point.x + opposite.x) / 2 + (pose.tool === 'wheel' ? facing * 23 : 0) : point.x;
    const y = opposite ? (point.y + opposite.y) / 2 + (pose.tool === 'wheel' ? 25 : 0) : point.y;
    const destination = job?.meet && pose.airborne > 0 ? job.meet : null;
    const local = destination ? (destination.x - at.x) * (svg.viewBox.baseVal.width / 59) : facing * 25;
    const snowX = x + pose.airborne * (local - x + svg.viewBox.baseVal.width / 2);
    const snowY = y - Math.sin(Math.PI * pose.airborne) * 62;
    setAttr(prop, 'transform', `translate(${round(snowX)} ${round(snowY)}) rotate(${round(pose.angle)}) scale(${twoHands ? 1.64 : 1.44})`);
    setAttr(prop, 'visibility', pose.airborne >= .995 ? 'hidden' : 'visible');
  } else setAttr(prop, 'visibility', 'hidden');
  if (point && pose.impact > .03) {
    setAttr(spark, 'transform', `translate(${round(point.x + facing * 26)} ${round(point.y - 15)}) scale(${round(.5 + pose.impact * .8)})`);
    setAttr(spark, 'opacity', String(round(pose.impact)));
  } else setAttr(spark, 'opacity', '0');
}

const idlePose = (t: number, i: number, glance = 0): WorkPose => ({
  ...emptyWork, head: Math.sin(t * .72 + i * 2.1) * 3 + glance, bob: -Math.sin(t * 1.6 + i) * .7,
});

function nextGait(sequence: CrewSequence, professional = false): GaitId {
  const pool = professional ? CALM_GAITS : GAIT_IDS;
  return pool[sequence.gait % pool.length];
}

function beginJobs(
  people: Actor[], action: ActionId | null, mode: Job['mode'], center: XY, stage: Stage, now: number, sequence: CrewSequence,
  options: { lot?: Lot; amenity?: CityAmenity['id']; cue?: Job['cue']; occupied?: readonly XY[]; pickup?: XY; cargo?: string } = {},
): boolean {
  if (!people.length) return false;
  const { lot, amenity, cue = mode === 'work' ? 'work' : 'peer', occupied = [], pickup, cargo } = options;
  const style = getCityPreferences().style;
  const usedGaits = new Set<GaitId>();
  const gaits = people.map((person,index) => {
    const personal = PERSONA[person.hero.id].gaits;
    const preference = style === 'professional' || sequence.gait % 4 === 3
      ? nextGait({...sequence,gait:sequence.gait+index},style === 'professional') : personal[person.turn % personal.length];
    const safe = style === 'professional' ? CALM_GAITS : GAIT_IDS;
    const gait = [preference,...personal.filter(id=>safe.includes(id)),...safe].find(id=>!usedGaits.has(id)) ?? preference;
    usedGaits.add(gait);
    return gait;
  });
  const shared = people.length > 1;
  const rivalryOffsets = people.map((_, i) => {
    const half = people.length / 2;
    const local = i % half;
    const side = i < half ? -1 : 1;
    return [side * (29 + 31 * (local % 2)), (Math.floor(local / 2) - .5) * 43];
  });
  const offsets = mode === 'rivalry' ? rivalryOffsets : people.length === 5 ? [[0,0],[-45,14],[45,14],[-90,32],[90,32]] : [[-32,0],[32,0]];
  const first = people[0];
  const candidates = mode === 'work'
    ? [0, 49, 99].flatMap(dy => BAY_OFFSETS.map(dx => ({ x: center.x + dx, y: center.y + dy })))
    : [center, {x:center.x+24,y:center.y+24}, {x:center.x-24,y:center.y+24}];
  if (mode === 'prompt' || shared && !amenity) {
    for (const [x,y] of [[0,48],[0,-48],[54,0],[-54,0],[54,46],[-54,46],[54,-46],[-54,-46],[0,85],[0,-85]]) {
      candidates.push({x:center.x+x,y:center.y+y});
    }
  }
  const placement = (meet: XY) => {
    const feet = people.map((person, i) => {
      const [dx, dy] = shared ? offsets[i] : [0,0];
      const goal = { x:meet.x + dx, y:meet.y + dy };
      if (occupied.some(p => Math.hypot(goal.x - p.x, goal.y - p.y) < 56)) return null;
      const journey = pickup ? planDepotJourney(person.at, goal, pickup, stage.blocks, i, people.length) : null;
      const path = pickup ? journey?.road : routeStreet(person.at, goal, stage.blocks, person.at.y, goal.x);
      const exitRoad = action === 'dumpGravel' && pickup ? routeStreet(goal, pickup, stage.blocks, goal.y, pickup.x) : undefined;
      if (action === 'dumpGravel' && !exitRoad) return null;
      return path && { path, exitRoad, pickupDistance: journey?.pickupDistance, pickupPause: journey?.pickupPause,
        facing: shared && dx ? -Math.sign(dx) : lot ? (goal.x >= lot.entry.x ? -1 : 1) : (goal.x >= person.at.x ? 1 : -1) };
    });
    return { meet, feet };
  };
  let setup: ReturnType<typeof placement> | undefined;
  for (const point of candidates) {
    const candidate = placement(point);
    if (candidate.feet.every(Boolean)) { setup = candidate; break; }
  }
  if (!setup) return false;

  const brisk = action === 'tractorInspect' || action === 'cycleRide' || action === 'dumpGravel' || mode === 'prompt' || mode === 'rivalry';
  const walks = setup.feet.map((item,index) => Math.max(.2, item!.path.distance / (brisk ? 118 + index*5 : GAITS[gaits[index]].speed)) + (item!.pickupPause ?? 0));
  const synchronizedStart = Math.max(...walks);
  const group = ++sequence.group;
  for (const [i, person] of people.entries()) {
    const { path, exitRoad, facing, pickupDistance, pickupPause } = setup.feet[i]!;
    const partner = i !== 0;
    const partnerId = shared ? (partner ? first.hero.id : people[1].hero.id) : undefined;
    const aim = shared ? (lot || mode === 'rivalry' ? setup.meet : { x:setup.meet.x + (partner ? -32 : 32), y:setup.meet.y }) : undefined;
    person.job = {
      action, mode, group, gait:gaits[i], lot, amenity, cue, cycleStart: options.cue === 'work', crewSize: people.length, partner, partnerId,
      pickupDistance, pickupPause, cargo: pickup ? projectDepotCargo(person.lane?.vendorLabel ?? '') : cargo,
      meet: aim, road: path, facing, began: now + (mode === 'rivalry' ? synchronizedStart - walks[i] : 0), announced: false,
      flight: !pickup && person.chief && action !== 'tractorInspect' && action !== 'dumpGravel' && action !== 'cycleRide' && (mode === 'visit' || mode === 'work' && Math.hypot(person.at.x-person.home.x,person.at.y-person.home.y)<55),
      walkingTime: walks[i], waitTime: mode === 'rivalry' ? 0 : synchronizedStart - walks[i],
      workTime: action ? ACTIONS[action].duration : 0,
      exitRoad: exitRoad ?? undefined, exitTime: exitRoad ? Math.max(.2, exitRoad.distance / 118) : undefined,
    };
  }
  sequence.gait++;
  return true;
}

function reserveStops(actors: Actor[], mode: Job['mode']): XY[] {
  return actors.flatMap(actor => actor.job?.mode === mode ? [groundPoint(actor.job.road, 1)] : []);
}

function scheduleWork(actors: Actor[], actor: Actor, lot: Lot, stage: Stage, now: number, sequence: CrewSequence) {
  const colleagues = actors.filter(person => person.assignment === lot.id && person !== actor);
  const crew = colleagues.filter(person => !person.job);
  const requested = sequence.notices.get(lot.id);
  const notice = requested?.kind !== 'complete' || lot.readiness === 100 ? requested : undefined;
  const teamIndex = sequence.team.get(lot.id) ?? 0;
  const workIndex = sequence.work.get(lot.id) ?? 0;
  const occupied = reserveStops(actors, 'work');
  const sides = lot.sides.length ? lot.sides : [lot.entry];
  const slot = actors.filter(person=>person.assignment===lot.id).indexOf(actor);
  const center = sides[(slot + actor.turn) % sides.length];
  const use = (people: Actor[], action: ActionId, supply = true) => beginJobs(people, action, 'work', center, stage, now, sequence,
    { lot, cue: notice?.kind, occupied, pickup: supply && people.every(person => person.lane) ? lot.warehouse ?? undefined : undefined });
  if (stage.skin === 'garden') {
    const action = GARDEN_PROJECT_ACTIONS[workIndex % GARDEN_PROJECT_ACTIONS.length];
    if (use([actor], action)) {
      sequence.work.set(lot.id, workIndex + 1);
      sequence.notices.delete(lot.id);
    }
    return;
  }
  if (notice) {
    const reaction = citySignalReaction(notice.kind, actor.hero.id, !!crew[0], SOLO_WORK[workIndex % SOLO_WORK.length], getCityPreferences().workOnly);
    if (use(reaction.paired ? [actor, crew[0]] : [actor], reaction.action)) {
      if (notice.kind === 'work' && !reaction.paired) sequence.work.set(lot.id, workIndex + 1);
      sequence.notices.delete(lot.id);
      return;
    }
  }
  if (lot.readiness !== 100 && crew.length >= 4 && teamIndex % 3 === 0 && use([actor,...crew.slice(0,4)], 'liftModule')) {
    sequence.team.set(lot.id, teamIndex + 1);
    sequence.notices.delete(lot.id);
    return;
  }
  const pairDue = lot.readiness !== 100 && workIndex >= teamIndex * 4;
  if (pairDue && crew[0] && use([actor,crew[0]], TEAM_WORK[teamIndex % TEAM_WORK.length])) {
    sequence.team.set(lot.id, teamIndex + 1);
    sequence.notices.delete(lot.id);
    return;
  }
  if (pairDue && !crew.length && colleagues.some(person => {
    const job = person.job;
    return job?.mode === 'work' && job.began + job.walkingTime + job.waitTime + job.workTime - now < .85;
  })) {
    actor.next = now + .3;
    return;
  }
  const truckDue = truckDeliveryDue({construction:stage.skin === 'construction',active:lot.running > 0 && !!actor.lane,
    readiness:lot.readiness,warehouse:!!lot.warehouse,workIndex,now,nextGlobal:sequence.nextDelivery,
    nextProject:sequence.deliveries.get(lot.id) ?? 0,busy:actors.some(person=>person.job?.action==='dumpGravel')});
  if (truckDue && use([actor], 'dumpGravel', true)) {
    sequence.work.set(lot.id, workIndex + 1);
    sequence.deliveries.set(lot.id, now + truckDeliveryCooldown(lot.id));
    sequence.nextDelivery = now + 45;
    return;
  }
  const delivery = 'crate';
  if (lot.readiness !== 100 && lot.warehouse && workIndex % 5 === 2 && use([actor], delivery, true)) {
    sequence.work.set(lot.id, workIndex + 1);
    return;
  }
  if (lot.readiness !== 100 && enhancedLane(actor.lane) && workIndex % 6 === 3 && use([actor], 'tractorInspect')) {
    sequence.work.set(lot.id,workIndex+1);
    return;
  }
  const pool: readonly ActionId[] = lot.readiness === 100 ? ['inspect','surveyTripod','sprayWash','sweep'] : SOLO_WORK;
  const chosen = workIndex > 4 && workIndex % 4 === 1 && lot.readiness !== 100 ? PERSONA[actor.hero.id].task : pool[workIndex % pool.length];
  if (use([actor], chosen)) {
    sequence.work.set(lot.id, workIndex + 1);
    sequence.notices.delete(lot.id);
  }
}

function scheduleFree(actors: Actor[], actor: Actor, stage: Stage, now: number, sequence: CrewSequence) {
  const preferences = getCityPreferences();
  const { style, ambience } = preferences;
  const quiet = ambience === 'focus';
  const beat = actor.turn + actor.index * 3;
  const idle = actors.filter(person => person !== actor && !person.assignment && (!person.job || person.job.mode === 'patrol'));
  const nearby = idle.find(person => person.nextMeet <= now && Math.hypot(person.at.x-actor.at.x, person.at.y-actor.at.y) <= 155);
  const breaks = Object.entries(BREAK_ACTIONS) as [ActionId, { amenity: CityAmenity['id']; paired: boolean }][];
  const freeStop = (id: CityAmenity['id']) => !actors.some(person => person.job?.amenity === id);

  const kiosk = stage.amenities.find(amenity => amenity.id === 'kiosk');
  const giftGuest = kiosk && idle.find(person => person.nextMeet <= now && Math.hypot(person.at.x-kiosk.stop.x, person.at.y-kiosk.stop.y) <= 210);
  const gardenLot = stage.skin === 'garden' ? stage.lots.find(lot => lot.id === actor.district && lot.readiness !== null && lot.perimeter.length) : undefined;
  const gardenStop = gardenLot?.perimeter.find(point => Math.hypot(point.x-actor.at.x,point.y-actor.at.y) <= 220);
  const restorative = cityIdleVignette({now,nextAt:sequence.nextRestorative,ordinal:sequence.restorativeBeat,live:stage.live,
    workOnly:preferences.workOnly,style,quiet,giftReady:!!kiosk && !!giftGuest && freeStop('kiosk') && Math.hypot(actor.at.x-kiosk.stop.x,actor.at.y-kiosk.stop.y)<=210,
    gardenReady:!!gardenStop});
  if (restorative) {
    const people = restorative.kind === 'gift' && giftGuest ? [actor,giftGuest] : [actor];
    const target = restorative.kind === 'gift' ? kiosk?.stop : gardenStop;
    if (target && beginJobs(people,restorative.action,'break',target,stage,now,sequence,
      {amenity:restorative.kind==='gift'?'kiosk':undefined,occupied:reserveStops(actors,'break')})) {
      sequence.nextRestorative=now+restorative.cooldown;
      sequence.restorativeBeat++;
      actor.nextMeet=now+16;
      if (restorative.kind==='gift' && giftGuest) giftGuest.nextMeet=now+16;
      return;
    }
  }

  const club = stage.amenities.find(amenity => amenity.id === 'club');
  const guest = club && idle.find(person => person.nextMeet <= now && Math.hypot(person.at.x-club.stop.x,person.at.y-club.stop.y) <= 220);
  const clubAction = clubComedyAction({style, now, nextAt:sequence.nextClub, ordinal:sequence.clubBeat,
    clubVisible:!!club && freeStop('club'), workOnly:preferences.workOnly,
    leadAssigned:!!actor.assignment, partnerAssigned:!!guest?.assignment, freeCount:guest ? 2 : 1});
  if (club && guest && clubAction && Math.hypot(actor.at.x-club.stop.x,actor.at.y-club.stop.y) <= 220 &&
      beginJobs([actor,guest], clubAction, 'break', club.stop, stage, now, sequence, {amenity:'club',occupied:reserveStops(actors,'break')})) {
    sequence.nextClub = now + clubComedyCooldown(quiet);
    sequence.clubBeat++;
    actor.nextMeet = guest.nextMeet = now + 18;
    return;
  }

  if (style !== 'professional' && now >= sequence.nextCafe && freeStop('table')) {
    const cafe = stage.amenities.find(amenity => amenity.id === 'table');
    if (cafe && Math.hypot(actor.at.x-cafe.stop.x,actor.at.y-cafe.stop.y) <= 175) {
      const guest = idle.find(person => Math.hypot(person.at.x-cafe.stop.x,person.at.y-cafe.stop.y) <= 175);
      if (guest && beginJobs([actor,guest], 'canteenToast', 'break', cafe.stop, stage, now, sequence,
        { amenity:'table',occupied:reserveStops(actors,'break') })) {
        sequence.nextCafe = now + Math.max(9, citySpeechInterval(preferences) / 1000);
        actor.nextMeet = guest.nextMeet = now + 14;
        return;
      }
    }
  }

  if (!actor.chief && beat % (quiet ? 11 : 9) === 6 && freeStop('knowledge')) {
    const library = stage.amenities.find(item=>item.id === 'knowledge');
    if (library && beginJobs([actor], 'tableBlueprint', 'break', library.stop, stage, now, sequence, {amenity:'knowledge',occupied:reserveStops(actors,'break')})) return;
  }

  if (beat % (quiet ? 4 : 3) === 1) {
    const playable = breaks.filter(([id,item]) =>
      item.amenity !== 'club' && id !== 'canteenToast' && (style === 'professional' ? ['waterBreak','heatBreak','benchNap','kioskSnack'].includes(id) : true)
      && freeStop(item.amenity) && (!item.paired || (nearby && style !== 'professional')));
    for (let i = 0; i < playable.length; i++) {
      const [action, scene] = playable[(actor.index + actor.turn + i) % playable.length];
      const amenity = stage.amenities.find(item => item.id === scene.amenity);
      if (amenity && beginJobs(scene.paired && nearby ? [actor,nearby] : [actor], action, 'break', amenity.stop, stage, now, sequence, { amenity:amenity.id, occupied:reserveStops(actors,'break') })) {
        actor.nextMeet = now + 9;
        if (nearby && scene.paired) nearby.nextMeet = now + 9;
        return;
      }
    }
  }
  if (nearby && actor.nextMeet <= now && beat % (style === 'mischievous' ? quiet ? 4 : 3 : quiet ? 6 : style === 'playful' ? 4 : 7) === 2) {
    const pool = style === 'mischievous' ? MISCHIEF : style === 'professional' ? PROFESSIONAL : style === 'respectful' ? RESPECTFUL : COMEDY;
    const meet = { x:(actor.at.x + nearby.at.x)/2, y:Math.max(actor.at.y,nearby.at.y) + 10 };
    const action = style === 'playful' && beat % (quiet ? 20 : 8) === 2 ? 'dance' : pool[(sequence.peer + actor.index * 2) % pool.length];
    if (beginJobs([actor,nearby], action, 'break', meet, stage, now, sequence, { occupied:reserveStops(actors,'break') })) {
      sequence.peer++;
      actor.nextMeet = nearby.nextMeet = now + (style === 'mischievous' ? 10 : 12);
      return;
    }
  }

  const occupied = actors.filter(other => other !== actor).flatMap(other => [other.at, ...(other.job ? [groundPoint(other.job.road, 1)] : [])]);
  const goals = freeCrewRestStops(stage,socialStops(stage,actor.turn + actor.index),actor.turn + actor.index,occupied);
  for (const goal of goals) {
    if (Math.hypot(goal.x-actor.at.x,goal.y-actor.at.y) < 35) continue;
    const bike = (style === 'playful' || style === 'mischievous') && !actor.chief && (actor.turn+actor.index)%7===5;
    if (beginJobs([actor], bike ? 'cycleRide' : null, 'patrol', goal, stage, now, sequence, { occupied })) return;
  }
}

function schedule(actors: Actor[], actor: Actor, stage: Stage, now: number, expressive: boolean, sequence: CrewSequence) {
  const lot = stage.lots.find(site => site.id === actor.assignment);
  if (lot) scheduleWork(actors, actor, lot, stage, now, sequence);
  else scheduleFree(actors, actor, stage, now, sequence);
  actor.turn++;
  if (!actor.job) actor.next = now + (expressive ? .35 : .7) + actor.index * .025;
}

function meetPatrol(actors: Actor[], stage: Stage, now: number, sequence: CrewSequence) {
  const walkers = actors.filter(actor => !actor.assignment && actor.job?.mode === 'patrol' && actor.nextMeet <= now);
  const { style, ambience } = getCityPreferences();
  const pool = style === 'mischievous' ? MISCHIEF : style === 'playful' ? COMEDY : style === 'respectful' ? RESPECTFUL : PROFESSIONAL;
  for (let i = 0; i < walkers.length; i++) for (const companion of walkers.slice(i + 1)) {
    const actor = walkers[i], distance = Math.hypot(actor.at.x-companion.at.x, actor.at.y-companion.at.y);
    if (distance > 55 || style === 'professional') continue;
    const meet = { x:(actor.at.x+companion.at.x)/2, y:Math.max(actor.at.y,companion.at.y) + 15 };
    if (!beginJobs([actor,companion], pool[sequence.peer % pool.length], 'break', meet, stage, now, sequence, { occupied:reserveStops(actors,'break') })) continue;
    actor.nextMeet = companion.nextMeet = now + (style === 'mischievous' ? ambience === 'focus' ? 18 : 10 : ambience === 'focus' ? 25 : 14);
    sequence.peer++;
    return;
  }
}

type Rally = { leads: [Actor,Actor]; stage: 'opening' | 'calling'; expires: number; positive: boolean };
const availableForRally = (actor: Actor) => !actor.assignment && !actor.chief && (!actor.job || actor.job.mode === 'patrol');

function startRally(actors: Actor[], stage: Stage, now: number, sequence: CrewSequence, index: number): Rally | null {
  const style = getCityPreferences().style;
  if (style === 'professional' || stage.lots.length < 2) return null;
  const free = actors.filter(availableForRally);
  if (free.length < 2) return null;
  const first = free[sequence.peer % free.length];
  const second = free.filter(actor=>actor.district !== first.district).sort((a,b)=>
    Math.hypot(a.at.x-first.at.x,a.at.y-first.at.y)-Math.hypot(b.at.x-first.at.x,b.at.y-first.at.y))[0];
  if (!second) return null;
  const positive = style === 'respectful' || actors.filter(actor=>!actor.assignment&&!actor.chief).length<4 || index%2===1;
  const meet = {x:(first.at.x+second.at.x)/2,y:Math.max(first.at.y,second.at.y)+25};
  const leads: [Actor,Actor] = [first,second];
  if (!beginJobs(leads,positive?'shareGingerbread':'bananaToss','break',meet,stage,now,sequence,{occupied:reserveStops(actors,'break')})) return null;
  for (const lead of leads) lead.nextMeet = now+24;
  sequence.peer++;
  return {leads,positive,stage:'opening',expires:now+51};
}

function advanceRally(rally: Rally, actors: Actor[], stage: Stage, now: number, sequence: CrewSequence): Rally | null {
  const style = getCityPreferences().style;
  if (style === 'professional' || now >= rally.expires || rally.leads.some(lead=>lead.assignment)) return null;
  if (!rally.leads.every(availableForRally)) return rally;
  const [first,second] = rally.leads;
  const table = stage.amenities.find(amenity=>amenity.id==='table')?.stop ?? stage.plaza;
  const center = {x:table.x,y:table.y+108};
  if (rally.positive || style === 'respectful') {
    beginJobs(rally.leads,style === 'playful' || style === 'mischievous' ? 'dance' : 'teamCheer','break',center,stage,now,sequence,{occupied:reserveStops(actors,'break')});
    return null;
  }
  if (rally.stage === 'opening') {
    if (!beginJobs(rally.leads,'point','break',center,stage,now,sequence,{occupied:reserveStops(actors,'break')})) return rally;
    emitCityCue({heroId:first.hero.id,kind:'peer',action:'rivalryCall',partnerId:second.hero.id});
    return {...rally,stage:'calling'};
  }
  const extras = actors.filter(actor=>actor!==first && actor!==second && (
    availableForRally(actor) || !actor.assignment && !actor.chief && actor.job?.mode==='break'
      && actor.job.crewSize===1 && actor.host.dataset.groundPhase==='approach'
  ));
  const perSide = Math.min(4,Math.floor((extras.length+2)/2));
  if (perSide < 2) return rally;
  extras.sort((a,b)=>Number(b.district===first.district)-Number(a.district===first.district));
  const people = [first,...extras.slice(0,perSide-1),second,...extras.slice(perSide-1,(perSide-1)*2)];
  if (!beginJobs(people,'spar','rivalry',center,stage,now,sequence,{occupied:reserveStops(actors,'break')})) return rally;
  people.forEach(actor=>{actor.nextMeet=now+22;});
  return null;
}

function playPrompt(actors: Actor[], id: string, action: CrewPrompt, target: CrewTarget, stage: Stage, now: number, sequence: CrewSequence): string {
  const lead = actors.find(actor=>actor.hero.id===id);
  const lot = target.kind === 'project' ? stage.lots.find(item=>item.id===target.id) : undefined;
  if (!lead) return 'Герой сейчас вне карты.';
  const partner = target.kind === 'hero' ? actors.find(actor=>actor.hero.id===target.id)
    : action === 'dance' ? actors.filter(actor=>actor!==lead&&!actor.assignment)
      .sort((a,b)=>Math.hypot(a.at.x-lead.at.x,a.at.y-lead.at.y)-Math.hypot(b.at.x-lead.at.x,b.at.y-lead.at.y))[0] : undefined;
  if (!lot && !partner) return 'Цель сейчас вне карты.';
  const people = partner ? [lead,partner] : [lead];
  const center = lot ? lot.sides[0] ?? lot.entry : {x:partner!.at.x,y:partner!.at.y+14};
  const groups = new Set(people.flatMap(actor=>actor.job ? [actor.job.group] : []));
  if (!beginJobs(people,action,'prompt',center,stage,now,sequence,{lot})) return 'Здесь проход занят. Выберите другую цель.';
  for (const actor of actors) {
    if (!people.includes(actor) && actor.job && groups.has(actor.job.group)) {
      actor.job = null;
      actor.next = now + .2;
    }
  }
  return lead.hero.name + ' уже в пути. Цель — ' + target.label + '.';
}

const PROVIDER_ART: Record<string,string> = {
  cursor:'<svg viewBox="0 0 16 16" fill="none"><path d="m8 1.7 6 3.2v6.2l-6 3.2-6-3.2V4.9zM8 14.3V8m-6-3.1L8 8l6-3.1" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>',
  codex:'<svg viewBox="0 0 16 16" fill="none"><path d="m4 8-2 2 3 3 3-2 3 2 3-3-2-2 2-2-3-3-3 2-3-2-3 3zM5 9l3-2 3 2" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>',
  claude:'<svg viewBox="0 0 16 16"><path d="M8 1v14M1 8h14M3 3l10 10m0-10L3 13M5 1.5l6 13m3.5-9.5-13 6" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"/></svg>',
};
function setCrewLane(actor: Actor, lane: CrewLane | null) {
  if (actor.lane?.id === lane?.id && actor.lane?.vendorLabel === lane?.vendorLabel && actor.lane?.model === lane?.model) return;
  actor.lane = lane;
  const label = lane?.vendorLabel ?? '';
  const provider = /^cursor/i.test(label) ? 'cursor' : /^codex/i.test(label) ? 'codex' : /^claude/i.test(label) ? 'claude' : '';
  actor.host.dataset.groundProvider = provider;
  actor.host.dataset.groundEnhanced = String(enhancedLane(lane));
  actor.host.dataset.groundLane = lane?.id ?? '';
  actor.signal.title = lane
    ? actor.hero.name + ' · ' + lane.title + ' · ' + label + (lane.model ? ' · ' + lane.model : '')
    : actor.hero.name + ' · свободен: не в итерации';
  actor.provider.innerHTML = PROVIDER_ART[provider] ?? '';
  if (lane) {
    const name = document.createElement('span');
    name.textContent = (provider === 'claude' ? 'Claude Code' : label || 'Модель') + (lane.model ? ' · ' + lane.model : '');
    actor.provider.append(name);
  }
}

function updateWorkAssignments(actors: Actor[], stage: Stage, previous: ReadonlyMap<string,string>, now: number) {
  const next = yardAssignments(actors.map(actor => ({id:actor.hero.id,district:actor.district})), stage.lots, previous);
  const available = new Map(stage.lots.map(lot=>[lot.id,new Map(lot.lanes.map(lane=>[lane.id,lane]))]));
  const bindings = new Map<string,CrewLane>();
  for (const actor of actors) {
    const lanes = available.get(next.get(actor.hero.id) ?? '');
    const lane = actor.lane && lanes?.get(actor.lane.id);
    if (lane) { bindings.set(actor.hero.id,lane);lanes!.delete(lane.id); }
  }
  for (const actor of actors) if (!bindings.has(actor.hero.id)) {
    const lanes = available.get(next.get(actor.hero.id) ?? '');
    const lane = lanes?.values().next().value;
    if (lane) { bindings.set(actor.hero.id,lane);lanes!.delete(lane.id); }
  }
  const active = new Set(next.values());
  for (const id of new Set(previous.values())) if (!active.has(id)) clearBuildingActivity(id);
  const interrupted = new Set<number>();
  for (const actor of actors) {
    const assignment = next.get(actor.hero.id) ?? null;
    if (actor.assignment && !assignment && getCityPreferences().workOnly) dismissCityHeroCues(actor.hero.id);
    if (assignment !== actor.assignment && actor.job) interrupted.add(actor.job.group);
    actor.assignment = assignment;
    actor.host.dataset.groundAssigned = assignment ?? '';
    setCrewLane(actor, bindings.get(actor.hero.id) ?? null);
  }
  for (const actor of actors) {
    if (actor.job && interrupted.has(actor.job.group)) {
      actor.job = null;
      actor.next = now + .18 + actor.index * .06;
    }
  }
  return next;
}

function separateNearbySteps(actors: Actor[], now: number) {
  const walking = actors.flatMap(actor => {
    const job = actor.job;
    return job && job.began <= now && now < job.began + job.walkingTime ? [{actor,job}] : [];
  });
  const available = getCityPreferences().style === 'professional' ? CALM_GAITS : GAIT_IDS;
  for (const [i,{actor,job}] of walking.entries()) {
    const neighbors = walking.slice(0,i).filter(other => Math.hypot(other.actor.at.x-actor.at.x,other.actor.at.y-actor.at.y)<64);
    if (!neighbors.some(other=>other.job.gait===job.gait)) continue;
    const avoid = new Set(walking.filter(other => other.job.group===job.group ||
      Math.hypot(other.actor.at.x-actor.at.x,other.actor.at.y-actor.at.y)<64).map(other=>other.job.gait));
    job.gait = [...PERSONA[actor.hero.id].gaits.filter(gait=>available.includes(gait)),...available].find(gait=>!avoid.has(gait)) ?? job.gait;
  }
}

function stepActor(actor: Actor, now: number, expressive: boolean, glance: number) {
  const { job } = actor;
  if (!job) {
    draw(actor, actor.at, idlePose(now, actor.index, glance), 1, now, 'rest', null);
    return;
  }
  const elapsed = now - job.began;
  if (elapsed < 0) { draw(actor, actor.at, idlePose(now, actor.index), job.facing, now, 'rest', job); return; }
  if (elapsed < job.walkingTime) {
    const journey = depotJourneyStep(elapsed, job.walkingTime, job.road.distance, job.pickupDistance, job.pickupPause);
    const t = journey.progress;
    const at = groundPoint(job.road, t);
    if (journey.collecting) {
      if (job.action === 'dumpGravel') {
        draw(actor, at, truckDriverPose(0, at.facing, journey.pickupProgress), at.facing, now, 'approach', job);
        return;
      }
      const pickupPose = workPose('crate', journey.pickupProgress, at.facing);
      pickupPose.tool = journey.pickupProgress > .55 ? 'codeBundle' : '';
      draw(actor, at, pickupPose, at.facing, now, 'approach', job);
      return;
    }
    const walk = walkPose(job.gait, job.road.distance * t + actor.index * 11, at.facing, settled(t));
    const ride = job.action === 'dumpGravel' ? truckDriverPose(job.road.distance*t, at.facing, journey.carrying ? 1 : 0)
      : job.action && vehicleTravelPose(job.action, job.road.distance*t, at.facing);
    const pose = ride || (job.action ? carryPose(job.action,walk,at.facing,job.partner) : {...emptyWork,...walk});
    if (glance) pose.head += glance;
    if (job.pickupDistance !== undefined && job.action !== 'dumpGravel') pose.tool = journey.carrying ? 'codeBundle' : '';
    if (job.flight) pose.bob -= 42 * Math.sin(Math.PI*t);
    draw(actor, at, pose, at.facing, now, 'approach', job);
    return;
  }
  const at = groundPoint(job.road, 1);
  const workStart = job.walkingTime + job.waitTime;
  const leaving = elapsed - workStart - job.workTime;
  if (job.action === 'dumpGravel' && job.exitRoad && job.exitTime && leaving >= 0 && leaving < job.exitTime) {
    const departure = groundPoint(job.exitRoad, leaving / job.exitTime);
    draw(actor, departure, truckDriverPose(leaving * 118, departure.facing, 0), departure.facing, now, 'departure', job);
    return;
  }
  if (!job.action || elapsed >= workStart + job.workTime) {
    actor.job = null;
    actor.next = now + (expressive ? .23 : .42) + PERSONA[actor.hero.id].pause;
    draw(actor, job.exitRoad ? groundPoint(job.exitRoad, 1) : at, emptyWork, job.facing, now, 'rest', null);
  } else if (elapsed < workStart) {
    draw(actor, at, job.action === 'dumpGravel' ? truckDriverPose(0, job.facing, 1) : idlePose(now, actor.index), job.facing, now, 'rest', job);
  } else {
    if (!job.announced) {
      job.announced = true;
      if (job.lot && !job.partner) pulseBuilding(job.lot.id, job.cue === 'complete' ? 'complete' : job.action, job.workTime * 1000);
      if (!job.partner) {
        const projectWork = job.cue === 'work' && job.mode !== 'prompt';
        emitCityCue({
          heroId: actor.hero.id,
          kind: job.cue,
          action: job.cycleStart ? 'cycleStart' : projectWork ? 'projectWork' : job.action,
          sceneAction: job.action === 'clubFoam' ? 'waterPlant' : job.action === 'clubCourier' ? 'handoff' : job.action,
          partnerId: job.partnerId,
          projectName: job.lot?.name,
          actionLabel: projectWork ? undefined : ACTIONS[job.action].title,
          manual: job.mode === 'prompt',
        });
      }
    }
    const scene = job.action === 'whipCrack' && job.partner ? 'whoops' : job.action;
    const progress = (elapsed - workStart) / job.workTime;
    const pose = scene === 'dumpGravel' ? truckDriverPose(0, job.facing, 1, progress)
      : workPose(scene, progress, job.facing, job.mode === 'rivalry' ? job.facing < 0 : job.partner);
    draw(actor, at, pose, job.facing, now, 'action', job);
  }
}

function GroundCrewStage({ nodes, view, live, activity, animated, expressive }: CrewProps) {
  const { zoom } = useViewport();
  const hosts = useRef<Array<HTMLDivElement | null>>([]);
  const layer = useRef<HTMLDivElement>(null);
  const dust = useRef<HTMLSpanElement>(null);
  const alarm = useRef({until:0,pending:false});
  const chiefId = useSyncExternalStore(subscribeCityChief,getCityChief,getCityChief);
  const {crew,workOnly} = useSyncExternalStore(subscribeCityPreferences,getCityPreferences,getCityPreferences);
  const roster = useMemo(()=>CREW.filter(hero=>crew==='all' || (crew==='reserve')===FAMILY.has(hero.id)),[crew]);
  const skin = useSyncExternalStore(subscribeCitySkin,getCitySkin,getCitySkin);
  const amenityPreferences = useSyncExternalStore(subscribeCityAmenities, getCityAmenityPreferences, getCityAmenityPreferences);
  const [selected, setSelected] = useState<string | null>(null);
  const command = useRef<(hero: string, action: CrewPrompt, target: CrewTarget) => string>();
  const invitePerformance = useRef<() => void>();
  const close = useCallback(() => {
    setSelected(null);
    layer.current?.querySelector<HTMLButtonElement>('[data-crew-open="true"]')?.focus({preventScroll:true});
  }, []);
  const scene = useMemo(() => makeStage(nodes, view, live, skin, workOnly, amenityPreferences), [nodes, view, live, skin, workOnly, amenityPreferences]);
  const sceneRef = useRef(scene);
  const refreshRef = useRef<(stage: Stage) => void>();
  const observe = useRef(createCitySignalTracker());
  const inbox = useRef(new Map<string, Notice>());
  const hardware = useRef({band:'',last:-Infinity});
  const placementGuard = useRef<(id: CityAmenityId, at: XY) => boolean>();
  sceneRef.current = scene;

  const canPlaceAmenity = useCallback((id: CityAmenityId, at: XY) => {
    const stage = sceneRef.current;
    const others = stage.amenities.filter(amenity => amenity.id !== id);
    const candidate = placeCityAmenity(id, at, [...stage.baseBlocks, ...others.map(cityAmenityBlock)], [...stage.protectedStops, ...others.map(amenity => amenity.stop)]);
    return !!candidate && (placementGuard.current?.(id, at) ?? true);
  }, []);

  useEffect(() => {
    if (!live || !activity) inbox.current.clear();
    const cpu = view.hub.cpu;
    if (live && activity && cpu !== null && view.lanes.some(lane=>lane.inIteration)) {
      const band = cpu >= 85 ? 'hardwarePressure' : cpu <= 25 ? 'hardwareCalm' : '';
      const previous = hardware.current;
      const now = performance.now();
      if (band && band !== previous.band && now - previous.last > 110_000 &&
          getCityPreferences().style === 'playful' && emitCityCue({heroId:chiefId,kind:'idle',action:band,
            actionLabel:band==='hardwarePressure'?'Высокая нагрузка процессора':'Нагрузка процессора в норме'})) previous.last = now;
      previous.band = band;
    }
    for (const signal of observe.current(view, live && activity)) {
      if (signal.kind === 'alert') alarm.current = {until:performance.now()+2700,pending:true};
      inbox.current.set(signal.projectId, { kind: signal.kind, until: performance.now() + 55000 });
    }
  }, [view, live, activity, chiefId]);

  useEffect(() => { refreshRef.current?.(scene); }, [scene]);
  useEffect(() => { if (!activity) observeCityActiveWork(null, []); }, [activity]);
  useEffect(() => { if (!activity || !roster.some(hero => hero.id === selected)) setSelected(null); }, [activity,roster,selected]);
  useEffect(() => { setSelected(null); }, [workOnly]);

  useEffect(() => {
    if (!activity) return;
    const actors = roster.flatMap((hero, index) => {
      const host = hosts.current[index];
      const actor = host && createActor(host, hero, index, chiefId);
      return actor ? [actor] : [];
    });
    const sequence: CrewSequence = { work:new Map(), team:new Map(), deliveries:new Map(), nextDelivery:18, peer:0, gait:0, group:0, nextCafe:0, nextClub:12, clubBeat:0, nextRestorative:18, restorativeBeat:0, notices:inbox.current };
    let demand = '';
    let assignments: ReadonlyMap<string,string> = new Map();
    let activeAmenities = '';
    let nextEncounter = 0;
    let nextRivalry = getCityPreferences().ambience === 'focus' ? 85 : 25;
    let rallyIndex = 0;
    let rally: Rally | null = null;
    let lastStyle = getCityPreferences().style;
    let lastInput = performance.now(), lastWake = -Infinity;
    let geometry = '';
    let amenityGeometry = '';
    let lastFrame = 0;
    let clock = 0;
    if (animated && !workOnly) command.current = (hero,action,target) => playPrompt(actors,hero,action,target,sceneRef.current,clock,sequence);
    invitePerformance.current = () => {
      if (!animated || workOnly || document.hidden) return;
      const stage = sceneRef.current;
      const club = stage.amenities.find(amenity => amenity.id === 'club');
      if (!club) return;
      const free = actors.filter(actor => !actor.assignment && (!actor.job || actor.job.mode === 'patrol')).slice(0, 2);
      if (!free.length) return;
      const action = free.length > 1 ? 'teamCheer' : 'dance';
      if (beginJobs(free, action, 'break', club.stop, stage, clock, sequence, {amenity:'club',occupied:reserveStops(actors,'break')})) {
        for (const actor of free) actor.nextMeet = clock + 24;
      }
    };
    placementGuard.current = (id, at) => {
      const barrier = cityAmenityBlock({id, at, stop:at});
      return actors.every(actor => onStreet(actor.at, [barrier]) && (!actor.assignment || !actor.job || amenityPathClear(actor.job.road.points, [barrier])));
    };
    const refreshGeometry = (stage: Stage) => {
      const newGeometry = geometry !== stage.geometry;
      const newAmenities = amenityGeometry !== stage.amenityGeometry;
      amenityGeometry = stage.amenityGeometry;
      const preservePosition = Boolean(geometry);
      if (newGeometry) {
        geometry = stage.geometry;
        updateDistricts(actors, stage);
      }
      const nextDemand = stage.lots.map(lot => lot.id + ':' + lot.lanes.map(lane=>lane.id+':'+lane.vendorLabel+':'+lane.model).join(',')).join('|');
      if (newGeometry || nextDemand !== demand) {
        demand = nextDemand;
        assignments = updateWorkAssignments(actors, stage, assignments, clock);
      }
      if (newGeometry) placeCrew(actors, stage, clock, preservePosition);
      else if (newAmenities) {
        // Rest-area edits redirect free actors, while unrelated real work keeps its current pose and timing.
        for (const actor of actors) if (!actor.assignment) dismissCityHeroCues(actor.hero.id);
        placeCrew(actors.filter(actor => !actor.assignment), stage, clock, true);
        const canceledGroups = new Set<number>();
        const reroutedGroups = new Set<number>();
        for (const actor of actors.filter(actor => actor.assignment)) {
          const job = actor.job;
          if (!onStreet(actor.at, stage.blocks)) {
            const lot = stage.lots.find(site => site.id === actor.assignment);
            const safe = [...(lot?.perimeter ?? []), ...(lot?.sides ?? []), actor.home]
              .filter(point => onStreet(point, stage.blocks))
              .sort((a, b) => Math.hypot(a.x-actor.at.x,a.y-actor.at.y)-Math.hypot(b.x-actor.at.x,b.y-actor.at.y))[0];
            if (job) canceledGroups.add(job.group);
            if (safe) draw(actor, safe, emptyWork, 1, clock, 'rest', null);
            continue;
          }
          if (job?.exitRoad && !amenityPathClear(job.exitRoad.points, stage.blocks)) {
            const departure = job.began + job.walkingTime + job.waitTime + job.workTime;
            const start = clock >= departure ? actor.at : groundPoint(job.road, 1);
            const destination = groundPoint(job.exitRoad, 1);
            const exit = routeStreet(start, destination, stage.blocks, start.y, destination.x);
            if (!exit) { canceledGroups.add(job.group); continue; }
            job.exitRoad = exit;
            job.exitTime = Math.max(.2, exit.distance / 118);
            if (clock >= departure) job.began = clock - job.walkingTime - job.waitTime - job.workTime;
          }
          if (!job || clock - job.began >= job.walkingTime || amenityPathClear(job.road.points, stage.blocks)) continue;
          const destination = job.road.points[job.road.points.length - 1];
          const progress = depotJourneyStep(clock - job.began, job.walkingTime, job.road.distance, job.pickupDistance, job.pickupPause);
          const pickup = job.pickupDistance !== undefined && !progress.carrying
            ? groundPoint(job.road, job.pickupDistance / job.road.distance) : null;
          const first = routeStreet(actor.at, pickup ?? destination, stage.blocks, actor.at.y, (pickup ?? destination).x);
          const second = pickup ? routeStreet(pickup, destination, stage.blocks, pickup.y, destination.x) : null;
          const road = first && (!pickup || second) ? second
            ? { points:[...first.points, ...second.points.slice(1)], lengths:[...first.lengths, ...second.lengths], distance:first.distance+second.distance }
            : first : null;
          if (!road) {
            // An external-tab edit may block a route. Cancel only the visual journey; no success event is emitted.
            canceledGroups.add(job.group);
            continue;
          }
          job.road = road;
          job.began = clock;
          job.pickupPause = pickup ? .8 : 0;
          const speed = job.action === 'dumpGravel' || job.action === 'tractorInspect' || job.action === 'cycleRide' ? 118 : GAITS[job.gait].speed;
          job.walkingTime = Math.max(.2, road.distance / speed) + job.pickupPause;
          job.pickupDistance = pickup ? first!.distance : job.pickupDistance === undefined ? undefined : 0;
          reroutedGroups.add(job.group);
        }
        for (const actor of actors) if (actor.job && canceledGroups.has(actor.job.group)) {
          actor.job = null;
          actor.next = clock + .2;
        }
        for (const group of reroutedGroups) {
          const partners = actors.flatMap(actor => actor.job?.group === group && !actor.job.announced ? [actor.job] : []);
          const arrive = Math.max(clock, ...partners.map(job => job.began + job.walkingTime));
          for (const job of partners) job.waitTime = Math.max(0, arrive - job.began - job.walkingTime);
        }
      }
    };
    const tick = (now: number) => {
      const dt = now - lastFrame;
      if (dt < FRAME_MS) return;
      clock += Math.min(.065, dt / 1000);
      lastFrame = now;
      const stage = sceneRef.current;
      refreshGeometry(stage);
      const currentStyle = getCityPreferences().style;
      if (currentStyle !== lastStyle) {
        lastStyle = currentStyle;
        rally = null;
        for (const actor of actors) if (!actor.assignment) {
          actor.job = null;
          actor.next = clock + .2 + actor.index * .05;
          dismissCityHeroCues(actor.hero.id);
        }
      }
      for (const [id, notice] of sequence.notices) {
        if (notice.until < now) { sequence.notices.delete(id); continue; }
        const lot = stage.lots.find(site => site.id === id);
        if (!lot || lot.running > 0) continue;
        const observer = workOnly ? undefined : actors.find(actor => actor.district === id && !actor.assignment) ?? actors.find(actor => !actor.assignment);
        if (notice.kind === 'complete' && lot.readiness === 100) pulseBuilding(id,'complete');
        if (observer) emitCityCue({heroId:observer.hero.id,kind:notice.kind,projectName:lot.name});
        sequence.notices.delete(id);
      }
      for (const actor of actors) {
        if ((!workOnly || actor.assignment) && !actor.job && clock >= actor.next) schedule(actors, actor, stage, clock, expressive, sequence);
      }
      separateNearbySteps(actors,clock);
      const glances = workOnly ? [] : actors.map(actor => idleCompanionTilt(actor, actors));
      for (const [index, actor] of actors.entries()) stepActor(actor, clock, expressive, glances[index] ?? 0);
      if (rally) rally = advanceRally(rally,actors,stage,clock,sequence);
      if (!workOnly && clock >= nextRivalry && !rally) {
        rally = startRally(actors,stage,clock,sequence,rallyIndex);
        if (rally) rallyIndex++;
        const prefs = getCityPreferences();
        nextRivalry = clock + (rally ? prefs.style === 'mischievous' ? prefs.ambience === 'focus' ? 100 : 52 : prefs.ambience === 'focus' ? 148 : 76 : 12);
      }
      const scuffle = actors.find(actor=>actor.job?.mode==='rivalry' && actor.host.dataset.groundPhase==='action')?.job?.meet;
      if (dust.current) {
        dust.current.hidden = !scuffle;
        if (scuffle) dust.current.style.transform = 'translate3d(' + scuffle.x + 'px,' + scuffle.y + 'px,0)';
      }
      const alarmOn = alarm.current.until > now;
      for (const actor of actors) if (actor.host.dataset.groundAlarm !== String(alarmOn)) actor.host.dataset.groundAlarm = String(alarmOn);
      if (alarmOn && alarm.current.pending) {
        alarm.current.pending = false;
        const onDuty = workOnly ? actors.filter(actor=>actor.assignment) : actors;
        const lookout = onDuty.find(actor=>actor.chief) ?? onDuty[0];
        if (lookout) emitCityCue({heroId:lookout.hero.id,kind:'alert',action:'crewAlarm'});
      }
      if (!workOnly && clock >= nextEncounter) {
        nextEncounter = clock + .34;
        meetPatrol(actors, stage, clock, sequence);
      }
      const amenities = actors.flatMap(actor => actor.job?.amenity && actor.host.dataset.groundPhase === 'action' ? [actor.job.amenity] : []);
      const active = amenities.sort().join('|');
      if (active !== activeAmenities) {
        activeAmenities = active;
        layer.current?.querySelectorAll<HTMLElement>('[data-city-amenity]').forEach(element => {
          element.dataset.amenityActive = String(amenities.some(id => id === element.dataset.cityAmenity));
        });
      }
    };
    const stopFrames = animated && layer.current
      ? createCrewFrameGate(layer.current, tick, (now) => { lastFrame = now; })
      : null;
    const resumed = () => {
      const now = performance.now();
      const gap = now - lastInput;
      lastInput = now;
      if (!animated || gap < 90000 || now - lastWake < 45000 || document.hidden) return;
      const hero = actors.find(actor=>actor.chief) ?? actors.find(actor=>!actor.assignment) ?? actors[0];
      if (hero) emitCityCue({heroId:hero.hero.id,kind:'idle',action:'returnToTown'});
      lastWake = now;
    };
    if (animated) window.addEventListener('pointermove',resumed,{passive:true});
    const refresh = (stage: Stage) => {
      refreshGeometry(stage);
      const bindings = actors.flatMap(({ hero, assignment, lane }) => assignment && lane
        ? [{ heroId: hero.id, laneId: lane.id, projectId: assignment }] : []);
      observeCityActiveWork(stage.live ? stage.lanes : null, bindings);
    };
    refreshRef.current = refresh;
    refresh(sceneRef.current);
    return () => {
      window.removeEventListener('pointermove',resumed);
      refreshRef.current = undefined;
      command.current = undefined;
      invitePerformance.current = undefined;
      placementGuard.current = undefined;
      stopFrames?.();
      for (const actor of actors) {
        shared.VabesHandRig?.destroy(actor.svg);
        actor.body.remove();
        actor.machineLayer.remove();
        actor.signal.remove();
      }
    };
  }, [activity, animated, expressive, roster, chiefId, skin, workOnly]);

  const homeDistrict = CREW.find(hero=>hero.id===selected)?.district;
  const projectTargets = [...scene.lots].sort((a,b)=>Number(b.key===homeDistrict)-Number(a.key===homeDistrict));
  const targets: CrewTarget[] = [
    ...projectTargets.map(lot=>({id:lot.id,label:lot.name,kind:'project' as const})),
    ...roster.filter(hero=>hero.id!==selected).map(hero=>({id:hero.id,label:hero.name,kind:'hero' as const})),
  ];

  return (
      <div className="gx-ground-crew" data-city-work-only={workOnly} ref={layer} style={{'--gx-crew-readable':crewReadableScale(zoom)} as React.CSSProperties}>
        <CrewStreets stage={scene} />
        {!workOnly && <CityAmenities amenities={scene.amenities} canPlace={canPlaceAmenity} onPerformance={() => invitePerformance.current?.()} />}
        <span className="gx-ground-scuffle" ref={dust} hidden aria-hidden="true"><i/><i/><i/></span>
        {activity && roster.map((hero, index) => (
          <div key={hero.id} ref={(node) => { hosts.current[index] = node; }} className="gx-ground-actor" data-ground-hero={hero.id} data-ground-name={hero.name}>
            <CityThought heroId={hero.id} />
            <button className="gx-ground-actor__hit nodrag nopan" type="button" aria-label={'Обратиться к ' + hero.name}
              aria-expanded={selected===hero.id} data-crew-open={selected===hero.id}
              onClick={event=>{event.stopPropagation();setSelected(previous=>previous===hero.id?null:hero.id);}} />
            {selected===hero.id && <CrewPopover heroId={hero.id} heroName={hero.name} animated={animated && !workOnly} targets={targets} onClose={close}
              onScene={(action,target)=>command.current?.(hero.id,action,target) ?? 'Сцены сейчас на паузе.'} />}
          </div>
        ))}
      </div>
  );
}

export function GroundCrew(props: CrewProps) {
  return <ViewportPortal><GroundCrewStage {...props} /></ViewportPortal>;
}
