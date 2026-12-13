"use strict";
// All the prints come from the live renderer. Neither the HUD nor the user's source file is embedded.
function makePrints(renderer,scene,camera,room) {
  const proof=document.getElementById("proof");
  const exposure=document.getElementById("exposure");
  const size=new THREE.Vector2();
  function develop(canvas,width,space,eye){
    const scale=renderer.getPixelRatio();
    renderer.getSize(size);
    const w=size.x,h=size.y;
    try{
      renderer.setPixelRatio(1);
      renderer.setSize(width,width,false);
      renderer.render(space,eye);
      canvas.width=canvas.height=width;
      canvas.getContext("2d").drawImage(renderer.domElement,0,0);
    }finally{
      renderer.setSize(w,h,false);
      renderer.setPixelRatio(scale);
    }
  }
  function reference(){
    const studio=new THREE.Scene();
    studio.background=new THREE.Color(0xcabfb2);
    const key=new THREE.DirectionalLight(0xffefd6,2.76);
    key.position.set(-4,6,7);
    studio.add(key,new THREE.HemisphereLight(0xfffdf1,0xdccabb,1.52));
    const figure=makeSculpture(room.materials);
    studio.add(figure);
    const eye=new THREE.PerspectiveCamera(18.75,1,.1,50);
    eye.position.set(2.4,2.7,14);
    eye.lookAt(0,2,0);
    develop(proof,620,studio,eye);
    figure.traverse(m=>m.geometry?.dispose());
    room.relight();
  }
  function lens(side){
    const eye=camera.clone();
    const {clientWidth:w,clientHeight:h}=renderer.domElement;
    eye.setViewOffset(w,h,(w-side)/2,(h-side)/2,side,side);
    eye.updateMatrixWorld();
    return eye;
  }
  function take(side){
    const eye=lens(side);
    develop(exposure,1024,scene,eye);
    return {canvas:exposure, eye, ...room.measure(eye)};
  }
  function save(){
    const canvas=document.createElement("canvas");
    const image=document.createElement("canvas");
    const eye=camera.clone();
    eye.clearViewOffset();eye.aspect=1;
    eye.fov=37;
    eye.updateProjectionMatrix();
    eye.lookAt(0,3.06,0);
    develop(image,1500,scene,eye);
    canvas.width=1620;canvas.height=1720;
    const ctx=canvas.getContext("2d");
    ctx.fillStyle="#fffaf0";ctx.fillRect(0,0,1620,1720);
    ctx.drawImage(image,60,60);
    ctx.fillStyle="#141416";ctx.font="bold 39px Arial, sans-serif";
    ctx.fillText("CATCH THAT RABBIT",60,1652);
    ctx.font="26px Arial, sans-serif";
    ctx.fillText("IV    /    PARALLAX",610,1652);
    ["#d82216","#ffc516","#10379c"].forEach((color,i)=>{
      ctx.fillStyle=color;ctx.fillRect(1380+i*60,1617,60,44);
    });
    canvas.toBlob(blob=>{
      if(!blob)return;
      const a=document.createElement("a");
      a.href=URL.createObjectURL(blob);
      a.download="Catch-That-Rabbit-Parallax.png";
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    },"image/png");
  }
  return {reference,lens,take,save};
}
