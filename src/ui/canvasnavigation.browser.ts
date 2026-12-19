import { App } from '../app';
import { Project } from '../core/project';

const canvas = document.querySelector<HTMLCanvasElement>('#canvas')!;
const app = new App(canvas, document.querySelector<HTMLElement>('#stage')!);
app.loadProject(new Project(64, 64)); app.setWorkspace('draw'); app.fingerPaint = false;
const expect = (ok: unknown, message: string) => { if (!ok) throw new Error(message); };
const touch = (type: string, id: number, x: number, y: number) => {
  const r = canvas.getBoundingClientRect();
  canvas.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: r.left + x, clientY: r.top + y, button: 0, buttons: type === 'pointerup' || type === 'pointercancel' ? 0 : 1, bubbles: true, cancelable: true }));
};
let passed = 0, failed = 0;
for (const flipped of [false, true]) for (const lifted of [1, 2]) for (const end of ['pointerup', 'pointercancel']) {
  const name = `${flipped ? 'Mirrored' : 'Normal'} twist → ${end} finger ${lifted} → one-finger pan`;
  try {
    app.view.x = 50; app.view.y = 60; app.view.zoom = 2; app.view.rot = 28; app.view.flipped = flipped;
    const before = JSON.stringify([...app.project.comps]);
    touch('pointerdown', 1, 150, 150); touch('pointermove', 1, 170, 160);
    touch('pointerdown', 2, 270, 160);
    const anchor = app.view.screenToDoc(220, 160);
    touch('pointermove', 1, 200, 210); touch('pointermove', 2, 300, 260);
    const screen = app.view.docToScreen(anchor.x, anchor.y);
    expect(Math.hypot(screen.x - 250, screen.y - 235) < 0.001, 'pinch midpoint lost anchor');
    const v = { x: app.view.x, y: app.view.y, zoom: app.view.zoom, rot: app.view.rot };
    touch(end, lifted, lifted === 1 ? 200 : 300, lifted === 1 ? 210 : 260);
    const survivor = lifted === 1 ? 2 : 1, x = survivor === 1 ? 200 : 300, y = survivor === 1 ? 210 : 260;
    touch('pointermove', survivor, x + 3, y + 4);
    expect(Math.abs(app.view.x - v.x - 3) < 0.001 && Math.abs(app.view.y - v.y - 4) < 0.001, 'canvas jumped on first move after pinch');
    expect(app.view.rot === v.rot && app.view.zoom === v.zoom, 'remaining finger changed rotation/zoom');
    touch('pointermove', survivor, x + 5, y + 6);
    expect(Math.abs(app.view.x - v.x - 5) < 0.001 && Math.abs(app.view.y - v.y - 6) < 0.001, 'continued pan jumped');
    expect(JSON.stringify([...app.project.comps]) === before && !app.history.canUndo, 'navigation edited artwork');
    passed++; document.querySelector('#results')!.append(Object.assign(document.createElement('li'), { textContent: `PASS: ${name}` }));
  } catch (e) { failed++; document.querySelector('#results')!.append(Object.assign(document.createElement('li'), { textContent: `FAIL: ${name}: ${e}` })); }
  finally { touch('pointercancel', 1, 200, 210); touch('pointercancel', 2, 300, 260); }
}
document.querySelector('#summary')!.textContent = `${passed} passed, ${failed} failed`;
