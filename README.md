# Ascon-AEAD128 Lab

Phòng thực hành ET3310 bằng tiếng Việt. Bản triển khai chạy hoàn toàn trên trình duyệt, sử dụng Ascon-AEAD128 trong NIST SP 800-232.

## Chạy nhanh

Cài Node.js 22 trở lên, giải nén ZIP và mở terminal tại thư mục có `package.json`.

```sh
npm test
npm run dev
```

Mở http://localhost:4173. Web và bộ kiểm thử không cần cài package. Dừng máy chủ bằng Ctrl+C.

## Thực hành

1. Chọn gói IoT 16 hoặc 17 byte. Giữ dữ liệu mẫu hoặc nhập A và P dưới dạng UTF-8 hay hex. K và N bắt buộc là 16 byte hex. Mỗi trường A và P nhận tối đa 1.024 byte.
2. Chạy mã hóa. Dùng thanh pha hoặc nút bước để xem dữ liệu, rate và capacity. Mở vòng hoán vị để quan sát ba lớp. Chọn một vị trí bit để xem cột S-box.
3. Chuyển sang bên nhận và chạy xác thực. Lần theo bước vết giải mã. Ở thao tác cập nhật khối dữ liệu, hai trạng thái bên gửi và bên nhận xuất hiện cạnh nhau.
4. Chọn A, C, N hoặc T rồi lật bit thấp ở byte cần sửa. Chạy lại xác thực. Khôi phục gói gốc để lặp lại.
5. Trả lời ba câu trong màn hình Thực hành. Mỗi đáp án đi kèm lời giải.
   
Phiên chạy chặn việc mã hóa nội dung mới với cặp khóa–nonce đã dùng trong phiên. Các lần chạy lại cùng dữ liệu mẫu được phép để giữ kết quả tái lập. Dùng khóa mẫu trong lớp vì giao diện cho xem trạng thái nội bộ. JavaScript và BigInt của trình duyệt không cung cấp bảo đảm thời gian hằng. Bản này phục vụ giảng dạy.

## Cấu trúc dự án

| Đường dẫn | Nội dung |
|---|---|
| `dist/index.html`, `dist/style.css` | Giao diện đáp ứng điện thoại và desktop |
| `dist/app.js` | Luồng học, phát lại bước vết, sửa gói, chấm bài |
| `dist/ascon.js` | Lõi mã hóa, giải mã và ghi bước vết |
| `dist/sw.js`, `dist/manifest.webmanifest` | PWA và lưu tài nguyên dùng ngoại tuyến |
| `tests/` | Vector tham chiếu và các ca hồi quy |
| `capacitor.config.json` | Cấu hình đóng gói đa nền tảng |
| `docs/TRIEN-KHAI.md` | Hướng dẫn triển khai đầy đủ |

`dist/` là mã nguồn web có thể chỉnh sửa trực tiếp. Cấu hình Capacitor tạo thư mục native tại máy thực hiện đóng gói.

## Tài liệu đối chiếu

- [NIST SP 800-232](https://doi.org/10.6028/NIST.SP.800-232), mục 3 và 4, Phụ lục A.
- [ascon/ascon-c – Ascon-AEAD128 Known Answer Tests](https://github.com/ascon/ascon-c/blob/main/crypto_aead/asconaead128/LWC_AEAD_KAT_128_128.txt). Tệp JSON trong dự án chứa các vector có đủ sáu trường lấy từ 3.800 dòng đầu.
