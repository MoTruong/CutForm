// ZIP32, UTF-8 names, one JSON document per entry. Keep compressed data as
// blobs so the browser can release the uncompressed layout after each job.
const Batch = (() => {
  const geometry=typeof module==='undefined'?Geometry:require('./geometry');
  const solver=typeof module==='undefined'?Solver:require('./solver');
  const localize=typeof I18n==='undefined'?vi=>vi:I18n.tr;
  const encoder=new TextEncoder();
  const crcTable=Uint32Array.from({length:256},(_,n)=>{
    for(let k=0;k<8;k++) n=(n>>>1)^((n&1)?0xedb88320:0);
    return n;
  });
  function crc32(bytes) {
    let n=0xffffffff;
    for(const byte of bytes) n=(n>>>8)^crcTable[(n^byte)&255];
    return (n^0xffffffff)>>>0;
  }
  async function compress(bytes) {
    const raw=new Blob([bytes]);
    if(typeof CompressionStream!=='undefined'){
      try {
        const stream=raw.stream().pipeThrough(new CompressionStream('deflate-raw'));
        const blob=await new Response(stream).blob();
        if(blob.size<raw.size) return {blob,method:8};
      } catch { /* Older browsers can still write uncompressed ZIP entries. */ }
    }
    return {blob:raw,method:0};
  }
  function archive() {
    const files=[],directory=[],names=new Set();
    let offset=0,directorySize=0;
    async function add(filename,output) {
      const stem=filename.replace(/\.json$/i,'').replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').replace(/^\.+/,'')||'input';
      let name=stem+'.placements.json';
      for(let i=2;names.has(name.normalize().toLowerCase());i++) name=stem+'-'+i+'.placements.json';
      const path=encoder.encode(name), bytes=encoder.encode(JSON.stringify(output));
      const {blob,method}=await compress(bytes);
      const size=offset+30+path.length+blob.size;
      if(directory.length>=65535||path.length>65535||size+directorySize+46+path.length+22>0xffffffff)
        throw Error(localize('Vượt giới hạn ZIP. Hãy chia nhỏ nhóm tệp.','ZIP limit reached. Select fewer files.'));
      // The local header and central directory share the same 26-byte fields.
      const header=new DataView(new ArrayBuffer(30+path.length));
      header.setUint32(0,0x04034b50,true);
      header.setUint16(4,20,true);
      header.setUint16(6,0x800,true);
      header.setUint16(8,method,true);
      header.setUint16(12,0x21,true); // 1980-01-01, deterministic ZIP date
      header.setUint32(14,crc32(bytes),true);
      header.setUint32(18,blob.size,true);
      header.setUint32(22,bytes.length,true);
      header.setUint16(26,path.length,true);
      new Uint8Array(header.buffer,30).set(path);
      const entry=new DataView(new ArrayBuffer(46+path.length));
      entry.setUint32(0,0x02014b50,true);
      entry.setUint16(4,20,true);
      new Uint8Array(entry.buffer,6,26).set(new Uint8Array(header.buffer,4,26));
      entry.setUint32(42,offset,true);
      new Uint8Array(entry.buffer,46).set(path);
      files.push(header,blob);
      directory.push(entry);
      names.add(name.normalize().toLowerCase());
      offset=size;
      directorySize+=entry.byteLength;
      return name;
    }
    function finish() {
      if(!directory.length) return null;
      const end=new DataView(new ArrayBuffer(22));
      end.setUint32(0,0x06054b50,true);
      end.setUint16(8,directory.length,true);
      end.setUint16(10,directory.length,true);
      end.setUint32(12,directorySize,true);
      end.setUint32(16,offset,true);
      return new Blob([...files,...directory,end],{type:'application/zip'});
    }
    return {add,finish};
  }
  function parse(text) {
    const input=JSON.parse(text.replace(/^\uFEFF/,''));
    if(!input?.pieces&&input?.placements)
      throw Error(localize('Đây là tệp kết quả. Cần tệp đề có pieces.','Expected a problem with pieces, not a placements file.'));
    return geometry.prepare({L:6000,W:1500,...input});
  }
  function finish(job,{items,limited,ms}) {
    const {errors}=geometry.validate(job,items);
    if(errors.length) throw Error(errors[0].message);
    return {job,output:geometry.output(items),limited,elapsedMs:ms};
  }
  // Chạy một mạch (Node). opts.timeLimit: giây cho mỗi đề, mặc định Solver.DEFAULTS.timeLimit.
  function solveText(text,opts={}) {
    const job=parse(text);
    return finish(job,solver.solve(job,opts));
  }
  // Không chặn giao diện; signal hủy thì dừng bộ giải và báo AbortError.
  async function solveTextAsync(text,{signal,...opts}={}) {
    const job=parse(text);
    const task=solver.start(job,opts);
    const abort=()=>task.stop();
    signal?.addEventListener('abort',abort,{once:true});
    try {
      const result=await task.promise;
      signal?.throwIfAborted();
      return finish(job,result);
    } finally {
      signal?.removeEventListener('abort',abort);
    }
  }
  async function run(files,{signal,onProgress=()=>{},timeLimit,onImprove}={}) {
    const zip=archive(), errors=[], warnings=[], results=[];
    for(const [i,file] of files.entries()){
      signal?.throwIfAborted();
      onProgress(i,file.name);
      try {
        const text=await file.text();
        signal?.throwIfAborted();
        const {output,limited}=await solveTextAsync(text,{signal,timeLimit,onImprove});
        const name=await zip.add(file.name,output);
        results.push([file.name,name]);
        if(limited) warnings.push([name,localize('Đã đạt giới hạn 3.000 mảnh.','Reached the 3,000-piece limit.')]);
        if(!output.placements.length) warnings.push([name,localize('Bố trí rỗng. Không xếp vừa một bộ.','Empty layout. No complete set was placed.')]);
      } catch(error) {
        signal?.throwIfAborted();
        errors.push([file.name,error instanceof SyntaxError?localize('JSON sai cú pháp.','Invalid JSON syntax.'):error.message]);
      }
    }
    signal?.throwIfAborted();
    return {blob:zip.finish(),count:results.length,results,errors,warnings};
  }
  return {run,solveText,solveTextAsync};
})();
if(typeof module!=='undefined') module.exports=Batch;
