# Xếp ô — Sliding Puzzle

Bản web tĩnh viết bằng HTML, CSS và JavaScript thuần, dựa trên trò chơi WinForms trong thư mục `C:\SlidingPuzzle_SapXepSo`.

## Chạy trò chơi

Mở `index.html` bằng trình duyệt hiện đại. Không cần cài thư viện, máy chủ hay công cụ dựng mã. Ảnh tải lên và kỷ lục được lưu cục bộ trong trình duyệt.

Trang hướng dẫn cách giải 3×3 được hiển thị khi mở web. Nhấn **Vào trò chơi** để chơi; trong game, nút trên thanh đầu trang cho phép mở lại hướng dẫn mà không làm mất bàn đang chơi.

## Tệp

- `index.html`: cấu trúc giao diện và các điều khiển.
- `styles.css`: màu sắc, bố cục thích ứng và kiểu bàn cờ.
- `app.js`: trạng thái ván chơi, di chuyển, đồng hồ, chế độ ảnh và kỷ lục.
- `solver.js`: thuật toán BFS, DFS, A* và các hàm hỗ trợ.
- `img/anhmau1.jpg`, `img/anhmau2.jpg`, `img/anhmau3.jpg`: ảnh mẫu có thể chọn trực tiếp trong chế độ ảnh.

Bàn cờ có kích thước từ 3×3 đến 9×9. Mục tiêu chuẩn là đưa các số về thứ tự tăng dần, để ô trống ở góc dưới bên phải; bố cục cũ với ô trống ở góc trên bên trái cũng được tính là thắng. BFS, DFS và A* chỉ bật ở bàn 3×3, giống WinForms. Nhấn **Gợi ý** dưới bàn để mở danh sách thuật toán. Chọn một thuật toán để xem đường đi và ô phát sáng cần bấm tiếp theo. Bạn có thể chọn thuật toán khác để xem đường mới hoặc nhấn **Cho máy chạy** để máy thực hiện đường đang chọn.

Khi hoàn thành, game mở bảng kết quả gồm số bước, thời gian ván chơi, kỷ lục ít bước và kỷ lục thời gian. Giao diện tự xếp các điều khiển theo chiều dọc trên điện thoại; ảnh mẫu hiển thị trọn ảnh và thu gọn trên màn hình nhỏ.
