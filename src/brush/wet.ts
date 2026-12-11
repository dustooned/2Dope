import { hexToRgb, mixColor } from '../core/color';

/** A deliberately simple pigment reservoir, not a fluid simulation or a Procreate formula.
 * Travel is measured in brush diameters so changing dab spacing does not change depletion. */
export class WetReservoir {
  private color: string;
  private charge: number;
  constructor(private readonly base: string, private readonly load: number, private readonly water: number, private readonly mixing: number) {
    this.color = base; this.charge = load;
  }
  step(rgb: [number,number,number], alpha: number, travel: number) {
    const distance = Math.max(0, travel);
    const pickup = (1 - Math.exp(-4 * distance)) * this.mixing * alpha;
    this.color = mixColor(this.color, rgb, pickup);
    this.color = mixColor(this.color, hexToRgb(this.base), 1 - Math.exp(-distance * this.load * .15));
    this.charge = (this.charge + (1-this.charge)*pickup) * Math.exp(-distance / (2 + this.load * 80));
    return { color: this.color, alpha: this.charge * (1 - .8 * this.water) };
  }
}

/** The paint plane stays unchanged until commit. Read small source tiles on demand rather
 * than synchronously copying the entire canvas at pen-down. At most 1 MiB of RGBA retained. */
export class WetSource {
  private tiles = new Map<string, ImageData>();
  constructor(private readonly g: CanvasRenderingContext2D, private readonly w: number, private readonly h: number, private readonly mask: Uint8Array | null) {}
  sample(cx: number, cy: number, radius: number): { rgb: [number,number,number]; alpha: number } {
    let r=0,g=0,b=0,a=0,n=0;
    for (const dy of [-radius,0,radius]) for (const dx of [-radius,0,radius]) {
      const x=Math.round(cx+dx),y=Math.round(cy+dy);
      if (x<0||y<0||x>=this.w||y>=this.h|| (this.mask && !this.mask[y*this.w+x])) continue;
      n++;
      const tx=Math.floor(x/64)*64,ty=Math.floor(y/64)*64,key=`${tx},${ty}`;
      let tile=this.tiles.get(key);
      if(!tile){if(this.tiles.size>=64)this.tiles.delete(this.tiles.keys().next().value!);tile=this.g.getImageData(tx,ty,Math.min(64,this.w-tx),Math.min(64,this.h-ty));this.tiles.set(key,tile);}
      const k=((y-ty)*tile.width+x-tx)*4,alpha=tile.data[k+3]!/255;
      a+=alpha;r+=tile.data[k]!*alpha;g+=tile.data[k+1]!*alpha;b+=tile.data[k+2]!*alpha;
    }
    return {rgb:a?[r/a,g/a,b/a]:[0,0,0],alpha:n?a/n:0};
  }
}
