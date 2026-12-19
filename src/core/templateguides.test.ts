import { describe, expect, it } from 'vitest';
import { templateGuides, templateOrientation, type TemplateId } from './templateguides';
describe('orientation-aware sheet layouts',()=>{
  it('chooses orientation from canvas dimensions, never device rotation',()=>{
    expect(templateOrientation(1920,1080)).toBe('landscape');expect(templateOrientation(1080,1920)).toBe('portrait');expect(templateOrientation(1080,1080)).toBe('square');
  });
  it('keeps four turnaround poses and shared alignment in each row',()=>{
    for(const [w,h] of [[1920,1080],[1080,1920],[1080,1080]]){
      const layout=templateGuides('character-turnaround',w,h),poses=layout.labels.filter(l=>['Front','Three-quarter','Side','Back'].includes(l.text));
      expect(poses).toHaveLength(4);expect(new Set(poses.map(p=>p.y)).size).toBe(w===1920?1:2);
      expect(layout.labels.filter(l=>l.text==='Ground')).toHaveLength(w===1920?1:2);
    }
  });
  it('keeps every guide and task label inside all supported sheet orientations',()=>{
    for(const id of ['character-turnaround','character-model-sheet','concept-art-board','animation-background'] as TemplateId[])for(const [w,h]of [[1920,1080],[1080,1920],[1080,1080]]){
      const layout=templateGuides(id,w,h);for(const line of layout.lines)for(const n of line)expect(n).toBeGreaterThanOrEqual(0);
      for(const line of layout.lines)for(const n of line)expect(n).toBeLessThanOrEqual(1);
      for(const label of layout.labels){expect(label.x).toBeGreaterThanOrEqual(0);expect(label.y).toBeGreaterThanOrEqual(0);expect(label.x).toBeLessThanOrEqual(1);expect(label.y).toBeLessThanOrEqual(1);}
    }
  });
});
