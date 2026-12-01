/**
 * Drop .2dope or .zip files anywhere on 2Dope to import them, online or offline. In the project
 * gallery they go into the folder card they are dropped on, else the folder being viewed (a zip of
 * projects gets a folder of its own name), and the gallery stays open. Elsewhere the first imported project opens, and a .2dope artwork saved
 * from My Assets is placed in the open shot as before.
 */
import type { FileUI } from './files';
import type { Gallery } from './gallery';

/** Files the project importer takes rather than the canvas. */
export function isProjectDrop(file: File): boolean {
  return /\.(2dope|zip)$/i.test(file.name);
}

export function installProjectDrop(files: FileUI, gallery: Gallery, placeArtwork: (files: File[]) => void): void {
  const blocked = () => !!document.querySelector('dialog[open]') || document.body.matches('.share-open, .presenting');
  const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
  let depth = 0;
  const show = (on: boolean) => document.body.classList.toggle('file-dragging', on);
  document.addEventListener('dragenter', (e) => { if (hasFiles(e) && !blocked()) { depth++; show(true); } });
  document.addEventListener('dragleave', (e) => { if (hasFiles(e) && --depth <= 0) { depth = 0; show(false); highlight(null); } });
  let hover: HTMLElement | null = null;
  const highlight = (to: HTMLElement | null) => {
    if (to === hover) return;
    hover?.classList.remove('drop-hover');
    to?.classList.add('drop-hover');
    hover = to;
  };
  document.addEventListener('dragover', (e) => {
    if (e.defaultPrevented || !hasFiles(e) || blocked()) return;
    e.preventDefault();
    e.dataTransfer!.dropEffect = 'copy';
    highlight(gallery.visible && e.target instanceof Element ? e.target.closest<HTMLElement>('#gallery [data-drop]') : null);
  });
  document.addEventListener('drop', (e) => {
    depth = 0;
    show(false);
    highlight(null);
    if (e.defaultPrevented || !hasFiles(e)) return;
    e.preventDefault(); // never let the browser leave 2Dope to show the dropped file
    if (blocked()) return;
    const all = [...e.dataTransfer!.files], list = all.filter(isProjectDrop);
    if (!list.length) {
      if (all.length) files.toast(gallery.visible ? 'Drop .2dope projects or a .zip of them here. Pictures, movies and sounds go on the canvas.' : 'Drop pictures, movies and sounds on the canvas. .2dope and .zip files can go anywhere.', [], 4000);
      return;
    }
    if (list.length < all.length) files.toast(`Only the .2dope and .zip files were imported (${all.length - list.length} other file${all.length - list.length === 1 ? '' : 's'} left out).`, [], 4000);
    // a folder card or the path above the grid: that folder; elsewhere, the folder on screen
    const onto = e.target instanceof Element ? e.target.closest<HTMLElement>('#gallery [data-drop]') : null;
    const folder = onto ? onto.dataset.drop || null : gallery.currentFolder;
    void (gallery.visible
      ? files.importFiles(list, { folder, open: false })
      : files.importFiles(list, { artwork: placeArtwork }));
  });
}
