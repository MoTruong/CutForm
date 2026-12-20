# Hướng dẫn sử dụng `bai02_ghep_cap.ipynb`

Notebook Python nghiên cứu và giải **Bài toán 02 · Giác sơ đồ cắt vải (IT Hackathon 2026)**, bổ sung cơ chế **ghép cặp mảnh cùng loại** và **lưu liên tục trong giới hạn 120 giây**. Đây cũng là bản thuật toán gốc được chuyển sang `solver.js` trên ứng dụng web CutForm.

> `bai02_ghep_cap.ipynb` nằm ở thư mục gốc cùng tệp `README-bai02_ghep_cap.md` này và không ảnh hưởng đến việc chạy hay kiểm thử ứng dụng web CutForm.

## 1. Tóm tắt thuật toán

- **Đổi bài toán:** với `n` cho trước, xếp `n` bộ lên dải rộng `W`, dài vô hạn. `n` khả thi nếu chiều dài sử dụng `≤ L` (vì diện tích một bộ `A_bộ` cố định nên tối thiểu hóa `WA` tương đương tối đa hóa `n`).
- **Khe cắt `g = 1 mm`:** mỗi mảnh được bọc bởi đa giác đệm nở `g/2 + 0,03 mm` (giản lược Douglas-Peucker với dung sai `0,25 mm` nhưng luôn chứa trọn vùng nở). Hình tròn dùng đa giác đều 32 cạnh ngoại tiếp đường tròn nở.
- **No-Fit Polygon (NFP):** tính `A ⊕ (−B)` bằng `pyclipper` (nhân tọa độ với `SCALE = 1000`, đơn vị `1 µm` số nguyên). Vùng đặt được = hình chữ nhật trong vải trừ hợp các NFP.
- **Ghép cặp mảnh (Mục 5b):** ghép hai mảnh cùng loại với mảnh thứ hai xoay `180°` sao cho khung bao nhỏ nhất. Mặc định bật cho loại mảnh có diện tích khung bao cặp `< 97%` so với hai mảnh rời.
- **Xếp tham lam & tìm `n`:** xếp bottom-left theo tiêu chí `left` / `center` / `right`, thử tập `2 / 4 / 8` góc xoay. Pha 1 dùng nhảy bước gấp đôi + chia đôi trên `n`; pha 2 tìm kiếm cục bộ (đổi thứ tự mảnh, tập góc xoay, tiêu chí, bật/tắt ghép cặp), khởi động lại khi kẹt quá `PATIENCE` giây.
- **Kiểm tra & vẽ:** checker vector độc lập (khớp phép xoay bằng số phức, khoảng cách Euclid chính xác với `shapely` và `STRtree`, loại bỏ bộ vi phạm trước khi ghi tệp) và hàm vẽ sơ đồ bằng `matplotlib`.

## 2. Bố cục notebook

| Mục | Nội dung |
|---|---|
| **1** | Tóm tắt đề và hướng giải |
| **2** | Cài đặt thư viện, cấu hình tham số và tải tập huấn luyện |
| **3** | Đọc dữ liệu JSON (`load_problem`, `PieceType`, `Problem`) |
| **4** | Hình học: xoay mảnh theo khung bao nhỏ nhất và tạo đa giác đệm (`make_shapes`) |
| **5** | Tính và lưu đệm No-Fit Polygon (`no_fit_polygon`) |
| **5b** | Ghép cặp hai mảnh cùng loại xoay `180°` |
| **6** | Bộ xếp tham lam bottom-left trên NFP |
| **7** | Tìm `n` lớn nhất: nhảy bước/chia đôi + tìm kiếm cục bộ |
| **8** | Xuất JSON đầu ra (`to_output`, tọa độ 9 chữ số thập phân) |
| **9** | Checker vector độc lập (`check`) |
| **10** | Vẽ sơ đồ (`draw`), ghi tệp nguyên tử (`write_json_atomic`) và hàm điều phối (`solve_file`) |
| **11** | Chạy ví dụ đề (11.1), một bộ huấn luyện (11.2) và đánh giá hàng loạt (11.3) |
| **12** | Ghi chú thực nghiệm, thời gian chạy và hướng phát triển |

## 3. Yêu cầu & cài đặt

Cần **Python ≥ 3.10** và các thư viện sau:

```sh
pip install -q numpy "shapely>=2" pyclipper matplotlib
```

Hoặc bỏ dấu `#` ở dòng `%pip install ...` trong ô code đầu tiên của **Mục 2** rồi chạy lại ô. Nếu giữ `DOWNLOAD_DATASET = True`, máy cần có `git` và kết nối mạng để clone tập dữ liệu huấn luyện (chỉ phục vụ thử nghiệm; bản thân thuật toán không dùng mạng).

## 4. Cấu hình chính (Mục 2)

| Tham số | Mặc định | Ý nghĩa |
|---|---|---|
| `HARD_LIMIT` | `120.0` | Giới hạn cứng mỗi bộ test (giây) |
| `SAFETY` | `4.0` | Biên dừng mềm trước `HARD_LIMIT` |
| `BACKSTOP` | `3.0` | Mốc báo thức cắt cứng (`HARD_LIMIT - BACKSTOP = 117 s`) |
| `TIME_LIMIT` | `116.0` | Thời gian chạy mềm của bộ giải (`HARD_LIMIT - SAFETY`) |
| `PATIENCE` | `45.0` | Số giây không rút ngắn được dải trước khi khởi động lại tìm kiếm cục bộ |
| `SEED` | `0` | Hạt giống ngẫu nhiên cho tìm kiếm cục bộ |
| `PAIRING` | `True` | Bật/tắt cơ chế ghép cặp mảnh cùng loại |
| `PAIR_RATIO` | `0.97` | Ngưỡng tỉ lệ khung bao cặp / 2 mảnh rời để bật ghép cặp mặc định |
| `DOWNLOAD_DATASET` | `True` | Tự `git clone` bộ huấn luyện nếu chưa có trong `DATA_DIR` |
| `INPUT_FILE` | `DATA_DIR / "train" / "set_000000.json"` | Tệp đầu vào chạy ở Mục 11.2 |
| `OUTPUT_DIR` | `NOTEBOOK_DIR / "outputs"` | Thư mục lưu kết quả JSON |
| `RUN_BATCH` | `True` | Bật/tắt chạy đánh giá hàng loạt ở Mục 11.3 |
| `BATCH_FILES` | `5` | Số tệp huấn luyện lấy cách đều để đánh giá |
| `BATCH_TIME_LIMIT` | `30.0` | Thời gian chạy tối đa cho mỗi tệp trong Mục 11.3 |

## 5. Hướng dẫn sử dụng

### Cách 1: Chạy mặc định từ đầu đến cuối
1. Mở `bai02_ghep_cap.ipynb` bằng **VS Code** hoặc **Jupyter Notebook / JupyterLab**.
2. Chọn kernel Python ≥ 3.10 đã cài đủ thư viện.
3. Chạy tuần tự các ô (hoặc **Run All**):
   - **Mục 11.1:** kiểm tra checker với lời giải mẫu `n = 2` và trường hợp mảnh bị lật, sau đó giải ví dụ `R1`/`C1` trong `30 s` và vẽ sơ đồ (`outputs/placements_example.json`).
   - **Mục 11.2:** giải `INPUT_FILE`, in nhật ký theo từng mốc `n` và lưu kết quả vào `outputs/placements.json`.
   - **Mục 11.3:** đánh giá `BATCH_FILES` tệp huấn luyện với hạn `BATCH_TIME_LIMIT` giây/tệp và in bảng tổng hợp WA, tỷ lệ sử dụng vải.

### Cách 2: Chạy ngoại tuyến với dữ liệu mẫu có sẵn
Ở ô cấu hình (**Mục 2**), chỉnh lại:

```python
DOWNLOAD_DATASET = False
INPUT_FILE = Path("input-mau/set_000000.json")
RUN_BATCH = False
```

### Cách 3: Gọi hàm trực tiếp cho tệp JSON bất kỳ
Sau khi chạy các ô định nghĩa từ Mục 2 đến Mục 10, bạn có thể giải, kiểm tra và vẽ một tệp bất kỳ ở một ô mới:

```python
prob, sol, rep, info = solve_file(
    "input-mau/set_000001.json",
    OUTPUT_DIR / "my_result.json",
    time_limit=60,
    patience=20,
)
print(summary(prob, rep, info))
print("Hợp lệ:", rep["valid"], "| Lỗi:", rep["errors"][:5])
draw(prob, sol)
plt.show()
```

### Xem kết quả trên giao diện web CutForm
Mở `index.html` trên trình duyệt, chọn đúng đề JSON đầu vào, sau đó bấm **Nhập JSON** và nạp tệp `outputs/placements.json` (định dạng `{"placements": [...]}` với `piece_id` khớp `id` đầu vào) để xem trực quan và chỉnh sửa thủ công.

## 6. Đầu ra & lưu ý

- **Định dạng đầu ra:** JSON `{"placements": [...]}` đúng chuẩn đề; tọa độ được làm tròn 9 chữ số thập phân, `set_id` đánh số lại từ `1..n`.
- **Ghi tệp an toàn:** mỗi khi tìm được `n` lớn hơn và đã qua `check()`, notebook ghi qua tệp tạm rồi đổi tên nguyên tử (`os.replace`) nên tệp đích luôn là một lời giải trọn vẹn.
- **Đường dẫn làm việc:** `NOTEBOOK_DIR = Path.cwd()`, do đó `data/` và `outputs/` sẽ được tạo tại thư mục gốc của repo khi chạy từ thư mục gốc (cả hai đều đã có trong `.gitignore`).
- **Giới hạn thời gian trên các hệ điều hành:** cơ chế báo thức cắt cứng `SIGALRM` ở `117 s` hoạt động trên Linux/macOS; trên Windows, notebook vẫn dùng cơ chế dừng mềm theo `TIME_LIMIT`.
- **Ghi chú kết quả đo trong notebook:** trên 50 tệp huấn luyện (`100 s`/tệp), phiên bản ghép cặp tăng tổng `+6` bộ so với bản không ghép cặp (dùng vải trung bình `75,74% → 76,37%`, giảm `2,85 triệu mm²` WA).
