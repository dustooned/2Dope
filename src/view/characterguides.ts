import type { CharacterGuides } from '../core/characterguides';
/** Screen overlay only. Exporters never call this painter. */
export function paintCharacterGuides(g:CanvasRenderingContext2D,guide:CharacterGuides,w:number,h:number):void {
  g.save();g.beginPath();g.rect(0,0,w,h);g.clip();
  if(guide.canvas){const c=guide.canvas;g.translate(c.x,c.y);g.scale(c.scale,c.scale);w=c.width;h=c.height;}
  const views=guide.view==='turnaround'?['front','three-quarter','side','back']: [guide.view];
  const cols=views.length===1?1:w/h>1.2?4:2,rows=Math.ceil(views.length/cols),cw=w/cols,ch=h/rows;
  g.save();g.beginPath();g.rect(0,0,w,h);g.clip();g.globalAlpha=guide.opacity;g.fillStyle=g.strokeStyle='#5687af';
  views.forEach((view,i)=>{
    const x=cw*(i%cols+.5),top=ch*Math.floor(i/cols),height=Math.min(ch*.76,cw*2.4),y=top+(ch-height)/2;
    const p=guide.proportions,u=height/p.heads,head=y+u/2,neck=y+u*1.08,remaining=y+height-neck;
    const torso=remaining*p.torso/(p.torso+(1-p.torso)*p.limbs),hip=neck+torso,knee=hip+(y+height-hip)*.5,ground=y+height;
    const widthScale=view==='side'?.45:view==='three-quarter'?.78:1,shoulder=Math.min(cw*.35,u*p.shoulders/2)*widthScale,pelvis=Math.min(cw*.3,u*p.hips/2)*widthScale;
    const line=(points:number[][])=>{g.beginPath();points.forEach(([a,b],j)=>j?g.lineTo(a!,b!):g.moveTo(a!,b!));g.stroke();};
    if(guide.grid){g.save();g.globalAlpha=Math.min(.6,guide.opacity*1.5);g.lineWidth=Math.max(.5,height/600);g.font=`${Math.max(8,Math.min(u*.24,cw/20))}px sans-serif`;g.textAlign='left';for(let n=0;n<=p.heads;n++){const yy=y+n*u;line([[x-cw*.43,yy],[x+cw*.43,yy]]);if(n>0)g.fillText(String(n),x-cw*.43,yy-u*.05);}line([[x-cw*.43,ground],[x+cw*.43,ground]]);g.textAlign='center';g.fillText(view,x,y-u*.15);g.restore();}
    const body:number[][]=[[x-shoulder,neck],[x+shoulder,neck],[x+pelvis,hip],[x-pelvis,hip]];
    g.lineWidth=Math.max(1,u*.035);g.lineCap=p.roundness>.5?'round':'square';g.lineJoin=p.roundness>.5?'round':'miter';
    g.beginPath();g.ellipse(x,head,u*(view==='side'?.30:.40),u*.5,0,0,Math.PI*2);guide.display==='silhouette'?g.fill():g.stroke();
    if(view==='side'&&guide.display!=='gesture'){g.beginPath();g.moveTo(x+u*.2,head-u*.1);g.lineTo(x+u*.48,head+u*.08);g.lineTo(x+u*.18,head+u*.2);guide.display==='silhouette'?g.fill():g.stroke();}
    if(guide.display==='gesture')line([[x,neck],[x,hip]]);
    else {g.beginPath();body.forEach(([a,b],j)=>{const previous=body[(j+3)%4]!,next=body[(j+1)%4]!,k=p.roundness*.25,q=[a!+(previous[0]!-a!)*k,b!+(previous[1]!-b!)*k],r=[a!+(next[0]!-a!)*k,b!+(next[1]!-b!)*k];j?g.lineTo(q[0]!,q[1]!):g.moveTo(q[0]!,q[1]!);g.quadraticCurveTo(a!,b!,r[0]!,r[1]!);});g.closePath();guide.display==='silhouette'?g.fill():g.stroke();}
    const arm=Math.min(remaining*.65,torso*.9*p.limbs),thick=u*(guide.display==='silhouette'?.18:.035);
    g.lineWidth=Math.max(1,thick);
    for(const sign of [-1,1]){
      line([[x+sign*shoulder,neck],[x+sign*(shoulder+u*.23),neck+arm*.5],[x+sign*(shoulder+u*.36),neck+arm]]);
      line([[x+sign*pelvis*.65,hip],[x+sign*pelvis*.75,knee],[x+sign*pelvis*.9,ground]]);
    }
    if(guide.display==='construction'){g.lineWidth=u*.035;line([[x,head-u*.35],[x,head+u*.35]]);if(view!=='back')line([[x-u*.3,head],[x+u*.3,head]]);}
  });g.restore();g.restore();
}
