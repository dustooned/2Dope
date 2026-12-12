import { el } from './dom';
import { readTemplate, templateGuides } from '../core/templateguides';
import { conceptGuide, easedSpacing, readConcept, type ConceptId } from '../core/concepts';
import type { ExportKind, ProjectPurpose } from '../core/projectstarter';

// Small original vector studies: examples of the workflow, never inserted into a project.
const robot = (x: number, y: number, scale = 1, step = 0) => `<g transform="translate(${x} ${y}) scale(${scale})"><ellipse cx="0" cy="27" rx="21" ry="4" fill="#151826" opacity=".28"/><path d="M-9 13l${-5-step} 12m23-12l${5+step} 12" stroke="#ffe8aa" stroke-width="6" stroke-linecap="round"/><rect x="-20" y="-21" width="40" height="40" rx="14" fill="#ffd177"/><path d="M-13-20q13-14 26 0" stroke="#fff0bc" stroke-width="4" fill="none"/><rect x="-15" y="-9" width="30" height="16" rx="8" fill="#323047"/><circle cx="-6" cy="-1" r="3" fill="#fff4d2"/><circle cx="6" cy="-1" r="3" fill="#fff4d2"/><path d="M-21 1l-8 ${8+step}m50-8l8 ${-8-step}" stroke="#ffd177" stroke-width="5" stroke-linecap="round"/></g>`;
const landscape = `<circle cx="179" cy="29" r="19" fill="#f4c781"/><path d="M0 83L56 31l59 60 46-41 79 49v31H0" fill="#6d7899"/><path d="M0 110l87-55 56 58 45-36 52 28v25H0" fill="#444d70"/><path d="M0 124l66-28 73 30 57-19 44 16v7H0" fill="#30394f"/>`;
const timeline = `<g fill="#b4a8f4"><rect x="24" y="106" width="52" height="7" rx="3"/><rect x="80" y="106" width="38" height="7" rx="3"/><rect x="122" y="106" width="65" height="7" rx="3"/></g><path d="M95 101v17" stroke="#ffc6b9" stroke-width="2"/>`;
function picture(body: string, background = '#282c43'): HTMLElement {
  const wrap = el('span', { class: 'starter-art', 'aria-hidden': 'true' });
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 240 130'); svg.setAttribute('focusable', 'false');
  // All markup here is static or internally generated numeric geometry, never user input.
  svg.innerHTML = `<rect width="240" height="130" fill="${background}"/>${body}`;
  wrap.append(svg); return wrap;
}
export function starterArt(id: string, purpose: ProjectPurpose): HTMLElement {
  const template = readTemplate(id);
  if (template) {
    const { lines } = templateGuides(template);
    const guides = lines.map(([x1,y1,x2,y2]) => `<path d="M${x1! * 240} ${y1! * 130}L${x2! * 240} ${y2! * 130}" fill="none" stroke="#9aaebc" stroke-width=".8"/>`).join('');
    // Thumbnail-only examples. The editable starter receives guides and blank paint layers.
    let art = '';
    if (template === 'character-model-sheet') {
      art = robot(54,70,1.12) + [132,174,215].map((x,i) => `<g transform="translate(${x} 27)"><rect x="-13" y="-11" width="26" height="22" rx="8" fill="#e4b660"/><path d="M-7-2h3m7 0h3M-5 5q5 ${i===1?-5:5} 10 0" fill="none" stroke="#403d50" stroke-width="1.8"/></g>`).join('') + '<path d="M126 63h28l7 14-21 14-21-14z" fill="#80b9ac"/><path d="M117 110h92m-92 6h65" stroke="#9aaebc" stroke-width="2"/>' + ['#e4b660','#403d50','#80b9ac','#d9a8a0'].map((c,i)=>`<rect x="${181+i%2*22}" y="${62+Math.floor(i/2)*22}" width="17" height="17" rx="3" fill="${c}"/>`).join('');
    } else if (template === 'concept-art-board') {
      art = robot(70,47,.85) + [160,186,212].map((x,i)=>`<g transform="translate(${x} 22) scale(.34)">${robot(0,0,1,i-1)}</g>`).join('') + '<path d="M19 110l20-23 16 14 20-15 28 24z" fill="#8c9eb7"/><circle cx="98" cy="88" r="5" fill="#e4b660"/><path d="M151 96h68m-68 8h52m-52 8h61" stroke="#9aaebc" stroke-width="2"/>' + ['#e4b660','#80b9ac','#b7a2c5'].map((c,i)=>`<rect x="${154+i*24}" y="52" width="18" height="17" rx="3" fill="${c}"/>`).join('');
    } else if (template === 'character-turnaround') {
      art = [0,1,2,3].map(i=>{const x=30+i*60,side=i===2,r=side?7:11;return `<g fill="#e4b660" stroke="#716d7b" stroke-width="1.2"><ellipse cx="${x}" cy="29" rx="${r}" ry="13"/><path d="M${x-r} 48h${r*2}l3 34h-${r*2+6}z"/><path d="M${x-r} 84l-2 29m${r*2+2}-29l2 29" fill="none" stroke-width="5"/></g>${i!==3?`<path d="M${x-4} 32h2m4 0h2" stroke="#403d50" stroke-width="2"/>`:''}`;}).join('');
    } else {
      art = `<g opacity=".75">${landscape}</g>`;
    }
    return picture(guides + art, '#f5f5ef');
  }
  const concept = readConcept(id);
  if (concept && concept !== 'bouncing-ball') return picture(conceptArt(concept), '#f5f5ef');
  if (id === 'bouncing-ball') return picture(`<path d="M28 112h184" stroke="#8e83b5" stroke-width="2"/>${[[40,24,1,1],[62,52,1,1.05],[78,96,1.25,.8],[96,60,1,1.05],[118,46,1,1],[140,64,1,1.05],[156,98,1.18,.85],[176,82,1,1],[198,100,1.1,.9]].map(([x,y,sx,sy],i)=>`<ellipse cx="${x}" cy="${y}" rx="${9*sx!}" ry="${9*sy!}" fill="#ffb38a" opacity="${.35+i*.07}"/>`).join('')}`, '#393451');
  if (id === 'custom') return picture('<g fill="none" stroke="#aab3c7" stroke-width="2"><rect x="69" y="23" width="102" height="82" rx="3" stroke-dasharray="5 5"/><path d="M120 51v26m-13-13h26"/></g>', '#252a37');
  if (id.includes('background')) return picture(landscape, '#abb4c7');
  if (id === 'pixel-sprite') return picture('<path d="M85 35h14V21h42v14h14v56h-14v14h-14V91h-14v14H99V91H85Z" fill="#b6cba8"/><path d="M99 49h14v14H99zm28 0h14v14h-14z" fill="#263c41"/><path d="M42 108h156M42 22v86M198 22v86" stroke="#a6bcaa" opacity=".3" stroke-dasharray="3 5"/>', '#34494a');
  if (id === 'sprite') return picture([0,1,2,3].map((i) => robot(38+i*55, 62, .8, i%2 ? 3 : -1)).join('') + '<path d="M26 106h188m-8-4l8 4-8 4" fill="none" stroke="#8eb9ad" stroke-width="2"/>', '#2a4242');
  if (id === 'game-effect') return picture('<g fill="none" stroke-linejoin="round"><path d="M137 15L81 73h36l-13 42 56-65h-37Z" fill="#ffd177" stroke="#ffeabb" stroke-width="3"/><path d="M59 30l9 10m-13 42h12m111-57l-8 11m12 50l10 5" stroke="#aad9c2" stroke-width="3"/></g>', '#2c4545');
  if (id === 'game-prop') return picture('<path d="M90 32h60l20 28-50 48-50-48Z" fill="#9ad8ca"/><path d="M90 32l30 76 30-76m-80 28h100M90 32l30 28 30-28" fill="none" stroke="#d2f4d8" stroke-width="2"/>', '#2c4545');
  if (purpose === 'board') return picture([0,1,2].map(i => `<g transform="translate(${14+i*76} 21)"><rect width="68" height="65" rx="3" fill="#434550"/><path d="M6 55l22-25 12 13 12-20 10 32" fill="none" stroke="#c0b7a5" stroke-width="2"/><path d="M4 78h43m-43 7h58" stroke="#77736f" stroke-width="3"/></g>`).join(''), '#2c2b30');
  if (purpose === 'comic') return picture(`<rect x="15" y="13" width="147" height="104" rx="4" fill="#67608b"/><rect x="169" y="13" width="56" height="104" rx="4" fill="#454262"/>${robot(91,77,.9)}<path d="M34 24h76q8 0 8 8v18q0 8-8 8H75l-12 10 3-10H34q-8 0-8-8V32q0-8 8-8Z" fill="#eee2d4"/><path d="M38 37h61m-61 9h41" stroke="#97909f" stroke-width="3"/><path d="M181 35h30m-30 10h24" stroke="#aaa0c7" stroke-width="3"/>`, '#2d293e');
  if (purpose === 'motion') return picture(`<g fill="none" stroke="#ac9ac8" opacity=".6"><path d="M18 80q40-76 92-25t110 11" stroke-dasharray="4 4"/><rect x="46" y="26" width="149" height="67"/></g><path d="M66 46h109M66 62h81M66 78h99" stroke="#eee0bb" stroke-width="8"/><g fill="#c7a7ee"><rect x="42" y="22" width="7" height="7"/><rect x="192" y="90" width="7" height="7"/></g>${timeline}`, '#3d3149');
  if (purpose === 'animation') return picture(`${robot(71,62,.95,-2)}${robot(157,62,1,3)}<path d="M24 22h192M24 93h192" stroke="#8e83b5" opacity=".5" stroke-dasharray="5 4"/>${timeline}`, '#393451');
  return picture(`${landscape}${robot(115,82,1.1)}<path d="M32 19l3 7 8 1-6 5 1 8-6-4-7 4 2-8-6-5 8-1Z" fill="#ffebbc"/>`, '#9caec2');
}
/** A concept card: its guide lines and a small worked example on top (thumbnail only). */
function conceptArt(id: ConceptId): string {
  const guides = (conceptGuide(id, 240 / 130)?.lines ?? []).map(([x1,y1,x2,y2]) => `<path d="M${x1! * 240} ${y1! * 130}L${x2! * 240} ${y2! * 130}" fill="none" stroke="#9aaebc" stroke-width="1"/>`).join('');
  const dot = (x: number, y: number, r: number, o: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#e98a5c" opacity="${o}"/>`;
  let art = '';
  if (id === 'learn-hit-the-beat') {
    const wave = Array.from({ length: 46 }, (_, i) => { const x = 16 + i * 4.7, a = 5 + 20 * Math.abs(Math.sin(i * 1.7)) * (i % 8 === 0 ? 1.4 : .6); return `M${x} ${92 - a}V${92 + a}`; }).join('');
    art = `<path d="${wave}" stroke="#8a9bb4" stroke-width="2"/>` + [16, 53.6, 91.2, 128.8, 166.4, 204].map(x => `<path d="M${x} 46v76" stroke="#e98a5c" stroke-width="2"/><rect x="${x}" y="40" width="20" height="9" rx="2" fill="#e98a5c"/>`).join('') + dot(110, 24, 9, 1);
  } else if (id === 'learn-key-poses') art = [0, 1, 2, 3].map(i => robot(41 + i * 53, 79 - (i === 2 ? 18 : i === 1 ? -6 : 0), .72, i === 1 ? -3 : i)).join('');
  else if (id === 'learn-slow-in-out') art = easedSpacing(9).map((t, i) => dot(29 + t * 182, 50, 8, .35 + i * .08)).join('');
  else if (id === 'learn-arcs') art = easedSpacing(5).map((t, i) => { const a = (-50 + 100 * t) * Math.PI / 180, x = 120 + 94 * Math.sin(a) * 130 / 240 * 1.85, y = 13 + 94 * Math.cos(a); return `<path d="M120 13L${x} ${y}" stroke="#716d7b" stroke-width="1.4" opacity="${.3 + i * .17}"/>${dot(x, y, 8, .3 + i * .17)}`; }).join('');
  else if (id === 'learn-anticipation') art = robot(48, 76, .8) + robot(100, 82, .8, -2) + robot(150, 54, .8, 3) + robot(200, 76, .8);
  else if (id === 'learn-walk-cycle') art = [0, 1, 2, 3, 4].map(i => robot(34 + i * 43, 76 + (i === 1 ? 4 : i === 3 ? -4 : 0), .66, i % 2 ? 4 : -2)).join('');
  else if (id === 'learn-staging') art = `<g opacity=".7">${landscape}</g>` + robot(160, 74, 1) ;
  return guides + art;
}
export function exportArt(kind: ExportKind): HTMLElement {
  if (kind === 'sprite') return picture(Array.from({length:8},(_,i) => `<rect x="${24+i%4*49}" y="${17+Math.floor(i/4)*49}" width="44" height="44" rx="3" fill="#455d60"/>${robot(46+i%4*49,40+Math.floor(i/4)*49,.47,i%2*3)}`).join(''), '#293b40');
  if (kind === 'board' || kind === 'animatic') return starterArt('storyboard', 'board');
  if (kind === 'picture') return picture(landscape,'#a6b1c4');
  if (kind === 'blender') return picture('<path d="M120 22l57 31v50l-57 27-57-27V53Z" fill="#8b6752"/><path d="M63 53l57 29 57-29m-57 29v48m0-108v60" fill="none" stroke="#f1c69c" stroke-width="2"/>','#3d3331');
  if (kind === 'frames' || kind === 'backup') return picture('<g stroke="#bcb3dc" stroke-width="2"><rect x="83" y="20" width="91" height="84" rx="4" fill="#635b78"/><rect x="73" y="28" width="91" height="84" rx="4" fill="#4c475f"/><rect x="63" y="36" width="91" height="84" rx="4" fill="#373348"/></g><path d="M83 63h50m-50 13h38m-38 13h50" stroke="#bcb3dc" stroke-width="4"/>', '#2c293c');
  return picture(`<rect x="42" y="19" width="156" height="91" rx="8" fill="#5a526f"/><path d="M109 42l34 23-34 23Z" fill="#e2c9e9"/>${kind === 'gif' || kind === 'apng' ? '<path d="M177 70a59 59 0 01-99 41m0 0h19m-19 0v-16" fill="none" stroke="#d6b4d8" stroke-width="3"/>' : ''}`, '#302a40');
}
