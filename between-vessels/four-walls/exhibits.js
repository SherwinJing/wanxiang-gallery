"use strict";

// Facing a plinth, the viewer's left, centre and right always correspond to 1, 2, 3.
function makeExhibits(swarm, quiet) {
  const navy=0x164cae, gold=0xffc61c, red=0xd83021, ink=0x191a20, paper=0xfff4d9;
  const sites = [
    {x:0,z:7.8, from:12.95, color:red, title:"唤醒画室", task:"点击眼前的几何兔，找回第一块红色。"},
    {x:-9,z:-4, from:2.2, color:navy, title:"蓝色书 · 镜像", task:"找出朝向与另外两只不同的兔子。"},
    {x:10,z:-6, from:.2, color:gold, title:"书架 · 尺度", task:"从小到大，依次点亮三只兔子。"},
    {x:33,z:-6, from:.2, color:red, title:"音箱 · 回声", task:"记住三次亮灯的顺序，再依次点击兔子。"},
    {x:34,z:9, from:2.8, color:ink, title:"边柜 · 拼图", task:"点击画板旋转，对照下方小画拼出蓝兔。"},
    {x:0,z:0, from:0, color:red, title:"四墙成画", task:"站进金圈，抬头点击最后一只蓝兔。"}
  ];
  const names=["左","中","右"];
  const obstacles=sites.slice(1,5).map(({x,z})=>({x,z,w:6.15,d:1.5}));
  const flat = color=>new THREE.MeshBasicMaterial({color});
  const mat=new Map([navy,gold,red,ink,paper].map(c=>[c,flat(c)]));
  const invisible=new THREE.MeshBasicMaterial({visible:false,side:THREE.DoubleSide});
  const cube=new THREE.BoxGeometry();
  function block(parent,x,y,z,w,h,d,color) {
    const part=new THREE.Mesh(cube,mat.get(color)||color);
    part.position.set(x,y,z);
    part.scale.set(w,h,d);
    parent.add(part);
    return part;
  }
  function ring(parent,x,y,z,r,w,color) {
    const m=new THREE.Mesh(new THREE.RingGeometry(r-w,r,96),mat.get(color));
    m.position.set(x,y,z);
    m.rotation.x=-Math.PI/2;
    parent.add(m);
    return m;
  }
  function shuffle(values) {
    for(let i=values.length-1;i>0;i--){
      const k=Math.floor(Math.random()*(i+1));
      [values[i],values[k]]=[values[k],values[i]];
    }
    return values;
  }
  const first=sites[0], last=sites[5];
  const firstMark=new THREE.Group();
  scene.add(firstMark);
  ring(firstMark,0,.014,7.8,1.67,.046,ink);
  ring(firstMark,0,.016,7.8,1.54,.11,red);
  // Two forgiving hit volumes follow the ears and body without filling the gap above the back.
  first.targets=[block(firstMark,0,.56,7.8,2.22,1.21,.62,invisible),
    block(firstMark,-.52,1.63,7.88,.66,1.55,.58,invisible)];
  const finishMark=new THREE.Group();
  scene.add(finishMark);
  marker.visible=false;
  ring(finishMark,0,.014,0,1.47,.17,gold);
  ring(finishMark,0,.015,0,1.52,.034,ink);
  ring(finishMark,0,.015,0,1.27,.025,ink);
  const lastHare=swarm.sculpture();
  lastHare.material=mat.get(navy);
  lastHare.position.set(0,2.69,.045);
  lastHare.scale.setScalar(.39);
  lastHare.rotation.x=Math.PI/2;
  finishMark.add(lastHare);
  const disc=new THREE.Mesh(new THREE.CircleGeometry(.305,72),mat.get(paper));
  disc.rotation.x=Math.PI/2;
  disc.position.y=2.806;
  finishMark.add(disc);
  const rim=ring(finishMark,0,2.803,0,.32,.026,gold);
  rim.rotation.x=Math.PI/2;
  last.targets=[disc];

  // Oversized colour studies lead from the glass pavilion into the hanging red spheres.
  const prints = new THREE.Group();
  scene.add(prints);
  counter.visible=false;
  for (const [x,z,tone,mirror] of [[-11,-13.7,navy,1],[11,-13.7,gold,-1]]) {
    const g=new THREE.Group();
    g.position.set(x,0,z);
    g.rotation.y=z>0?Math.PI:0;
    prints.add(g);
    block(g,0,5.3,0,10.2,9.6,.12,ink);
    block(g,0,5.3,.07,9.92,9.32,.05,paper);
    block(g,-mirror*1.41,6.71,.12,7.1,6.5,.06,tone);
    block(g,mirror*2.22,5.3,.17,.17,9.32,.04,ink);
    block(g,0,3.38,.17,9.92,.17,.04,ink);
    block(g,mirror*3.64,1.96,.13,2.6,2.62,.05,tone===navy?red:navy);
    block(g,mirror*3.64,7.46,.17,2.6,.22,.04,ink);
  }
  for(const z of [.08,4.92])block(scene,20.1,3.45,z,.6,6.9,.16,navy);
  block(scene,20.1,6.92,2.5,.6,.18,5,navy);
  const stations=[];
  for(let l=1;l<=4;l++){
    const s=sites[l], group=new THREE.Group();
    group.position.set(s.x,0,s.z);
    if(s.from<s.z)group.rotation.y=Math.PI;
    scene.add(group);
    s.group=group;
    if(l===4)continue;
    const tone=s.color;
    contact(s.x,s.z,8.3,2.5,.7);
    block(group,0,.09,0,6,.18,1.45,ink);
    block(group,0,.235,0,5.94,.11,1.39,tone);
    s.targets=[];
    s.choices=[];
    for(let i=0;i<3;i++){
      const x=(i-1)*1.96;
      block(group,x,.57,0,1.86,.6,1.27,paper);
      block(group,x,.85,0,1.86,.08,1.28,ink);
      const band=block(group,x,.57,.647,1.86,.53,.034,tone);
      let face;
      if(l===3) {
        // Three suspended lightboxes in the east hall echo its red pendants.
        const surround=new THREE.Mesh(new THREE.CylinderGeometry(.945,.945,.14,56),mat.get(red));
        surround.rotation.x=Math.PI/2;
        surround.position.set(x,1.72,-.46);
        group.add(surround);
        face=new THREE.Mesh(new THREE.CircleGeometry(.862,56),mat.get(paper));
        face.position.set(x,1.72,-.375);
        group.add(face);
        block(group,x,13.4,-.49,.025,21.6,.025,ink);
        const cap=new THREE.Mesh(new THREE.SphereGeometry(.13,16,10),mat.get(red));
        cap.position.set(x,2.79,-.49);
        group.add(cap);
      } else {
        block(group,x,1.8,-.55,1.85,1.94,.1,tone);
        face=block(group,x,1.8,-.485,1.66,1.78,.04,paper);
      }
      if(l===3)band.name="lamp-"+i;
      const hare=swarm.sculpture();
      group.add(hare);
      const lamp=block(group,x,.54,.686,.34,.088,.024,paper);
      const hit=block(group,x,1.51,.02,1.84,2.49,1.36,invisible);
      hit.name=["","blue","gold","red"][l]+"-"+i;
      s.targets.push(hit);
      s.choices.push({hare,band,face,lamp,x});
    }
    stations.push(s);
  }
  const puzzle=makeTriptych(sites[4].group,quiet);
  sites[4].targets=puzzle.targets;
  puzzle.targets.forEach((m,i)=>m.name="tile-"+i);

  // The guide is a smaller porcelain cast of the same rabbit, hopping along the walkable route.
  const guide=swarm.sculpture();
  guide.material=mat.get(navy);
  guide.scale.setScalar(.66);
  scene.add(guide);
  const guideShadow=contact(0,0,1.15,.53,.66);
  const tracks=[];
  for(let i=0;i<12;i++){
    const dot=block(scene,0,.018,0,.16,.012,.16,navy);
    dot.rotation.y=Math.PI/4;
    tracks.push(dot);
  }
  function trail(path,time) {
    const walking=path.length>1;
    guide.visible=guideShadow.visible=walking;
    for(const dot of tracks)dot.visible=walking;
    if(!walking)return;
    let index=1, segment=0;
    function along(target,distance){
      while(index<path.length){
        const a=path[index-1], b=path[index];
        const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
        if(distance>segment+len || len<.001){index++;segment+=len;continue;}
        const k=(distance-segment)/len;
        target.position.x=a.x+dx*k;
        target.position.z=a.z+dz*k;
        return;
      }
      target.visible=false;
    }
    const hop=quiet?0:Math.max(0,Math.sin(time*5));
    along(guide,3+.32*hop);
    guideShadow.visible=guide.visible;
    guide.position.y=.38+.42*hop;
    guide.rotation.y=Math.atan2(path[0].x-guide.position.x,path[0].z-guide.position.z);
    guideShadow.position.x=guide.position.x;
    guideShadow.position.z=guide.position.z;
    for(let i=0;i<tracks.length;i++)along(tracks[i],3.8+i*.83);
  }

  let level,odd,ascending,sequence,count,preview,lit,elapsed,selected;
  function reset() {
    odd=Math.floor(Math.random()*3);
    ascending=shuffle([0,1,2]);
    sequence=shuffle([0,1,2]);
    // Sometimes repeat the first pulse, so the echo cannot be solved by elimination.
    if(Math.random()<.5)sequence[2]=sequence[0];
    const flip=Math.random()<.5;
    for(const s of stations){
      s.choices.forEach(({hare,x},i)=>{
        const h=s===sites[2]?[.65,1.04,1.53][ascending.indexOf(i)]:1.34;
        hare.scale.setScalar(h);
        hare.position.set(x,.9+h/2,.07);
        hare.rotation.y=s===sites[1] && ((i===odd)!==flip)?Math.PI-.12:.12;
      });
    }
    puzzle.reset();
    setLevel(0);
  }
  function setLevel(n) {
    level=n;
    count=0;
    selected=[];
    preview=null;
    elapsed=0;
    lit=-1;
    firstMark.visible=n===0;
    finishMark.visible=n===5;
    for(const s of stations) {
      for(const c of s.choices) {
        c.face.material=mat.get(paper);
        c.band.material=mat.get(s.color);
        c.lamp.material=mat.get(sites.indexOf(s)<n?gold:paper);
      }
    }
  }
  function update(dt,time,ready,focused) {
    puzzle.update(dt);
    if (level===5 && !quiet) lastHare.position.y=2.68+.048*Math.sin(time*3);
    if(level!==3 || !ready)return;
    if(preview===null && focused)preview=true;
    if(preview===true && focused) {
      elapsed+=dt;
      const beat=quiet?1.32:1.05;
      const t=(elapsed-.38)/beat;
      const i=Math.floor(t);
      lit=t>=0 && i<3 && t-i<.76 ? sequence[i] : -1;
      if(i>=3)preview=false;
    }
    sites[3].choices.forEach((c,i)=>{
      const on=preview===true && lit===i;
      c.face.material=mat.get(on?gold:paper);
      c.band.material=mat.get(on?gold:red);
      c.hare.position.y=1.57+(on && !quiet ? .18 : 0);
    });
  }
  function hint(){
    if(level===0)return "对准蓝色身体，点击或按空格。";
    if(level===1)return "看耳朵和鼻尖，选"+["左边","中间","右边"][odd]+"那只。";
    if(level===2)return "按个头排序："+ascending.map(i=>names[i]).join(" → ")+"。";
    if(level===3){
      preview=false;
      return "亮灯顺序："+sequence.map(i=>names[i]).join(" → ")+"。";
    }
    if(level===4)return puzzle.hint();
    return "跟着蓝兔到玻璃架下，抬头看金圈正上方。";
  }
  function task(){
    if(level===3 && preview===true)return "观察金色亮灯，记住先后顺序。";
    if(level===3 && preview===false)return "按刚才的顺序点击。已点亮 "+count+" / 3";
    if(level===2 && count)return "从小到大继续点。已点亮 "+count+" / 3";
    return sites[level].task;
  }
  function press(i) {
    if(level===0 || level===5)return {done:true};
    if(level===4)return puzzle.press(i);
    if(level===1)return i===odd?{done:true}:{message:"这只与同伴朝向相同。再看看鼻尖。"};
    if(level===3 && preview!==false)return {message:"等三次亮灯结束，再按顺序点击。"};
    const order=level===2?ascending:sequence;
    if(level===2 && selected.includes(i))return {message:"这只已经点亮了，找下一只。"};
    if(order[count]!==i){
      if(level===2)return {message:"还有更小的兔子。"};
      preview=true; count=0; elapsed=0; lit=-1;
      for(const c of sites[3].choices)c.lamp.material=mat.get(paper);
      return {message:"再看一次亮灯顺序。"};
    }
    const item=sites[level].choices[i];
    item.lamp.material=mat.get(ink);
    if(level===2)item.face.material=mat.get(gold);
    selected.push(i);
    count++;
    return {done:count===3,message:names[i]+"  ·  "+count+" / 3"};
  }
  return {sites,obstacles,reset,setLevel,trail,press,update,hint,task};
}
