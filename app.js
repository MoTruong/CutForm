'use strict';
const $ = id => document.getElementById(id);
const paths = {
  tour:'M5 12V7a3 3 0 1 1 6 0v3M8 13V7a1.6 1.6 0 0 1 3.2 0v5l7 2a3 3 0 0 1 2 3l-1 5H9L3 15a2 2 0 0 1 3-2l2 2M2 4 1 3m14 1 1-1M8 1v1',
  send:'M21 3 3 10l7 4 4 7 7-18ZM10 14 21 3',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3h.01',
  upload:'M12 16V3m-5 5 5-5 5 5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4',
  download:'M12 3v13m-5-5 5 5 5-5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4',
  file:'M5 2h9l5 5v15H5ZM14 2v6h5M9 12h6m-6 4h4',
  down:'m6 9 6 6 6-6', gap:'M3 4v16M21 4v16M6 12h12m-9-3-3 3 3 3m6-6 3 3-3 3',
  lock:'M5 10h14v11H5ZM8 10V7a4 4 0 1 1 8 0v3M12 15v2',
  layers:'m2 7 10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',
  pie:'M10 3a9.5 9.5 0 1 0 11 11H10ZM14 2v8h8a9 9 0 0 0-8-8Z',
  waste:'M3 3h18v18H3ZM3 10l7-7m-7 14L17 3M6 21 21 6M13 21l8-8',
  time:'M21 13a9 9 0 1 1-18 0 9 9 0 1 1 18 0M10 1h4m-2 4V2m7 5 2-2m-9 8 3-4',
  play:'M6 4q0-2 2-1l13 8q1.5 1 0 2L8 21q-2 1-2-1Z',
  batch:'M8 3h12v14H8ZM4 7v14h12M14 6v8m-3-3 3 3 3-3',
  pointer:'m4 3 16 10-7 1-4 7Z',pan:'M8 12V5a1.6 1.6 0 0 1 3.2 0v6-8a1.6 1.6 0 0 1 3.2 0v8-6a1.6 1.6 0 0 1 3.2 0v7-4a1.6 1.6 0 0 1 3.2 0v7a7 7 0 0 1-7 7h-1q-4 0-6-4l-4-6q0-3 3-2Z',
  undo:'M3 11h12a6 6 0 0 1 0 12H9M8 6l-5 5 5 5',redo:'M21 11H9a6 6 0 0 0 0 12h6M16 6l5 5-5 5',
  tag:'M3 3h9l10 10-9 9L3 12ZM8 8h.1',grid:'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z',
  rotate:'M20 8a9 9 0 1 0 1 8M21 3v6h-6', trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  plus:'M4 12h16m-8-8v16',minus:'M4 12h16',close:'m6 6 12 12M18 6 6 18',fit:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  code:'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
  ok:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7 12l3 3 7-7',
  alert:'M12 2 1 21h22ZM12 9v4m0 4h.01'
};
function icon(key) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="${['play','pointer'].includes(key)?'currentColor':'none'}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[key]}"/></svg>`;
}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const palette=[['#91baff','#315b9c'],['#ae9df4','#634da3'],['#79dac2','#19796c'],['#ff9691','#a14142'],['#ffc377','#ac641e'],['#a3cf81','#477f3c'],['#f5a7cb','#8e4c72']];
const {tr,label:translate}=I18n;
const piecesText=n=>n+tr(' mảnh',n===1?' piece':' pieces');
const fmt=(v,n=0)=>v.toLocaleString(tr('vi-VN','en-US'),{maximumFractionDigits:n});
const escapeText=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
let data, job, items=[], issues, duration, limited, selected=-1, filter=-1, moving=false;
let historyPast=[], historyNext=[], timer, drag, factor=1, dx=0, dy=0, scale=1, frame;
const canvas=$('canvas');
let submitted=false, edited=false, inputName;
function notify(message) {
  $('toast').textContent=message;
  $('toast').hidden=false;
  clearTimeout(timer);
  timer=setTimeout(()=>$('toast').hidden=true,3000);
}
function shapeMarkup(t,thumbnail=false) {
  const [fill,stroke]=palette[t.i%palette.length];
  const attr=`class="shape" vector-effect="non-scaling-stroke" fill="${fill}" stroke="${stroke}" stroke-width="${thumbnail?1:1.2}" stroke-linejoin="round"`;
  return t.r?`<circle ${attr} r="${t.r}"/>`:`<polygon ${attr} points="${t.v.join(' ')}"/>`;
}
function library() {
  const empty=!job;
  $('emptyState').hidden=$('piecesHint').hidden=!empty;
  canvas.toggleAttribute('hidden',empty);
  for(const el of document.querySelectorAll('.tools button,.zoom button,#zoomRange,#source,#save,#length,#width,#submit,#status,#result'))
    el.disabled=empty;
  $('inputLabel').textContent=empty?translate('Chọn tệp JSON'):inputName||translate('Bộ rập tùy chỉnh');
  $('inputFile').title=$('inputLabel').textContent;
  if(empty){
    $('status').textContent=translate('Chưa có dữ liệu');
    $('scale').textContent='100%';
    return;
  }
  $('length').value=job.L;
  $('width').value=job.W;
  $('total').textContent=piecesText(job.count)+tr(' / bộ',' / set');
  $('pieces').innerHTML=job.types.map(t=>{
    const pad=Math.max(t.w,t.h)*.05;
    return `<button title="${tr('Làm nổi bật','Highlight')} ${escapeText(t.id)}"  aria-pressed="false">
      <svg class="thumb" viewBox="${-t.w/2-pad} ${-t.h/2-pad} ${t.w+2*pad} ${t.h+2*pad}" aria-hidden="true"><g transform="scale(1,-1)">${shapeMarkup(t,true)}</g></svg>
      <span>${escapeText(t.id)}</span><small>× ${t.quantity}</small></button>`;
  }).join('');
  [...$('pieces').children].forEach((b,i)=>b.onclick=()=>{select(-1);highlight(filter===i?-1:i)});
}
function highlight(i) {
  filter=i;
  [...$('pieces').children].forEach((b,j)=>{
    b.classList.toggle('active',j===i);
    b.setAttribute('aria-pressed',j===i);
  });
  [...$('layout').children].forEach((node,j)=>node.classList.toggle('dim',i>=0&&items[j].type.i!==i));
}
function layoutTime() {
  if(duration==null) return '—';
  return duration>=1000?fmt(duration/1000,1)+'<small>s</small>':fmt(duration,1)+'<small>ms</small>';
}
function validateLayout() {
  showIssues(Geometry.validate(job,items));
}
function showIssues({errors:messages,bad}) {
  issues={errors:messages,bad};
  const errors=issues.errors.length;
  $('status').classList.toggle('issue',!!errors);
  const state=!submitted?tr('Chưa nộp','Draft'):tr('Đã nộp','Submitted');
  $('status').classList.toggle('draft',!errors && !submitted);
  $('status').innerHTML='<i>'+icon(errors?'alert':!submitted?'file':'ok')+'</i>'+(errors?errors+tr(' vi phạm',errors===1?' issue':' issues'):state);
  $('solve').disabled=!edited;
  $('save').disabled=!!errors;
  $('clear').disabled=!items.length;
  $('undo').disabled=!historyPast.length;
  $('redo').disabled=!historyNext.length;
  [...$('layout').children].forEach((node,i)=>node.classList.toggle('bad',issues.bad.has(i)));
}
const pressed=id=>$(id).getAttribute('aria-pressed')==='true';
function rulers(w,h) {
  const ticks=[], marks=[];
  function axis(length,pixels,vertical) {
    const raw=(vertical?42:70)*length/pixels;
    const base=10**Math.floor(Math.log10(raw));
    const step=[1,2,5,10].find(n=>n*base>=raw)*base;
    function tick(mm,major) {
      const pos=mm*pixels/length, size=major?8:4;
      marks.push(vertical?`M-4 ${h-pos}h-${size}`:`M${pos} -4v-${size}`);
      if(major) ticks.push(vertical?`<text x="-16" y="${h-pos+4}" text-anchor="end">${mm}</text>`:`<text x="${pos}" y="-19" text-anchor="middle">${mm}</text>`);
    }
    for(let i=0;i*step/5<length;i++) {
      const mm=i*step/5;
      if(i%5===0&&mm>0&&length-mm<step*.65) continue;
      tick(+mm.toFixed(3),i%5===0);
    }
    if(pixels>40) tick(length,true);
  }
  axis(job.L,w,false);axis(job.W,h,true);
  $('rulers').innerHTML=`<path d="${marks.join(' ')}" stroke="#97a5bb"/>`+ticks.join('')+
    `<text x="${w/2}" y="${h+27}" text-anchor="middle">${fmt(job.L)} × ${fmt(job.W)} mm</text>`;
}
function position(i) {
  const {x,y,angle}=items[i];
  $('layout').children[i].setAttribute('transform',`translate(${x} ${y}) rotate(${angle})`);
  if(i===selected) placeSpin();
}
function draw(viewOnly=false) {
  if(!job) return;
  const width=canvas.clientWidth,height=canvas.clientHeight;
  scale=Math.min(Math.max(1,width-(width<500?70:116))/job.L,Math.max(1,height-176)/job.W)*factor;
  const w=job.L*scale,h=job.W*scale;
  $('world').setAttribute('transform',`translate(${(width-w)/2+dx+14} ${(height-h)/2+dy})`);
  $('cloth').setAttribute('width',w);
  $('cloth').setAttribute('height',h);
  $('layout').setAttribute('transform',`translate(0 ${h}) scale(${scale} ${-scale})`);
  $('scale').textContent=Math.round(factor*100)+'%';
  // Equal distances on the slider double the zoom (50%, 100%, ... 1600%).
  const range=$('zoomRange');
  range.value=Math.round(100*Math.log2(factor*2));
  range.style.setProperty('--fill',range.value/5+'%');
  range.setAttribute('aria-valuetext',$('scale').textContent);
  $('minus').disabled=factor<=.5;
  $('plus').disabled=factor>=16;
  rulers(w,h);
  placeSpin();
  if(viewOnly) return;
  $('layout').innerHTML=items.map(({type:t,set},i)=>{
    const name=escapeText(t.id)+' · '+set;
    const font=Math.min(12/scale,t.h*.35,t.w/(name.length*.63));
    const label=pressed('labels')&&font*scale>=8?`<text transform="scale(1 -1)" text-anchor="middle" dominant-baseline="central" font-size="${font}">${name}</text>`:'';
    return `<g data-index="${i}" tabindex="${i===Math.max(0,selected)?0:-1}" role="button" aria-label="${tr('Bộ','Set')} ${set}, ${tr('mảnh','piece')} ${escapeText(t.id)}" class="${i===selected?'chosen':''} ${issues?.bad.has(i)?'bad':''} ${filter>=0&&filter!==t.i?'dim':''}"><title>${tr('Bộ','Set')} ${set} · ${escapeText(t.id)}</title>${shapeMarkup(t)}${label}</g>`;
  }).join('');
  items.forEach((_,i)=>position(i));
}
function fit(){factor=1; dx=dy=0;draw()}
function zoom(mult,x=0,y=0,viewOnly=false) {
  const next=Math.max(.5,Math.min(16,factor*mult));
  dx=x+(dx-x)*next/factor;
  dy=y+(dy-y)*next/factor;
  factor=next;
  draw(viewOnly);
}
function select(i) {
  const nodes=$('layout').children;
  if(nodes[Math.max(0,selected)]) nodes[Math.max(0,selected)].tabIndex=-1;
  nodes[selected]?.classList.remove('chosen');
  selected=i;
  if(nodes[Math.max(0,i)]) nodes[Math.max(0,i)].tabIndex=0;
  $('edit').hidden=i<0;
  placeSpin();
  if(i<0) return;
  if(filter!==-1) highlight(-1);
  nodes[i].classList.add('chosen');
  const p=items[i];
  $('selected').textContent=tr('Bộ ','Set ')+p.set+' · '+p.type.id;
  $('angle').value=+p.angle.toFixed(9);
  $('angle').disabled=$('rotate').disabled=!!p.type.r;
}
function snapshot(){return {items:items.map(p=>({...p})),duration,limited,edited}}
function remember(manual=true) {
  submitted=false;
  historyPast.push(snapshot());
  edited=manual;
  if(historyPast.length>40) historyPast.shift();
  historyNext=[];
  duration=null;
}
function refresh() {
  select(-1);filter=-1;
  draw();highlight(-1);validateLayout();
}
function restore(from,to) {
  if(!from.length||solving) return;
  submitted=false;
  to.push(snapshot());
  ({items,duration,limited,edited}=from.pop());
  refresh();
}
// Bộ giải chạy từng lát thời gian (Solver.start) để giao diện không treo. Mỗi khi tìm được n lớn hơn
// (đã qua Geometry.check) thì vẽ ngay; nút Dừng giữ lời giải tốt nhất hiện có.
let solving=null;
const timeLimit=()=>Math.min(600,Math.max(1,+$('timeLimit').value||110));
const busyControls='#solve,#submit,#save,#result,#clear,#undo,#redo,#length,#width,#open,#source,#inputFile,#batchImport,#pickInput,#timeLimit';
function busy(on) {
  document.body.classList.toggle('solving',on);
  $('solving').hidden=!on;
  for(const el of document.querySelectorAll(busyControls)) el.disabled=on;
  if(!on){library();validateLayout()}
}
function run() {
  solving?.stop();
  const limit=timeLimit(), start=performance.now();
  items=[];limited=false;edited=false;duration=null;
  select(-1);busy(true);draw();
  const status=n=>{
    const t=(performance.now()-start)/1000;
    $('solvingText').textContent=tr('Đang xếp','Solving')+' · n = '+n+' · '+fmt(t,0)+' / '+limit+' s';
    $('solvingBar').value=Math.min(1,t/limit);
  };
  let best=0;
  status(0);
  const tick=setInterval(()=>status(best),250);
  const task=Solver.start(job,{timeLimit:limit,onImprove(r){
    best=r.n;items=r.items;limited=r.limited;
    draw();status(best);
  }});
  solving=task;
  return task.promise.then(r=>{
    if(solving!==task) return;
    items=r.items;limited=r.limited;duration=performance.now()-start;
  }).catch(e=>notify(e.message)).finally(()=>{
    clearInterval(tick);
    if(solving!==task) return;
    solving=null;
    busy(false);refresh();
    if(limited) notify(tr('Đã dừng ở giới hạn hiển thị 3.000 mảnh.','Stopped at the display limit of 3,000 pieces.'));
    else if(!items.length) notify(tr('Khung vải trống. Hãy kiểm tra kích thước mảnh và khổ vải.','Empty layout. Check the piece and fabric dimensions.'));
    else notify(tr('Đã xếp xong ','Layout ready: ')+new Set(items.map(p=>p.set)).size+tr(' bộ. Bấm Nộp bài để xem kết quả.',' sets. Click Submit to see the results.'));
  });
}
$('stopSolve').onclick=()=>solving?.stop();
function load(input,name) {
  const next=Geometry.prepare(input);
  submitted=false;
  inputName=name;
  data=input;
  job=next;
  historyPast=[];historyNext=[];
  library();
  factor=1;dx=dy=0;
  return run();
}
function mode(hand) {
  moving=hand;
  placeSpin();
  $('pan').setAttribute('aria-pressed',hand);
  $('pointer').setAttribute('aria-pressed',!hand);
  canvas.classList.toggle('pan',hand);
}
function rotate(value) {
  if(selected<0||items[selected].type.r||!Number.isFinite(value)) return;
  remember();
  items[selected].angle=((value%360)+360)%360;
  select(selected);position(selected);validateLayout();
}
// Anchor the handle outside the piece in screen pixels, independent of zoom.
const spin=$('spin');
function placeSpin() {
  const item=items[selected];
  spin.hidden=!item || !!item.type.r || moving;
  if(spin.hidden || drag?.spin) return;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  const x=w/2+dx+14+(item.x-job.L/2)*scale;
  const y=h/2+dy+(job.W/2-item.y)*scale;
  const box=Geometry.shape(item);
  const bottom=y+(item.y-box.bottom)*scale, top=y-(box.top-item.y)*scale;
  const left=x-(item.x-box.left)*scale, right=x+(box.right-item.x)*scale;
  if(right<0||left>w||bottom<0||top>h){spin.hidden=true;return}
  const options=[[x,bottom+28],[x,top-28],[right+28,y],[left-28,y]];
  const controls=[$('edit'),document.querySelector('.tools'),document.querySelector('.zoom'),$('result')];
  const free=([a,b])=>a>=20&&a<=w-20&&b>=20&&b<=h-20&&controls.every(el=>{
    const l=el.offsetLeft-(el===controls[0]||el===controls[1]?el.offsetWidth/2:0);
    return a<l-20||a>l+el.offsetWidth+20||b<el.offsetTop-20||b>el.offsetTop+el.offsetHeight+20;
  });
  const [a,b]=options.find(free)??[Math.max(20,Math.min(w-20,x)),Math.max(80,Math.min(h-90,bottom+28))];
  spin.style.left=a+'px';
  spin.style.top=b+'px';
}
function bearing(event,item) {
  const [x,y]=point(event);
  return Math.atan2(y-item.y,x-item.x)*180/Math.PI;
}
spin.onpointerdown=e=>{
  if(drag||e.button!==0||selected<0) return;
  const item=items[selected];
  spin.setPointerCapture(e.pointerId);
  drag={spin:true,id:e.pointerId,index:selected,x:e.clientX,y:e.clientY,
    offset:item.angle-bearing(e,item)};
};
spin.onpointermove=e=>{
  if(!drag?.spin||e.pointerId!==drag.id) return;
  if(!drag.changed){
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<3) return;
    remember();drag.changed=true;
  }
  const item=items[drag.index], angle=bearing(e,item)+drag.offset;
  item.angle=+(((angle%360)+360)%360).toFixed(2)%360;
  $('angle').value=item.angle;
  const rect=canvas.getBoundingClientRect();
  spin.style.left=(e.clientX-rect.left)+'px';
  spin.style.top=(e.clientY-rect.top)+'px';
  position(drag.index);
  cancelAnimationFrame(frame);frame=requestAnimationFrame(validateLayout);
};
spin.onpointerup=e=>{
  if(drag?.spin&&e.pointerId===drag.id&&!drag.changed) rotate(items[selected].angle+90);
};
spin.onlostpointercapture=e=>{
  if(!drag?.spin||e.pointerId!==drag.id) return;
  drag=null;placeSpin();
};
spin.onclick=e=>{if(e.detail===0&&selected>=0) rotate(items[selected].angle+90)};
function removeSet() {
  if(selected<0) return;
  remember();
  const id=items[selected].set;
  items=items.filter(p=>p.set!==id);
  refresh();
}
function point(event) {
  const rect=$('cloth').getBoundingClientRect();
  return [(event.clientX-rect.left)/scale,(rect.bottom-event.clientY)/scale];
}
canvas.onpointerdown=e=>{
  if(drag||e.button>1) return;
  const target=e.target.closest('[data-index]');
  const index=target&&!moving&&!e.button?Number(target.dataset.index):-1;
  select(index);
  if(index<0&&filter>=0) highlight(-1);
  canvas.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,index,x:e.clientX,y:e.clientY,oldX:items[index]?.x??dx,oldY:items[index]?.y??dy};
};
canvas.onpointermove=e=>{
  const [x,y]=point(e);
  $('coords').textContent='X '+fmt(x,1)+'   Y '+fmt(y,1)+' mm';
  if(!drag||drag.id!==e.pointerId) return;
  const a=e.clientX-drag.x,b=e.clientY-drag.y;
  if(drag.index<0){
    dx=drag.oldX+a;dy=drag.oldY+b;
    const rect=canvas.getBoundingClientRect();
    $('world').setAttribute('transform',`translate(${(rect.width-job.L*scale)/2+dx+14} ${(rect.height-job.W*scale)/2+dy})`);
    return;
  }
  if(!drag.changed){
    if(Math.hypot(a,b)<2) return;
    remember();drag.changed=true;
  }
  const item=items[drag.index];
  item.x=drag.oldX+a/scale;item.y=drag.oldY-b/scale;
  position(drag.index);
  cancelAnimationFrame(frame);frame=requestAnimationFrame(validateLayout);
};
canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId) drag=null};
canvas.onpointerleave=()=>$('coords').textContent='';
canvas.onwheel=e=>{
  e.preventDefault();
  if(drag) return;
  const rect=canvas.getBoundingClientRect();
  zoom(e.deltaY>0?.83:1.2,e.clientX-rect.left-rect.width/2-14,e.clientY-rect.top-rect.height/2);
};
canvas.addEventListener('focusin',e=>{
  if(e.target.hasAttribute('data-index')) select(+e.target.dataset.index);
});
document.addEventListener('keydown',e=>{
  if(!job||solving||$('modal').open||!$('tour').hidden||drag) return;
  if(e.target===$('zoomRange')){
    if(e.key.toLowerCase()==='f') fit();
    return;
  }
  if(e.target.matches('input,select,textarea')) return;
  const key=e.key.toLowerCase();
  if(e.ctrlKey||e.metaKey) {
    if(!['z','y'].includes(key)) return;
    e.preventDefault();
    $(key==='y'||e.shiftKey?'redo':'undo').click();return;
  }
  if(key==='escape'){select(-1);highlight(-1)}
  if(key==='v'||key==='h') mode(key==='h');
  if(key==='f') fit();
  if(selected<0) return;
  if(key==='delete') removeSet();
  if(key==='r') rotate(items[selected].angle+90);
  if(key==='['||key===']') {
    const i=(selected+(key==='['?-1:1)+items.length)%items.length;
    select(i);$('layout').children[i].focus();
  }
  if(['arrowleft','arrowright','arrowup','arrowdown'].includes(key)){
    e.preventDefault();remember();
    const d=e.shiftKey?10:1;
    items[selected].x+=key==='arrowleft'?-d:key==='arrowright'?d:0;
    items[selected].y+=key==='arrowdown'?-d:key==='arrowup'?d:0;
    position(selected);validateLayout();
  }
});
$('pan').onclick=()=>mode(true);
$('pointer').onclick=()=>mode(false);
$('undo').onclick=()=>restore(historyPast,historyNext);
$('redo').onclick=()=>restore(historyNext,historyPast);
$('clear').onclick=()=>{remember();items=[];limited=false;refresh()};
$('solve').onclick=()=>{
  if(!job||!edited||solving) return;
  remember(false);run();fit();
};
$('rotate').onclick=()=>rotate(items[selected].angle+90);
$('angle').onchange=e=>rotate(+e.target.value);
$('remove').onclick=removeSet;
$('deselect').onclick=()=>select(-1);
$('zoomRange').oninput=e=>{
  const target=2**(e.target.valueAsNumber/100-1);
  // Only transform the SVG during a drag. Rebuild labels at the final scale.
  zoom(target/factor,0,0,true);
};
$('zoomRange').onchange=()=>draw();
$('minus').onclick=()=>zoom(.8);
$('plus').onclick=()=>zoom(1.25);
$('fit').onclick=fit;
for(const id of ['labels','grid']) $(id).onclick=()=>{
  $(id).setAttribute('aria-pressed',!pressed(id));
  canvas.parentElement.classList.toggle('dots',pressed('grid'));draw();
};
canvas.parentElement.classList.add('dots');
const modal=$('modal');
function show(title,html) {
  $('heading').textContent=title;
  $('body').innerHTML=html;
  if(!modal.open) modal.showModal();
}
$('close').onclick=()=>modal.close();
$('submit').onclick=()=>{
  if(!job||drag) return;
  $('toast').hidden=true;
  const result=Geometry.check(job,items);
  submitted=true;
  showIssues(result);
  const valid=!result.errors.length;
  const area=job.L*job.W;
  const stats=[
    ['layers',translate('Bộ hoàn chỉnh'),result.n],
    ['pie',translate('Sử dụng vải'),fmt(result.ratio*100,2)+'%'],
    ['waste',translate('Vải thừa (WA)'),fmt(result.waste,2)+'<small>mm²</small>'],
    ['time',translate('Thời gian xếp'),layoutTime()]
  ];
  const details=[
    [tr('Số lượng mảnh','Pieces on fabric'),items.length],
    [tr('Tỷ lệ vải thừa','Waste percentage'),fmt(result.waste/area*100,2)+'%'],
    [tr('Tổng diện tích vải','Total fabric area'),fmt(area)+' mm²']
  ];
  show(tr('Kết quả xếp vải','Layout results'),`
    <div class="summary">${stats.map(([key,title,value])=>`<div><span><i>${icon(key)}</i>${title}</span><strong>${value}</strong></div>`).join('')}</div>
    <dl class="details">${details.map(([title,value])=>`<div><dt>${title}</dt><dd>${value}</dd></div>`).join('')}</dl>
    <div class="verdict ${valid?'':'invalid'}">${tr('Trạng thái','Status')}
      <strong>${valid?tr('Hợp lệ','Valid'):tr('Không hợp lệ','Invalid')}</strong>
    </div>
    <p class="note">${tr('Kết quả kiểm tra trên máy. Bài chưa được gửi đến ban tổ chức.','Local check only. No data was sent to the organizers.')}</p>
    <div class="summaryActions">
      ${valid?'':`<button id="reviewErrors">${tr('Xem vi phạm','Review issues')} (${issues.errors.length})</button>`}
      <button class="primary" id="done">${translate('Đóng')}</button>
    </div>`);
  $('done').onclick=()=>modal.close();
  if(!valid) $('reviewErrors').onclick=()=>{modal.close();$('status').click()};
};
$('help').onclick=()=>show(tr('Hướng dẫn sử dụng','How to use CutForm'),tr(`
  <p><b>1. Chọn dữ liệu.</b> Chọn hoặc thả một tệp JSON để xem sơ đồ, hoặc dán dữ liệu trong Nhập JSON. Mỗi lần đổi dữ liệu hoặc khổ vải, ứng dụng sẽ xếp lại và đặt lại lịch sử.</p>
  <p><b>2. Điều chỉnh.</b> Chọn mảnh, kéo nút tròn để xoay tự do hoặc bấm nút để xoay 90°. Kéo nền để dịch, dùng thanh trượt hoặc con lăn để thu phóng. Sau khi chỉnh sửa, bấm Xếp lại để tạo lại bố trí từ đầu.</p>
  <p><b>3. Kiểm tra.</b> Bấm trạng thái dưới khung để xem lỗi. Mảnh có thể chạm mép vải và phải cách mảnh khác ít nhất 1 mm. Chỉ các bộ đủ mảnh và không có lỗi được tính khi nộp.</p>
  <p><b>4. Nộp bài.</b> Bấm Nộp bài để xem số bộ hoàn chỉnh, tỷ lệ sử dụng vải, vải thừa và thời gian xếp. Chỉnh sửa bố trí rồi nộp lại để cập nhật kết quả. Dùng Xuất JSON để tải tọa độ hợp lệ.</p>
  <p><b>Nhập và xuất hàng loạt.</b> Bấm Nhập hàng loạt hoặc thả nhiều đề JSON vào trang. CutForm tự xếp từng đề. ZIP tự tải khi xếp xong. Bấm Xuất hàng loạt để tải lại. Nhóm mới thay thế kết quả nhóm trước.</p>
  <p><b>Phím tắt</b> · Tab để chọn mảnh đầu, [ và ] chuyển mảnh, mũi tên dịch 1 mm, Shift dịch 10 mm, R xoay 90°, Delete xóa cả bộ, Ctrl+Z / Ctrl+Y hoàn tác và làm lại, F vừa khung.</p>
  <p>Thuật toán ngoại tuyến xếp theo hình thật bằng No-Fit Polygon, xoay 8 góc, ghép cặp mảnh cùng loại, rồi tìm kiếm cục bộ để thêm bộ cho tới hết thời gian xếp tối đa (mặc định 110 s). Bấm Dừng để giữ kết quả tốt nhất hiện có. Mỗi kết quả trung gian đều đã được kiểm tra. Tối đa 3.000 mảnh, chưa bảo đảm tối ưu. Tải lại trang sẽ mất thay đổi.</p>`,`
  <p><b>1. Choose an input.</b> Choose or drop a JSON file, or paste the input in Import JSON. Changing the input or fabric size runs the layout again and clears the undo history.</p>
  <p><b>2. Adjust the layout.</b> Select a piece and drag the round handle to rotate freely or click it to rotate 90°. Drag the background to pan. Use the slider or scroll wheel to zoom. After editing, click Re-layout to start over.</p>
  <p><b>3. Check the layout.</b> Click the status below the canvas to review issues. Pieces may touch the fabric edges and must stay at least 1 mm apart. Only complete, valid sets count when you submit.</p>
  <p><b>4. Submit.</b> Click Submit to see the complete set count, fabric usage, waste area and layout time. Submit again after edits to update the results. Export JSON downloads valid coordinates.</p>
  <p><b>Batch import and export.</b> Click Batch import or drop JSON files on the page. CutForm processes each problem. The ZIP downloads automatically by default. Click Batch export to download again. A new batch replaces previous results.</p>
  <p><b>Shortcuts</b> · Tab selects the first piece. [ and ] cycle through pieces. Arrow keys move by 1 mm, or 10 mm with Shift. R rotates 90°, Delete removes a set, Ctrl+Z / Ctrl+Y undo and redo, and F fits the fabric to the view.</p>
  <p>The offline algorithm places true shapes with no-fit polygons, 8 rotations and same-type pairing, then searches locally for extra sets until the max layout time (110 s by default). Click Stop to keep the best layout so far. Every intermediate result is checked. Up to 3,000 pieces, not guaranteed optimal. Reloading discards edits.</p>`));
$('status').onclick=()=>{
  validateLayout();
  if(!issues.errors.length) return show(tr('Kiểm tra cục bộ','Local check'),tr(
    '<p>Không phát hiện lỗi về số lượng, biên vải hoặc khe cắt 1 mm.</p><p>Kết quả chính thức do checker của ban tổ chức xác định.</p>',
    '<p>Piece counts, fabric boundaries and the 1 mm gap all pass the local check.</p><p>The organizers’ checker determines the official result.</p>'));
  show(tr('Vi phạm trên vải','Layout issues'),tr(
    '<p>Chọn lỗi để xem mảnh liên quan. Chỉ các bộ không có lỗi được tính vào thống kê.</p>',
    '<p>Select an issue to locate the piece. Only valid sets count toward the statistics.</p>'));
  for(const {index,message} of issues.errors.slice(0,100)){
    const button=document.createElement('button');
    button.textContent=message;
    button.onclick=()=>{modal.close();select(index);dx=(job.L/2-items[index].x)*scale;dy=(items[index].y-job.W/2)*scale;draw()};
    $('body').append(button);
  }
};
function applyInput(text,name,autoExport=false) {
  try {
    const obj=JSON.parse(text.replace(/^\uFEFF/,''));
    if(obj && 'placements' in Object(obj) && !obj.pieces) {
      if(!job) throw Error(tr('Hãy nhập đề có pieces trước khi nạp bố trí.','Import the problem with pieces before loading its layout.'));
      const next=Geometry.readOutput(job,obj);
      remember(false);
      items=next;
      limited=false;
      refresh();fit();
      modal.close();
      notify(tr('Đã nạp bố trí với ','Loaded layout with ')+piecesText(next.length)+'.');
      return;
    }
    const done=load({L:6000,W:1500,...obj},name), loaded=job;
    modal.close();
    if(autoExport) done.then(()=>{
      if(job===loaded&&!issues.errors.length&&items.length)
        download(Geometry.output(items),name.replace(/\.json$/i,'')+'.placements.json');
    });
  } catch(e) {
    $('error').textContent=e instanceof SyntaxError?tr('JSON sai cú pháp. Kiểm tra lại dấu ngoặc và dấu phẩy.','Invalid JSON. Check the brackets and commas.'):e.message;
  }
}
function importDialog(editing,droppedFile) {
  const autoExport=!editing&&$('autoZip').checked;
  show(editing?tr('JSON đầu vào','Input JSON'):translate('Nhập JSON'),`${tr(`
    <p>Chọn tệp hoặc dán JSON. Dùng <b>pieces</b> để xếp bộ rập mới, hoặc <b>placements</b> để nạp bố trí cho bộ rập đang mở.</p>
    <p>Nếu thiếu L hoặc W, ứng dụng dùng khổ mặc định 6.000 × 1.500 mm.</p>`,`
    <p>Choose a file or paste JSON. Use <b>pieces</b> for a new pattern set, or <b>placements</b> for a layout of the current set.</p>
    <p>If L or W is missing, the default fabric size is 6,000 × 1,500 mm.</p>`)}
    <input hidden id="file" type="file" multiple accept=".json,application/json">
    <button id="chooseFile">${tr('Chọn tệp JSON','Choose JSON files')}</button><p id="fileName"></p>
    <p class="note">${autoExport?tr('Chọn một đề để tự tải JSON kết quả. Chọn nhiều đề để tự tải ZIP.','Select one problem to download its result as JSON or several to download a ZIP.'):tr('Chọn nhiều đề để xếp cùng lúc.','Select multiple problems to process them together.')}</p>
    <textarea id="json" spellcheck="false" aria-label="${tr('Dữ liệu JSON','JSON data')}" placeholder="${tr('Dán JSON tại đây','Paste JSON here')}"></textarea>
    <p role="alert" id="error"></p><div class="row"><button class="dark" id="apply">${tr('Áp dụng JSON','Apply JSON')}</button><button id="inputSave">${tr('Tải đầu vào hiện tại','Download current input')}</button></div>`);
  $('inputSave').hidden=!job;
  $('inputSave').onclick=()=>download(data,'input.json');
  if(editing) $('json').value=JSON.stringify(data,null,2);
  $('chooseFile').onclick=()=>$('file').click();
  let chosen;
  async function readSingle(file){
    chosen=file;
    $('fileName').textContent=file.name;
    $('error').textContent='';
    $('apply').disabled=true;
    const editor=$('json');
    try{
      const text=await file.text();
      if(!modal.open||!editor.isConnected||chosen!==file) return;
      editor.value=text;
      if(autoExport) applyInput(text,file.name,true);
    } catch{
      if(editor.isConnected&&chosen===file) $('error').textContent=tr('Không đọc được tệp.','Could not read the file.');
    } finally {
      if(editor.isConnected&&chosen===file) $('apply').disabled=false;
    }
  }
  $('file').onchange=e=>{
    const files=[...e.target.files];
    if(files.length>1) return startBatch(files);
    if(files.length) readSingle(files[0]);
  };
  $('apply').onclick=()=>applyInput($('json').value,chosen?.name);
  if(droppedFile) readSingle(droppedFile);
}
$('open').onclick=()=>importDialog(false);
$('pickInput').onclick=$('inputFile').onclick=()=>{
  importDialog(false);
  $('file').click();
};
$('source').onclick=()=>importDialog(true);
$('result').onclick=()=>{
  validateLayout();
  const title=translate('JSON đầu ra');
  const hint=issues.errors.length?tr('Cần sửa vi phạm trước khi xuất','Resolve issues before exporting'):tr('Tọa độ tính bằng mm','Coordinates in mm');
  show(title,`<p>${piecesText(items.length)} · ${hint}</p><textarea readonly aria-label="${title}" id="json"></textarea><button class="dark" id="export">${tr('Tải JSON','Download JSON')}</button>`);
  $('json').value=JSON.stringify(Geometry.output(items),null,2);
  $('export').disabled=!!issues.errors.length;
  $('export').onclick=()=>$('save').click();
};
$('save').onclick=()=>{
  validateLayout();
  if(issues.errors.length) return;
  download(Geometry.output(items),'placements.json');
};
function download(content,name){
  downloadBlob(new Blob([JSON.stringify(content)],{type:'application/json'}),name);
}
function downloadBlob(blob,name){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);
  link.download=name;link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),60000);
}
let batchController=null, currentBatch=null;
const zipName='CutForm-placements.zip';
function updateBatchControls(){
  $('batchExport').disabled=!currentBatch?.blob;
  if(!currentBatch) return;
  const {count,errors}=currentBatch;
  const details=document.createElement('button');
  details.textContent=count+' / '+(count+errors.length)+tr(' đề đã xếp · Chi tiết',' processed · Details');
  details.onclick=showBatchResult;
  $('batchHint').replaceChildren(details);
}
function exportBatch(){
  if(!currentBatch?.blob) return;
  downloadBlob(currentBatch.blob,zipName);
  const message=tr('Kiểm tra mục Tải xuống của trình duyệt.','Check your browser’s downloads.');
  if(modal.open&&$('zipStatus')) $('zipStatus').textContent=message;
  else notify(message);
}
async function startBatch(files){
  if(!files.length||batchController||solving) return;
  const controller=new AbortController();
  batchController=controller;
  const title=translate('Nhập hàng loạt');
  show(title,`
    <p id="batchInfo" role="status"></p>
    <progress id="batchProgress" aria-label="${title}" max="${files.length}" value="0"></progress>
    <p class="note">${tr('Đang xếp và kiểm tra từng đề trên máy, tối đa ','Processing and checking files locally, up to ')}${timeLimit()}${tr(' s mỗi đề.',' s per file.')}</p>
    <button id="cancelBatch">${tr('Hủy','Cancel')}</button>`);
  const cancel=()=>controller.abort();
  modal.addEventListener('close',cancel,{once:true});
  $('cancelBatch').onclick=()=>{cancel();modal.close()};
  try{
    let current='';
    const result=await Batch.run(files,{
      signal:controller.signal,
      timeLimit:timeLimit(),
      onProgress(i,name){
        current=(i+1)+' / '+files.length+' · '+name;
        $('batchInfo').textContent=current;
        $('batchProgress').value=i;
      },
      onImprove(r){
        if($('batchInfo')) $('batchInfo').textContent=current+' · n = '+r.n;
      }
    });
    if(!modal.open||controller.signal.aborted) return;
    currentBatch=result;
    updateBatchControls();
    showBatchResult();
    if($('autoZip').checked) exportBatch();
  } catch(error){
    if(!controller.signal.aborted&&modal.open) show(title,'<p>'+escapeText(error.message)+'</p>');
  } finally {
    modal.removeEventListener('close',cancel);
    batchController=null;
  }
}
async function saveZipAs(blob,name,button,status){
  button.disabled=true;
  try{
    const file=await window.showSaveFilePicker({
      suggestedName:name,
      types:[{description:'ZIP',accept:{'application/zip':['.zip']}}]
    });
    status.textContent=tr('Đang lưu…','Saving…');
    const stream=await file.createWritable();
    await stream.write(blob);
    await stream.close();
    status.textContent=tr('Đã lưu ','Saved ')+file.name;
  } catch(error){
    status.textContent=error.name==='AbortError'
      ?tr('Đã hủy lưu tệp.','Save cancelled.')
      :tr('Không thể lưu vào vị trí đã chọn. Hãy bấm Xuất hàng loạt.','Could not save to this location. Click Batch export.');
  } finally {
    button.disabled=false;
  }
}
function showBatchResult(){
  const {blob,count,results,errors,warnings}=currentBatch;
  const list=(title,rows,sep=' · ' )=>rows.length?`<details open><summary>${title} (${rows.length})</summary>
    <ul>${rows.map(([file,message])=>`<li><b>${escapeText(file)}</b>${sep}${escapeText(message)}</li>`).join('')}</ul></details>`:'';
  const canSaveAs=blob&&typeof window.showSaveFilePicker==='function';
  show(tr('Kết quả hàng loạt','Batch results'),`
    <div class="batchResult">
      <p role="status">${tr('Đã tạo kết quả cho ','Created layouts for ')}<strong>${count} / ${count+errors.length}</strong>${tr(' đề.',' problems.')}</p>
      ${list(tr('Tệp bị bỏ qua','Skipped files'),errors)}
      ${list(tr('Lưu ý','Warnings'),warnings)}
      ${list(tr('Đầu vào → Đầu ra','Input → Output'),results,' → ')}
      ${blob?`<strong>${zipName}</strong>
        <p class="note" role="status" id="zipStatus">${tr('Bạn có thể đóng bảng này và xuất lại trước khi nhập nhóm mới hoặc tải lại trang.','You can close this window and export again until you import another batch or reload the page.')}</p>`
        :`<p class="note">${tr('Không có kết quả để tạo ZIP.','No results were available for export.')}</p>`}
      <div class="row">
        ${blob?`<button class="primary" id="exportZip">${translate('Xuất hàng loạt')}</button>`:''}
        ${canSaveAs?`<button id="saveZipAs">${tr('Lưu thành…','Save as…')}</button>`:''}
        <button id="batchDone">${translate('Đóng')}</button>
      </div>
    </div>`);
  $('batchDone').onclick=()=>modal.close();
  if(blob) $('exportZip').onclick=exportBatch;
  if(canSaveAs) $('saveZipAs').onclick=e=>saveZipAs(currentBatch.blob,zipName,e.currentTarget,$('zipStatus'));
}
$('batchImport').onclick=()=>$('batchFiles').click();
$('batchExport').onclick=exportBatch;
$('batchFiles').onchange=e=>{
  const files=[...e.target.files];
  e.target.value='';
  startBatch(files);
};
// A single dropped file opens the editor. Multiple files stay in the batch workflow.
document.addEventListener('dragover',e=>{
  if(!e.dataTransfer.types.includes('Files')) return;
  e.preventDefault();
  if(!modal.open&&$('tour').hidden) $('dropHint').hidden=false;
});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget) $('dropHint').hidden=true});
document.addEventListener('drop',e=>{
  $('dropHint').hidden=true;
  if(!e.dataTransfer.types.includes('Files')) return;
  e.preventDefault();
  if(!$('tour').hidden||modal.open&&!$('chooseFile')) return;
  const files=[...e.dataTransfer.files];
  if(files.length===1) importDialog(false,files[0]);
  else startBatch(files);
});
I18n.bind(document.body);
I18n.set(I18n.language);
for(const lang of ['vi','en']) $(lang).onclick=()=>{
  if(lang===I18n.language) return;
  I18n.set(lang);
  updateBatchControls();
  $('toast').hidden=true;
  library();
  if(!job) return;
  draw();
  highlight(filter);
  select(selected);
  validateLayout();
};
for(const id of ['length','width']) $(id).onchange=()=>{
  try{load({...data,L:+$('length').value,W:+$('width').value},inputName)}
  catch(e){
    notify(e.message);
    $('length').value=job.L;
    $('width').value=job.W;
  }
};
library();
new ResizeObserver(()=>draw()).observe(canvas);
