// Tất cả phép tính dùng mm trong hệ trục của đề, y hướng lên.
const Geometry = (() => {
  const tr=typeof I18n==='undefined' ? vi=>vi : I18n.tr;
  const EPS = 1e-6;
  const cross = ([x,y],[u,v],[a,b]) => (u-x)*(b-y)-(v-y)*(a-x);
  const edges = v => v.map((p,i) => [p,v[(i+1)%v.length]]);
  const between = (a,b,c) => Math.min(a,b)<=c && c<=Math.max(a,b);
  function intersects([a,b],[c,d]) {
    const on = (a,b,p) => !cross(a,b,p) && between(a[0],b[0],p[0]) && between(a[1],b[1],p[1]);
    if (on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b)) return true;
    return cross(a,b,c)*cross(a,b,d)<0 && cross(c,d,a)*cross(c,d,b)<0;
  }
  function dist([x,y], [[a,b],[c,d]]) {
    const dx=c-a, dy=d-b;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)));
    return Math.hypot(x-a-t*dx,y-b-t*dy);
  }
  function inside([x,y], lines) {
    let odd=false;
    for (const [[a,b],[c,d]] of lines)
      if ((b>y)!==(d>y) && x<a+(c-a)*(y-b)/(d-b)) odd=!odd;
    return odd;
  }
  function bounds(v) {
    const xs=v.map(p=>p[0]), ys=v.map(p=>p[1]);
    const left=Math.min(...xs), right=Math.max(...xs), bottom=Math.min(...ys), top=Math.max(...ys);
    return {left,right,bottom,top,w:right-left,h:top-bottom};
  }
  function prepare(data) {
    const positive=n=>Number.isSafeInteger(n)&&n>0;
    if(!positive(data?.L)||!positive(data.W)) throw Error(tr('L và W phải là số nguyên dương.','L and W must be positive integers.'));
    if(!Array.isArray(data.pieces)||!data.pieces.length||data.pieces.length>30) throw Error(tr('Cần từ 1 đến 30 loại mảnh trong pieces.','The pieces array must contain 1 to 30 piece types.'));
    let count=0, area=0;
    const ids=new Set();
    const types=data.pieces.map((p,i)=>{
      if(typeof p?.id!=='string'||!p.id.trim()||ids.has(p.id)||!positive(p.quantity)) throw Error(tr('Kiểm tra mã và số lượng của loại mảnh thứ '+(i+1)+'.','Check the ID and quantity of piece type '+(i+1)+'.'));
      ids.add(p.id);
      count+=p.quantity;
      if(count>40) throw Error(tr('Một bộ có tối đa 40 mảnh.','A set can contain up to 40 pieces.'));
      const r=p.radius, v=p.vertices;
      if(positive(r)&&v===undefined) {
        area+=Math.PI*r*r*p.quantity;
        return {id:p.id,quantity:p.quantity,r,w:2*r,h:2*r,i};
      }
      const invalid=()=>{throw Error(tr('Hình không hợp lệ ở '+p.id+'. Kiểm tra bán kính hoặc thứ tự đỉnh ngược chiều kim đồng hồ.','Invalid shape for '+p.id+'. Check the radius or counterclockwise vertex order.'));};
      if (r!==undefined||!Array.isArray(v)||v.length<3||v.length>256||
        !v.every(q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite))) invalid();
      const lines=edges(v);
      let signed=0;
      for(const [j,[a,b]] of lines.entries()) {
        if(a[0]===b[0]&&a[1]===b[1]) invalid();
        signed+=cross(v[0],a,b)/2;
        for(let k=j+2;k<lines.length;k++) if((j||k!==lines.length-1)&&intersects(lines[j],lines[k])) invalid();
      }
      if(!(signed>0)) invalid();
      area+=signed*p.quantity;
      const {left,bottom,w,h}=bounds(v);
      return {id:p.id,quantity:p.quantity,w,h,i,v:v.map(([x,y])=>[x-left-w/2,y-bottom-h/2])};
    });
    return {L:data.L,W:data.W,types,count,area};
  }
  // x,y là tâm khung bao trước khi xoay. Thứ tự đỉnh được giữ nguyên.
  function shape({type:t,x,y,angle}) {
    if(t.r) return {center:[x,y],r:t.r,left:x-t.r,bottom:y-t.r,right:x+t.r,top:y+t.r};
    const c=angle%180===90?0:Math.cos(angle*Math.PI/180);
    const s=angle%180===0?0:Math.sin(angle*Math.PI/180);
    const vertices=t.v.map(([a,b])=>[x+a*c-b*s,y+a*s+b*c]);
    return {vertices,lines:edges(vertices),...bounds(vertices)};
  }
  function conflict(a,b) {
    const gap=1-EPS;
    if(a.right+gap<=b.left||b.right+gap<=a.left||a.top+gap<=b.bottom||b.top+gap<=a.bottom) return false;
    if(a.r&&b.r) return Math.hypot(a.center[0]-b.center[0],a.center[1]-b.center[1])<a.r+b.r+gap;
    if(b.r) return conflict(b,a);
    if(a.r) return inside(a.center,b.lines)||b.lines.some(e=>dist(a.center,e)<a.r+gap);
    if(inside(a.vertices[0],b.lines)||inside(b.vertices[0],a.lines)) return true;
    for(const e of a.lines) for(const f of b.lines)
      if(intersects(e,f)||dist(e[0],f)<gap||dist(f[0],e)<gap) return true;
    return false;
  }
  function validate(job,items) {
    const shapes=items.map(shape), errors=[], bad=new Set(), sets=new Map();
    function flag(index,other,message) {
      bad.add(index);
      if(other!==null) bad.add(other);
      errors.push({index,message});
    }
    const name=i=>tr('Bộ ','Set ')+items[i].set+' · '+items[i].type.id;
    for(const [i,p] of items.entries()) {
      if(!sets.has(p.set)) sets.set(p.set,Array(job.types.length).fill(0));
      sets.get(p.set)[p.type.i]++;
      const a=shapes[i];
      if(a.left < -EPS||a.bottom < -EPS||a.right>job.L+EPS||a.top>job.W+EPS) flag(i,null,name(i)+tr(' vượt mép vải',' extends beyond the fabric'));
    }
    for(const [id,counts] of sets) {
      if(job.types.some(t=>counts[t.i]!==t.quantity)) {
        flag(items.findIndex(p=>p.set===id),null,tr('Bộ ','Set ')+id+tr(' sai số lượng mảnh',' has incorrect piece counts'));
      }
    }
    const order=shapes.map((_,i)=>i).sort((i,j)=>shapes[i].left-shapes[j].left);
    for(let a=0;a<order.length;a++) {
      const i=order[a];
      for(let b=a+1;b<order.length;b++) {
        const j=order[b];
        if(shapes[j].left>=shapes[i].right+1-EPS) break;
        if(conflict(shapes[i],shapes[j])) flag(i,j,name(i)+tr(' và ',' and ')+name(j)+tr(' cách nhau dưới 1 mm',' are less than 1 mm apart'));
      }
    }
    return {errors,bad};
  }
  // Only score the layout on submission. Editing needs just the violations.
  function check(job,items) {
    const {errors,bad}=validate(job,items);
    const sets=new Set(items.map(p=>p.set));
    for(const i of bad) sets.delete(items[i].set);
    const n=sets.size, used=n*job.area;
    return {errors,bad,n,ratio:used/(job.L*job.W),waste:job.L*job.W-used};
  }
  function output(items) {
    return {placements:items.map(p=>{
      const g=shape(p);
      return {set_id:p.set,piece_id:p.type.id,...(g.r?{center:g.center}:{vertices:g.vertices})};
    })};
  }
  // Khớp phép xoay và tịnh tiến theo thứ tự đỉnh, không cho phép lật.
  function readOutput(job,result) {
    if(!Array.isArray(result?.placements)||result.placements.length>3000)
      throw Error(tr('Cần mảng placements có tối đa 3.000 mảnh.','Expected a placements array with at most 3,000 pieces.'));
    const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
    const mean=v=>v.reduce(([x,y],[a,b])=>[x+a/v.length,y+b/v.length],[0,0]);
    return result.placements.map((p,i)=>{
      const type=job.types.find(t=>t.id===p?.piece_id);
      const error=msg=>{throw Error(tr('Mảnh thứ ','Piece ')+(i+1)+' '+msg)};
      if(!type||!Number.isSafeInteger(p.set_id)) error(tr('sai piece_id hoặc set_id. Hãy chọn đúng bộ rập trước khi nạp.','has an invalid piece_id or set_id. Select the matching pattern set first.'));
      const base={type,set:p.set_id};
      if(type.r) {
        if(!valid(p.center)||p.vertices!==undefined) error(tr('cần tọa độ tâm hợp lệ.','requires valid center coordinates.'));
        return {...base,x:p.center[0],y:p.center[1],angle:0};
      }
      const q=p.vertices;
      if(p.center!==undefined||!Array.isArray(q)||q.length!==type.v.length||!q.every(valid)) error(tr('sai danh sách đỉnh.','has an invalid vertex list.'));
      const [u,v]=mean(type.v), [a,b]=mean(q);
      let dot=0,det=0;
      for(const [j,[x,y]] of type.v.entries()) {
        const dx=q[j][0]-a,dy=q[j][1]-b;
        dot+=(x-u)*dx+(y-v)*dy;
        det+=(x-u)*dy-(y-v)*dx;
      }
      const rad=Math.atan2(det,dot), c=Math.cos(rad), s=Math.sin(rad);
      const item={...base,x:a-u*c+v*s,y:b-u*s-v*c,angle:(rad*180/Math.PI+360)%360};
      if(!shape(item).vertices.every(([x,y],j)=>Math.hypot(x-q[j][0],y-q[j][1])<=EPS))
        error(tr('bị biến dạng, lật hoặc sai thứ tự đỉnh.','is distorted, mirrored or has vertices in the wrong order.'));
      return item;
    });
  }
  return {prepare,shape,validate,check,output,readOutput};
})();
if(typeof module!=='undefined') module.exports=Geometry;
