import {describe,it,expect} from 'vitest';
import {readCharacterGuides,defaultCharacterGuides} from './characterguides';
describe('saved character guide metadata',()=>{
  it('ignores unsupported versions and bounds hand-edited parameters',()=>{
    expect(readCharacterGuides({version:2})).toBeUndefined();
    expect(readCharacterGuides({version:1,proportions:{heads:100,limbs:-3,hips:NaN},opacity:100,view:'future',display:'bad'})).toMatchObject({proportions:{heads:9,limbs:.6,hips:1.5},opacity:.6,view:'turnaround',display:'silhouette'});
  });
  it('keeps distinct bounded profiles and valid resize placement',()=>{
    const g=defaultCharacterGuides();g.profiles=[{name:'Mika',proportions:g.proportions},{name:' mika ',proportions:g.proportions}];g.canvas={width:640,height:360,scale:.5,x:0,y:100};
    const clean=readCharacterGuides(JSON.parse(JSON.stringify(g)))!;expect(clean.profiles).toHaveLength(1);expect(clean.canvas).toEqual(g.canvas);
    expect(readCharacterGuides({...g,canvas:{...g.canvas,scale:-1}})?.canvas).toBeUndefined();
  });
});
