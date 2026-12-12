import * as T from '../vendor/three.module.min.js';

// The fingertip follows a point in the room. It never intercepts a tap on the object.
export function gestureGuide(stage,camera){
  const guide=document.createElement('div');
  guide.id='gesture';guide.hidden=true;guide.setAttribute('aria-hidden','true');
  guide.innerHTML=`<svg viewBox="-58 -29 116 86">
    <g class="tap-mark"><circle r="10"/><path d="M-5 -16Q7 -21 15 -9M-16 3Q-14 12 -6 15"/></g>
    <path class="swipe-mark" d="M-44 -5 Q-16 -25 43 -8 M33 -19 L46 -8 32 -3"/>
    <path class="hand" d="M-2 1Q-1 -5 3 -1L9 12Q13 8 16 12Q20 9 23 14Q29 13 30 20L30 30 27 38 11 42Q-1 36 -7 26Q-10 20 -4 21L4 26Z"/>
  </svg>`;
  stage.appendChild(guide);
  const pixel=new T.Vector3();
  let age=0,prior='';
  return function show(dt,kind,target){
    if(kind!==prior){age=0;prior=kind;guide.dataset.move=kind;}
    age+=dt;
    guide.hidden=true;
    if(!kind||age<1.35||age>3.25)return;
    pixel.copy(target).project(camera);
    if(Math.abs(pixel.x)>.94||Math.abs(pixel.y)>.89||pixel.z<0||pixel.z>1)return;
    guide.style.left=(50+50*pixel.x)+'%';guide.style.top=(50-50*pixel.y)+'%';
    guide.hidden=false;
  };
}
