import { describe, expect, it } from 'vitest';
import { WetReservoir, WetSource } from './wet';
import { readBrush } from '../core/brushlib';
import { PRESETS } from '../core/brush';
describe('carried watercolor pigment',()=>{
  it('carries picked-up pigment onto blank paper instead of resetting each dab',()=>{
    const r=new WetReservoir('#ff0000',.7,.2,1);
    const picked=r.step([0,0,255],1,1);const carried=r.step([0,0,0],0,.2);
    expect(picked.color).not.toBe('#ff0000');expect(carried.color).not.toBe('#ff0000');expect(carried.alpha).toBeGreaterThan(0);
  });
  it('water reduces deposit; low paint load fades with travel; empty load needs pickup',()=>{
    const dry=new WetReservoir('#ff0000',1,0,0),wet=new WetReservoir('#ff0000',1,1,0);
    expect(wet.step([0,0,0],0,1).alpha).toBeLessThan(dry.step([0,0,0],0,1).alpha);
    const low=new WetReservoir('#ff0000',.1,0,0);expect(low.step([0,0,0],0,20).alpha).toBeLessThan(.02);
    const empty=new WetReservoir('#ff0000',0,0,1);expect(empty.step([0,0,0],0,1).alpha).toBe(0);expect(empty.step([0,0,255],1,1).alpha).toBeGreaterThan(0);
  });
  it('bounds tile reads and excludes unselected colours from pickup',()=>{
    let reads=0;
    const g={getImageData:(_x:number,_y:number,w:number,h:number)=>{reads++;expect(w*h).toBeLessThanOrEqual(4096);return {width:w,height:h,data:new Uint8ClampedArray(w*h*4).fill(255)};}} as CanvasRenderingContext2D;
    const source=new WetSource(g,8192,8192,null);source.sample(10,10,1);source.sample(10,10,1);expect(reads).toBe(1);
    for(let i=0;i<100;i++)source.sample(i*64,1,0);
    expect((source as unknown as {tiles:Map<string,unknown>}).tiles.size).toBeLessThanOrEqual(64);
    const mask=new WetSource(g,4,4,new Uint8Array(16));expect(mask.sample(1,1,1).alpha).toBe(0);
  });
  it('round-trips opt-in settings and leaves old brushes unopted',()=>{
    const b=PRESETS.find(b=>b.name==='Watercolor')!;
    expect(readBrush(JSON.parse(JSON.stringify(b)))).toMatchObject({wetLive:true,wetLoad:.7,wetWater:.5});
    expect(readBrush(PRESETS[0])?.wetLive).toBeUndefined();
    expect(readBrush({...b,wetLive:'bad',wetWater:Infinity,wetLoad:12})).toMatchObject({wetLoad:1});
    expect(readBrush({...b,wetWater:Infinity})?.wetWater).toBeUndefined();
  });
});
