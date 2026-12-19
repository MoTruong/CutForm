# CutForm · Prototype giác sơ đồ cắt vải

Mở `index.html` bằng trình duyệt. Giữ các tệp JS và CSS cùng thư mục với HTML. Không cần cài thư viện, máy chủ, model hay kết nối mạng.

Chọn **VI** hoặc **EN** trên thanh đầu trang để đổi ngôn ngữ mà vẫn giữ bố trí. Trình duyệt ghi nhớ lựa chọn nếu cho phép lưu cục bộ. Kéo thanh ở góc dưới trái để thu phóng từ 50% đến 1.600%. Nút vừa khung đưa tấm vải về giữa ở 100%.

Nút **Thao tác** cạnh **Hướng dẫn** mở 7 bước tương tác. Dùng **Tiếp theo**, **Quay lại** hoặc Esc để thoát. Bạn có thể thử ngay các điều khiển được đánh dấu. Các thao tác thay đổi dữ liệu trong lúc xem hướng dẫn có hiệu lực trên bố trí đang mở.

## Thử một vòng

1. Chọn mẫu áo thun tự tạo, một trong hai tệp huấn luyện hoặc ví dụ R1 và C1. Mỗi lần đổi mẫu hoặc sửa khổ vải sẽ chạy xếp lại và xóa lịch sử chỉnh sửa.
2. Dùng **Nhập JSON** để đọc tệp đầu vào hoặc dán JSON. Dùng **Tải đầu vào hiện tại** để lưu cấu hình. Nếu thiếu L hoặc W, giá trị mặc định tương ứng là 6000 hoặc 1500 mm.
3. Trong chế độ chọn, chọn một mảnh đa giác rồi kéo nút tròn cạnh mảnh để xoay tự do. Bấm một lần để xoay 90° hoặc nhập góc ở thanh chỉnh mảnh. Dùng Ctrl+Z để hoàn tác cả lần kéo. Nút xóa ở thanh chỉnh mảnh xóa cả bộ chứa mảnh đó.
4. Chọn **Xếp tự động** để tính lại từ đầu. Trong lúc chỉnh sửa, ứng dụng chỉ kiểm tra vi phạm. Bấm **Nộp bài** ở góc dưới phải để tính số bộ hoàn chỉnh, tỷ lệ sử dụng vải và diện tích vải thừa (WA). Bảng kết quả cũng hiển thị thời gian xếp tự động (ms). Bố trí chỉnh thủ công hoặc nạp từ tệp sẽ hiện dấu — ở mục thời gian. Nếu có lỗi, chọn **Xem vi phạm**, sửa rồi nộp lại. Ứng dụng không gửi dữ liệu đến ban tổ chức.
5. **Xuất JSON** tải `placements.json` khi kiểm tra cục bộ không báo lỗi. Thay đổi chưa lưu sẽ mất khi tải lại trang.
6. Để xem kết quả do chương trình khác tạo, chọn đúng đầu vào rồi dùng **Nhập JSON** với tệp chứa `placements`. Mã `piece_id` phải trùng với `id` đầu vào, kể cả khi cùng loại có nhiều bản sao.

## Tích hợp thuật toán sau này

- `geometry.js` chuẩn hóa đầu vào qua `Geometry.prepare(data)`. Hệ trục tính bằng mm, gốc dưới trái, y tăng lên trên. Mỗi loại lưu các đỉnh theo thứ tự gốc, đã tịnh tiến về tâm khung bao. Hình tròn dùng bán kính r.
- `solver.js` hiện thử sáu cách sắp xếp và chia vùng trống theo khung bao, chỉ xoay 0° hoặc 90°, chừa 1,001 mm giữa các khung. Hàm `Solver.solve(job)` trả `{items, limited}`. Mỗi item gồm `{type, set, x, y, angle}` với type lấy từ job.types, set là số nguyên, x và y là vị trí tâm khung bao ban đầu sau khi đặt, angle là độ ngược chiều kim đồng hồ.
- Nếu model chạy riêng, có thể giữ nguyên giao diện và trao đổi qua hai tệp JSON. Nếu tích hợp trực tiếp, chuyển đầu ra của model qua `Geometry.readOutput(job, result)` để có items, rồi dùng `Geometry.check(job, items)` và `Geometry.output(items)`. Nên chạy thuật toán nặng trong Web Worker và kiểm soát giới hạn 120 giây khi xây dựng bản dự thi.
- `app.js` điều khiển giao diện. Thời gian hiển thị chỉ đo bước giải tự động. Bản mẫu giới hạn 3.000 mảnh, không chứng minh tối ưu. Khi có lỗi, n và WA tạm tính loại các bộ liên quan. Kết quả chính thức phụ thuộc checker của ban tổ chức.

## Kiểm thử và nguồn

Chạy `node prototype.test.js` với Node.js 22 để kiểm tra hình học và xuất rồi đọc lại dữ liệu.

Tham khảo [demo của ban tổ chức](https://it-hackathon-2026.vercel.app/) và đề thi trong thư mục docs. Hai mẫu huấn luyện trong `samples.js` lấy từ [set_000000.json](https://github.com/miqua2308/ITHackathon/blob/main/train/set_000000.json) và [set_000001.json](https://github.com/miqua2308/ITHackathon/blob/main/train/set_000001.json).
