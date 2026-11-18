import type { WorkPose } from './groundCrewMotion';

type BreakStation = 'water' | 'table' | 'kiosk' | 'toilet' | 'club';
type BreakScene = { group: 'peer'; title: string; duration: number; tool: string; style: 'break'; amenity: BreakStation; paired: boolean };

export const BREAK_ACTIONS = {
  waterBreak:    { group: 'peer', title: 'Пьёт воду у кулера', duration: 3.7, tool: 'canteenBottle', style: 'break', amenity: 'water', paired: false },
  canteenToast:  { group: 'peer', title: 'Кофе с напарником', duration: 6.2, tool: 'tinCup', style: 'break', amenity: 'table', paired: true },
  kioskSnack:    { group: 'peer', title: 'Забирает перекус из автомата', duration: 4.0, tool: 'snackWrap', style: 'break', amenity: 'kiosk', paired: false },
  kioskJam:      { group: 'peer', title: 'Уговаривают автомат отдать перекус', duration: 4.5, tool: '', style: 'break', amenity: 'kiosk', paired: true },
  tableBlueprint:{ group: 'peer', title: 'Разворачивают чертёж вверх ногами', duration: 4.5, tool: 'foldoutPlan', style: 'break', amenity: 'table', paired: true },
  lunchThief:    { group: 'peer', title: 'Тянется за чужим обедом', duration: 4.3, tool: 'lunchPail', style: 'break', amenity: 'table', paired: true },
  portableQueue: { group: 'peer', title: 'Делит очередь к бытовке', duration: 4.2, tool: '', style: 'break', amenity: 'toilet', paired: true },
  helmetMixup:   { group: 'peer', title: 'Меняется касками по ошибке', duration: 4.1, tool: 'hardhat', style: 'break', amenity: 'table', paired: true },
  tapeTangle:    { group: 'peer', title: 'Распутывает рулетку напарника', duration: 4.2, tool: 'tape', style: 'break', amenity: 'table', paired: true },
  coinFumble:    { group: 'peer', title: 'Ловит ускользнувший жетон', duration: 4.0, tool: 'brassToken', style: 'break', amenity: 'kiosk', paired: false },
  soapSurprise:  { group: 'peer', title: 'Ловит мыло у умывальника', duration: 3.7, tool: 'soapBar', style: 'break', amenity: 'toilet', paired: false },
  bottleFlip:    { group: 'peer', title: 'Подбрасывает бутылку', duration: 4.0, tool: 'canteenBottle', style: 'break', amenity: 'water', paired: false },
  chessBreak:    { group: 'peer', title: 'Играют в шахматы за столом', duration: 6.7, tool: 'chessPawnDark', style: 'break', amenity: 'table', paired: true },
  heatBreak:     { group: 'peer', title: 'Обмахивается у кулера', duration: 5.4, tool: 'handFan', style: 'break', amenity: 'water', paired: false },
  benchNap:      { group: 'peer', title: 'Клюёт носом на скамейке', duration: 6.2, tool: 'hardhat', style: 'break', amenity: 'table', paired: false },
  clubFoam:      { group: 'peer', title: 'Пенная дуэль у клуба', duration: 5.5, tool: 'foamCan', style: 'break', amenity: 'club', paired: true },
  clubCourier:   { group: 'peer', title: 'Курьер перехватывает свою посылку', duration: 5.9, tool: 'clubParcel', style: 'break', amenity: 'club', paired: true },
} as const satisfies Record<string, BreakScene>;

export type BreakActionId = keyof typeof BREAK_ACTIONS;
export const BREAK_ACTION_IDS = Object.keys(BREAK_ACTIONS) as BreakActionId[];
export const isBreakAction = (id: string): id is BreakActionId => Object.prototype.hasOwnProperty.call(BREAK_ACTIONS, id);

const unit = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));
const rise = (t: number, a: number, b: number) => unit((t - a) / (b - a));
const pulse = (t: number, a: number, b: number) => Math.sin(Math.PI * rise(t, a, b));
const hold = (t: number, a: number, b: number) => rise(t, a, a + .1) * (1 - rise(t, b, b + .1));
const shake = (t: number, frequency: number) => Math.sin(t * frequency * Math.PI * 2);

export function breakWorkPose(id: BreakActionId, progress: number, facing: number, partner = false): WorkPose {
  const p = unit(progress);
  const t = rise(p, .1, .91);
  const activity = Math.min(rise(p, .02, .12), 1 - rise(p, .89, .99));
  const dir = facing < 0 ? -1 : 1;
  const hand = dir > 0 ? 'R' : 'L';
  const other = dir > 0 ? 'L' : 'R';
  const pose: WorkPose = { rig: {}, bob: 0, roll: 0, squash: 0, head: 0, blink: 0, angle: 0, airborne: 0, impact: 0, tool: BREAK_ACTIONS[id].tool };
  const reach = (height: number, forward: number, bend = 20) => {
    pose.rig['arm' + hand] = -dir * height * activity;
    pose.rig['reach' + hand] = forward * activity;
    pose.rig['elbow' + hand] = dir * bend * activity;
  };
  const brace = (height: number) => { pose.rig['arm' + other] = dir * height * activity; };
  const step = (height: number, shift: number) => {
    pose.rig['footLift' + hand] = height * activity;
    pose.rig['stride' + hand] = shift * dir * activity;
  };

  switch (id) {
    case 'clubFoam': {
      const aim = hold(t, .08, .3);
      const burst = pulse(t, .29, .47);
      const recoil = pulse(t, .44, .66);
      const counter = pulse(t, .64, .84);
      reach(partner ? 62 + 31 * counter : 61 + 29 * aim + 36 * burst, .13 + .56 * (partner ? counter : burst), 31);
      brace(partner ? 101 * recoil : 43 * counter);
      pose.tool = partner ? (t > .55 ? counter > .3 ? 'foamCanBurst' : 'foamCan' : '') : burst > .3 ? 'foamCanBurst' : 'foamCan';
      pose.shiftX = dir * (partner ? -9 * recoil + 4 * counter : -9 * counter);
      pose.roll = dir * (partner ? -22 * recoil : 13 * counter);
      pose.bob = partner ? -7 * recoil : 5 * counter;
      pose.head = -dir * (partner ? 18 * recoil : 17 * counter);
      pose.blink = partner ? .85 * recoil : .75 * counter;
      step(15 * (partner ? recoil : counter), -13 * (partner ? recoil : counter));
      break;
    }
    case 'clubCourier': {
      const offer = pulse(t, .12, .43);
      const snatch = pulse(t, .38, .65);
      const hide = hold(t, .58, .82);
      reach(partner ? 57 + 39 * snatch : 54 + 34 * offer - 23 * hide, .14 + .58 * (partner ? snatch : offer), 42);
      brace(partner ? 64 * hide : 106 * snatch);
      pose.tool = partner ? (t > .47 ? 'clubParcel' : '') : (t < .47 ? 'clubParcel' : '');
      pose.angle = dir * (partner ? -38 * hide : 12 * offer);
      pose.shiftX = dir * (partner ? 9 * snatch - 9 * hide : 5 * offer + 5 * snatch);
      pose.bob = -8 * (partner ? hide : snatch);
      pose.roll = dir * (partner ? -15 * hide : 11 * offer);
      pose.head = dir * (partner ? -21 * hide : 27 * snatch);
      step(19 * (partner ? hide : snatch), 17 * (partner ? -hide : snatch));
      break;
    }
    case 'waterBreak': {
      const sip = hold(t, .17, .67);
      reach(58 + 39 * sip, .15 - .1 * sip, 58 + 26 * sip);
      pose.angle = dir * (9 + 51 * sip);
      pose.head = -dir * 14 * sip;
      pose.blink = .7 * pulse(t, .63, .8);
      break;
    }
    case 'canteenToast': {
      const clink = pulse(t, .34, .57);
      const sip = hold(t, partner ? .58 : .65, .78);
      reach(67 + 21 * clink + 13 * sip, .17 + .4 * clink, 39 + 46 * sip);
      pose.angle = dir * (18 * clink + 38 * sip);
      pose.head = dir * 11 * clink - dir * 13 * sip;
      pose.impact = partner ? 0 : .6 * clink;
      break;
    }
    case 'kioskSnack': {
      const press = pulse(t, .06, .29);
      const bite = hold(t, .58, .77);
      reach(57 + press * 38 + bite * 39, .18 + .34 * press, 36 + 47 * bite);
      pose.tool = t > .4 ? 'snackWrap' : '';
      pose.head = dir * (14 * press - 9 * bite);
      pose.bob = 4 * pulse(t, .31, .55) + bite * shake(t, 10);
      pose.impact = .35 * press;
      break;
    }
    case 'kioskJam': {
      const tryAgain = pulse(t, .13, .36) + pulse(t, .36, .55);
      const pop = pulse(t, .59, .86);
      reach(partner ? 59 + 39 * pop : 73 + tryAgain * 26, .18 + .4 * (partner ? pop : tryAgain), 25);
      brace(partner ? 76 * pop : 34 * tryAgain);
      pose.roll = dir * (partner ? -19 * pop : 13 * tryAgain);
      pose.bob = -10 * pop;
      pose.tool = partner && t > .67 ? 'snackWrap' : '';
      pose.impact = partner ? 0 : .7 * tryAgain;
      step(14 * pop, -13 * pop);
      break;
    }
    case 'tableBlueprint': {
      const open = hold(t, .08, .67);
      const turn = pulse(t, .47, .81);
      reach(54 + (partner ? 17 : 27) * open, .15 + .29 * open, 43);
      brace(64 + turn * 27);
      pose.angle = dir * (partner ? -22 : 55) * turn;
      pose.head = dir * (partner ? -18 : 19) * turn;
      pose.roll = -dir * 8 * turn;
      break;
    }
    case 'lunchThief': {
      const steal = pulse(t, .21, .54);
      const caught = pulse(t, .49, .89);
      reach(57 + 32 * (partner ? caught : steal), .13 + .58 * (partner ? caught : steal), 26);
      brace(63 * caught);
      pose.tool = partner ? (t > .51 ? 'lunchPail' : '') : (t < .51 ? 'lunchPail' : '');
      pose.shiftX = dir * (partner ? -7 * steal : 7 * steal - 9 * caught);
      pose.bob = partner ? -8 * caught : 7 * steal - 7 * caught;
      pose.head = -dir * 17 * caught;
      step(13 * caught, -11 * caught);
      break;
    }
    case 'portableQueue': {
      const hurry = pulse(t, .12, .36) + pulse(t, .56, .79);
      const wait = hold(t, .23, .67);
      reach(partner ? 82 + 13 * wait : 56 + 24 * hurry, partner ? .33 * wait : .18, 36);
      brace(partner ? 66 * wait : 17 * hurry);
      pose.head = dir * (partner ? -19 : 14) * wait;
      pose.bob = -3 * hurry;
      pose.roll = dir * shake(t, 5) * 4 * wait;
      step(16 * hurry, partner ? -8 * hurry : 8 * hurry);
      break;
    }
    case 'helmetMixup': {
      const exchange = hold(t, .12, .58);
      const inspect = pulse(t, .52, .86);
      reach(55 + 32 * exchange + (partner ? 6 : 15) * inspect, .18 + .43 * exchange, 46);
      brace(57 * inspect);
      pose.angle = -dir * (partner ? 52 : 25) * inspect;
      pose.head = dir * (partner ? 20 : -17) * inspect;
      pose.blink = .7 * inspect;
      break;
    }
    case 'tapeTangle': {
      const tug = pulse(t, .19, .54) + pulse(t, .54, .81);
      reach(67 + (partner ? 12 : 21) * tug, .2 + .38 * tug, 24);
      brace(57 * tug);
      pose.angle = dir * 29 * tug;
      pose.shiftX = -dir * (partner ? 7 : 4) * tug;
      pose.roll = -dir * 17 * tug;
      pose.bob = 4 * tug;
      step(12 * tug, -14 * tug);
      break;
    }
    case 'coinFumble': {
      const catchIt = pulse(t, .46, .83);
      reach(57 + 52 * catchIt, .23 + .32 * catchIt, 39);
      brace(38 * catchIt);
      pose.airborne = t > .3 && t < .65 ? rise(t, .3, .66) : 0;
      pose.angle = dir * 270 * pose.airborne;
      pose.bob = 9 * catchIt;
      pose.shiftX = dir * 6 * catchIt;
      step(18 * catchIt, 15 * catchIt);
      pose.impact = .43 * pulse(t, .65, .8);
      break;
    }
    case 'soapSurprise': {
      const scrub = hold(t, .09, .45);
      const chase = pulse(t, .45, .84);
      reach(65 + shake(t, 9) * 8 * scrub + 42 * chase, .13 + .42 * chase, 54);
      brace(55 * scrub + 40 * chase);
      pose.airborne = t > .43 && t < .72 ? rise(t, .43, .72) : 0;
      pose.angle = dir * 195 * pose.airborne;
      pose.bob = 6 * chase;
      pose.roll = dir * (shake(t, 9) * 3 * scrub + 15 * chase);
      step(16 * chase, 16 * chase);
      break;
    }
    case 'chessBreak': {
      const move = partner ? pulse(t, .43, .64) : pulse(t, .16, .38) + .8 * pulse(t, .65, .81);
      const check = pulse(t, .78, .96);
      reach(55 + 46 * move, .12 + .54 * move, 46);
      brace((partner ? 49 : 79) * check);
      pose.sharedTool = 'chessBoard';
      pose.tool = move > .2 ? (partner ? 'chessPawnLight' : 'chessPawnDark') : '';
      pose.head = dir * (17 * move + (partner ? -24 : 11) * check);
      pose.bob = 5 * move + (partner ? 3 : -5) * check;
      pose.roll = dir * (partner ? -9 : 6) * check;
      pose.blink = .7 * pulse(t, .41, .5);
      break;
    }
    case 'heatBreak': {
      const fan = hold(t, .07, .63);
      const cooled = pulse(t, .65, .91);
      const flick = shake(t, 10);
      reach(73 + 21 * fan + 14 * flick * fan, .16 + .2 * fan, 64);
      brace(18 * fan);
      pose.angle = dir * (26 * flick * fan - 17 * cooled);
      pose.head = -dir * (10 * fan + 14 * cooled);
      pose.bob = 4 * fan + flick * fan - 4 * cooled;
      pose.blink = .85 * fan;
      pose.squash = .05 * fan;
      break;
    }
    case 'benchNap': {
      const asleep = hold(t, .16, .72);
      const startle = pulse(t, .75, .95);
      reach(57 + 28 * asleep, .14 - .07 * asleep, 62);
      brace(13 * asleep + 78 * startle);
      pose.head = dir * (23 + 5 * shake(t, 1.8)) * asleep - dir * 15 * startle;
      pose.bob = 11 * asleep + 1.2 * shake(t, 1.8) * asleep - 10 * startle;
      pose.roll = dir * (10 * asleep - 14 * startle);
      pose.squash = .12 * asleep;
      pose.blink = asleep;
      pose.shiftX = dir * (-4 * asleep + 5 * startle);
      pose.angle = dir * 38 * asleep;
      step(13 * startle, -9 * startle);
      break;
    }
    case 'bottleFlip': {
      const throwUp = pulse(t, .08, .43);
      const proud = pulse(t, .67, .93);
      reach(59 + 41 * throwUp + 18 * proud, .12 + .31 * throwUp, 36);
      brace(96 * proud);
      pose.airborne = t > .31 && t < .67 ? rise(t, .31, .68) : 0;
      pose.angle = dir * 360 * pose.airborne;
      pose.head = -dir * 13 * throwUp + dir * 17 * proud;
      pose.bob = -6 * proud;
      pose.impact = .5 * pulse(t, .67, .82);
      break;
    }
  }

  pose.bob *= activity;
  pose.roll *= activity;
  pose.head *= activity;
  pose.squash *= activity;
  pose.blink *= activity;
  pose.angle *= activity;
  pose.impact *= activity;
  pose.airborne *= activity;
  if (pose.shiftX) pose.shiftX *= activity;
  if (activity < .08) { pose.tool = ''; delete pose.sharedTool; }
  return pose;
}

export const BREAK_TOOL_ART: Readonly<Record<string, string>> = {
  foamCan: '<path d="M-6-11h12v23H-6z" fill="#6eb2b5" stroke="#254d5c" stroke-width="1.5"/><path d="M-4-11v-4h8v4M-4-15h11v3H4" fill="#e5e8d8" stroke="#476f75" stroke-width="1.3"/><path d="M-6 3H6" stroke="#f7e6b7" stroke-width="4"/><circle cy="-3" r="3" fill="#f7f9ed"/>',
  foamCanBurst: '<path d="M-6-11h12v23H-6z" fill="#6eb2b5" stroke="#254d5c" stroke-width="1.5"/><path d="M-4-11v-4h11v3H4" fill="#e5e8d8" stroke="#476f75" stroke-width="1.3"/><path d="M-6 3H6" stroke="#f7e6b7" stroke-width="4"/><g fill="#f4fbf2" stroke="#7db1bd" stroke-width=".8"><circle cx="13" cy="-13" r="3"/><circle cx="21" cy="-12" r="4.5"/><circle cx="30" cy="-9" r="5"/><circle cx="38" cy="-5" r="3.5"/><circle cx="35" cy="-16" r="2.3"/></g>',
  clubParcel: '<path d="m-10-7 10-5 12 5v16L1 14-10 8Zm0 0L1-1l11-6M1-1v15" fill="#bb905a" stroke="#644b37" stroke-width="1.5"/><path d="M-3-10 11-3v7L5 6V0L-7-6" fill="#e8d3a7"/><path d="M-6 2h3m-3 3h3" stroke="#f4ead7" stroke-width="1.5"/>',
  chessBoard: '<path d="M-27-13h39l15 24h-39z" fill="#e7cba1" stroke="#765739" stroke-width="1.6"/><path d="M-27-13h39l15 24h-39z M-22-6H16M-17 2H21m-34 7h37M-17-13l15 24m-5-24 15 24m-5-24 15 24" fill="none" stroke="#966d49" stroke-width=".9"/><path d="M-20-11l7 0 3 4h-7zm14 0h7l3 4h-7zm-8 9h7l3 4h-7zm14 0h7l3 4H3zm-8 9h7l2 3h-7zm14 0h7l2 3h-7z" fill="#997254"/><path d="M-5-7h4l-1-5h-2zm13 8h4l-1-5H9z" fill="#273d50"/><path d="M-9 1h4l-1-5h-2zM12 7h4l-1-5h-2z" fill="#fff4d4" stroke="#836247" stroke-width=".65"/>',
  chessPawnDark: '<path d="M-5 7h10L4 4 2 2 1-2h-2l-1 4-2 2z" fill="#284151" stroke="#1c2c38" stroke-width="1.3"/><circle cy="-4.5" r="3" fill="#4e6a72" stroke="#20313b" stroke-width="1.2"/>',
  chessPawnLight: '<path d="M-5 7h10L4 4 2 2 1-2h-2l-1 4-2 2z" fill="#ead7ae" stroke="#7d5b3d" stroke-width="1.3"/><circle cy="-4.5" r="3" fill="#fff0ce" stroke="#7d5b3d" stroke-width="1.2"/>',
  handFan: '<path d="M0 5l-9-13a17 17 0 0 1 18 0L0 5z" fill="#9dc2d1" stroke="#476d7a" stroke-width="1.4"/><path d="M0 5-5-10M0 5V-11m0 16 5-15M0 5v5" fill="none" stroke="#f3e1be" stroke-width="1.2" stroke-linecap="round"/>',

  canteenBottle: '<path d="M-5 11v-16l3-4v-4h4v4l3 4v16a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2z" fill="#8dc1cf" stroke="#30434b" stroke-width="1.5"/><path d="M-3-13h6M-4-2h8v7h-8z" fill="#f0ebd6" stroke="#557c80" stroke-width="1.2"/><path d="M-2 10V7" stroke="#d8f7ff" stroke-width="1.4" stroke-linecap="round"/>',
  tinCup: '<path d="M4-4h3a3 3 0 0 1 0 6H5M-6-6H5L4 6H-4z" fill="#e5d3af" stroke="#6d5431" stroke-width="1.6" stroke-linecap="round"/><path d="M-2-8q-2-3 1-5m3 5q2-3 0-5" fill="none" stroke="#b4c3ca" stroke-width="1.1" stroke-linecap="round"/>',
  snackWrap: '<path d="M-8-5l4 2h8l4-2-1 5 1 5-4-2h-8l-4 2 1-5z" fill="#db9f51" stroke="#674525" stroke-width="1.4"/><path d="M-2-2l4 4m-3 0 3-3" stroke="#fff3ca" stroke-width="1.3" stroke-linecap="round"/>',
  foldoutPlan: '<path d="M-10-6l6-2 7 2 7-2V5L3 7l-7-2-6 2z" fill="#a9cadc" stroke="#385266" stroke-width="1.4"/><path d="M-4-7V4m7-9V6m-9-7h4l2 2 4-3 4 1" fill="none" stroke="#eff7fb" stroke-width="1.2" stroke-linecap="round"/>',
  lunchPail: '<path d="M-4-5v-3h8v3M-9-4H9V7H-9z" fill="#c37558" stroke="#613e35" stroke-width="1.5" stroke-linejoin="round"/><path d="M-8 0H8m-1 0v3h-3" stroke="#f2c995" stroke-width="1.4" fill="none"/>',
  brassToken: '<ellipse rx="5.5" ry="7.4" fill="#e8bd59" stroke="#765023" stroke-width="1.4"/><path d="M-2-4q5-1 4 5l-4 3" fill="none" stroke="#fff0ad" stroke-width="1.4" stroke-linecap="round"/>',
  soapBar: '<rect x="-8" y="-5" width="16" height="10" rx="4" fill="#adcfba" stroke="#4c7466" stroke-width="1.4"/><path d="M-4 0q3-3 7 0" stroke="#ecfff2" fill="none" stroke-width="1.4" stroke-linecap="round"/><circle cx="8" cy="-7" r="2" fill="#d7f8f4" stroke="#66958f"/>',
};
