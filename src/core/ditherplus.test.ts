import { describe, expect, it } from 'vitest';
import { ditherPixels, ditherPulse, readDitherColors } from './dither';
import { effectAt, effectsKey, newEffect, readEffects } from './effects';
import { captureEffects, readPreset } from './presets';
import { drawingsLayer } from './comp';
import { LINEAR } from './anim';
import { paletteSampleFrames } from '../io/ditherpalette';
const gray = (w=16,h=16) => { const px = new Uint8ClampedArray(w*h*4);for(let i=0;i<px.length;i+=4)px.set([128,128,128,91],i);return px; };
describe('creative dither controls', () => {
  it('default controls exactly reproduce existing ordered and diffusion pixels and alpha', () => {
    for(const method of ['bayer2','bayer4','bayer8','atkinson','floyd'] as const) {
      const a=gray(),b=a.slice();ditherPixels(a,16,16,{palette:'pico8',method});ditherPixels(b,16,16,{palette:'pico8',method,threshold:0,patternStrength:1,patternScale:1});expect(b).toEqual(a);
    }
  });
  it('zero pattern strength gives flat quantization while Mix is independent', () => {
    const flat=gray();ditherPixels(flat,16,16,{palette:'bw',method:'none'});
    for(const method of ['bayer4','floyd','atkinson','woodcut','crosshatch'] as const){const px=gray();ditherPixels(px,16,16,{palette:'bw',method,patternStrength:0});expect(px).toEqual(flat);}
    const px=gray();ditherPixels(px,16,16,{palette:'bw',method:'bayer4',strength:0});expect(px).toEqual(gray());
  });
  it('threshold changes the light/dark split without changing alpha', () => {
    const dark=gray(),light=gray();ditherPixels(dark,16,16,{palette:'bw',method:'bayer4',threshold:-255});ditherPixels(light,16,16,{palette:'bw',method:'bayer4',threshold:255});
    for(let i=0;i<dark.length;i+=4){expect(dark[i]).toBe(0);expect(light[i]).toBe(255);expect(dark[i+3]).toBe(91);expect(light[i+3]).toBe(91);}
  });
  it('custom palette snapshots validate, stay limited, and do not reuse another palette LUT', () => {
    expect(readDitherColors(['#FF0000','#ff0000','#0000ff'])).toEqual(['#ff0000','#0000ff']);
    for(const v of [[],['red'],Array(61).fill('#000000'),['#123456',9],{colors:['#000000']}])expect(readDitherColors(v)).toBeUndefined();
    const red=gray(),green=gray();ditherPixels(red,16,16,{palette:'custom',customColors:['#ff0000'],method:'bayer4'});ditherPixels(green,16,16,{palette:'custom',customColors:['#00ff00'],method:'bayer4'});
    expect([...red.slice(0,4)]).toEqual([255,0,0,91]);expect([...green.slice(0,4)]).toEqual([0,255,0,91]);
  });
  it('pattern magnification keeps absolute phase across cropped negative origins', () => {
    for(const method of ['bayer4','woodcut','crosshatch'] as const){const full=gray(24,16),crop=gray(8,6);ditherPixels(full,24,16,{palette:'bw',method,origin:[-8,-4],patternScale:3});ditherPixels(crop,8,6,{palette:'bw',method,origin:[-5,-2],patternScale:3});
      for(let y=0;y<6;y++)for(let x=0;x<8;x++)expect(crop.slice((y*8+x)*4,(y*8+x)*4+4)).toEqual(full.slice(((y+2)*24+x+3)*4,((y+2)*24+x+3)*4+4));}
  });
  it('pulse is frame-addressable, closes the cycle, and has no accumulated playback state', () => {
    expect(ditherPulse(0,8,60)).toBe(0);expect(ditherPulse(2,8,60)).toBeCloseTo(60);expect(ditherPulse(6,8,60)).toBeCloseTo(-60);
    for(const f of [0,5,-3,400,2])expect(ditherPulse(f,8,60)).toBe(ditherPulse(f+8,8,60));
  });
  it('animation and custom colors invalidate frame caches; numeric controls use effect keys', () => {
    const e={...newEffect('dither','d',1),palette:'custom' as const,customColors:['#123456'],params:{motion:'pulse',motionAmount:20,cycle:8}};
    expect(effectsKey({id:'l',effects:[e]},1)).not.toBe(effectsKey({id:'l',effects:[e]},2));
    expect(effectsKey({id:'l',effects:[e]},1)).not.toBe(effectsKey({id:'l',effects:[{...e,customColors:['#ffffff']}]},1));
    const keyed={...e,keys:{threshold:{value:0,keys:[{f:0,v:0,in:LINEAR,out:LINEAR},{f:10,v:100,in:LINEAR,out:LINEAR}]}}};expect(effectAt(keyed,5).params?.threshold).toBe(50);
  });
  it('project reader and portable preset retain complete palettes, pulse controls and shading methods', () => {
    const l=drawingsLayer('l','Art',[],16,16);l.effects=[{...newEffect('dither','d',1),palette:'custom',customColors:['#123456','#abcdef'],method:'crosshatch',params:{motion:'pulse',motionAmount:12,cycle:8,threshold:-4,patternStrength:60,patternScale:3}}];
    expect(readEffects(l.effects)).toEqual(l.effects);const p=captureEffects(l,0,'saved','Ink');expect(readPreset(JSON.parse(JSON.stringify(p)))).toEqual(p);
    if(p.kind==='effects'){expect(()=>readPreset({...p,effects:[{...p.effects[0],customColors:['invalid']}]})).toThrow();expect(()=>readPreset({...p,effects:[{...p.effects[0],params:{cycle:2.5}}]})).toThrow();}
  });
  it('samples long ranges with bounded memory and both endpoints, retaining short ranges exactly', () => {
    expect(paletteSampleFrames(3,7)).toEqual([3,4,5,6]);expect(paletteSampleFrames(5,6)).toEqual([5]);const samples=paletteSampleFrames(10,1000010);expect(samples).toHaveLength(12);expect(samples[0]).toBe(10);expect(samples[11]).toBe(1000009);expect(new Set(samples).size).toBe(12);
    expect(()=>paletteSampleFrames(4,4)).toThrow();
  });
});
