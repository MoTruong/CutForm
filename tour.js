'use strict';
(()=>{
  const tour=$('tour'), card=$('guide'), spot=$('spot');
  const steps=[
    ['#sample','Chọn bộ rập','Choose a pattern set',
      'Bạn có thể đổi mẫu ở đây. Đổi mẫu sẽ thay bố trí và xóa lịch sử chỉnh sửa.',
      'Try another sample here. Switching samples replaces the layout and clears your edit history.'],
    ['.dimensions','Đặt khổ vải','Set the fabric size',
      'Nhập chiều dài và chiều rộng theo mm. Khi đổi kích thước, ứng dụng sẽ xếp lại các mảnh.',
      'Enter the length and width in mm. Changing either dimension reruns the layout.'],
    ['#solve','Xếp tự động','Run auto-layout',
      'Bấm để xếp lại từ đầu. Bạn có thể hoàn tác. Bước này chưa nộp bài.',
      'Click to generate a fresh layout. You can undo this step. Your layout stays in draft.'],
    ['.workspace','Di chuyển và xoay','Move and rotate',
      'Chọn một mảnh đa giác. Kéo nút tròn để xoay tự do hoặc bấm để xoay 90°. Kéo thân mảnh để di chuyển.',
      'Select a polygon. Drag its round handle to rotate freely or click it to turn 90°. Drag the piece itself to move it.'],
    ['.zoom','Thu phóng','Zoom in and out',
      'Kéo thanh trượt để xem chi tiết. Nút vừa khung đưa toàn bộ tấm vải về giữa.',
      'Drag the slider for a closer look. Fit to view centers the entire fabric.'],
    ['#status','Kiểm tra vi phạm','Check for issues',
      'Mỗi mảnh phải nằm trong vải và cách mảnh khác ít nhất 1 mm. Bấm trạng thái để xem chi tiết và kết thúc hướng dẫn.',
      'Keep pieces inside the fabric and at least 1 mm apart. Click the status to view details and exit the tour.'],
    ['#submit','Nộp bài','Submit the layout',
      'Bấm Nộp bài để xem tổng kết trên máy. Không có dữ liệu nào được gửi đi. Bạn vẫn có thể chỉnh sửa và nộp lại.',
      'Click Submit to view a local summary. No data is sent. You can edit and submit again.']
  ];
  let index=0, target;
  const disabled=[];
  function release(){
    while(disabled.length) disabled.pop().inert=false;
  }
  function stop(restoreFocus=true){
    if(tour.hidden) return;
    release();
    tour.hidden=true;
    if(restoreFocus) $('tourStart').focus();
  }
  function place(){
    if(tour.hidden) return;
    const vw=document.documentElement.clientWidth,vh=window.innerHeight;
    const r=target.getBoundingClientRect();
    const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
    const w=card.offsetWidth,h=card.offsetHeight;
    const wide=target.classList.contains('workspace');
    // On the canvas, leave the fabric and the rotate control visible.
    const box=wide?$('cloth').getBoundingClientRect():r;
    const left=clamp(box.left-5,5,vw-5),right=clamp(box.right+5,left,vw-5);
    const top=clamp(box.top-5,5,vh-5),bottom=clamp(box.bottom+5,top,vh-5);
    Object.assign(spot.style,{left:left+'px',top:top+'px',width:(right-left)+'px',height:(bottom-top)+'px'});
    let x=left,y=bottom+14;
    if(y+h>vh-10) {
      if(top>h+24) y=top-h-14;
      else if(right+w+24<vw){x=right+14;y=top}
      else if(left>w+24){x=left-w-14;y=top}
      else y=(top+bottom)/2>vh/2?10:vh-h-10;
    }
    if(wide) x=(vw-w)/2;
    card.style.left=clamp(x,10,vw-w-10)+'px';
    card.style.top=clamp(y,10,vh-h-10)+'px';
  }
  function step(i){
    release();
    index=i;
    const [selector,vi,en,viBody,enBody]=steps[i];
    target=document.querySelector(selector);
    tour.hidden=false;
    $('progress').textContent=tr('Thao tác','Tour')+' · '+(i+1)+' / '+steps.length;
    $('stepTitle').textContent=tr(vi,en);
    $('stepText').textContent=tr(viBody,enBody);
    $('prevStep').hidden=i===0;
    $('nextStep').textContent=i===steps.length-1?tr('Hoàn tất','Finish'):tr('Tiếp theo','Next');
    // Keep only the featured control and the guide interactive.
    for(let el=target;el!==document.body;el=el.parentElement) {
      for(const sibling of el.parentElement.children){
        if(sibling===el||sibling===tour||sibling.inert||sibling===$('modal')) continue;
        sibling.inert=true;
        disabled.push(sibling);
      }
    }
    target.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    place();
    $('nextStep').focus({preventScroll:true});
  }
  $('tourStart').onclick=()=>step(0);
  $('stopTour').onclick=()=>stop();
  $('prevStep').onclick=()=>step(index-1);
  $('nextStep').onclick=()=>index===steps.length-1?stop():step(index+1);
  document.addEventListener('click',e=>{
    if(!tour.hidden&&e.target.closest('#status,#submit,#result')) stop(false);
  },true);
  document.addEventListener('keydown',e=>{
    if(tour.hidden) return;
    if(e.key==='Escape') stop();
    if(!card.contains(e.target)) return;
    if(e.key==='ArrowRight') $('nextStep').click();
    if(e.key==='ArrowLeft'&&index) step(index-1);
  });
  window.addEventListener('resize',place);
  window.addEventListener('scroll',place,true);
  new ResizeObserver(place).observe($('cloth'));
})();
