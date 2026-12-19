import { describe, expect, it } from 'vitest';
import { readStudioTag, studioTagSize } from './studiotag';
describe('studio reference tag planning', () => {
  it('keeps clean and corner dimensions, adds a proportional footer', () => {
    const tag = readStudioTag({ placement: 'footer' });
    expect(studioTagSize(640,360,tag)).toEqual({ width:640,height:410,band:50 });
    expect(studioTagSize(1280,720,tag)).toEqual({ width:1280,height:821,band:101 });
    expect(studioTagSize(640,360,{...tag,placement:'corner'}).height).toBe(360);
    expect(studioTagSize(640,360,{...tag,placement:'off'}).height).toBe(360);
  });
  it('counts the added footer against output memory and dimension limits', () => {
    const tag = readStudioTag({ placement:'footer' });
    expect(() => studioTagSize(2048,2048,tag,true)).toThrow(/limit/);
    expect(() => studioTagSize(1,8192,tag)).toThrow(/limit/);
  });
  it('bounds stored text, icon format and scale before using preferences', () => {
    expect(readStudioTag({placement:'future',scale:NaN,icon:'https://example.com/logo.png'})).toEqual({placement:'off',studio:'',title:'',icon:'',scale:1});
    expect(readStudioTag({scale:20,studio:'x'.repeat(200),icon:'data:image/svg+xml,evil'})).toMatchObject({scale:1.5,studio:'x'.repeat(80),icon:''});
  });
});
