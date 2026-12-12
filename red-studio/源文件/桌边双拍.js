// A second tap on the existing desktop calls the rabbit to the sketchbook.
export function deskDuet(table,roaming,stage,score,hint,reduced,available){
  table.userData.action='knock';
  let firstAt=null,hitAt=-Infinity,awaitingRabbit=false,answerAt=null;
  function clear(){
    roaming.leaveBook();
    firstAt=null;hitAt=-Infinity;awaitingRabbit=false;answerAt=null;
    delete stage.dataset.beats;
  }
  function tap(){
    if(!available()||awaitingRabbit||answerAt!==null)return;
    const now=performance.now();
    if(now-hitAt<90)return;
    const second=firstAt!==null&&(reduced.matches||now-firstAt<=1900);
    hitAt=now;score.note(second?66:57,.16,0,'wood');
    if(second){
      firstAt=null;awaitingRabbit=true;stage.dataset.beats='2';roaming.visitBook();
      hint('蓝兔正往速写本这边跳。');
    }else{
      firstAt=now;stage.dataset.beats='1';hint('再敲一下桌面。');
    }
  }
  function answer(){
    roaming.visitBook();awaitingRabbit=false;answerAt=performance.now();stage.dataset.beats='2';
    hint('兔子落在速写本上，左耳跟着你连抖两下。');
  }
  function step(){
    if(!available())return null;
    const now=performance.now();
    if(firstAt!==null&&!reduced.matches&&now-firstAt>1900){firstAt=null;delete stage.dataset.beats;}
    if(awaitingRabbit&&roaming.listening())answer();
    if(answerAt===null)return null;
    const elapsed=now-answerAt;
    if(elapsed>1250){answerAt=null;delete stage.dataset.beats;return null;}
    const pulse=(elapsed<570?elapsed-120:elapsed-640)/285;
    return pulse>0&&pulse<1?Math.sin(pulse*Math.PI):0;
  }
  return {tap,answer,clear,step};
}
