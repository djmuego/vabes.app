/** UI privacy suppresses decorative beam emission independently of task activity. */
export function atmosphereLight(online: boolean, privacy: boolean) {
  return privacy ? { beam: 0, nebula: .03, stars: .15 }
    : online ? { beam: 1, nebula: .14, stars: 1 } : { beam: 0, nebula: .04, stars: .2 };
}
