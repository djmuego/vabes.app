/**
 * Dev tool for the preview pages (ShellPreview, #/scene-lab), never loaded by the application: `await window.__lunaMeter()`
 * returns the mean luminance (0..1) of the sphere disc, of its centre (r <= .35), middle (.35..0.7) and rim (.7..1.15 of the
 * sphere radius), averaged over a few frames. It is the number behind «% of rc36» when scene-tuning.ts is retuned:
 * run it on the same screen of both builds and divide.
 */
export interface SceneMeterReading { disc: number; centre: number; mid: number; rim: number; radiusPx: number }

export async function measureScene(canvas: HTMLCanvasElement, samples = 14, gapMs = 220): Promise<SceneMeterReading> {
  const video = document.createElement('video');
  video.srcObject = canvas.captureStream(30); video.muted = true;
  await video.play();
  const cssW = canvas.clientWidth, cssH = canvas.clientHeight, k = canvas.width / cssW, zoom = Math.min(cssH / 5.4, cssW / 3.8);
  const radius = (JSON.parse(canvas.dataset.projection ?? '{"radiusX":1}') as { radiusX: number }).radiusX;
  const cx = cssW / 2, cy = cssH / 2 - .6 * zoom, side = Math.ceil(radius * 2.6);
  const probe = document.createElement('canvas'); probe.width = probe.height = side;
  const context = probe.getContext('2d', { willReadFrequently: true })!;
  const sum = { disc: 0, centre: 0, mid: 0, rim: 0 }, count = { disc: 0, centre: 0, mid: 0, rim: 0 };
  for (let sample = 0; sample < samples; sample++) {
    await new Promise(resolve => setTimeout(resolve, gapMs));
    context.drawImage(video, (cx - side / 2) * k, (cy - side / 2) * k, side * k, side * k, 0, 0, side, side);
    const data = context.getImageData(0, 0, side, side).data, middle = side / 2;
    for (let y = 0; y < side; y += 2) for (let x = 0; x < side; x += 2) {
      const r = Math.hypot(x - middle, y - middle) / radius, i = (y * side + x) * 4;
      const luminance = (.2126 * data[i]! + .7152 * data[i + 1]! + .0722 * data[i + 2]!) / 255;
      if (r <= 1) { sum.disc += luminance; count.disc++; }
      if (r <= .35) { sum.centre += luminance; count.centre++; } else if (r <= .7) { sum.mid += luminance; count.mid++; } else if (r <= 1.15) { sum.rim += luminance; count.rim++; }
    }
  }
  (video.srcObject as MediaStream).getTracks().forEach(track => track.stop());
  const round = (value: number) => Math.round(value * 1000) / 1000;
  return { disc: round(sum.disc / count.disc), centre: round(sum.centre / count.centre), mid: round(sum.mid / count.mid), rim: round(sum.rim / count.rim), radiusPx: Math.round(radius) };
}

export function installSceneMeter() {
  (window as unknown as { __lunaMeter: typeof measureScene }).__lunaMeter = (_canvas = document.querySelector('canvas')!, samples, gap) => measureScene(_canvas, samples, gap);
}
