import type { App } from '../app';
import type { ArtworkAssets } from '../core/assets';
import { backgroundPlacement, type BackgroundFit } from '../core/backgroundplacement';
import { CompDraftPreview } from '../view/compdraft';
import { elText as el } from './dom';
import { openModal } from './modal';

export class BackgroundPlacementUI {
  private cleanup: (() => void) | null = null;
  constructor(private app: App, private assets: ArtworkAssets) {}
  close(): void { this.cleanup?.(); this.cleanup = null; }
  show(id: string): void {
    const a = this.app, p = a.project, target = p.comp, source = p.comps.get(id), frame = a.frame;
    if (a.strokeActive || a.playing || a.transforming || a.adjusting || target.asset || !source?.asset || id === target.id) return;
    this.close();
    const signature = JSON.stringify([...p.comps]), opener = document.activeElement as HTMLElement;
    const fit = el('select'); fit.setAttribute('aria-label','Background placement size');
    fit.append(new Option('Fit to camera · fill frame','camera'), new Option('Keep original size','original'));
    const label = el('label','Size'); label.append(fit);
    const canvas = el('canvas'); canvas.width = 480; canvas.height = 270; canvas.className = 'background-placement-preview checker'; canvas.setAttribute('aria-label','Background placement preview');
    const status = el('p'); status.setAttribute('role','status');
    const hint = el('p','Placed behind existing layers. Fit keeps proportions and may crop edges. Placement is fixed at this frame; later camera moves may reveal edges.'); hint.className = 'hint';
    let closed = false, serial = 0;
    const current = () => !closed && a.project === p && p.comp === target && a.frame === frame && !a.strokeActive && !a.playing && !a.transforming && !a.adjusting && JSON.stringify([...p.comps]) === signature;
    const preview = new CompDraftPreview(p,a.residency,current);
    const modal = openModal<'cancel'|'place'|'closed'>({ title: `Place background: ${source.name}`, ariaLabel: 'Place background', className: 'creation-dialog background-placement-dialog', content:[label,canvas,hint,status], ownKeys:true, cancelId:'cancel', focus:fit,
      actions:[{id:'cancel',label:'Cancel'},{id:'place',label:'Place background',primary:true,run:()=>{
        if (!current()) { status.textContent='The shot changed. Cancel and reopen the preview.'; return false; }
        try { if (!this.assets.place(id,fit.value as BackgroundFit)) { status.textContent='Could not place this artwork. Cancel and try again.'; return false; } }
        catch(e) { status.textContent=(e as Error).message; return false; }
      }}],
      onClose:()=>{closed=true;serial++;preview.close();this.cleanup=null;if(opener?.isConnected)opener.focus();},
    });
    this.cleanup=()=>modal.close('closed');
    const paint=async()=>{
      const request=++serial; modal.buttons.place.disabled=true;
      try {
        if(!current())throw new Error('The shot changed. Cancel and reopen the preview.');
        const layer=backgroundPlacement(source,target,p.comps,frame,fit.value as BackgroundFit,p.newId('L'));
        await preview.render(canvas,{...target,layers:[...target.layers,layer]},frame);
        if(closed||request!==serial)return;
        if(!current())throw new Error('The shot changed. Cancel and reopen the preview.');
        status.textContent='Preview ready. Source artwork stays unchanged; placement is one Undo step.';modal.buttons.place.disabled=false;
      }catch(e){if(!closed&&request===serial)status.textContent=(e as Error).message;}
    };
    fit.onchange=()=>void paint(); void paint();
  }
}
