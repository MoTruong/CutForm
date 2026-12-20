'use strict';

const fs=require('node:fs/promises');
const path=require('node:path');
const {watch}=require('node:fs');
const Batch=require('./batch');
const Geometry=require('./geometry');

async function writeResult(target,json){
  // Never replace an input or an unrelated document on a repeat run.
  try{
    const info=await fs.lstat(target);
    if(!info.isFile()||!Array.isArray(JSON.parse(await fs.readFile(target,'utf8'))?.placements))
      throw Error('Tệp đích đã tồn tại và không phải kết quả xếp vải.');
  } catch(error){
    if(error.code!=='ENOENT') throw error;
  }
  const temp=path.join(path.dirname(target),'.cutform-'+process.pid+'.tmp');
  await fs.writeFile(temp,json,{flag:'wx'});
  try { await fs.rename(temp,target) }
  catch(error){ await fs.unlink(temp); throw error }
}

async function setup(input,output){
  await fs.mkdir(output,{recursive:true});
  if(await fs.realpath(input)===await fs.realpath(output))
    throw Error('Hãy dùng hai thư mục khác nhau cho đầu vào và đầu ra.');
}
async function listFiles(input){
  const entries=await fs.readdir(input,{withFileTypes:true});
  return entries.filter(e=>e.isFile()&&/\.json$/i.test(e.name)).map(e=>e.name).sort();
}
async function runDirectory(input,output){
  const names=await listFiles(input);
  if(!names.length) throw Error('Thư mục đầu vào không có tệp JSON.');
  await setup(input,output);
  return processFiles(input,output,names);
}
async function processFiles(input,output,names){
  const results=[],errors=[];
  for(const file of names){
    try{
      const text=await fs.readFile(path.join(input,file),'utf8');
      const {job,output:layout,limited,elapsedMs}=Batch.solveText(text);
      const json=JSON.stringify(layout);
      // Validate the serialized placements that a checker will read.
      const items=Geometry.readOutput(job,JSON.parse(json));
      const {errors:violations,n,waste}=Geometry.check(job,items);
      if(violations.length) throw Error(violations[0].message);
      await writeResult(path.join(output,file),json);
      results.push({file,sets:n,waMm2:waste,solveMs:elapsedMs,limited});
    } catch(error){
      errors.push({file,error:error.message});
    }
  }
  return {total:names.length,passed:results.length,failed:errors.length,results,errors};
}

// Coalesce editor saves and file copies. A change during a run queues a new
// scan instead of starting a second writer for the same output.
async function watchDirectory(input,output,onReport){
  await fs.mkdir(input,{recursive:true});
  await setup(input,output);
  const seen=new Map();
  let timer,busy=false,pending=false,closed=false;
  function schedule(){
    if(closed) return;
    clearTimeout(timer);
    timer=setTimeout(scan,250);
  }
  async function scan(){
    if(busy){pending=true;return}
    busy=true;
    try {
      const names=await listFiles(input);
      const current=new Set(names);
      for(const name of seen.keys()) if(!current.has(name)) seen.delete(name);
      const changed=[];
      for(const name of names){
        const file=await fs.lstat(path.join(input,name),{bigint:true}).catch(error=>{
          if(error.code!=='ENOENT') throw error;
        });
        if(!file?.isFile()) continue;
        const version=[file.ino,file.size,file.mtimeNs,file.ctimeNs].join('-');
        if(seen.get(name)!==version){
          seen.set(name,version);
          changed.push(name);
        }
      }
      if(changed.length&&!closed) onReport(await processFiles(input,output,changed));
    } catch(error){
      onReport({error:error.message});
    } finally {
      busy=false;
      if(pending){pending=false;schedule()}
    }
  }
  const watcher=watch(input,schedule);
  watcher.on('error',error=>{console.error(error.message);process.exitCode=2});
  schedule();
  return {close(){closed=true;clearTimeout(timer);watcher.close()}};
}

async function main(args){
  const watching=args.includes('--watch');
  // --time <giây>: hạn xếp mỗi đề (mặc định 110 s, chừa ~10 s cho bước kiểm tra và ghi tệp trong giới hạn 120 s)
  const t=args.indexOf('--time');
  if(t>=0){
    const seconds=Number(args[t+1]);
    if(!(seconds>0)) throw Error('--time cần số giây dương, ví dụ --time 60');
    require('./solver').DEFAULTS.timeLimit=seconds;
    args=args.filter((_,i)=>i!==t&&i!==t+1);
  }
  const [input='input',output='output']=args.filter(arg=>arg!=='--watch');
  if(watching){
    await watchDirectory(input,output,report=>console.log(JSON.stringify(report)));
    console.error('Đang theo dõi '+path.resolve(input)+' → '+path.resolve(output)+' · Ctrl+C để dừng');
  } else {
    const report=await runDirectory(input,output);
    console.log(JSON.stringify(report,null,2));
    if(report.failed) process.exitCode=1;
  }
}
if(require.main===module) main(process.argv.slice(2)).catch(error=>{
  console.error(error.message);
  process.exitCode=2;
});
module.exports={runDirectory,watchDirectory};
