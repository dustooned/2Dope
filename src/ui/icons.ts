/**
 * The app's icons: simple line drawings on a 24 px grid, drawn in the current text colour, so they
 * look the same on an iPad, a phone and Windows (emoji do not). Buttons get one with
 * `data-icon="name"`; their text stays as the label (shown or hidden by CSS, always the
 * accessible name).
 */

const P: Record<string, string> = {
  addlayer: '<path d="M12 3L2 8l10 5 10-5-10-5zM2 12l10 5 4-2M2 16l10 5 4-2M20 14v7M16.5 17.5h7"/>',
  reset: '<path d="M4 9a8 8 0 111 9M4 4v5h5"/>',
  dock: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16M3 15h12"/>',

  gamepad: '<path d="M7 7h10c2 0 3 2 3.5 5l1 6c.3 2-2 3-3.3 1L16 16H8l-2.2 3c-1.3 2-3.6 1-3.3-1l1-6C4 9 5 7 7 7z"/><path d="M6 11v4M4 13h4"/><circle cx="16" cy="11" r=".8"/><circle cx="18" cy="14" r=".8"/>',
  gesture: '<circle cx="7" cy="16" r="2.5"/><circle cx="17" cy="8" r="2.5"/><path d="M3 10V4h6M3 4l5 5M21 14v6h-6M21 20l-5-5"/>',
  favorite: '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/>',
  marker: '<path d="M6 3h12v10l-6 5-6-5z"/><path d="M12 18v3"/>',
  recent: '<path d="M3 4v5h5M3.5 9a9 9 0 119 12"/><path d="M12 7v5l3 2"/>',
  editpoints: '<path d="M4 18C8 6 16 6 20 18"/><rect x="2.5" y="16.5" width="3" height="3"/><circle cx="12" cy="9" r="1.8"/><rect x="18.5" y="16.5" width="3" height="3"/>',
  curvept: '<path d="M3 17C7 7 17 7 21 17"/><circle cx="12" cy="9.5" r="2.6"/>',
  straightpt: '<path d="M3 17l9-8 9 8"/><rect x="9.4" y="6.4" width="5.2" height="5.2"/>',
  allstraight: '<path d="M3 18l5-9 5 6 4-8 4 4"/>',
  gear: '<path d="M9.5 3.5h5l.6 2.6 2 .9 2.4-.8 2.5 4.3-1.8 1.8v2.3l1.8 1.8-2.5 4.3-2.4-.8-2 .9-.6 2.6h-5l-.6-2.6-2-.9-2.4.8L2 16.4l1.8-1.8v-2.3L2 10.5l2.5-4.3 2.4.8 2-.9z" transform="translate(0 -1.5) scale(1 .95)"/><circle cx="12" cy="11.5" r="3"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="M3 17l5-5 4 4 4-6 5 7"/>',
  canvas: '<rect x="3.5" y="3.5" width="17" height="14" rx="1.5"/><path d="M12 17.5v4M7 21.5l5-4 5 4"/>',
  brushes: '<path d="M5 13h14l-1.5 8h-11zM8 13V8l2-5 2 5v5M14 13V5h4v8M14 8h4"/>',
  inkpaint: '<path d="M3 16l1-4 8-8 3 3-8 8-4 1zM10 6l3 3"/><path d="M17 10c2 3 4 5 4 7a4 4 0 01-8 0c0-1 .5-2 1-3"/><path d="M3 21h8"/>',
  palette: '<path d="M12 3a9 9 0 100 18h1a2 2 0 001.5-3.3 1.6 1.6 0 011.2-2.7H18a3 3 0 003-3 9 9 0 00-9-9z"/><circle cx="7" cy="10" r=".8"/><circle cx="10" cy="6.5" r=".8"/><circle cx="15" cy="6.5" r=".8"/><circle cx="18" cy="10" r=".8"/>',
  range: '<path d="M7 4H3v16h4M17 4h4v16h-4M10 8v8l6-4z"/>',
  resetrotation: '<path d="M4 9a8 8 0 111 8M4 3v6h6"/><path d="M10 8h5v7h-5z"/>',
  import: '<path d="M14 3h6v18H4v-6M3 8h12M11 4l4 4-4 4"/>',
  download: '<path d="M12 3v12M7.5 10.5L12 15l4.5-4.5M4 13v6a2 2 0 002 2h12a2 2 0 002-2v-6"/>',
  save: '<path d="M4 3h13l4 4v14H3V4a1 1 0 011-1zM7 3v6h10V3M7 21v-8h10v8"/>',
  folder: '<path d="M3 7V4h7l2 3h9v13H3z"/><path d="M3 10h18"/>',
  wline: '<path d="M3 12h18" stroke-width="4"/>',
  wpoint: '<path d="M3 12h18"/><circle cx="12" cy="12" r="3.5"/>',
  wsection: '<path d="M3 12h4M17 12h4"/><path d="M8 12h8" stroke-width="5"/>',
  thinner: '<path d="M3 8h18" stroke-width="1.2"/><path d="M8 16h8"/>',
  thicker: '<path d="M3 8h18" stroke-width="4"/><path d="M8 16h8M12 12v8"/>',
  check: '<path d="M4.5 12.5l5 5 10-11"/>',
  task: '<rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 3h6v3H9z"/><path d="M8.5 11l1.5 1.5 3-3M8.5 16.5l1.5 1.5 3-3M15 11.5h1M15 17h1"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  key: '<path d="M12 3.5l8.5 8.5-8.5 8.5L3.5 12z"/>',
  adjust: '<path d="M4 20L15 9"/><path d="M14 4v3M19 9h-3M17.5 5.5l-2 2M12 2.5v0M21.5 12v0"/><path d="M18 13l1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/>',
  symmetry: '<path d="M12 3v18" stroke-dasharray="2 2"/><path d="M9 7C5 8 4 12 6 16l3-1z"/><path d="M15 7c4 1 5 5 3 9l-3-1z"/>',
  fliph: '<path d="M12 3v18" stroke-dasharray="2 2"/><path d="M9 7L4 12l5 5z"/><path d="M15 7l5 5-5 5z"/>',
  flipv: '<path d="M3 12h18" stroke-dasharray="2 2"/><path d="M7 9l5-5 5 5z"/><path d="M7 15l5 5 5-5z"/>',
  insbefore: '<rect x="6" y="11" width="12" height="9" rx="2"/><path d="M12 2v6M9 5h6"/>',
  insafter: '<rect x="6" y="4" width="12" height="9" rx="2"/><path d="M12 16v6M9 19h6"/>',
  paste: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4V2.5h6V4"/><path d="M9 11h6M9 15h4"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  selrect: '<rect x="4" y="5" width="16" height="14" rx="1" stroke-dasharray="3 2"/>',
  selellipse: '<ellipse cx="12" cy="12" rx="8.5" ry="6.5" stroke-dasharray="3 2"/>',
  selauto: '<path d="M5 19l7-7"/><path d="M15 3.5l1.4 2.9 2.9 1.4-2.9 1.4L15 12.1l-1.4-2.9-2.9-1.4 2.9-1.4z"/>',
  selpoly: '<path d="M12 3l8 6-3 11H7L4 9z" stroke-dasharray="3 2"/>',
  selnew: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
  seladd: '<rect x="3" y="3" width="12" height="12" rx="2"/><path d="M17 13v8M13 17h8"/>',
  selsub: '<rect x="3" y="3" width="12" height="12" rx="2"/><path d="M13 17h8"/>',
  invert: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 4h8v16H4z" fill="currentColor" stroke="none"/>',
  tomask: '<circle cx="12" cy="12" r="8" stroke-dasharray="3 2.6"/><path d="M10.5 2.5h3v3h-3zM18.5 10.5h3v3h-3zM10.5 18.5h3v3h-3zM2.5 10.5h3v3h-3z" fill="currentColor" stroke-width="1"/>',
  selmask: '<rect x="3" y="3" width="18" height="18" rx="2" stroke-dasharray="3 2.6"/><circle cx="12" cy="12" r="5.5"/><path d="M11 5.5h2v2h-2zM16.5 11h2v2h-2z" fill="currentColor" stroke-width="1"/>',
  deselect: '<rect x="4" y="4" width="16" height="16" rx="2" stroke-dasharray="3 2"/><path d="M9 9l6 6M15 9l-6 6"/>',
  freeform: '<rect x="4" y="7" width="16" height="10" rx="1"/><path d="M1 12h3M20 12h3"/>',
  distort: '<path d="M4 5l15 2 1 13-16-3z"/><path d="M4 5l16 15M19 7L4 17" opacity=".55"/>',
  warp: '<path d="M4 4q8 4 16 0v16q-8-4-16 0zM4 12q8 4 16 0M12 6v12"/>',
  whip: '<path d="M12 12m-2 0a2 2 0 104 0a2 2 0 10-4 0M12 12c0-4 6-4 6 0s-5 7-9 4-3-11 5-10"/><path d="M18 16l3 5"/>',
  snap: '<path d="M5 5v8a7 7 0 0014 0V5h-4v8a3 3 0 01-6 0V5zM5 9h4m6 0h4"/>',
  fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  guide: '<path d="M3 18L12 6l9 12"/><path d="M3 18h18M7.5 12h9"/>',
  fx: '<path d="M10 3l1.8 4.7L16.5 9.5l-4.7 1.8L10 16l-1.8-4.7L3.5 9.5l4.7-1.8z"/><path d="M18 13l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z"/><path d="M17 3v3M15.5 4.5h3"/>',
  smudge: '<path d="M9 21v-6.5a2 2 0 014 0V11a2 2 0 014 0v3"/><path d="M13 11V6a2 2 0 00-4 0v8"/><path d="M17 14v-1a2 2 0 014 0v3a7 7 0 01-7 7h-1"/><path d="M3 7c2-1 3 1 5 0"/>',
  eyedrop: '<path d="M14.5 4.5l5 5"/><path d="M17 2.5a2.1 2.1 0 013 3L17.5 8 16 6.5z"/><path d="M15 7.5l-9.5 9.5L4 20l3-1.5L16.5 9"/>',
  select: '<rect x="4" y="4" width="13" height="13" rx="1.5" stroke-dasharray="3 2.4"/><path d="M13 13l7 3-3 1-1 3z"/>',
  expandall: '<path d="M6 5l6 6 6-6"/><path d="M6 13l6 6 6-6"/>',
  collapseall: '<path d="M6 11l6-6 6 6"/><path d="M6 19l6-6 6 6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  gallery:
    '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  draw: '<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 013 3L8 19l-4 1z"/><path d="M14.5 6.5l3 3"/>',
  time: '<rect x="5" y="3.5" width="14" height="17" rx="1.5"/><path d="M5 8h14M5 12.5h14M5 17h14M10 3.5v17"/>',
  motion: '<path d="M3 12h18"/><path d="M7 8.5L10.5 12 7 15.5 3.5 12z"/><path d="M17 8.5l3.5 3.5-3.5 3.5-3.5-3.5z"/>',
  graph: '<path d="M4 4v16h16M7 16c5 0 5-8 11-8"/><circle cx="7" cy="16" r="1.4"/><circle cx="18" cy="8" r="1.4"/>',
  layout: '<path d="M4 4v16M8 6h10v4H8zM8 14h6v4H8z"/>',
  splitview: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 12h18M8 16h8"/>',
  // where Story's panel sits: a filled strip on the right, or along the bottom
  dockright: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M14 4v16"/><path d="M16.5 8h2M16.5 11h2M16.5 14h2" stroke-width="1.6"/>',
  dockbottom: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 14h18"/><path d="M7 17h2M11 17h2M15 17h2" stroke-width="1.6"/>',
  text: '<path d="M4 7V4h16v3M12 4v16M8 20h8"/>',
  // lettering: the Letter tool, each balloon style, and the caption presets
  letter: '<path d="M12 3.5c5 0 9 2.8 9 6.3S17 16 12 16c-.9 0-1.8-.1-2.6-.3L5 19l1.2-4C4.3 13.9 3 12 3 9.8 3 6.3 7 3.5 12 3.5z"/><path d="M9.3 12.5l2.7-6 2.7 6M10.2 10.6h3.6"/>',
  balloonSpeech: '<path d="M12 4c5 0 9 2.7 9 6s-4 6-9 6c-.9 0-1.8-.1-2.6-.3L5 19l1.2-4.1C4.2 13.8 3 12 3 10c0-3.3 4-6 9-6z"/>',
  balloonThought: '<path d="M7 14.5a3 3 0 01-1-5.8 3.5 3.5 0 016.2-2.7 3.5 3.5 0 015.8 1.3 3 3 0 01-.5 5.9 3.2 3.2 0 01-5 1.3 3.3 3.3 0 01-5.5 0z"/><circle cx="6" cy="18" r="1.3"/><circle cx="3.6" cy="20.6" r=".8"/>',
  balloonShout: '<path d="M12 2.5l1.8 3.6 3.9-1.6-.7 4 4 1.3-3.3 2.4 2.6 3.2-4.1.1.4 4.1-3.4-2.4-1.2 4-1.8-3.7-3.6 2 .3-4.1-4.1-.5 3-2.8L2.5 9.7l4-.7-.3-4 3.6 1.9z"/>',
  balloonWhisper: '<path d="M12 4c5 0 9 2.7 9 6s-4 6-9 6c-.9 0-1.8-.1-2.6-.3L5 19l1.2-4.1C4.2 13.8 3 12 3 10c0-3.3 4-6 9-6z" stroke-dasharray="2.6 2.2"/>',
  balloonBox: '<rect x="3" y="6" width="18" height="12" rx="1.5"/><path d="M6.5 10.5h11M6.5 13.5h7"/>',
  sfx: '<path d="M4 17l3.5-10L11 17M5.2 13.5h4.6"/><path d="M14 7h6l-4.2 5.2H20L14 17"/><path d="M2.5 4.5l1.5 1.5M21.5 4.5L20 6M12 2.5v2"/>',
  editCaption: '<path d="M10.5 15.8c-.6.1-1.2.2-1.9.2L4 19l1.2-4C3.8 13.8 3 12.3 3 10.6 3 6.9 6.6 4 11 4c3.6 0 6.6 1.9 7.6 4.6"/><path d="M13 20l.6-2.6 6-6a1.5 1.5 0 012.1 2.1l-6 6z"/>',
  fadeIn: '<path d="M3 19L19 5v14z" fill="currentColor" fill-opacity=".18"/><path d="M3 19h16V5"/>',
  fadeOut: '<path d="M5 5l16 14H5z" fill="currentColor" fill-opacity=".18"/><path d="M5 5v14h16"/>',
  popIn: '<path d="M12 8c3.6 0 6.5 1.8 6.5 4s-2.9 4-6.5 4c-.6 0-1.2 0-1.8-.2L7 18l.8-2.8C6.3 14.4 5.5 13.3 5.5 12c0-2.2 2.9-4 6.5-4z"/><path d="M12 2.5v2.5M4 5l1.8 1.8M20 5l-1.8 1.8"/>',
  typeOn: '<path d="M4 8V5h10v3M9 5v14M6.5 19h5"/><path d="M17 11v8" stroke-width="2.4"/>',
  tail: '<path d="M4 4h10a4 4 0 014 4v0"/><path d="M8 4c0 6 3 11 11 16"/><circle cx="19" cy="20" r="1.4" fill="currentColor"/>',
  captionStyles: '<rect x="3" y="4" width="11" height="16" rx="2"/><path d="M14 7.5l4.2 1.6a1.5 1.5 0 01.9 1.9L15 20"/><path d="M6 15l2.5-6 2.5 6M6.8 13h3.4"/>',
  balloonCustom: '<path d="M5 8c1.5-4 7-4.5 9.5-2 3-1.5 6.5 1 5.5 4.2 2 2.8-.6 6.2-4 5.3-2 2-6 2.2-8 .2-3.2.8-5.6-2.4-4-5-1.2-1-.7-2 1-2.7z"/>',
  lookClassic: '<path d="M12 5.5c6.6 0 9 1.8 9 6.5s-2.4 6.5-9 6.5-9-1.8-9-6.5 2.4-6.5 9-6.5z"/>',
  lookOval: '<ellipse cx="12" cy="12" rx="9" ry="6"/>',
  lookSoftbox: '<rect x="3" y="6" width="18" height="12" rx="4.5"/>',
  lookHand: '<path d="M3.6 12.4c-.3-3.7 3.9-6.4 8.7-6.5 5-.1 8.5 2.4 8.2 6-.3 3.5-4.1 6-9 5.9-4.4-.1-7.6-2.2-7.9-5.4z"/><path d="M5.2 10.2c.9-.8 2-1.3 3.2-1.6"/>',
  tailJoined: '<path d="M4 10.5C4 7.2 7.6 4.5 12 4.5s8 2.7 8 6-3.6 6-8 6c-.8 0-1.5-.1-2.2-.2L5 20.5l1.6-5.1C5 14.3 4 12.5 4 10.5z"/>',
  tailSeam: '<path d="M4 10c0-3.3 3.6-5.5 8-5.5s8 2.2 8 5.5-3.6 5.5-8 5.5-8-2.2-8-5.5z"/><path d="M8 15.2L5.5 21l5.6-5.6"/>',
  tailBubbles: '<ellipse cx="13" cy="9" rx="8" ry="5.5"/><circle cx="7" cy="17.2" r="1.8"/><circle cx="4" cy="20.6" r="1.1"/>',
  tailLightning: '<ellipse cx="13" cy="8.5" rx="8" ry="5.5"/><path d="M9.5 14l-2.5 2.6 3 .4-3.4 4.5"/>',
  tailNone: '<ellipse cx="12" cy="10.5" rx="8.5" ry="5.8"/><path d="M8.2 16.6l-2 4.4" stroke-dasharray="1.4 2"/>',
  sizeSmall: '<path d="M9.5 16.5l2.5-6.5 2.5 6.5M10.4 14.4h3.2"/>',
  sizeBody: '<path d="M7.5 18.5l4.5-12 4.5 12M9.1 14.6h5.8"/>',
  sizeBig: '<path d="M4.5 21L12 3l7.5 18M7.2 14.8h9.6"/>',
  alignLeft: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>',
  alignCenter: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>',
  alignRight: '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>',
  bold: '<path d="M7 5h5.5a3.5 3.5 0 010 7H7zM7 12h6.5a3.5 3.5 0 010 7H7z" stroke-width="2.4"/>',
  italic: '<path d="M10 5h8M6 19h8M14 5l-4 14"/>',
  caps: '<path d="M3 18l3.5-10L10 18M4.2 14.6h4.6"/><path d="M13 18l3.5-10L20 18M14.2 14.6h4.6"/>',
  drawShape: '<path d="M4.5 15c-1.6-4.6 2.6-9 7.8-9 4 0 6.8 2 6.9 4.6"/><path d="M13.5 20.5l.9-3.4 5.3-5.3a1.5 1.5 0 012.1 2.1l-5.3 5.3z"/>',
  svgShape: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M8.8 15c0-1.9 1.5-3 3.2-3s3.2 1.1 3.2 3-1.5 2.6-3.2 2.6-3.2-.7-3.2-2.6z"/>',
  turn90: '<path d="M5 12a7 7 0 1 0 7-7H9"/><path d="M11 2.5L8.5 5 11 7.5"/>',
  straighten: '<path d="M4 20L20 4"/><path d="M4.5 19.5C7 11 11 8 19.5 4.5" stroke-dasharray="2 2.4"/>',
  place: '<path d="M12 3v18M3 12h18"/><path d="M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>',
  filter: '<path d="M3 5h18l-7 8v5l-4 2v-7z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2.5-3 5m0 3h.01"/>',
  transform: '<path d="M7.5 5.5h9M18.5 7.5v9M16.5 18.5h-9M5.5 16.5v-9"/><rect x="3.5" y="3.5" width="4" height="4"/><rect x="16.5" y="3.5" width="4" height="4"/><rect x="3.5" y="16.5" width="4" height="4"/><rect x="16.5" y="16.5" width="4" height="4"/>',
  brush: '<path d="M10 14L18 3a1.8 1.8 0 012.6 2.4L13 16M9 13l5 4"/><path d="M10 14c-4-1-5 2-5 4-1 1-2 1-3 1 3 3 9 3 10-2z"/>',
  eraser: '<path d="M8 20h12"/><path d="M4.5 15.5l9-9a2 2 0 012.8 0l2.2 2.2a2 2 0 010 2.8L11 19H8z"/><path d="M9 11l5 5"/>',
  pen: '<path d="M12 3l5 9-5 9-5-9z"/><path d="M12 12v9"/><circle cx="12" cy="11" r="1.4"/>',
  fill: '<path d="M4 10l7-7 8 8-7 7zM4 10h15M8 3l4 4M3 21h11"/><path d="M20 14c-1.2 1.7-2 2.8-2 4a2 2 0 004 0c0-1.2-.8-2.3-2-4z"/>',
  lineplane: '<path d="M3 16c3-8 5-8 7-3s4 5 6 0 3-6 5-5"/>',
  fillplane: '<path d="M12 3.5c3 4 6 7 6 10.5a6 6 0 01-12 0c0-3.5 3-6.5 6-10.5z"/>',
  eyeoff: '<path d="M3 3l18 18M10 6c6-2 11 6 11 6s-2 4-6 6M6 7c-2 2-3 5-3 5s4 7 11 6"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>',
  redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 000 12h3"/>',
  panel: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  quick: '<path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z"/>',
  export: '<path d="M12 15V3.5"/><path d="M7.5 8L12 3.5 16.5 8"/><path d="M5 12v7a1.5 1.5 0 001.5 1.5h11A1.5 1.5 0 0019 19v-7"/>',
  collapse: '<path d="M6 15l6-6 6 6"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  prev: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  first: '<path d="M6 5v14"/><path d="M17 5l-7 7 7 7"/>',
  last: '<path d="M18 5v14"/><path d="M7 5l7 7-7 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0014.5 4h-9A1.5 1.5 0 004 5.5v9A1.5 1.5 0 005.5 16H8"/>',
  trash: '<path d="M4 7h16"/><path d="M9.5 7V4.5h5V7"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v5.5M14 11v5.5"/>',
  safearea: '<rect x="2.5" y="4" width="19" height="16" rx="1.5"/><rect x="6" y="7.5" width="12" height="9" stroke-dasharray="2 1.6"/>',
  checker: '<rect x="3.5" y="3.5" width="17" height="17" rx="1.5"/><path d="M3.5 12h17M12 3.5v17"/><path d="M3.5 3.5H12V12H3.5zM12 12h8.5v8.5H12z" fill="currentColor" stroke="none" opacity=".55"/>',
  centrecross: '<path d="M12 5v14M5 12h14"/><circle cx="12" cy="12" r="3"/>',
  overscan: '<rect x="6" y="6.5" width="12" height="11"/><path d="M3 4.5h3M3 4.5v3M21 4.5h-3M21 4.5v3M3 19.5h3M3 19.5v-3M21 19.5h-3M21 19.5v-3"/>',
  newframe: '<rect x="4" y="3" width="13" height="17" rx="1.5"/><path d="M19 14v7M15.5 17.5h7"/>',
  dupframe: '<rect x="7" y="6" width="13" height="15" rx="1.5"/><path d="M4 17V4.5A1.5 1.5 0 015.5 3H16"/>',
  delframe: '<rect x="4" y="3" width="13" height="17" rx="1.5"/><path d="M15.5 14.5l6 6M21.5 14.5l-6 6"/>',
  onion: '<circle cx="9.5" cy="12" r="5.5"/><circle cx="14.5" cy="12" r="5.5" opacity=".55"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 018 0v2.5"/>',
  frames: '<rect x="3" y="6" width="18" height="12" rx="1.5"/><path d="M9 6v12M15 6v12"/>',
  flipbook: '<rect x="7" y="3.5" width="12" height="15" rx="1.5"/><path d="M5 6.5v13.5a.5.5 0 00.5.5H16"/><path d="M13 8v6M10 11h6"/>',
  layers: '<path d="M12 4l9 4.5-9 4.5-9-4.5z"/><path d="M3 13l9 4.5 9-4.5"/>',
  copylayer: '<path d="M10 8l8 4-8 4-8-4z"/><path d="M2 16l8 4 8-4"/><path d="M19 2v6M16 5h6"/>',
  cutlayer: '<path d="M10 8l8 4-8 4-8-4z"/><path d="M2 16l8 4 8-4"/><path d="M19 8V2M16 5l3-3 3 3"/>',
  camera: '<rect x="3" y="7" width="13" height="10" rx="2"/><path d="M16 10.5l5-3v9l-5-3z"/>',
  viewfinder: '<path d="M3.5 8V5.5a2 2 0 0 1 2-2H8M16 3.5h2.5a2 2 0 0 1 2 2V8M20.5 16v2.5a2 2 0 0 1-2 2H16M8 20.5H5.5a2 2 0 0 1-2-2V16"/><path d="M12 9v6M9 12h6"/>',
  more: '<circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/>',
  board: '<rect x="3" y="4" width="8" height="6" rx="1"/><rect x="13" y="4" width="8" height="6" rx="1"/><path d="M3 14h8M3 17h6M13 14h8M13 17h6"/>',
  ripple: '<path d="M3 12h7"/><path d="M14 6v12"/><path d="M17 9l3 3-3 3"/><path d="M20 12h-6"/><path d="M7 9l3 3-3 3"/>',
  scissors: '<circle cx="6" cy="6.5" r="2.5"/><circle cx="6" cy="17.5" r="2.5"/><path d="M8 8l12 9M8 16L20 7"/>',
  // one per layer effect (see effectIcon)
  fxBoil: '<path d="M4 8c2-2 3 2 5 0s3 2 5 0 3 2 6 0"/><path d="M4 16c2-2 3 2 5 0s3 2 5 0 3 2 6 0"/>',
  fxRoughen: '<path d="M3 17l2-4 2 3 2-7 2 6 2-4 2 3 2-6 2 9"/>',
  fxGrain: '<circle cx="6" cy="6" r=".9"/><circle cx="13" cy="5" r=".9"/><circle cx="19" cy="8" r=".9"/><circle cx="9" cy="11" r=".9"/><circle cx="16" cy="13" r=".9"/><circle cx="5" cy="17" r=".9"/><circle cx="12" cy="18" r=".9"/><circle cx="19" cy="19" r=".9"/>',
  fxBlur: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="6" stroke-dasharray="2 2"/><circle cx="12" cy="12" r="9" stroke-dasharray="1 3"/>',
  fxTexture: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 12l8-8M4 20L20 4M12 20l8-8"/>',
  fxTurbulence: '<path d="M4 9c4-5 10-3 9 1s-6 3-4 7 8 2 11-2"/>',
  fxDither: '<rect x="4" y="4" width="5" height="5"/><rect x="15" y="4" width="5" height="5"/><rect x="9.5" y="9.5" width="5" height="5"/><rect x="4" y="15" width="5" height="5"/><rect x="15" y="15" width="5" height="5"/>',
  fxShadow: '<rect x="4" y="4" width="11" height="11" rx="2"/><path d="M18 8v10H8"/>',
  fxGlow: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/>',
  fxDirblur: '<path d="M3 8h9M3 12h14M3 16h9"/><circle cx="18" cy="12" r="3"/>',
  fxRadialblur: '<circle cx="12" cy="12" r="2"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18"/>',
  fxPosterize: '<path d="M4 20v-4h4v-4h4V8h4V4h4v16z"/>',
  fxMosaic: '<rect x="4" y="4" width="16" height="16"/><path d="M12 4v16M4 12h16M8 4v8M16 12v8"/>',
  fxEdges: '<path d="M4 9V5h4M16 5h4v4M20 15v4h-4M8 19H4v-4"/><circle cx="12" cy="12" r="3"/>',
  fxThreshold: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 010 16z"/>',
  fxTwirl: '<path d="M12 12c0-1.5 2-1.5 2 0s-3 3-4 0 1-6 6-4 4 8-2 10"/>',
  fxMirror: '<path d="M12 3v18" stroke-dasharray="2 2"/><path d="M9 7L4 17h5z"/><path d="M15 7l5 10h-5z"/>',
  fxOffset: '<rect x="4" y="6" width="10" height="12" rx="1"/><path d="M17 9l3 3-3 3M14 12h6"/>',
  fxWave: '<path d="M3 12c3-6 6-6 9 0s6 6 9 0"/>',
  fxFringe: '<circle cx="10" cy="12" r="5"/><circle cx="14" cy="12" r="5" stroke-dasharray="3 2"/>',
  fxTv: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M9 3l3 3 3-3"/>',
  fxVignette: '<rect x="3" y="5" width="18" height="14" rx="3"/><ellipse cx="12" cy="12" rx="5" ry="3.5"/>',
  fxEcho: '<rect x="3" y="12" width="9" height="9" rx="1"/><rect x="8" y="7.5" width="9" height="9" rx="1" stroke-dasharray="3 2"/><rect x="13" y="3" width="8" height="8" rx="1" stroke-dasharray="1 3"/>',
  fxMotionblur: '<path d="M3 9h5M2 13h7M3 17h5"/><rect x="11" y="7" width="9" height="10" rx="2"/>',
  fxFill: '<path d="M5 12l7-8 7 8-7 7z"/><path d="M19 17c1 1.5 1 3-.5 3s-1.5-1.5-.5-3z"/>',
  fxOutline: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="3" y="3" width="18" height="18" rx="4" stroke-dasharray="2 2"/>',
  fxBlinds: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M4 8h16M4 12h16M4 16h16"/>',
  fxKaleido: '<path d="M12 3l8 6v6l-8 6-8-6V9z"/><path d="M12 3v18M4 9l16 6M20 9L4 15"/>',
  fxSoundwave: '<path d="M4 11v2M8 8v8M12 4v16M16 8v8M20 11v2"/>',
  fxTimecode: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 3h6"/>',
  fxGlitch: '<path d="M4 6h10M8 10h12M3 14h9M10 18h10"/>',
  fxRgbsplit: '<circle cx="9" cy="12" r="5"/><circle cx="15" cy="12" r="5"/><circle cx="12" cy="9" r="5" stroke-dasharray="2 2"/>',
  fxShake: '<path d="M3 9l2 2-2 2M21 9l-2 2 2 2"/><rect x="7" y="6" width="10" height="12" rx="2"/>',
  fxLongshadow: '<rect x="4" y="4" width="9" height="9" rx="1"/><path d="M13 13l7 7M13 4l7 7M4 13l7 7" stroke-dasharray="1.5 2.5"/>',
  fxDuotone: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 000 16" stroke-dasharray="2 2"/>',
  fxWipe: '<rect x="4" y="5" width="16" height="14" rx="1"/><path d="M12 5v14M8 8v8" stroke-dasharray="2 2"/>',
  fxHalftone: '<circle cx="6" cy="6" r="1.2"/><circle cx="12" cy="6" r="2"/><circle cx="18" cy="6" r="2.8"/><circle cx="6" cy="12" r="1.8"/><circle cx="12" cy="12" r="2.6"/><circle cx="18" cy="12" r="3"/><circle cx="6" cy="18" r="2.6"/><circle cx="12" cy="18" r="3"/>',
  fxStarglow: '<path d="M12 3v18M3 12h18"/><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke-dasharray="2 3"/><circle cx="12" cy="12" r="2"/>',
  fxSpotblur: '<circle cx="8" cy="9" r="4"/><circle cx="16" cy="14" r="5" stroke-dasharray="2 2"/><circle cx="8" cy="18" r="2"/>',
  fxGradient: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9h16" stroke-dasharray="1 3"/><path d="M4 14h16" stroke-dasharray="2 2"/><path d="M4 18h16"/>',
  fxDrawon: '<path d="M3 18c3-9 7 3 11-6"/><path d="M17 9l4-3" stroke-dasharray="1.5 2.5"/>',
  // Transform as a tool: the arrow pointer (Selection is the lasso beside it)
  pointer: '<path d="M6 3.5l12.5 7-5.4 1.4 3.2 5.6-2.4 1.4-3.2-5.6L6.6 17.2z"/>',
  lasso: '<path d="M7 17c-3-1.5-4-4-3-6.5C5.5 6 10 4 14.5 4.5S21 8 20 11.5 14 17 10 16.5"/><path d="M7 17c.5 1.5-.5 3-2 3.5"/>',
  // option-row commands and the 2026-12 tools
  align: '<path d="M4 3v18"/><rect x="7.5" y="5" width="12" height="5" rx="1"/><rect x="7.5" y="14" width="7" height="5" rx="1"/>',
  restyle: '<path d="M3 19c3-6 6-1 9-6"/><path d="M13.5 10.5l6-6 2 2-6 6z"/><path d="M13.5 10.5c-1.8.2-2.6 1.4-2.5 3"/>',
  magnet: '<path d="M5 4h4v8a3 3 0 006 0V4h4v8a7 7 0 01-14 0z"/><path d="M5 8h4M15 8h4"/>',
  swap: '<path d="M4 8h15M15 4l4 4-4 4"/><path d="M20 16H5M9 12l-4 4 4 4"/>',
  fillsel: '<rect x="3" y="3" width="18" height="18" rx="1.5" stroke-dasharray="2.5 2.5"/><path d="M12 7c2 2.8 3.4 4.5 3.4 6.4a3.4 3.4 0 01-6.8 0C8.6 11.5 10 9.8 12 7z"/>',
  nodes: '<path d="M5 19L12 5l7 14z"/><rect x="10.5" y="3.5" width="3" height="3"/><rect x="3.5" y="17.5" width="3" height="3"/><rect x="17.5" y="17.5" width="3" height="3"/>',
  svgexport: '<path d="M14 3H6a1 1 0 00-1 1v16a1 1 0 001 1h12a1 1 0 001-1V8z"/><path d="M14 3v5h5"/><path d="M8 17c2-6 4 0 8-5"/>',
  behind: '<rect x="7" y="5.5" width="10" height="13" rx="1.5"/><path d="M2.5 15l4.5-1.9M17 8.8l4.5-1.9"/><path d="M7 13.1l10-4.3" stroke-dasharray="1 2.4"/>',
  protect: '<path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6z"/><path d="M12 8c1.6 2.2 2.6 3.5 2.6 5a2.6 2.6 0 01-5.2 0c0-1.5 1-2.8 2.6-5z"/>',
  recolour: '<path d="M9 3.5c2.6 3.6 4 5.6 4 7.8a4 4 0 01-8 0c0-2.2 1.4-4.2 4-7.8z"/><path d="M14.5 19.5a6 6 0 006.5-5"/><path d="M21 18.5v-4h-4"/>',
  trace: '<path d="M3 20c2.5-7 5.5-8 8.5-4" stroke-dasharray="1.5 2.5"/><path d="M12 16c3 3.5 5.5 0 8-9.5"/><rect x="10.5" y="14.5" width="3" height="3"/><rect x="18.5" y="4.5" width="3" height="3"/>',
  rasterize: '<path d="M3 18c2.5-8 5.5-9 8-5"/><rect x="12.5" y="13" width="3" height="3"/><rect x="15.5" y="10" width="3" height="3"/><rect x="18.5" y="7" width="3" height="3"/>',
  simplify: '<path d="M3 17l7-9 11 7"/><circle cx="3.5" cy="17" r="1.6"/><circle cx="10" cy="8" r="1.6"/><circle cx="20.5" cy="15" r="1.6"/>',
  smooth: '<path d="M3 8l2-2.5 2 3 2-3 2 3 2-3 2 3"/><path d="M3 17c3-4.5 6-4.5 9 0s6 4.5 9 0"/>',
  print: '<path d="M6 9V3.5h12V9"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v6.5H7z"/><path d="M17.5 12h.01"/>',
  splitxy: '<path d="M3 8h9M9 5l3 3-3 3"/><path d="M17 12v9M14 18l3 3 3-3"/><path d="M17 3v5" stroke-dasharray="1 2.5"/><path d="M14 13H3" stroke-dasharray="1 2.5"/>',
  // easing curves: time runs left to right, value bottom to top
  easeLinear: '<path d="M4 20L20 4"/><circle cx="4" cy="20" r="1.2"/><circle cx="20" cy="4" r="1.2"/>',
  easeIn: '<path d="M4 20C12 20 16 14 20 4"/><circle cx="4" cy="20" r="1.2"/><circle cx="20" cy="4" r="1.2"/>',
  easeOut: '<path d="M4 20C8 10 12 4 20 4"/><circle cx="4" cy="20" r="1.2"/><circle cx="20" cy="4" r="1.2"/>',
  easeInOut: '<path d="M4 20C12 20 12 4 20 4"/><circle cx="4" cy="20" r="1.2"/><circle cx="20" cy="4" r="1.2"/>',
  easeHold: '<path d="M4 20H18V4H20"/><circle cx="4" cy="20" r="1.2"/><circle cx="20" cy="4" r="1.2"/>',
  // drawing roles: a key is solid, a breakdown half filled, an in-between a small open dot
  roleKey: '<path d="M12 4l8 8-8 8-8-8z" fill="currentColor"/>',
  roleBreakdown: '<path d="M12 4l8 8-8 8-8-8z"/><path d="M12 4v16l-8-8z" fill="currentColor"/>',
  roleInbetween: '<circle cx="12" cy="12" r="4"/>',
  tracks: '<path d="M3 6h18M3 12h18M3 18h18"/><rect x="6" y="4" width="7" height="4" rx="1"/><rect x="11" y="10" width="8" height="4" rx="1"/><rect x="4" y="16" width="6" height="4" rx="1"/>',
  aspectWide: '<rect x="2.5" y="7" width="19" height="10.5" rx="1.5"/>',
  aspectTall: '<rect x="7" y="2.5" width="10.5" height="19" rx="1.5"/>',
  aspectSquare: '<rect x="4.5" y="4.5" width="15" height="15" rx="1.5"/>',
  scrubwheel: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 3v3.5M21 12h-3.5M12 21v-3.5M3 12h3.5"/><path d="M17 6.2l1-1"/>',
};

/** The icon name of a layer effect type (`drawon` → `fxDrawon`). */
export function effectIcon(type: string): string {
  return `fx${type.charAt(0).toUpperCase()}${type.slice(1)}`;
}

/** The SVG markup for an icon (empty for an unknown name). */
export function iconSvg(name: string): string {
  const body = P[name];
  if (!body) return '';
  return `<svg class="ico" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

/** Put the icon in a button (once), keeping its text as the label. */
export function decorate(b: HTMLElement, name = b.dataset.icon ?? ''): void {
  if (!P[name]) return;
  b.dataset.icon = name;
  let label = b.querySelector<HTMLElement>(':scope > .lbl');
  if (!label) {
    label = document.createElement('span');
    label.className = 'lbl';
    // a plus icon already says "+": "+ Null" reads Null next to it, not "+ + Null"
    label.textContent = (b.textContent?.trim() ?? '').replace(name === 'plus' ? /^\+\s*/ : /^$/, '');
    b.textContent = '';
    b.append(label);
  }
  b.querySelector(':scope > svg.ico')?.remove();
  b.insertAdjacentHTML('afterbegin', iconSvg(name));
  b.classList.add('has-ico');
  if (!b.getAttribute('aria-label') && label.textContent) b.setAttribute('aria-label', label.textContent);
}

/** Change an icon button's label (and optionally its icon) without losing the icon. */
export function setLabel(b: HTMLElement, text: string, icon?: string): void {
  const label = b.querySelector<HTMLElement>(':scope > .lbl');
  if (!label) {
    b.textContent = text;
    if (icon) decorate(b, icon);
    return;
  }
  if (label.textContent !== text) {
    label.textContent = text;
    b.setAttribute('aria-label', text);
  }
  if (icon && b.dataset.icon !== icon) decorate(b, icon);
}

/** Decorate every `[data-icon]` button under a root. */
export function applyIcons(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-icon]').forEach((b) => {
    if (!b.classList.contains('has-ico')) decorate(b);
  });
}

/** Text buttons that get an icon automatically: label → icon, and whether the icon replaces the word. */
const AUTO: Record<string, [string, boolean]> = {
  '⏮': ['first', true],
  '◀': ['prev', true],
  Play: ['play', true],
  Pause: ['pause', true],
  '▶': ['next', true],
  '⏭': ['last', true],
  '+ Frame': ['plus', false],
  Duplicate: ['copy', true],
  Delete: ['trash', true],
  Onion: ['onion', false],
  Lock: ['lock', false],
  Flipbook: ['flipbook', false],
  Undo: ['undo', true],
  Redo: ['redo', true],
  Brush: ['brush', true],
  Eraser: ['eraser', true],
  Fill: ['fill', true],
  'More ⋯': ['more', true],
  '+ Drawing': ['plus', false],
  '+ Null': ['plus', false],
  '+ Camera': ['camera', false],
  Split: ['scissors', false],
  Select: ['select', false],
  '▾ All': ['expandall', true],
  '▸ All': ['collapseall', true],
};

/** Give a text button its icon when its label is a known one (strip, Quick bar, Motion toolbar). */
export function autoIcon<T extends HTMLElement>(b: T): T {
  const label = b.textContent?.trim() ?? '';
  const hit = AUTO[label];
  if (!hit) return b;
  // glyph labels get a word as their accessible name
  const words: Record<string, string> = { '⏮': 'Previous drawing', '◀': 'Previous frame', '▶': 'Next frame', '⏭': 'Next drawing', 'More ⋯': 'More', '▾ All': 'Expand all', '▸ All': 'Collapse all' };
  if (words[label]) b.textContent = words[label]!;
  decorate(b, hit[0]);
  if (hit[1]) b.classList.add('icon-only');
  return b;
}
