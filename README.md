# MediCare – Đặt lịch khám bệnh online

Ứng dụng web đặt lịch khám bệnh xây dựng bằng Vite + React + TypeScript.

## Chạy

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # bản production trong dist/
npm run preview
npm run test:e2e   # kiểm thử tự động (cần npm run dev ở cửa sổ khác)
```

## Tài khoản mẫu

| Vai trò | Tài khoản | Mật khẩu |
|---|---|---|
| Admin | `Admin` | `Admin` |
| Bác sĩ | `DrVinh`, `DrMinh`, `DrHung`, `DrDieu` | `Doctor` |
| Bệnh nhân | tự đăng ký | |

## Các trang

| Đường dẫn | Chức năng | Vai trò |
|---|---|---|
| `/login`, `/register` | Đăng nhập, đăng ký | Khách |
| `/` | Trang chủ, lịch khám sắp tới, chuyên khoa | Tất cả |
| `/doctors` | Tìm và lọc bác sĩ | Tất cả |
| `/book/:doctorId`, `/cart` | Chọn ngày giờ, xác nhận đặt lịch | Bệnh nhân |
| `/orders` | Lịch sắp tới/đã khám + huỷ lịch (bệnh nhân), lịch bệnh nhân (bác sĩ), tất cả đơn + thống kê (admin) | Tất cả |
| `/notify` | Nhắc lịch khám sắp tới | Tất cả |
| `/account`, `/account/profile` | Trang cá nhân, sửa thông tin | Tất cả |
| `/account/file` | Hồ sơ bệnh án | Bệnh nhân |
| `/admin/*` | Quản lý bác sĩ, dịch vụ, loại khám, phòng, ca và giờ làm việc | Admin |

## Cấu trúc

- `src/db/` – kiểu dữ liệu, dữ liệu mẫu, kho dữ liệu (`localStorage`) và hàm nghiệp vụ
- `src/components/` – thành phần dùng chung (bố cục, modal, thông báo…)
- `src/pages/` – các trang; `src/pages/admin/` – trang quản trị
- `tests/e2e/` – kịch bản kiểm thử Playwright

Dữ liệu chỉ lưu trên trình duyệt (không có backend); mật khẩu lưu dạng thô,
chỉ dùng cho mục đích demo. Admin có nút "Khôi phục dữ liệu mẫu" trong trang Cá nhân.
