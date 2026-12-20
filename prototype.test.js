const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('./geometry');
const {solve} = require('./solver');
// Bộ giải mặc định chạy tới 116 s mỗi đề; kiểm thử dùng hạn ngắn.
require('./solver').DEFAULTS.timeLimit=Number(process.env.CUTFORM_TEST_TIME||1.5);
const samples = require('./tests/fixtures');

for(const [name,sample] of Object.entries(samples)) {
  test(name+' · xếp, xuất và đọc lại JSON',()=>{
    const job=G.prepare(sample);
    const {items}=solve(job);
    const report=G.check(job,items);
    assert.deepEqual(report.errors,[]);
    assert.ok(report.n>0);
    assert.equal(report.n*job.count,items.length);
    const output=JSON.parse(JSON.stringify(G.output(items)));
    const again=G.readOutput(job,output);
    assert.deepEqual(G.check(job,again),report);
  });
}

const rectangle={id:'R',quantity:1,vertices:[[10,20],[30,20],[30,30],[10,30]]};
const circle={id:'C',quantity:1,radius:5};
const job=G.prepare({L:100,W:80,pieces:[rectangle,circle]});
const r={set:1,type:job.types[0],angle:0,x:10,y:5};
const c={set:1,type:job.types[1],angle:0,x:26,y:5};
test('Chỉnh sửa chỉ báo vi phạm, khi nộp mới tính các bộ hợp lệ và WA',()=>{
  const items=[r,c,{...r,set:2,y:45},{...c,set:2,y:45,x:24}];
  const preview=G.validate(job,items);
  assert.deepEqual(Object.keys(preview).sort(),['bad','errors']);
  assert.deepEqual(preview.bad,new Set([2,3]));
  const result=G.check(job,items);
  assert.deepEqual(result.errors,preview.errors);
  assert.equal(result.n,1);
  assert.equal(result.ratio,job.area/8000);
  assert.equal(result.waste,8000-job.area);
});
test('Chạm mép vải, khe đúng 1 mm, thiếu mảnh và vượt biên',()=>{
  const check=(a,b)=>G.check(job,[a,b]).n;
  assert.equal(check(r,c),1);
  assert.equal(check(r,{...c,x:25.999}),0);
  assert.equal(check(r,{...c,x:95.01}),0);
  assert.equal(check({...r,y:4.99},c),0);
  assert.equal(G.check(job,[c]).n,0);
  assert.equal(G.check(job,[]).waste,8000);
  assert.deepEqual(G.check(job,[]).errors,[]);
});
test('Không lật hoặc thay đổi hình khi xoay và nhập',()=>{
  const result=G.output([{...r,x:40,y:40,angle:37.5},c]);
  assert.equal(G.check(job,G.readOutput(job,result)).n,1);
  const v=result.placements[0].vertices;
  v.forEach(p=>p[0]=80-p[0]);
  assert.throws(()=>G.readOutput(job,result));
  v.pop();
  assert.throws(()=>G.readOutput(job,result));
});
test('Đa giác lõm, bao chứa và giao cạnh',()=>{
  const L={id:'L',quantity:1,vertices:[[0,0],[40,0],[40,15],[15,15],[15,40],[0,40]]};
  const data=G.prepare({L:100,W:80,pieces:[L,rectangle]});
  const check=(x,y)=>G.check(data,[{...r,type:data.types[0],x:20,y:20},{...r,type:data.types[1],x,y}]).n;
  assert.equal(check(26,21),1);
  assert.equal(check(26,20.9),0);
  assert.equal(check(23,7.5),0);
  assert.equal(check(42,17),0);
});
test('Hai hình tròn cùng bộ và bộ quá lớn',()=>{
  const spec={L:21,W:10,pieces:[{...circle,quantity:2}]};
  const data=G.prepare(spec);
  const first={...c,type:data.types[0],x:5};
  assert.equal(G.check(data,[first,{...first,x:16}]).n,1);
  assert.equal(G.check(data,[first,{...first,x:15.9}]).n,0);
  assert.equal(solve(G.prepare({...spec,L:8})).items.length,0);
});
test('Giữ nguyên quantity và vị trí đỉnh như ví dụ trong đề',()=>{
  const example=G.prepare(samples['Ví dụ R1 và C1']);
  const p=G.output([{set:1,type:example.types[0],angle:90,x:140,y:30}]).placements[0];
  assert.equal(p.piece_id,'R1');
  assert.deepEqual(p.vertices,[[180,0],[180,60],[100,60],[100,0]]);
});
