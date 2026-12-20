// Điểm thay thuật toán: solve(job) trả về các mảnh {type, set, x, y, angle}.
// Chia ô trống theo hai hướng, chỉ ghi nhận khi đã xếp đủ cả bộ.
const Solver = (() => {
  const gap=1.001;
  function pack(job,splitVertical,sortByArea,limit) {
    const order=job.types.flatMap(t=>Array(t.quantity).fill(t));
    const size=t=>sortByArea?t.w*t.h:Math.max(t.w,t.h);
    order.sort((a,b)=>size(b)-size(a));
    const free=[{x:0,y:0,w:job.L+gap,h:job.W+gap}], items=[];
    const minSide=Math.min(...order.map(t=>Math.min(t.w,t.h)))+gap;
    function add(x,y,w,h) {
      if(w>=minSide && h>=minSide) free.push({x,y,w,h});
    }
    for(let set=1; set<=limit;set++) {
      const next=[];
      for(const type of order) {
        let best,score=Infinity;
        for(let i=0;i<free.length;i++) {
          const cell=free[i];
          for(let turn=0;turn<=1;turn++) {
            const w=(turn?type.h:type.w)+gap,h=(turn?type.w:type.h)+gap;
            const dx=cell.w-w,dy=cell.h-h;
            if(dx<0||dy<0) continue;
            const cost=Math.min(dx,dy)+0.01*Math.max(dx,dy);
            if(cost<score) {
              best={i,turn,w,h,dx,dy};
              score=cost;
            }
          }
        }
        if(!best) return items;
        const {i,turn,w,h,dx,dy}=best;
        const [cell]=free.splice(i,1);
        const {x,y}=cell;
        next.push({type,set,x:x+(w-gap)/2,y:y+(h-gap)/2,angle:turn*90});
        const vertical=splitVertical??(dx>dy);
        add(x+w,y,dx,vertical?cell.h:h);
        add(x,y+h,vertical?w:cell.w,dy);
      }
      items.push(...next);
    }
    return items;
  }
  function solve(job) {
    const limit=Math.floor(3000/job.count);
    let items=[];
    for(const vertical of [null,true,false]) for(const area of [true,false]) {
      const attempt=pack(job,vertical,area,limit);
      if(attempt.length>items.length) items=attempt;
      if(items.length===limit*job.count) break;
    }
    return {items,limited:items.length===limit*job.count};
  }
  return {solve};
})();
if(typeof module!=='undefined') module.exports=Solver;
