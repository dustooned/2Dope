import { imageTipSprite, loadTip } from '../brush/raster';
import type { App } from '../app';
import { cloneBrush, PRESETS, type BrushSettings, type Control, type Dynamic, type TiltShade } from '../core/brush';
import type { StrokePoint, StrokeRecord } from '../core/stroke';
import { strokeLength } from '../core/stroke';
import { dabsForStroke } from '../brush/dabs';
import { RasterEngine } from '../brush/raster';
import { drawVectorStroke } from '../brush/vector';
import { el } from './dom';
import { GRAIN_BOIL_OPTIONS, readGrainBoil } from '../core/grainboil';

type NumKey = {
  [K in keyof BrushSettings]-?: NonNullable<BrushSettings[K]> extends number ? K : never;
}[keyof BrushSettings];

type DynKey = 'sizeDyn' | 'opacityDyn' | 'flowDyn';

interface SliderDef {
  key: NumKey;
  label: string;
  min: number;
  max: number;
  step: number;
  unit?: string;
}

const SECTIONS: {
  title: string;
  sliders: SliderDef[];
  toggles?: { key: 'followDirection' | 'pulledString' | 'antiAlias' | 'strokeColor' | 'wetLive'; label: string }[];
  dyn?: DynKey[];
  tilt?: boolean;
}[] = [
  {
    title: 'Tip',
    sliders: [
      { key: 'size', label: 'Size', min: 1, max: 300, step: 0.5, unit: 'px' },
      { key: 'hardness', label: 'Hardness', min: 0, max: 1, step: 0.01 },
      { key: 'spacing', label: 'Spacing', min: 0.02, max: 1, step: 0.01 },
      { key: 'roundness', label: 'Roundness', min: 0.05, max: 1, step: 0.01 },
      { key: 'angle', label: 'Angle', min: -90, max: 90, step: 1, unit: '°' },
    ],
    toggles: [{ key: 'followDirection', label: 'Rotate with stroke' }],
  },
  {
    title: 'Paint',
    sliders: [
      { key: 'opacity', label: 'Opacity', min: 0.01, max: 1, step: 0.01 },
      { key: 'flow', label: 'Flow', min: 0.01, max: 1, step: 0.01 },
      { key: 'scatter', label: 'Scatter', min: 0, max: 2, step: 0.01 },
      { key: 'grain', label: 'Paper grain', min: 0, max: 1, step: 0.01 },
      { key: 'grainScale', label: 'Grain scale', min: 0.25, max: 3, step: 0.05 },
    ],
  },
  {
    title: 'Colour and wet mix',
    sliders: [
      { key: 'hueJitter', label: 'Hue jitter', min: 0, max: 1, step: 0.01 },
      { key: 'satJitter', label: 'Saturation jitter', min: 0, max: 1, step: 0.01 },
      { key: 'brightJitter', label: 'Brightness jitter', min: 0, max: 1, step: 0.01 },
    ],
    toggles: [{ key: 'strokeColor', label: 'Vary once per stroke (not every dab)' }],
  },
  {
    title: 'Watercolor',
    sliders: [
      { key: 'wetPull', label: 'Mixing', min: 0, max: 1, step: .01 },
      { key: 'wetWater', label: 'Water', min: 0, max: 1, step: .01 },
      { key: 'wetLoad', label: 'Paint load', min: 0, max: 1, step: .01 },
    ],
    toggles: [{ key: 'wetLive', label: 'Carry wet paint along the stroke' }],
  },
  {
    title: 'Tilt shading',
    sliders: [],
    tilt: true,
  },
  {
    title: 'Dynamics',
    sliders: [],
    dyn: ['sizeDyn', 'opacityDyn', 'flowDyn'],
  },
  {
    title: 'Stroke',
    sliders: [
      { key: 'taperStart', label: 'Taper start', min: 0, max: 200, step: 1, unit: 'px' },
      { key: 'taperEnd', label: 'Taper end', min: 0, max: 200, step: 1, unit: 'px' },
      { key: 'smoothing', label: 'StreamLine', min: 0, max: 1, step: 0.01 },
      { key: 'stabilize', label: 'Stabilisation', min: 0, max: 1, step: 0.01 },
      { key: 'motionFilter', label: 'Motion filter', min: 0, max: 1, step: 0.01 },
      { key: 'expression', label: 'Expression', min: 0, max: 1, step: 0.01 },
      { key: 'postSmooth', label: 'Post-correct', min: 0, max: 1, step: 0.01 },
    ],
    toggles: [
      { key: 'pulledString', label: 'Pulled string (lazy)' },
      { key: 'antiAlias', label: 'Soft edges (anti-alias). Off = hard pixels, fills lock tight' },
    ],
  },
];

const DYN_LABEL: Record<DynKey, string> = { sizeDyn: 'Size', opacityDyn: 'Opacity', flowDyn: 'Flow' };
const CONTROLS: Control[] = ['off', 'pressure', 'tilt', 'speed'];

function fmt(v: number, step: number, unit = ''): string {
  const d = step >= 1 ? 0 : step >= 0.1 ? 1 : 2;
  return `${v.toFixed(d)}${unit}`;
}

/** The brush tuning panel: every setting as a live slider, with a stroke preview. */
export function buildPanel(app: App, root: HTMLElement): void {
  const preview = el('canvas', { class: 'preview', width: '560', height: '150' });
  const previewEngine = new RasterEngine(560, 150);

  const head = el('div', { class: 'panel-head' });
  const presetSel = el('select', { 'aria-label': 'Brush preset' });
  PRESETS.forEach((p, i) => presetSel.append(el('option', { value: String(i) }, p.name)));
  presetSel.addEventListener('change', () => {
    const p = PRESETS[Number(presetSel.value)];
    if (p) app.setBrush(cloneBrush(p));
  });
  const color = el('input', { type: 'color', 'aria-label': 'Color', value: app.color });
  color.addEventListener('input', () => {
    app.setColor(color.value);
    drawPreview();
  });
  const copy = el('button', { type: 'button', title: 'Copy brush JSON' }, 'Copy JSON');
  copy.addEventListener('click', () => {
    void navigator.clipboard?.writeText(JSON.stringify(app.brush, null, 2));
    copy.textContent = 'Copied';
    setTimeout(() => (copy.textContent = 'Copy JSON'), 1200);
  });
  head.append(presetSel, color, copy);

  const body = el('div', { class: 'panel-body' });
  const refreshers: (() => void)[] = [];

  const styleBox=el('fieldset');styleBox.append(el('legend',{},'Vector appearance'));
  const style=el('select',{'aria-label':'Vector renderer'});
  for(const [value,text] of [['legacy','Original outline'],['ink','Expressive ink'],['flat','Chisel'],['stamp','Material tip']])style.append(el('option',{value:value!},text));
  const tip=el('select',{'aria-label':'Vector material tip'});
  for(const [value,text] of [['dry','Dry ink'],['pencil','Pencil / chalk'],['dot','Dots'],['dash','Pattern dashes'],['custom','Imported image']])tip.append(el('option',{value:value!},text));
  const apply=el('button',{type:'button'},'Apply brush to selected lines');apply.onclick=()=>app.openVectorRestyle();
  style.onchange=()=>{
    if(style.value==='legacy')delete app.brush.vectorStyle;
    else app.brush.vectorStyle={v:1,mode:style.value as 'ink'|'flat'|'stamp',tip:'dry'};
    app.brushChanged();
  };
  tip.onchange=()=>{
    if(!app.brush.vectorStyle)return;
    if(tip.value==='custom' && !app.brush.vectorStyle.mask){tip.value=app.brush.vectorStyle.tip;app.onNotice?.('Import a tip image below first.');return;}
    app.brush.vectorStyle={...app.brush.vectorStyle,tip:tip.value as NonNullable<BrushSettings['vectorStyle']>['tip']};app.brushChanged();
  };
  styleBox.append(style,tip,apply,el('p',{class:'hint'},'Choose a brush for future lines. Apply previews changes to a point-edited line or complete selected vector lines. Material spacing stays attached to the path through point edits and cuts.'));
  body.append(styleBox);
  refreshers.push(()=>{styleBox.hidden=app.tool!=='pen';style.value=app.brush.vectorStyle?.mode ?? 'legacy';tip.hidden=style.value!=='stamp';tip.value=app.brush.vectorStyle?.tip ?? 'dry';});
  const supported=(key:string):boolean=>{
    if(app.tool!=='pen')return true;
    const mode=app.brush.vectorStyle?.mode ?? 'legacy';
    return ['size','opacity','sizeDyn','taperStart','taperEnd','smoothing','stabilize','motionFilter','expression','postSmooth','pulledString'].includes(key)
      || (['flat','stamp'].includes(mode) && ['roundness','angle','followDirection'].includes(key))
      || (mode==='stamp' && ['spacing','flow','scatter','opacityDyn','flowDyn'].includes(key));
  };

  for (const section of SECTIONS) {
    const fs = el('fieldset');
    fs.append(el('legend', {}, section.title));
    for (const def of section.sliders) {
      const row = el('label', { class: 'row' });
      const name = el('span', { class: 'name' }, def.label);
      const input = el('input', { type: 'range', min: String(def.min), max: String(def.max), step: String(def.step) });
      const out = el('output');
      const sync = () => {
        if(def.key==='spacing')input.max=app.tool==='pen' && app.brush.vectorStyle?.mode==='stamp'?'4':String(def.max);
        // pixel brushes scatter further (up to 8 dab sizes); styled vector stamps stop at 2
        if(def.key==='scatter')input.max=app.brush.vectorStyle?'2':'8';
        input.value = String(app.brush[def.key] ?? (def.key === 'wetLoad' ? 1 : 0));
        out.textContent = fmt(app.brush[def.key] ?? (def.key === 'wetLoad' ? 1 : 0), def.step, def.unit);
      };
      input.addEventListener('input', () => {
        (app.brush[def.key] as number) = Number(input.value);
        out.textContent = fmt(app.brush[def.key] ?? 0, def.step, def.unit);
        app.brushChanged();
      });
      refreshers.push(sync);
      refreshers.push(()=>{row.hidden=!supported(def.key);});
      row.append(name, input, out);
      fs.append(row);
    }
    for (const t of section.toggles ?? []) {
      const row = el('label', { class: 'row toggle' });
      const input = el('input', { type: 'checkbox' });
      input.addEventListener('change', () => {
        app.brush[t.key] = input.checked;
        app.brushChanged();
      });
      // anti-aliasing is on unless a brush turns it off
      refreshers.push(() => (input.checked = t.key === 'antiAlias' ? app.brush.antiAlias !== false : !!app.brush[t.key]));
      refreshers.push(()=>{row.hidden=!supported(t.key);});
      row.append(input, el('span', {}, t.label));
      fs.append(row);
    }
    for (const key of section.dyn ?? []) {const editor=dynamicEditor(app,key,refreshers);fs.append(editor);refreshers.push(()=>{editor.hidden=!supported(key);});}
    if (section.tilt) fs.append(tiltEditor(app, refreshers));
    if (section.title === 'Paint') { const boil = grainBoilEditor(app, refreshers); fs.append(boil); refreshers.push(() => { boil.hidden = app.tool === 'pen'; }); }
    if (section.title === 'Paint') { const dual = dualEditor(app, refreshers); fs.append(dual); refreshers.push(() => { dual.hidden = app.tool === 'pen'; }); }
    refreshers.push(()=>{fs.hidden=app.tool==='pen' && (section.tilt===true || section.title==='Colour and wet mix');});
    body.append(fs);
  }

  // the tip: round, or a picture
  {
    const fs = el('fieldset');
    fs.append(el('legend', {}, 'Tip'));
    refreshers.push(()=>{fs.hidden=app.tool==='pen' && app.brush.vectorStyle?.mode!=='stamp';});
    const preview = el('canvas', { width: '64', height: '64', class: 'tip-preview' });
    const status = el('span', { class: 'hint' });
    const file = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: '' });
    const pick = el('button', { type: 'button', title: 'Use a picture as the brush tip: white (or opaque) paints' }, 'Import image\u2026');
    const round = el('button', { type: 'button', title: 'Back to the round tip' }, 'Round');
    const draw = () => {
      const g = preview.getContext('2d')!;
      g.clearRect(0, 0, 64, 64);
      g.fillStyle = '#fff';
      g.fillRect(0, 0, 64, 64);
      const url = app.brush.tipImage;
      status.textContent = app.tool==='pen' && app.brush.vectorStyle?.tip==='custom' ? 'Portable vector image tip' : url ? 'Image tip' : 'Round tip';
      if (!url) {
        g.fillStyle = '#222';
        g.beginPath();
        g.arc(32, 32, 24, 0, Math.PI * 2);
        g.fill();
        return;
      }
      void loadTip(url).then(() => {
        const s = imageTipSprite(url, '#222222');
        if (s) g.drawImage(s, 4, 4, 56, 56);
      });
    };
    pick.addEventListener('click', () => file.click());
    file.addEventListener('change', async () => {
      const f = file.files?.[0];
      file.value = '';
      if (!f) return;
      try {
        // downscale to a small square tip so brushes stay light
        const bmp = await createImageBitmap(f);
        const c = document.createElement('canvas');
        const k = Math.min(1, 256 / Math.max(bmp.width, bmp.height));
        c.width = Math.max(1, Math.round(bmp.width * k));
        c.height = Math.max(1, Math.round(bmp.height * k));
        c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
        app.brush.tipImage = c.toDataURL('image/png');
        await loadTip(app.brush.tipImage);
        bmp.close();
        if(app.tool==='pen') {
          const sprite=imageTipSprite(app.brush.tipImage,'#000000');
          if(!sprite)throw new Error('Tip decode failed');
          const data=sprite.getContext('2d')!.getImageData(0,0,sprite.width,sprite.height).data;
          let alpha='';for(let i=3;i<data.length;i+=4)alpha+=data[i]!.toString(16).padStart(2,'0');
          app.brush.vectorStyle={v:1,mode:'stamp',tip:'custom',mask:{width:sprite.width,height:sprite.height,alpha}};
        }
        app.brushChanged();
        draw();
      } catch {
        status.textContent = 'That image could not be read.';
      }
    });
    round.addEventListener('click', () => {
      delete app.brush.tipImage;
      if(app.tool==='pen' && app.brush.vectorStyle)app.brush.vectorStyle={v:1,mode:'stamp',tip:'dot'};
      app.brushChanged();
      draw();
    });
    const row = el('div', { class: 'row tip-row' });
    row.append(preview, pick, round, status, file);
    fs.append(row, el('p', { class: 'hint' }, 'White or opaque parts of the picture paint; black or see-through parts do not. Save it to My brushes to keep it.'));
    refreshers.push(draw);
    body.append(fs);
  }

  // drawing assist: QuickShape
  {
    const fs = el('fieldset');
    fs.append(el('legend', {}, 'Assist'));
    const row = el('label', {
      class: 'row toggle',
      title:
        'Hold the pen still at the end of a stroke: it snaps to a line, arc, ellipse, rectangle or polygon. Keep holding and move to resize and turn it; touch a second finger (or hold Shift) for a perfect circle, square or 15° angle.',
    });
    const input = el('input', { type: 'checkbox' });
    input.addEventListener('change', () => app.setQuickShape(input.checked));
    refreshers.push(() => (input.checked = app.quickShape));
    row.append(input, el('span', {}, 'QuickShape: hold at the end of a stroke to snap it to a shape'));
    fs.append(row);
    const hRow = el('label', { class: 'row toggle', title: 'After a Brush shape snaps, its points show: drag them to resize, bend or turn it. Hold Shift while dragging for 15° steps and in-proportion corners.' });
    const hInput = el('input', { type: 'checkbox' });
    hInput.addEventListener('change', () => app.setShapeHandles(hInput.checked));
    refreshers.push(() => (hInput.checked = app.shapeHandlesOn));
    hRow.append(hInput, el('span', {}, 'Shape handles: drag a snapped brush shape\u2019s points to adjust it'));
    fs.append(hRow);
    body.append(fs);
  }

  body.prepend(fillEditor(app, refreshers));
  root.append(head, preview, body);

  function drawPreview(): void {
    const g = preview.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, preview.width, preview.height);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, preview.width, preview.height);
    const pts: StrokePoint[] = [];
    const N = 120;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      pts.push({
        x: 40 + t * 480,
        y: 75 + Math.sin(t * Math.PI * 2) * 38,
        pressure: Math.sin(t * Math.PI),
        // Starts lying flat (side-of-pencil shading) and ends upright.
        tiltX: 80 * Math.max(0, 1 - t * 1.6),
        tiltY: 0,
        t: i * (6 + 10 * t),
      });
    }
    // a boiling grain previews as it will paint on this frame
    const rec: StrokeRecord = { id: 'preview', tool: app.tool, brush: app.brush, color: app.color, seed: 42, points: pts, ...(app.brush.grainBoil ? { grainFrame: app.grainFrame } : {}) };
    const len = strokeLength(pts);
    if (app.tool === 'pen') {
      drawVectorStroke(g, rec, len);
      return;
    }
    const shown: StrokeRecord = { ...rec, tool: 'brush', color: app.tool === 'eraser' ? '#888888' : app.color };
    previewEngine.begin(shown);
    previewEngine.addDabs(dabsForStroke(app.brush, 42, pts, len));
    g.drawImage(previewEngine.displaySource(), 0, 0);
    previewEngine.cancel();
  }

  const refresh = () => {
    for (const r of refreshers) r();
    const idx = PRESETS.findIndex((p) => p.name === app.brush.name);
    // a brush from My brushes: show its name (the library holds it)
    presetSel.querySelector('option[data-mine]')?.remove();
    if (idx < 0) presetSel.append(el('option', { value: 'mine', 'data-mine': '' }, `${app.brush.name} (My brushes)`));
    presetSel.value = idx < 0 ? 'mine' : String(idx);
    drawPreview();
  };
  const prevBrush = app.onBrushChange;
  app.onBrushChange = () => {
    prevBrush();
    refresh();
    app.requestRender();
  };
  app.onToolChange = (() => {
    const prev = app.onToolChange;
    return () => {
      prev();
      refresh();
    };
  })();
  refresh();
}

function fillEditor(app: App, refreshers: (() => void)[]): HTMLElement {
  const fs = el('fieldset');
  fs.append(el('legend', {}, 'Fill (G)'));
  const defs: { prop: 'gap' | 'under' | 'threshold'; label: string; min: number; max: number; step: number; unit: string; hint: string }[] = [
    { prop: 'gap', label: 'Close gaps', min: 0, max: 24, step: 1, unit: 'px', hint: 'Gaps in the line smaller than this do not leak.' },
    { prop: 'under', label: 'Under line', min: 0, max: 8, step: 1, unit: 'px', hint: 'How far the fill tucks under the line (no white halo).' },
    { prop: 'threshold', label: 'Line edge', min: 2, max: 200, step: 1, unit: '', hint: 'Line alpha that counts as line. Lower = soft edges block the fill too.' },
  ];
  for (const d of defs) {
    const row = el('label', { class: 'row', title: d.hint });
    const input = el('input', { type: 'range', min: String(d.min), max: String(d.max), step: String(d.step) });
    const out = el('output');
    input.value = String(app.fillOptions[d.prop]);
    out.textContent = fmt(app.fillOptions[d.prop], d.step, d.unit);
    input.addEventListener('input', () => {
      app.fillOptions[d.prop] = Number(input.value);
      out.textContent = fmt(app.fillOptions[d.prop], d.step, d.unit);
      app.fillOptionsChanged();
    });
    row.append(el('span', { class: 'name' }, d.label), input, out);
    fs.append(row);
  }
  // how the tool works, and how many following drawings get the same fill
  const modes = el('div', { class: 'row seg', role: 'group', 'aria-label': 'Fill mode' });
  const modeBtns: HTMLButtonElement[] = [];
  for (const [m, label, hint] of [
    ['tap', 'Tap / drag', 'Tap an area, or drag across several to fill each one'],
    ['lasso', 'Select area', 'Draw a lasso selection, then fill it or use Tap / drag inside it'],
    ['leftover', 'Leftovers', 'Scrub over specks the fill missed (brush size)'],
  ] as const) {
    const b = el('button', { type: 'button', title: hint }, label);
    b.addEventListener('click', () => {
      app.setFillMode(m);
      sync();
    });
    modeBtns.push(b);
    modes.append(b);
  }
  const acrossRow = el('label', { class: 'row', title: 'After a fill, fill the same spot on this many following drawings too (one undo step)' });
  const across = el('input', { type: 'range', min: '0', max: '12', step: '1' });
  const acrossOut = el('output');
  across.addEventListener('input', () => {
    app.setFillAcross(Number(across.value));
    sync();
  });
  acrossRow.append(el('span', { class: 'name' }, 'Next drawings'), across, acrossOut);
  const selectionActions = el('div', { class: 'fill-selection-actions' });
  const fillSelected = el('button', { type: 'button' }, 'Fill selected area');
  const clearSelected = el('button', { type: 'button' }, 'Clear selection');
  fillSelected.addEventListener('click', () => app.fillSelectedArea());
  clearSelected.addEventListener('click', () => app.clearSpatialSelection());
  const transform = el('button', { type: 'button', title: 'Move, scale, rotate or flip what is inside the selection (this drawing only). Drag the canvas to move.' }, 'Transform');
  transform.addEventListener('click', () => app.beginTransform());
  selectionActions.append(transform, fillSelected, clearSelected);
  // live transform controls: shown only while a transform is open
  const xbox = el('div', { class: 'fill-transform', hidden: '' });
  const xrow = (name: string, min: number, max: number, step: number, set: (n: number) => void) => {
    const label = el('label', { class: 'row' });
    const input = el('input', { type: 'range', min: String(min), max: String(max), step: String(step) });
    const out = el('output');
    input.addEventListener('input', () => set(Number(input.value)));
    label.append(el('span', { class: 'name' }, name), input, out);
    xbox.append(label);
    return { input, out };
  };
  const xScale = xrow('Scale', 10, 300, 1, (n) => app.setTransform({ scale: n / 100 }));
  const xRot = xrow('Rotate', -180, 180, 1, (n) => app.setTransform({ rotate: n }));
  const xBtns = el('div', { class: 'fill-selection-actions' });
  const flipH = el('button', { type: 'button', title: 'Mirror left to right' }, 'Flip ↔');
  const flipV = el('button', { type: 'button', title: 'Mirror top to bottom' }, 'Flip ↕');
  const xReset = el('button', { type: 'button' }, 'Reset');
  const xApply = el('button', { type: 'button', class: 'primary', title: 'Keep the change (Enter). One undo step.' }, 'Apply');
  const xCancel = el('button', { type: 'button', title: 'Put everything back (Esc)' }, 'Cancel');
  flipH.addEventListener('click', () => app.flipTransform('h'));
  flipV.addEventListener('click', () => app.flipTransform('v'));
  xReset.addEventListener('click', () => app.setTransform({ dx: 0, dy: 0, scale: 1, rotate: 0, flipH: false, flipV: false }));
  xApply.addEventListener('click', () => app.applyTransform());
  xCancel.addEventListener('click', () => app.cancelTransform());
  xBtns.append(flipH, flipV, xReset, xApply, xCancel);
  xbox.append(xBtns);
  const sync = () => {
    modeBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(['tap', 'lasso', 'leftover'][i] === app.fillMode)));
    across.value = String(app.fillAcross);
    const selected = !!app.spatialSelection;
    const xp = app.transformParams;
    xbox.hidden = !xp;
    if (xp) {
      xScale.input.value = String(Math.round(xp.scale * 100));
      xScale.out.textContent = `${Math.round(xp.scale * 100)}%`;
      xRot.input.value = String(Math.round(xp.rotate));
      xRot.out.textContent = `${Math.round(xp.rotate)}°`;
      flipH.setAttribute('aria-pressed', String(xp.flipH));
      flipV.setAttribute('aria-pressed', String(xp.flipV));
    }
    transform.disabled = !selected || app.strokeActive || app.playing || app.project.layer.locked;
    fillSelected.disabled = !selected || app.strokeActive || app.playing || app.project.layer.locked;
    clearSelected.disabled = !selected || app.strokeActive;
    across.disabled = selected || app.fillMode !== 'tap';
    acrossOut.textContent = selected ? 'selection only' : app.fillAcross ? `+${app.fillAcross}` : 'off';
  };
  const referRow = el('label', { class: 'row toggle', title: 'Fill stops at the lines on your other visible layers too: ink on one layer, colour on another' });
  const refer = el('input', { type: 'checkbox' });
  refer.addEventListener('change', () => app.setFillRefer(refer.checked));
  referRow.append(refer, el('span', {}, 'Use lines from other layers'));
  const syncAll = () => {
    sync();
    refer.checked = app.fillRefer;
  };
  syncAll();
  refreshers.push(syncAll);
  const prevFrame = app.onFrameChange;
  app.onFrameChange = () => { prevFrame(); syncAll(); };
  const prevTool = app.onToolChange;
  app.onToolChange = () => { prevTool(); syncAll(); };
  fs.insertBefore(referRow, fs.children[1] ?? null);
  fs.insertBefore(acrossRow, fs.children[1] ?? null);
  fs.insertBefore(modes, acrossRow);
  fs.insertBefore(selectionActions, acrossRow);
  fs.insertBefore(xbox, acrossRow);
  fs.append(el('p', { class: 'hint' }, 'A selection keeps fills, Brush, Eraser, Smudge and Vector lines inside it on this frame. Change frames/layers or press Esc to clear. Shift+G switches modes. Colors stay under your ink.'));
  return fs;
}

function tiltEditor(app: App, refreshers: (() => void)[]): HTMLElement {
  const wrap = el('div', { class: 'tilt' });
  const on = el('label', { class: 'row toggle' });
  const box = el('input', { type: 'checkbox' });
  on.append(box, el('span', {}, 'Shade with the side (tilt)'));
  box.addEventListener('change', () => {
    app.brush.tiltShade.enabled = box.checked;
    app.brushChanged();
  });
  wrap.append(on);
  const defs: { prop: Exclude<keyof TiltShade, 'enabled'>; label: string; min: number; max: number; step: number; unit?: string }[] = [
    { prop: 'threshold', label: 'Starts at', min: 10, max: 75, step: 1, unit: '°' },
    { prop: 'size', label: 'Size ×', min: 1, max: 8, step: 0.1 },
    { prop: 'opacity', label: 'Opacity ×', min: 0.05, max: 1, step: 0.01 },
    { prop: 'roundness', label: 'Flatness', min: 0.05, max: 1, step: 0.01 },
    { prop: 'hardness', label: 'Hardness', min: 0, max: 1, step: 0.01 },
    { prop: 'grain', label: 'Grain', min: 0, max: 1, step: 0.01 },
  ];
  const syncs: (() => void)[] = [];
  for (const d of defs) {
    const row = el('label', { class: 'row' });
    const input = el('input', { type: 'range', min: String(d.min), max: String(d.max), step: String(d.step) });
    const out = el('output');
    input.addEventListener('input', () => {
      app.brush.tiltShade[d.prop] = Number(input.value);
      out.textContent = fmt(app.brush.tiltShade[d.prop], d.step, d.unit);
      app.brushChanged();
    });
    syncs.push(() => {
      input.value = String(app.brush.tiltShade[d.prop]);
      out.textContent = fmt(app.brush.tiltShade[d.prop], d.step, d.unit);
    });
    row.append(el('span', { class: 'name' }, d.label), input, out);
    wrap.append(row);
  }
  wrap.append(el('p', { class: 'hint' }, 'Tilt a pen past "Starts at", or hold Alt with a mouse.'));
  // Tilt dynamics: leaning the pen changes size and opacity (on top of pressure) and can turn the tip
  wrap.append(el('strong', { class: 'tilt-dyn-title' }, 'Tilt changes'));
  const tdefs: { prop: 'size' | 'opacity' | 'start'; label: string; min: number; max: number; step: number; unit?: string; title: string }[] = [
    { prop: 'size', label: 'Size', min: -1, max: 1, step: 0.01, title: 'How much leaning the pen changes the size: right makes it bigger, left smaller. 0 = off.' },
    { prop: 'opacity', label: 'Opacity', min: 0, max: 1, step: 0.01, title: 'How much lighter the stroke gets as the pen leans. 0 = off.' },
    { prop: 'start', label: 'From', min: 0, max: 80, step: 1, unit: '°', title: 'How far the pen leans from upright before tilt changes anything.' },
  ];
  const tilt = () => app.brush.tiltDyn ?? { size: 0, opacity: 0, start: 0 };
  const setTilt = (patch: Partial<NonNullable<typeof app.brush.tiltDyn>>) => {
    const next = { ...tilt(), ...patch };
    if (!next.size && !next.opacity && !next.azimuth) delete app.brush.tiltDyn; else app.brush.tiltDyn = next;
    app.brushChanged();
  };
  for (const d of tdefs) {
    const row = el('label', { class: 'row', title: d.title });
    const input = el('input', { type: 'range', min: String(d.min), max: String(d.max), step: String(d.step), 'aria-label': `Tilt changes ${d.label.toLowerCase()}` });
    const out = el('output');
    input.addEventListener('input', () => { setTilt({ [d.prop]: Number(input.value) }); out.textContent = fmt(tilt()[d.prop], d.step, d.unit); });
    syncs.push(() => { input.value = String(tilt()[d.prop]); out.textContent = fmt(tilt()[d.prop], d.step, d.unit); });
    row.append(el('span', { class: 'name' }, d.label), input, out);
    wrap.append(row);
  }
  const az = el('label', { class: 'row toggle', title: 'The tip turns to the way the pen leans, like a chisel nib or the side of a pencil.' });
  const azBox = el('input', { type: 'checkbox' });
  az.append(azBox, el('span', {}, 'Tip follows the lean'));
  azBox.addEventListener('change', () => setTilt({ azimuth: azBox.checked || undefined }));
  syncs.push(() => { azBox.checked = !!app.brush.tiltDyn?.azimuth; });
  wrap.append(az);
  refreshers.push(() => {
    box.checked = app.brush.tiltShade.enabled;
    for (const s of syncs) s();
  });
  return wrap;
}

/**
 * Dual brush: a second brush along the same stroke. Add paints its marks too; Mask shows the main
 * brush only where the second one touches (dry, broken or textured strokes).
 */
function dualEditor(app: App, refreshers: (() => void)[]): HTMLElement {
  const wrap = el('div', { class: 'tilt dual-brush' });
  const on = el('label', { class: 'row toggle', title: 'Paint with a second brush along the same stroke' });
  const box = el('input', { type: 'checkbox' });
  on.append(box, el('span', {}, 'Dual brush'));
  wrap.append(on);
  const fallback = { mode: 'mask' as const, hardness: 0.6, size: 0.4, spacing: 0.25, scatter: 1.2, roundness: 1 };
  const set = (patch: Partial<NonNullable<typeof app.brush.dual>>) => { app.brush.dual = { ...(app.brush.dual ?? fallback), ...patch }; app.brushChanged(); };
  box.addEventListener('change', () => { if (box.checked) set({}); else { delete app.brush.dual; app.brushChanged(); } sync(); });
  const modeId = 'dual-mode-label';
  const modes = el('div', { class: 'grain-boil-seg', role: 'group', 'aria-labelledby': modeId });
  const modeRow = el('div', { class: 'row' }, ''); modeRow.append(el('span', { class: 'name', id: modeId }, 'Combine'), modes);
  const modeButtons = ([['mask', 'Mask', 'The main brush shows only where the second brush touches'], ['add', 'Add', 'Both brushes paint']] as const).map(([mode, label, title]) => {
    const b = el('button', { type: 'button', title, 'aria-pressed': 'false' }, label);
    b.addEventListener('click', () => { set({ mode }); sync(); });
    modes.append(b);
    return [mode, b] as const;
  });
  const defs: { prop: 'size' | 'spacing' | 'scatter' | 'hardness'; label: string; min: number; max: number; step: number; title: string }[] = [
    { prop: 'size', label: 'Size ×', min: 0.05, max: 4, step: 0.05, title: 'The second brush’s size, as a multiple of the main brush’s size' },
    { prop: 'spacing', label: 'Spacing', min: 0.02, max: 4, step: 0.01, title: 'Space between its dabs, as a fraction of its size' },
    { prop: 'scatter', label: 'Scatter', min: 0, max: 8, step: 0.1, title: 'How far its dabs wander from the line' },
    { prop: 'hardness', label: 'Hardness', min: 0, max: 1, step: 0.01, title: 'Edge of its round tip (a brush with its own tip picture keeps the picture)' },
  ];
  const syncs: (() => void)[] = [];
  const rows: HTMLElement[] = [modeRow];
  for (const d of defs) {
    const row = el('label', { class: 'row', title: d.title });
    const input = el('input', { type: 'range', min: String(d.min), max: String(d.max), step: String(d.step), 'aria-label': `Dual brush ${d.label.replace(' ×', '').toLowerCase()}` });
    const out = el('output');
    input.addEventListener('input', () => { set({ [d.prop]: Number(input.value) }); out.textContent = fmt(Number(input.value), d.step); });
    syncs.push(() => { const v = (app.brush.dual ?? fallback)[d.prop]; input.value = String(v); out.textContent = fmt(v, d.step); });
    row.append(el('span', { class: 'name' }, d.label), input, out);
    rows.push(row);
  }
  const note = el('p', { class: 'hint' }, '');
  rows.push(note);
  wrap.append(...rows);
  const sync = () => {
    const d = app.brush.dual;
    box.checked = !!d;
    for (const r of rows) r.hidden = !d;
    for (const [mode, b] of modeButtons) b.setAttribute('aria-pressed', String((d ?? fallback).mode === mode));
    for (const s of syncs) s();
    note.textContent = d?.tipImage ? 'The second brush uses its own tip picture (from the imported brush).' : 'The second brush uses a round tip.';
  };
  refreshers.push(sync);
  sync();
  return wrap;
}

/** Grain over time: fixed to the canvas, or moving with the frame (every frame / 2nd / 3rd). */
function grainBoilEditor(app: App, refreshers: (() => void)[]): HTMLElement {
  const wrap = el('div', { class: 'grain-boil' });
  const id = 'grain-boil-label';
  wrap.append(el('span', { class: 'name', id }, 'Grain on each frame'));
  const seg = el('div', { class: 'grain-boil-seg', role: 'group', 'aria-labelledby': id });
  const buttons = GRAIN_BOIL_OPTIONS.map((o) => {
    const b = el('button', { type: 'button', title: o.title, 'data-boil': String(o.value ?? 0) }, o.label);
    b.addEventListener('click', () => {
      if (o.value) app.brush.grainBoil = o.value;
      else delete app.brush.grainBoil;
      app.brushChanged();
    });
    seg.append(b);
    return { b, value: o.value };
  });
  const hint = el('p', { class: 'hint' });
  wrap.append(seg, hint);
  refreshers.push(() => {
    const now = readGrainBoil(app.brush.grainBoil);
    for (const { b, value } of buttons) b.setAttribute('aria-pressed', String(value === now));
    hint.textContent = app.brush.grain > 0
      ? now ? 'New strokes take the grain of the frame they are painted on, so the texture boils as the frames play.' : 'The grain stays still on every frame.'
      : 'Turn Paper grain up to see it.';
  });
  return wrap;
}

function dynamicEditor(app: App, key: DynKey, refreshers: (() => void)[]): HTMLElement {
  const wrap = el('div', { class: 'dyn' });
  const top = el('div', { class: 'row' });
  const name = el('span', { class: 'name' }, DYN_LABEL[key]);
  const sel = el('select', { 'aria-label': `${DYN_LABEL[key]} control` });
  for (const c of CONTROLS) sel.append(el('option', { value: c }, c));
  const inv = el('label', { class: 'mini' });
  const invBox = el('input', { type: 'checkbox' });
  inv.append(invBox, el('span', {}, 'invert'));
  top.append(name, sel, inv);
  wrap.append(top);

  const get = (): Dynamic => app.brush[key];
  refreshers.push(()=>{const speed=sel.querySelector<HTMLOptionElement>('option[value=speed]')!;speed.disabled=speed.hidden=app.tool==='pen' && !app.brush.vectorStyle;});
  sel.addEventListener('change', () => {
    get().control = sel.value as Control;
    app.brushChanged();
  });
  invBox.addEventListener('change', () => {
    get().invert = invBox.checked;
    app.brushChanged();
  });

  const sliders: { prop: 'min' | 'curve' | 'jitter'; label: string; min: number; max: number; step: number }[] = [
    { prop: 'min', label: 'min', min: 0, max: 1, step: 0.01 },
    { prop: 'curve', label: 'curve', min: 0.3, max: 3, step: 0.05 },
    { prop: 'jitter', label: 'jitter', min: 0, max: 1, step: 0.01 },
  ];
  const syncs: (() => void)[] = [];
  for (const s of sliders) {
    const row = el('label', { class: 'row sub' });
    const input = el('input', { type: 'range', min: String(s.min), max: String(s.max), step: String(s.step) });
    const out = el('output');
    input.addEventListener('input', () => {
      get()[s.prop] = Number(input.value);
      // an imported response curve gives way to the curve slider once it is moved
      if (s.prop === 'curve') delete get().points;
      out.textContent = fmt(get()[s.prop], s.step);
      app.brushChanged();
    });
    syncs.push(() => {
      input.value = String(get()[s.prop]);
      out.textContent = fmt(get()[s.prop], s.step);
    });
    row.append(el('span', { class: 'name' }, s.label), input, out);
    wrap.append(row);
  }
  refreshers.push(() => {
    sel.value = get().control;
    invBox.checked = get().invert;
    for (const s of syncs) s();
  });
  return wrap;
}
