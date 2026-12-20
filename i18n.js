'use strict';
const I18n = (() => {
  let language='vi';
  const key='cutform.language';
  try { if(localStorage.getItem(key)==='en') language='en' } catch { /* Storage may be disabled for local files. */ }
  const tr=(vi,en)=>language==='en'?en:vi;
  const labels={
    'Sơ đồ cắt vải':'Fabric layout',
    'Ngôn ngữ':'Language',
    'Hướng dẫn':'Help',
    'Thao tác':'Take a tour',
    'Quay lại':'Back',
    'Nộp bài':'Submit',
    'Kéo để xoay tự do, bấm để xoay 90°':'Drag to rotate freely or click to rotate 90°',
    'Nhập':'Import',
    'Xuất':'Export',
    'Nhập JSON':'Import JSON',
    'Xuất JSON':'Export JSON',
    'Xuất hàng loạt':'Batch export',
    'Nhập hàng loạt':'Batch import',
    'Tự tải kết quả khi xếp xong':'Auto-download results',
    'Chọn hoặc thả nhiều đề JSON vào trang.':'Select or drop multiple JSON problems here.',
    'Thả tệp JSON để nhập':'Drop JSON files to import',
    'Thả tệp JSON vào đây':'Drop JSON files here',
    'Một đề để xem sơ đồ, nhiều đề để xử lý hàng loạt.':'Choose one file to view its layout or several for batch processing.',
    'Chọn tệp JSON':'Choose JSON files',
    'Nhập đề để xem danh sách mảnh.':'Import a problem to see its pieces.',
    'Chưa có dữ liệu':'No input loaded',
    'Dữ liệu đầu vào':'Input data',
    'Xem và sửa JSON đầu vào':'View and edit input JSON',
    'Sửa JSON đầu vào':'Edit input JSON',
    'Chiều dài L':'Length L',
    'Chiều rộng W':'Width W',
    'Khe cắt':'Cutting gap',
    'Mảnh rập':'Pieces',
    'Xếp lại':'Re-layout',
    'Thời gian xếp tối đa':'Max layout time',
    'Dừng':'Stop',
    'Tạo lại bố trí sau khi chỉnh sửa':'Regenerate the layout after editing',
    'Bộ hoàn chỉnh':'Complete sets',
    'Sử dụng vải':'Fabric usage',
    'Vải thừa (WA)':'Waste area (WA)',
    'Thời gian xếp':'Layout time',
    'Chọn và di chuyển (V)':'Select and move (V)',
    'Chọn':'Select',
    'Kéo nền (H)':'Pan (H)',
    'Kéo nền':'Pan',
    'Hoàn tác (Ctrl+Z)':'Undo (Ctrl+Z)',
    'Hoàn tác':'Undo',
    'Làm lại (Ctrl+Y)':'Redo (Ctrl+Y)',
    'Làm lại':'Redo',
    'Hiện mã mảnh':'Show piece IDs',
    'Hiện lưới':'Show grid',
    'Xóa toàn bộ (có thể hoàn tác)':'Clear all (can be undone)',
    'Xóa toàn bộ':'Clear all',
    'Khung vải. Dùng phím Tab để chọn mảnh và phím mũi tên để di chuyển.':'Fabric canvas. Tab to select a piece and use the arrow keys to move it.',
    'Xoay 90° (R)':'Rotate 90° (R)',
    'Xoay 90 độ':'Rotate 90 degrees',
    'Góc xoay':'Rotation angle',
    'Xóa cả bộ đã chọn':'Remove the selected set',
    'Xóa cả bộ':'Remove set',
    'Bỏ chọn':'Deselect',
    'Thu nhỏ':'Zoom out',
    'Phóng to':'Zoom in',
    'Mức thu phóng':'Zoom level',
    'Vừa khung':'Fit to view',
    'Vừa khung (F)':'Fit to view (F)',
    'JSON đầu ra':'Output JSON',
    'Đóng':'Close',
    'Bộ rập tùy chỉnh':'Custom pattern set'
  };
  const label=vi=>tr(vi,labels[vi]??vi);
  // Bind the original page once. File names, IDs and JSON are never translated.
  const bindings=[];
  function bind(root) {
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()) {
      const node=walker.currentNode, original=node.data, vi=original.trim();
      if(Object.hasOwn(labels,vi)) bindings.push(()=>node.data=original.replace(vi,label(vi)));
    }
    for(const el of root.querySelectorAll('[aria-label],[title]')) {
      for(const attr of ['aria-label','title']) {
        const vi=el.getAttribute(attr);
        if(Object.hasOwn(labels,vi)) bindings.push(()=>el.setAttribute(attr,label(vi)));
      }
    }
  }
  function set(lang) {
    language=lang;
    try {localStorage.setItem(key,lang)} catch { /* Use in-memory preference. */ }
    document.documentElement.lang=lang;
    document.title='CutForm · '+label('Sơ đồ cắt vải');
    bindings.forEach(update=>update());
    for(const id of ['vi','en']) document.getElementById(id).setAttribute('aria-pressed',id===lang);
  }
  return {tr,label,bind,set,get language(){return language}};
})();
