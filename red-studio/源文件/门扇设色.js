import * as T from '../vendor/three.module.min.js';
import {gouache} from './颜料材质.js';

// Two painted faces of the same shutter. The narrow stripe at its outer edge
// also supplies the pigment on the cut edges of the leaf and the wall reveal.
function shutterPaint(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');
  function lay(color,points){
    ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(...points[0]);
    for(const point of points.slice(1))ctx.lineTo(...point);
    ctx.closePath();ctx.fill();
  }
  for(const outside of [false,true]){
    ctx.save();if(outside)ctx.translate(256,0);
    ctx.fillStyle=outside?'#596960':'#52676a';ctx.fillRect(0,0,256,512);
    lay('#493049',[[0,0],[19,0],[16,178],[20,350],[14,512],[0,512]]);
    lay('#bd8246',[[6,0],[12,0],[10,163],[13,259],[8,306]]);
    lay('#e1ad58',[[7,42],[10,19],[8,165],[9,209],[7,191]]);
    lay('#935747',[[5,325],[14,282],[13,448],[10,512],[6,512]]);
    lay('#d99c50',[[10,351],[13,326],[11,461],[9,493]]);
    lay(outside?'#788878':'#718581',[[20,4],[32,8],[27,124],[24,241],[18,250]]);
    lay(outside?'#465b56':'#404e58',[[236,0],[249,3],[247,312],[252,501],[239,512],[241,201]]);
    for(const [top,bottom] of [[45,247],[290,465]]){
      lay('#484952',[[35,top],[220,top-3],[217,bottom],[38,bottom+2]]);
      lay(outside?'#687b70':'#60757a',[[41,top+6],[214,top+2],[211,bottom-5],[42,bottom-3]]);
      lay(outside?'#718375':'#6a7d80',[[45,top+12],[96,top+8],[84,top+27],[55,bottom-14],[44,bottom-9]]);
      lay(outside?'#586a62':'#52676e',[[153,top+18],[211,top+6],[209,bottom-9],[185,bottom-5],[189,top+66]]);
      lay('#988575',[[39,bottom+1],[151,bottom-3],[211,bottom-2],[188,bottom+1],[49,bottom+5]]);
    }
    lay(outside?'#92836c':'#827c70',[[27,263],[95,257],[210,258],[170,264],[31,267]]);
    ctx.restore();
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  return gouache(0xffffff,map);
}

export function paintDoorway(door,room,box,left,right,top){
  const coat=shutterPaint();
  function panel(y,z,width,height,depth){
    const board=box(door,0,y,z,width,height,depth,coat);
    const {position,normal,uv}=board.geometry.attributes;
    for(let i=0;i<uv.count;i++){
      const nz=normal.getZ(i),x=position.getX(i)/1.14;
      if(Math.abs(nz)>.9)uv.setXY(i,(nz>0?.25:.75)+.5*nz*x,(position.getY(i)+y)/2.24);
      else uv.setX(i,.004+.03*uv.getX(i));
    }
  }
  panel(1.12,.02,1.14,2.24,.058);
  panel(1.09,.057,1.02,2.18,.036);
  for(const [y,h] of [[.59,.77],[1.60,.89]])panel(y,.083,.8,h,.024);
  box(door,.399,1.02,.098,.044,.14,.018,'#604949');
  box(door,.365,1.034,.132,.109,.024,.051,'#b48f62');

  // Continuous jambs bridge the gap between the inset hinge and the wall.
  // Run the brushstroke along each board, including the reveal seen from outside.
  function frame(x,y,w,h){
    const board=box(room,x,y,4.504,w,h,.266,coat);
    const {uv}=board.geometry.attributes;
    for(let i=0;i<uv.count;i++){
      const u=uv.getX(i),v=uv.getY(i);
      uv.setXY(i,(1+15*(w>h?v:u))/512,w>h?u:v);
    }
  }
  const mid=(left+right)/2;
  for(const x of [left-.035,right+.035])frame(x,top/2,.074,top);
  frame(mid,top+.037,right-left+.144,.074);
  frame(mid,.002,right-left,.026);
}
