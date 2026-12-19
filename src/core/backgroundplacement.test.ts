import { describe, expect, it } from 'vitest';
import { backgroundPlacement } from './backgroundplacement';
import { apply, cameraLayer, mul, newComp, viewMatrix, worldMatrix } from './comp';
import { staticProp } from './anim';
const rig=()=>{const shot=newComp('shot','Shot',200,100,24),source=newComp('art','Background',100,100,24);source.asset=true;return{shot,source,comps:new Map([[shot.id,shot],[source.id,source]])};};
describe('background placement',()=>{
  it('fills the frame without stretching or mutating the source/shot',()=>{
    const {shot,source,comps}=rig(),before=JSON.stringify([...comps]);
    const l=backgroundPlacement(source,shot,comps,0,'camera','new');
    expect(l.transform.scale.value).toEqual([200,200]);expect(l.transform.position.value).toEqual([100,50]);
    expect(apply(worldMatrix(shot,l,0),[0,0])).toEqual([0,-50]);expect(JSON.stringify([...comps])).toBe(before);
  });
  it('fits a moved, rotated and zoomed camera in its view coordinates',()=>{
    const {shot,source,comps}=rig(),cam=cameraLayer('cam',shot);shot.layers.push(cam);
    cam.transform.position=staticProp([310,-20]);cam.transform.rotation=staticProp(35);cam.zoom=staticProp(200);
    const l=backgroundPlacement(source,shot,comps,0,'camera','new'),m=mul(viewMatrix(shot,0,comps),worldMatrix(shot,l,0));
    const center=apply(m,[50,50]),corner=apply(m,[0,0]);
    expect(center[0]).toBeCloseTo(100);expect(center[1]).toBeCloseTo(50);expect(corner[0]).toBeCloseTo(0);expect(corner[1]).toBeCloseTo(-50);
  });
  it('keeps native document size and centers on the current camera',()=>{
    const {shot,source,comps}=rig(),cam=cameraLayer('cam',shot);shot.layers.push(cam);cam.transform.position=staticProp([300,200]);cam.zoom=staticProp(300);
    const l=backgroundPlacement(source,shot,comps,0,'original','new');
    expect(l.transform.scale.value).toEqual([100,100]);expect(l.transform.position.value).toEqual([300,200]);
  });
  it('refuses invalid modes, source cycles and artwork targets',()=>{
    const {shot,source,comps}=rig();
    expect(()=>backgroundPlacement(source,shot,comps,0,'bad' as 'camera','new')).toThrow();
    expect(()=>backgroundPlacement(source,source,comps,0,'camera','new')).toThrow();
    source.asset=false;expect(()=>backgroundPlacement(source,shot,comps,0,'camera','new')).toThrow();
  });
});
