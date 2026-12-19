import { describe, it, expect } from 'vitest';
import { readClassicLayout, readProjectInterface, templateInterface } from './projectinterface';
describe('project interfaces', () => {
 it('ignores unknown versions and repairs untrusted nested settings', () => {
  expect(readProjectInterface({version:2})).toBeUndefined();
  const setup = readProjectInterface({version:1,level:'bad',ui:{tools:{brush:false}},bubbles:{'top-left':'script'}})!;
  expect(setup.level).toBe('simple'); expect(setup.ui.tools.brush).toBe(true); expect(setup.bubbles['top-left']).toBe('tools');
 });
 it('makes independent classroom setups with complete corner and workspace defaults', () => {
  const a=templateInterface('draw'), b=templateInterface('animation');a.workspaces.draw.tools.push('pen');a.bubbles['top-left']='setup';
  expect(b.workspaces.draw.tools).not.toContain('pen');expect(b.bubbles['top-left']).toBe('tools');expect(b.level).toBe('clean');
 });
});

it('bounds dock preferences and keeps an independent snapshot',()=>{
 const bad=readClassicLayout({width:Infinity,edge:'script',tab:'other'});
 expect(bad).toEqual({edge:'right',width:300,tab:'layers'});
 expect(readClassicLayout({width:120,edge:'left',tab:'brush'})).toEqual({edge:'left',width:240,tab:'brush'});
 const a=templateInterface('draw'),b=readProjectInterface(a)!;b.classic.width=440;
 expect(a.classic.width).toBe(300);
});
