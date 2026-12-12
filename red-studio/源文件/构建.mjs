import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdir } from 'node:fs/promises';

const here=dirname(fileURLToPath(import.meta.url));
const output=resolve(here,'../游戏资源');
const vendor=resolve(here,'../vendor');
await mkdir(output,{recursive:true});
const result=await Bun.build({
  entrypoints:[resolve(here,'画室.js')],outdir:output,target:'browser',format:'iife',minify:true,
  plugins:[{name:'local-three',setup(build){
    build.onResolve({filter:/^three$/},()=>({path:resolve(vendor,'three.module.min.js')}));
  }}],
});
if(!result.success){console.error(result.logs);process.exit(1);}
