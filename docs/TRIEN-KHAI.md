# Triển khai Ascon-AEAD128 Lab

Tên gói mẫu là `vn.edu.et3310.asconlab`. Đặt mã gói/bundle ID thuộc phạm vi quản lý của đơn vị trước khi tạo dự án native nếu dự định phát hành. Có thể giữ mã mẫu khi chạy thử cục bộ.

| Mục tiêu | Máy thực hiện | Kết quả |
|---|---|---|
| Web | Windows, macOS hoặc Linux | URL HTTPS |
| PWA | Android, iOS hoặc desktop | Biểu tượng trên màn hình chính và chạy ngoại tuyến sau lần tải đầy đủ |
| Android native | Windows, macOS hoặc Linux + Android Studio | APK thử nghiệm hoặc AAB phát hành |
| iOS native | Mac tương thích với Xcode 26 trở lên | App chạy trên Simulator/thiết bị hoặc bản phân phối qua TestFlight |

## 1. Web

### Chạy cục bộ
Giải nén, mở terminal tại thư mục dự án rồi chạy `npm test` và `npm run dev`. Mở http://localhost:4173. Nếu cần dùng cổng khác trong PowerShell, đặt `$env:PORT=8080` trước lệnh `npm run dev`.

### Netlify
1. Truy cập [Netlify Drop](https://app.netlify.com/drop).
2. Kéo riêng thư mục `dist` vào màn hình upload. Thư mục đó phải chứa `index.html` ngay tại thư mục gốc. Dùng URL HTTPS Netlify trả về.
3. Nếu nối kho Git để triển khai tự động, đặt Publish directory là `dist` và để trống Build command. Tệp `netlify.toml` đã khai báo thư mục publish.
4. Kiểm tra bốn màn hình và ca sửa gói trước khi gửi URL cho sinh viên.

Với GitHub Pages, có thể dùng quy trình upload Pages artifact của GitHub Actions chỉ định đường dẫn `dist`. Tất cả đường dẫn tài nguyên đều tương đối nên chạy được dưới đường dẫn tên repo. Xem [tài liệu GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## 2. Cross-platform nhanh bằng PWA

1. Mở bản Web HTTPS trên Android hoặc iPhone. Chờ tải hoàn tất và mở một màn hình bất kỳ.
2. Android Chrome: mở menu và chọn **Install app** hoặc **Add to Home screen**, tùy trình duyệt.
3. iPhone Safari: mở **Chia sẻ**, chọn **Thêm vào MH chính**.
4. Mở bằng biểu tượng. Để kiểm tra ngoại tuyến, đóng App, bật chế độ máy bay và mở lại. Sau lần tải và kích hoạt service worker thành công, các màn hình chính có thể chạy ngoại tuyến.
5. Khi cập nhật nội dung Web, đổi tên cache trong `dist/sw.js`, redeploy rồi đóng các cửa sổ App cũ để worker mới có thể kích hoạt.

## 3. Android trên Dell Windows 11

Dùng Node.js 22 trở lên và Android Studio 2025.2.1 trở lên cho Capacitor 8. Cài SDK theo hướng dẫn Android Studio và tạo máy ảo hoặc bật USB debugging trên máy Android thử nghiệm.

```powershell
npm install @capacitor/core@8 @capacitor/android@8
npm install --save-dev @capacitor/cli@8
npx cap add android
npx cap sync android
npx cap open android
```

Trong Android Studio, đợi Gradle đồng bộ xong rồi chọn thiết bị và nhấn **Run**. Có thể tạo APK debug từ PowerShell bằng `cd android` rồi chạy `.\gradlew.bat assembleDebug`. Tệp nằm tại `android/app/build/outputs/apk/debug/app-debug.apk` tính từ thư mục dự án. Để phát hành, dùng **Build > Generate Signed Bundle / APK**, chọn Android App Bundle, ký bằng khóa phát hành và tải lên Play Console. Giữ khóa ký theo quy trình của đơn vị.

## 4. iOS trên Mac

Dùng Mac có macOS tương thích với Xcode 26 hoặc mới hơn, Node.js 22 trở lên và Xcode Command Line Tools. Có thể dùng Mac mini M1 nếu máy đáp ứng phiên bản macOS/Xcode. Bản iOS PWA ở mục 2 có thể cài trực tiếp trên iPhone từ URL HTTPS.

```sh
xcode-select --install
npm install @capacitor/core@8 @capacitor/ios@8
npm install --save-dev @capacitor/cli@8
npx cap add ios
npx cap sync ios
npx cap open ios
```

Trong Xcode, chọn simulator và nhấn **Run**. Với iPhone thật, chọn đúng team trong **Signing & Capabilities**, xác nhận bundle identifier rồi chạy trên máy thử. Để phân phối, dùng tài khoản Apple Developer của đơn vị, chọn **Product > Archive**, tải bản build lên App Store Connect và phân phối nội bộ qua TestFlight. Các bước ký, archive và phát hành cần thực hiện trong bộ công cụ native tương ứng.

## 5. Cập nhật một mã nguồn cho cả ba nền tảng

Chỉnh trực tiếp HTML, CSS hoặc JS trong `dist/`. Chạy `npm test` và thử Web. Web được cập nhật khi publish lại `dist/`. Trên máy đã tạo dự án native, chạy `npx cap sync android` hoặc `npx cap sync ios`, rồi build lại trong IDE. Lệnh `cap add` chỉ dùng lần đầu. Commit lockfile và thư mục native đã tạo vào kho dự án riêng nếu nhóm cần tái lập các bản build.

## Kiểm tra nghiệm thu nhanh

| Ca | Kết quả cần thấy |
|---|---|
| IoT 16 byte | C dài 16 byte. Phần dư rỗng vẫn xử lý đệm và sinh 0 byte C. |
| IoT 17 byte | C dài 17 byte. Phần dư tạo 1 byte C. |
| A và P rỗng | Pha A vẫn lật bit phân miền. C rỗng và T dài 16 byte. |
| Gói gốc bên nhận | Xác thực thành công. Trạng thái hai bên trùng sau cập nhật từng khối dữ liệu. |
| Sửa một byte trong A, C, N hoặc T | Xác thực thất bại và bản rõ không hiển thị. |
| PWA sau lần tải đầy đủ | Tạo gói, mã hóa, giải mã và chấm bài khi ngoại tuyến. |

Tài liệu: [Capacitor v8](https://capacitorjs.com/docs/v8/getting-started), [môi trường v8](https://capacitorjs.com/docs/v8/getting-started/environment-setup), [NIST SP 800-232](https://doi.org/10.6028/NIST.SP.800-232).
