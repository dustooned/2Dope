import { describe,expect,it } from 'vitest';
import { planMultiClip } from './multiclip';
import { newComp } from '../core/comp';
import type { Project } from '../core/project';
const comp=newComp('shot','Shot',64,64,12);comp.duration=24;comp.animationRanges=[{id:'a',name:'Walk!',start:0,end:4,loop:true},{id:'b',name:'Walk?',start:4,end:8,loop:false}];
const p={comp,main:'shot',activeComp:'shot',comps:new Map([['shot',comp]]),width:64,height:64,drawings:new Map()} as Project;
const opts={name:'draft',range:'all' as const,start:0,end:24,columns:4,pivot:'bottom-center' as const,loop:true};
describe('multi-clip planning',()=>{
 it('keeps saved endpoints/loops and disambiguates sanitized folder names',()=>{const b=planMultiClip(p,['a','b'],opts,false);expect(new Set(b.clips.map(c=>c.folder.toLowerCase())).size).toBe(2);expect(b.frames).toBe(8);expect(b.clips.map(c=>[c.options.start,c.options.end,c.options.loop])).toEqual([[0,4,true],[4,8,false]]);});
 it('rejects empty/missing/duplicate selections and small budgets',()=>{for(const ids of [[],['no'],['a','a']])expect(()=>planMultiClip(p,ids,opts,false)).toThrow();expect(()=>planMultiClip(p,['a','b'],opts,true,1024)).toThrow();});
});
