import { describe, expect, it } from 'vitest';
import { readAnimationRanges, saveAnimationRange } from './animationranges';
const idle={id:'idle',name:'Idle',start:0,end:8,loop:true};
describe('saved animation ranges',()=>{
  it('updates stable ids and leaves the previous list untouched',()=>{
    const list=[idle],next=saveAnimationRange(list,{...idle,name:' Idle slow ',end:12,loop:false},24);
    expect(next).toEqual([{...idle,name:'Idle slow',end:12,loop:false}]);expect(list).toEqual([idle]);
  });
  it('rejects duplicate names/ids, empty or invalid endpoints and long lists',()=>{
    for(const patch of [{name:''},{start:-1},{start:1.5},{end:0},{end:1_000_001},{loop:'yes'},{id:'bad/id'}])expect(()=>readAnimationRanges([{...idle,...patch}])).toThrow();
    expect(()=>readAnimationRanges([idle,{...idle,id:'second',name:' IDLE '}])).toThrow();
    expect(()=>readAnimationRanges([idle,{...idle,name:'Other'}])).toThrow();
    expect(()=>readAnimationRanges(Array(65).fill(idle))).toThrow();
    expect(()=>saveAnimationRange([],{...idle,end:25},24)).toThrow('inside');
  });
});
