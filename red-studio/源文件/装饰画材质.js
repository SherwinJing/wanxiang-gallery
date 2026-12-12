import * as T from '../vendor/three.module.min.js';
import details from './局部画材.json';

const loaded = [];
export function paintsReady(){return Promise.all(loaded);}

export function painted(kind){
  const source=details[kind]??window.ROOM_PAINT[kind];
  if(!source)throw Error('缺少画材 '+kind);
  let resolve,reject;
  loaded.push(new Promise((ok,fail)=>{resolve=ok;reject=fail;}));
  const tex=new T.TextureLoader().load(source,resolve,undefined,reject);
  tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping;tex.anisotropy=8;
  return tex;
}
