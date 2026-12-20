const test=require('node:test');
const assert=require('node:assert/strict');
const {inflateRawSync,crc32}=require('node:zlib');
const {run}=require('./batch');
const G=require('./geometry');
// Bộ giải mặc định chạy tới 116 s mỗi đề; kiểm thử dùng hạn ngắn.
require('./solver').DEFAULTS.timeLimit=Number(process.env.CUTFORM_TEST_TIME||1.5);
const samples=require('./tests/fixtures');
const file=(name,data)=>new File([JSON.stringify(data)],name);

async function unpack(blob){
  const buf=Buffer.from(await blob.arrayBuffer());
  const end=buf.length-22;
  assert.equal(buf.readUInt32LE(end),0x06054b50);
  const files=new Map();
  let cursor=buf.readUInt32LE(end+16);
  for(let i=0;i<buf.readUInt16LE(end+10);i++){
    assert.equal(buf.readUInt32LE(cursor),0x02014b50);
    const size=buf.readUInt32LE(cursor+20);
    const length=buf.readUInt16LE(cursor+28);
    const name=buf.toString('utf8',cursor+46,cursor+46+length);
    const offset=buf.readUInt32LE(cursor+42);
    assert.equal(buf.readUInt32LE(offset),0x04034b50);
    const start=offset+30+length;
    const packed=buf.subarray(start,start+size);
    const raw=buf.readUInt16LE(cursor+10)===8?inflateRawSync(packed):packed;
    assert.equal(crc32(raw),buf.readUInt32LE(cursor+16));
    files.set(name,JSON.parse(raw));
    cursor+=46+length;
  }
  assert.equal(cursor,end);
  return files;
}

test('Xuất nhiều đề, bỏ qua lỗi, giữ mã mảnh và tên tiếng Việt',async()=>{
  const a=samples['set_000000.json'],b=samples['Ví dụ R1 và C1'];
  const result=await run([file('đề.json',a),new File(['{'],'bad.json'),file('đề.json',b),file('out.json',{placements:[]})]);
  assert.equal(result.count,2);
  assert.deepEqual(result.errors.map(e=>e[0]),['bad.json','out.json']);
  const entries=await unpack(result.blob);
  assert.deepEqual([...entries.keys()],['đề.placements.json','đề-2.placements.json']);
  for(const [i,data] of [a,b].entries()){
    const job=G.prepare(data), output=[...entries.values()][i];
    assert.deepEqual(Object.keys(output),['placements']);
    const report=G.check(job,G.readOutput(job,output));
    assert.ok(report.n>0);
    assert.deepEqual(report.errors,[]);
  }
});

test('Không có tệp hợp lệ thì không tải ZIP rỗng',async()=>{
  const result=await run([file('bad.json',{pieces:[]})]);
  assert.equal(result.blob,null);
  assert.equal(result.errors.length,1);
});

test('Đề quá lớn cho khổ vải vẫn có JSON hợp lệ',async()=>{
  const result=await run([file('huge.json',{L:1,W:1,pieces:[{id:'C',radius:5,quantity:1}]})]);
  assert.equal(result.warnings.length,1);
  assert.deepEqual((await unpack(result.blob)).get('huge.placements.json'),{placements:[]});
});

test('Hủy tác vụ sẽ không xuất kết quả dở dang',async()=>{
  const controller=new AbortController();
  const problem=file('input.json',samples['Áo thun có túi']);
  const onProgress=i=>{if(i===1) controller.abort()};
  await assert.rejects(run([problem,problem],{signal:controller.signal,onProgress}),{name:'AbortError'});
});

const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const {spawnSync}=require('node:child_process');
const {runDirectory}=require('./run-batch');
async function fixture(t){
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'cutform-test-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const input=path.join(dir,'input'),output=path.join(dir,'output');
  await fs.mkdir(input);
  await fs.writeFile(path.join(input,'đề.json'),JSON.stringify(samples['Ví dụ R1 và C1']));
  return {input,output,dir};
}

test('Kiểm thử tự động dùng tên gốc, báo lỗi từng đề, chạy lại sau khi sửa',async t=>{
  const {input,output,dir}=await fixture(t);
  const run=()=>spawnSync(process.execPath,[path.join(__dirname,'run-batch.js'),'--time','1.5'],{cwd:dir,encoding:'utf8',env:{...process.env,NODE_TEST_CONTEXT:undefined}});
  await fs.writeFile(path.join(input,'bad.json'),'{');
  await fs.writeFile(path.join(input,'skip.txt'),'ignored');
  const first=run();
  assert.equal(first.stderr,"");
  assert.equal(first.status,1);
  const report=JSON.parse(first.stdout);
  assert.equal(report.passed,1);
  assert.equal(report.failed,1);
  assert.equal(report.errors[0].file,'bad.json');
  assert.deepEqual(await fs.readdir(output),['đề.json']);
  const data=JSON.parse(await fs.readFile(path.join(output,'đề.json'),'utf8'));
  const job=G.prepare(samples['Ví dụ R1 và C1']);
  const checked=G.check(job,G.readOutput(job,data));
  assert.deepEqual(checked.errors,[]);
  assert.equal(checked.n,report.results[0].sets);
  assert.equal(checked.waste,report.results[0].waMm2);
  await fs.writeFile(path.join(input,'bad.json'),JSON.stringify(samples['Áo thun có túi']));
  const second=run();
  assert.equal(second.status,0);
  assert.equal(JSON.parse(second.stdout).passed,2);
  assert.deepEqual(await fs.readdir(output),['bad.json','đề.json']);
});

test('Bảo vệ đầu vào và tệp không phải kết quả',async t=>{
  const {input,output}=await fixture(t);
  await assert.rejects(runDirectory(input,input),/hai thư mục/);
  await fs.mkdir(output);
  await assert.rejects(runDirectory(output,input),/không có tệp JSON/);
  const target=path.join(output,'đề.json');
  await fs.writeFile(target,'{}');
  assert.equal((await runDirectory(input,output)).failed,1);
  assert.equal(await fs.readFile(target,'utf8'),'{}');
});

test('Theo dõi thư mục trống, thêm, sửa và khôi phục đề bị lỗi',{timeout:8000},async t=>{
  const {watchDirectory}=require('./run-batch');
  const {input,output}=await fixture(t);
  const original=path.join(input,'đề.json');
  const problem=await fs.readFile(original,'utf8');
  await fs.unlink(original);
  let next;
  const watcher=await watchDirectory(input,output,report=>next(report));
  const change=async (file,text)=>{
    const report=new Promise(resolve=>{next=resolve});
    await fs.writeFile(file,text);
    return report;
  };
  try{
    const first=await change(original,problem);
    assert.equal(first.passed,1);
    const result=path.join(output,'đề.json');
    const before=await fs.readFile(result,'utf8');
    const invalid=path.join(input,'bad.json');
    const second=await change(invalid,'{');
    assert.equal(second.failed,1);
    assert.equal(second.total,1);
    assert.deepEqual(await fs.readdir(output),['đề.json']);
    const third=await change(original,JSON.stringify(samples['Áo thun có túi']));
    assert.equal(third.passed,1);
    assert.equal(third.total,1);
    assert.notEqual(await fs.readFile(result,'utf8'),before);
    assert.equal((await change(invalid,problem)).passed,1);
    assert.equal(await fs.readFile(path.join(output,'bad.json'),'utf8'),before);
  } finally {watcher.close()}
});
