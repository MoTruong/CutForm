# CutForm · Prototype giác sơ đồ cắt vải

Mở `index.html` bằng trình duyệt. Giữ các tệp JS và CSS cùng thư mục với HTML. Không cần cài thư viện, máy chủ, model hay kết nối mạng.

Chọn **VI** hoặc **EN** trên thanh đầu trang để đổi ngôn ngữ mà vẫn giữ bố trí. Trình duyệt ghi nhớ lựa chọn nếu cho phép lưu cục bộ. Kéo thanh ở góc dưới trái để thu phóng từ 50% đến 1.600%. Nút vừa khung đưa tấm vải về giữa ở 100%.

Nút **Thao tác** cạnh **Hướng dẫn** mở 7 bước tương tác. Dùng **Tiếp theo**, **Quay lại** hoặc Esc để thoát. Bạn có thể thử ngay các điều khiển được đánh dấu. Các thao tác thay đổi dữ liệu trong lúc xem hướng dẫn có hiệu lực trên bố trí đang mở.

## Thử một vòng

1. Trang mở với khung trống. Chọn hoặc kéo thả một tệp đề JSON để xếp và hiển thị sơ đồ. Dữ liệu thử nằm riêng trong `input-mau/`. Mỗi lần đổi đề hoặc sửa khổ vải sẽ chạy xếp lại và xóa lịch sử chỉnh sửa.
2. Dùng **Nhập JSON** để đọc tệp đầu vào hoặc dán JSON. Dùng **Tải đầu vào hiện tại** để lưu cấu hình. Nếu thiếu L hoặc W, giá trị mặc định tương ứng là 6000 hoặc 1500 mm.
3. Trong chế độ chọn, chọn một mảnh đa giác rồi kéo nút tròn cạnh mảnh để xoay tự do. Bấm một lần để xoay 90° hoặc nhập góc ở thanh chỉnh mảnh. Dùng Ctrl+Z để hoàn tác cả lần kéo. Nút xóa ở thanh chỉnh mảnh xóa cả bộ chứa mảnh đó.
4. Nút **Xếp lại** bật khi bạn di chuyển, xoay hoặc xóa mảnh. Bấm để xếp lại từ đầu. Bạn có thể hoàn tác bước này. Trong lúc chỉnh sửa, ứng dụng chỉ kiểm tra vi phạm. Bấm **Nộp bài** ở góc dưới phải để tính số bộ hoàn chỉnh, tỷ lệ sử dụng vải và diện tích vải thừa (WA). Bảng kết quả cũng hiển thị thời gian xếp tự động (ms). Bố trí chỉnh thủ công hoặc nạp từ tệp sẽ hiện dấu — ở mục thời gian. Nếu có lỗi, chọn **Xem vi phạm**, sửa rồi nộp lại. Ứng dụng không gửi dữ liệu đến ban tổ chức.
5. **Xuất JSON** tải `placements.json` khi kiểm tra cục bộ không báo lỗi. Thay đổi chưa lưu sẽ mất khi tải lại trang.
6. Để xem kết quả do chương trình khác tạo, chọn đúng đầu vào rồi dùng **Nhập JSON** với tệp chứa `placements`. Mã `piece_id` phải trùng với `id` đầu vào, kể cả khi cùng loại có nhiều bản sao.

## Nhập và xuất hàng loạt trên web

1. Bấm **Nhập hàng loạt**, chọn các đề JSON và bấm **Mở**. Bạn cũng có thể thả tệp vào trang hoặc chọn nhiều tệp trong **Nhập JSON**. **Tự tải kết quả khi xếp xong** được bật mặc định. Với một tệp đề qua **Nhập JSON**, CutForm tự mở sơ đồ và tải JSON kết quả. Nếu muốn xem trước khi áp dụng, bỏ dấu chọn này trước khi nhập.
2. CutForm xếp từng đề và kiểm tra bố trí trên máy. Bảng kết quả ghép từng đầu vào với đầu ra, liệt kê đề lỗi và cảnh báo nếu bố trí rỗng hoặc đạt giới hạn 3.000 mảnh. Bố trí đang chỉnh trên khung vải được giữ nguyên.
3. Khi nhập hàng loạt, trình duyệt tự tải `CutForm-placements.zip`. Bạn cũng có thể bấm **Xuất hàng loạt** để tải lại. Mỗi đề hợp lệ có một tệp kết quả, ví dụ `set_000000.placements.json`. Nếu tên trùng, ứng dụng thêm `-2`, `-3` vào tên. Trình duyệt hỗ trợ chọn nơi lưu có thêm nút **Lưu thành…**.

Sau khi đóng bảng kết quả, bấm **Chi tiết** để xem lại hoặc **Xuất hàng loạt** để tải lại. Kết quả nằm trong bộ nhớ đến khi tải lại trang hoặc xử lý xong nhóm mới. Nếu hủy giữa chừng, nhóm cũ vẫn còn. Nếu mọi đề đều lỗi, nút xuất bị vô hiệu hóa.

## Kiểm thử tự động theo thư mục

### Theo dõi liên tục

Dùng Node.js 22, chạy lệnh sau từ thư mục dự án và giữ tiến trình hoạt động.

```sh
node run-batch.js --watch
```

Thêm một hoặc nhiều đề JSON trực tiếp vào `input/`. Chương trình tự tạo từng tệp cùng tên trong `output/` khi xếp xong. Khi bạn sửa một đề, chương trình chỉ xử lý lại tệp đã thay đổi. Tệp lỗi được báo trong terminal. Sửa và lưu lại để thử lại. Các kết quả đã có vẫn được giữ nếu đầu vào mới bị lỗi. Chương trình chạy độc lập với giao diện web. Nút **Nộp bài** chỉ hiển thị bảng thống kê.

Dùng `Ctrl+C` để dừng. Khi khởi động lại, chương trình xử lý cả các đề đã có trong thư mục. Có thể chọn thư mục khác với `node run-batch.js --watch thu-muc-de thu-muc-ket-qua`.

### Chạy một lượt và lấy mã thoát

Dùng lệnh dưới đây cho một lần kiểm thử tự động. Dùng thư mục riêng nếu tiến trình theo dõi đang chạy để tránh ghi trùng kết quả.

```sh
node run-batch.js input output > report.json
```

Thêm `--time 60` để đổi hạn xếp mỗi đề (mặc định 110 s, chừa ~10 s cho kiểm tra và ghi tệp trong giới hạn 120 s).

Có thể thay hai đường dẫn hoặc chạy `node run-batch.js` để dùng tên thư mục mặc định. Chương trình chạy ngoại tuyến, xử lý lần lượt, tạo thư mục đầu ra nếu cần và giữ nguyên tên để ghép cặp. Ví dụ, `input/set_000000.json` tương ứng với `output/set_000000.json` chứa `placements`. Dùng hai thư mục khác nhau. Khi chạy lại, kết quả cùng tên được cập nhật. Tệp cũ của các đề bị lỗi hoặc đã bỏ khỏi đầu vào vẫn còn, vì vậy chỉ lấy các tệp liệt kê trong `results` của lần chạy mới nhất hoặc dùng thư mục đầu ra mới cho mỗi lần.

Báo cáo JSON in ra đầu ra chuẩn, có thể lưu thành `report.json` như trên. Mỗi mục trong `results` có tên tệp, số bộ hoàn chỉnh (`sets`), diện tích thừa (`waMm2`), thời gian xếp (`solveMs`) và cờ giới hạn số mảnh (`limited`). Mảng `errors` ghi tên đề và lý do lỗi. Các số liệu dựa trên kiểm tra cục bộ của bản mẫu. Mỗi đề chạy tối đa `--time` giây. Chương trình chưa dùng checker chính thức.

- Mã thoát `0` khi mọi đề được xử lý và kiểm tra thành công.
- Mã thoát `1` khi ít nhất một đề lỗi. Các đề còn lại vẫn được xử lý.
- Mã thoát `2` khi không thể bắt đầu, chẳng hạn thư mục đầu vào trống. Lỗi này được ghi vào đầu ra lỗi chuẩn.

## Tích hợp thuật toán sau này

- `geometry.js` chuẩn hóa đầu vào qua `Geometry.prepare(data)`. Hệ trục tính bằng mm, gốc dưới trái, y tăng lên trên. Mỗi loại lưu các đỉnh theo thứ tự gốc, đã tịnh tiến về tâm khung bao. Hình tròn dùng bán kính r.
- `solver.js` là bản JavaScript của `bai02_ghep_cap.ipynb`: No-Fit Polygon (Clipper JS trong `vendor/clipper.js`), xoay 8 góc, ghép cặp mảnh cùng loại, pha 1 tìm nhanh n rồi pha 2 tìm kiếm cục bộ, khởi động lại sau 45 s không tiến triển. Mỗi n mới được kiểm tra bằng `Geometry.check` rồi mới lưu. `Solver.solve(job, {timeLimit})` chạy đồng bộ (Node), `Solver.start(job, opts)` chạy theo lát thời gian trên web và trả `{promise, stop()}`. Mặc định 110 s mỗi đề. Mỗi item gồm `{type, set, x, y, angle}` với type lấy từ job.types, set là số nguyên, x và y là vị trí tâm khung bao ban đầu sau khi đặt, angle là độ ngược chiều kim đồng hồ.
- Nếu model chạy riêng, có thể giữ nguyên giao diện và trao đổi qua hai tệp JSON. Nếu tích hợp trực tiếp, chuyển đầu ra của model qua `Geometry.readOutput(job, result)` để có items, rồi dùng `Geometry.check(job, items)` và `Geometry.output(items)`. Nên chạy thuật toán nặng trong Web Worker và kiểm soát giới hạn 120 giây khi xây dựng bản dự thi.
- `app.js` điều khiển giao diện. Thời gian hiển thị chỉ đo bước giải tự động. Bản mẫu giới hạn 3.000 mảnh, không chứng minh tối ưu. Khi có lỗi, n và WA tạm tính loại các bộ liên quan. Kết quả chính thức phụ thuộc checker của ban tổ chức.

## Kiểm thử và nguồn

Với Node.js 22, chạy `node prototype.test.js` để kiểm tra hình học và đọc lại dữ liệu đã xuất. Chạy `node batch.test.js` để kiểm tra nội dung ZIP, tên trùng, tệp lỗi và thao tác hủy.

Tham khảo [demo của ban tổ chức](https://it-hackathon-2026.vercel.app/) và đề thi trong thư mục docs. Các bài kiểm thử đọc dữ liệu từ `tests/fixtures.js` và `input-mau/`. Hai mẫu huấn luyện trong `input-mau/` lấy từ [set_000000.json](https://github.com/miqua2308/ITHackathon/blob/main/train/set_000000.json) và [set_000001.json](https://github.com/miqua2308/ITHackathon/blob/main/train/set_000001.json).
