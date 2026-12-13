# Kiến trúc Kỹ thuật & Thiết kế Hệ thống (ARCHITECTURE)
## Hệ thống Quản lý Bán hàng, Tồn kho và Công nợ tại Cửa hàng

- **Phiên bản**: 1.0 (MVP Local-First)
- **Người lập**: Minh — Tech Lead / Solutions Architect
- **Đầu vào**: [`docs/PRD.md`](./PRD.md)
- **Trạng thái**: Chốt kiến trúc — Sẵn sàng bàn giao `agent-designer`, `agent-backend`, `agent-frontend` và `agent-qa` (Plan Gate Passed)

---

## 1. Tech Stack & Lý do lựa chọn (Ponytail Simplicity Ladder)

Áp dụng nguyên tắc **Local-First & Zero Over-Engineering** để chạy ngay trên máy cá nhân, không cần cài đặt database, không phụ thuộc CDN/Internet, tốc độ phản hồi `< 100ms` và dễ chụp ảnh thuyết trình Chương 3:

| Thành phần | Công nghệ lựa chọn | Lý do chọn |
| :--- | :--- | :--- |
| **Giao diện (UI)** | **HTML5 + CSS3 thuần (CSS Custom Properties, Grid, Flexbox)** | Gọn nhẹ, không cần bundler phức tạp, kiểm soát chính xác bố cục 2 cột POS ở `1366x768` và `@media print` cho hóa đơn 80mm/A5. |
| **Logic & Kiến trúc** | **Vanilla JavaScript (ES Modules — ES2022)** | Tách module rõ ràng theo từng trang/service, không cần `npm install` nặng nề, hỗ trợ chạy test trực tiếp bằng `node --test`. |
| **Lưu trữ dữ liệu** | **`localStorage` (namespace `pos_store_v1`)** | Dữ liệu bền vững sau khi nhấn `F5`, liên thông tức thì giữa 6 màn hình, có nút "Khôi phục dữ liệu mẫu" 1 chạm. Có fallback in-memory khi chạy unit test trên Node.js. |
| **Định tuyến (Routing)** | **Hash-based SPA Router (`#/login`, `#/pos`, ...)** | Chuyển màn hình mượt không reload trang, tự động kiểm tra quyền RBAC trước khi render. |
| **Local Web Server** | **Node.js built-in `http` (`server.js`, 0 dependency)** | Chạy `npm start` mở ngay `http://localhost:3000`, tránh lỗi CORS khi trình duyệt load ES Modules từ `file://`, tích hợp bảo vệ Path Traversal. |
| **Đồ họa offline** | **Inline SVG (Icons, VietQR mẫu, Biểu đồ cột doanh thu)** | Hoạt động 100% offline, sắc nét trên mọi độ phân giải, không bị vỡ ảnh khi thuyết trình không có mạng. |

> **Quy tắc bảo mật & chất lượng bắt buộc**:
> - Mọi chuỗi người dùng nhập trước khi chèn vào `innerHTML` **BẮT BUỘC** đi qua `escapeHtml()` trong `src/utils/dom.js` (chống XSS).
> - `server.js` **BẮT BUỘC** kiểm tra `path.relative(ROOT_DIR, resolvedPath)` không bắt đầu bằng `..` (chống Path Traversal).
> - Không để lại `console.log`, `// TODO`, hay hàm rỗng.
> - Ngôn ngữ hiển thị trên UI là **100% tiếng Việt**; tên biến/file/field trong mã nguồn dùng **camelCase** thống nhất.

---

## 2. Cây thư mục chuẩn (Directory Tree)

Mọi thành viên **BẮT BUỘC** tuân thủ chính xác tên thư mục và tên file dưới đây:

```text
.
├── index.html                          # Entry HTML duy nhất (mount #app và #print-area)
├── package.json                        # Khai báo "type": "module" và scripts: dev, start, test
├── server.js                           # Static HTTP server 0-dependency chạy tại http://localhost:3000
├── docs/
│   ├── PRD.md                          # Yêu cầu sản phẩm (PM)
│   ├── ARCHITECTURE.md                 # Tài liệu kiến trúc này (Tech Lead)
│   ├── QA_REPORT.md                    # Báo cáo kiểm thử nghiệm thu (QA)
│   └── DEMO_GUIDE.md                   # Hướng dẫn chạy & kịch bản chụp ảnh Chương 3 (QA)
├── src/
│   ├── main.js                         # Bootstrap app, Hash Router, RBAC Guard, Global Keyboard Shortcuts
│   ├── styles/
│   │   ├── tokens.css                  # Design tokens: màu sắc, font, spacing, radius, shadow, z-index
│   │   ├── base.css                    # Reset CSS, typography tiếng Việt, tabular-nums, utility classes
│   │   ├── layout.css                  # App Shell (Sidebar, Topbar, RoleSwitcher), Grid 2 cột POS
│   │   ├── components.css              # Button, Input, Select, Badge, Card, Table, Modal, Alert, Toast, Tabs
│   │   └── print.css                   # @media print riêng cho khổ 80mm (.print-80mm) và A5 (.print-a5)
│   ├── data/
│   │   └── mockData.js                 # Dữ liệu mẫu tiếng Việt (15 mặt hàng, 3 NCC, 6 KH, HĐ, Thu nợ, Ngoại lệ, TK)
│   ├── utils/
│   │   ├── format.js                   # formatVnd(), formatDateTime(), formatDate(), parseNumber()
│   │   ├── validators.js               # Validate SĐT, số tiền, tồn kho, mật khẩu, tên đăng nhập
│   │   ├── dom.js                      # escapeHtml(), showToast(), showConfirmModal(), formatShortcutBadge()
│   │   └── icons.js                    # Bộ SVG icons inline (không phụ thuộc CDN)
│   ├── services/
│   │   ├── storage.js                  # Đọc/ghi nguyên tử localStorage ('pos_store_v1'), sinh mã chứng từ, reset
│   │   ├── authService.js              # Đăng nhập, đăng xuất, chuyển vai trò demo, ma trận phân quyền RBAC
│   │   ├── posService.js               # Tìm hàng, tính tiền, chốt đơn, trừ tồn, ghi thẻ kho, in lại, gửi ngoại lệ
│   │   ├── inventoryService.js         # CRUD hàng hóa, lọc tồn thấp, lập phiếu nhập kho, kiểm kê, thẻ kho
│   │   ├── debtService.js              # CRUD khách hàng, chi tiết công nợ hóa đơn, lập phiếu thu nợ phân bổ
│   │   └── adminService.js             # CRUD tài khoản, duyệt/từ chối ngoại lệ liên thông, nhật ký, báo cáo M6
│   ├── components/
│   │   ├── AppShell.js                 # Khung giao diện chính: Sidebar phân quyền + Topbar + Badge chờ duyệt
│   │   ├── RoleSwitcher.js             # Thanh chuyển nhanh 3 vai trò demo + nút Khôi phục dữ liệu mẫu
│   │   ├── VietQrBox.js                # Khối mã VietQR vẽ bằng SVG thuần + thông tin chuyển khoản
│   │   ├── InvoiceModal.js             # Modal xem trước & in hóa đơn (80mm/A5), hiển thị "Bản in lại"
│   │   └── RecentInvoicesModal.js      # Modal danh sách hóa đơn đã bán trong ngày (in lại / gửi yêu cầu hủy)
│   └── pages/
│       ├── LoginPage.js                # Màn hình 1: Đăng nhập + hiện/ẩn mật khẩu + 3 thẻ tài khoản mẫu
│       ├── PosPage.js                  # Màn hình 2: Bán hàng & Thanh toán tại quầy (2 cột + F1/F2/F9/F10)
│       ├── InventoryPage.js            # Màn hình 3: Hàng hóa, Lập phiếu nhập kho, Kiểm kê & Thẻ kho
│       ├── CustomersDebtPage.js        # Màn hình 4: Khách hàng quen, Công nợ theo hóa đơn & Phiếu thu nợ
│       ├── AdminApprovalPage.js        # Màn hình 5: Quản lý tài khoản, Phê duyệt ngoại lệ & Nhật ký thao tác
│       └── ReportsPage.js              # Màn hình 6: Báo cáo Doanh thu, Biểu đồ ngày, Tồn thấp & Công nợ
└── tests/
    └── services.test.js                # Unit & Integration test chạy bằng `node --test`
```

---

## 3. Luồng dữ liệu & Kiến trúc State (Data Flow)

```text
[UI Pages / Components]
        │  Gọi hàm Service (không thao tác trực tiếp localStorage)
        ▼
[Business Services: auth / pos / inventory / debt / admin]
        │  Validate input -> Kiểm tra RBAC -> Thực thi nghiệp vụ liên thông -> Ghi NhatKyThaoTac
        ▼
[Storage Layer: src/services/storage.js]
        │  Đọc / Ghi nguyên tử 1 JSON object duy nhất vào localStorage['pos_store_v1']
        ▼
[Custom Event: 'store:changed']
        │  Thông báo AppShell cập nhật Badge số yêu cầu chờ duyệt & re-render màn hình hiện tại
        ▼
[UI Cập nhật đồng bộ 100% giữa 6 màn hình]
```

### Quy ước Route & Bảo vệ phân quyền (RBAC)
| Route Hash | Màn hình | Vai trò được phép |
| :--- | :--- | :--- |
| `#/login` | Màn hình 1: Đăng nhập | Tất cả (khi chưa đăng nhập) |
| `#/pos` | Màn hình 2: Bán hàng tại quầy (POS) | `QuanLy`, `NhanVienBanHang` |
| `#/inventory` | Màn hình 3: Hàng hóa, Nhập kho & Thẻ kho | `QuanLy`, `NhanVienKho`, `NhanVienBanHang` *(chỉ xem danh sách hàng)* |
| `#/customers` | Màn hình 4: Khách hàng & Công nợ | `QuanLy`, `NhanVienBanHang` |
| `#/admin` | Màn hình 5: Tài khoản, Phê duyệt & Nhật ký | `QuanLy` |
| `#/reports` | Màn hình 6: Báo cáo Doanh thu, Tồn kho & Công nợ | `QuanLy` |

**Màn hình mặc định sau khi đăng nhập / chuyển vai trò**:
- `QuanLy` → `#/reports`
- `NhanVienBanHang` → `#/pos`
- `NhanVienKho` → `#/inventory`

---

## 4. Mô hình Dữ liệu chuẩn (Data Model — 11 Thực thể)

Toàn bộ dữ liệu lưu trong `localStorage.getItem('pos_store_v1')` dưới dạng 1 JSON object có cấu trúc root như sau:

```js
{
  version: 1,
  config: {
    storeName: 'Cửa Hàng Tạp Hóa Minh Phát',
    storeAddress: '128 Nguyễn Trãi, Quận 5, TP. Hồ Chí Minh',
    storePhone: '0909 123 456',
    maxCashierDiscountPercent: 5,     // Ngưỡng chiết khấu tối đa Thu ngân (5%)
    defaultCustomerCreditLimit: 2000000, // Hạn mức nợ mặc định khách mới (2.000.000 VNĐ)
    bankInfo: {
      bankName: 'Vietcombank',
      accountNumber: '0071001234567',
      accountHolder: 'CUA HANG TAP HOA MINH PHAT'
    }
  },
  session: {
    taiKhoanId: 'tk-2',
    nguoiDungId: 'nd-2',
    tenDangNhap: 'thungan01',
    hoTen: 'Trần Thị Lan',
    vaiTro: 'NhanVienBanHang' // 'QuanLy' | 'NhanVienBanHang' | 'NhanVienKho'
  }, // null khi chưa đăng nhập
  users: [],            // NguoiDung[]
  accounts: [],         // TaiKhoan[]
  products: [],         // HangHoa[]
  suppliers: [],        // NhaCungCap[]
  importReceipts: [],   // PhieuNhap[]
  stockCards: [],       // TheKho[]
  customers: [],        // KhachHang[]
  invoices: [],         // HoaDon[]
  debtReceipts: [],     // PhieuThuNo[]
  approvalRequests: [], // YeuCauNgoaiLe[]
  auditLogs: []         // NhatKyThaoTac[]
}
```

### Schema chi tiết 11 thực thể (Frontend & Backend dùng chung 100%)

1. **`NguoiDung` (`users`)**:
   - `id: string`, `maNguoiDung: string` (`ND001`), `hoTen: string`, `soDienThoai: string`, `email: string`, `createdAt: string` (ISO)
2. **`TaiKhoan` (`accounts`)**:
   - `id: string`, `nguoiDungId: string`, `tenDangNhap: string`, `matKhau: string`, `vaiTro: 'QuanLy' | 'NhanVienBanHang' | 'NhanVienKho'`, `trangThai: 'ACTIVE' | 'LOCKED'`, `createdAt: string`, `updatedAt: string`
3. **`HangHoa` (`products`)**:
   - `id: string`, `maHang: string` (`SP001`), `maVach: string` (`893...`), `tenHang: string`, `nhomHang: string`, `donViTinh: string`, `giaNhap: number`, `giaBan: number`, `tonHienTai: number`, `tonToiThieu: number`, `trangThai: 'ACTIVE' | 'INACTIVE'`, `updatedAt: string`
4. **`NhaCungCap` (`suppliers`)**:
   - `id: string`, `maNcc: string` (`NCC01`), `tenNcc: string`, `soDienThoai: string`, `diaChi: string`
5. **`PhieuNhap` (`importReceipts`)**:
   - `id: string`, `maPhieuNhap: string` (`PNK20261129-001`), `nhaCungCapId: string`, `tenNhaCungCap: string`, `nguoiLapId: string`, `tenNguoiLap: string`, `ngayNhap: string`, `ghiChu: string`, `tongTien: number`
   - `chiTiet: Array<{ hangHoaId, maHang, tenHang, donViTinh, soLuong, donGiaNhap, thanhTien }>`
6. **`TheKho` (`stockCards`)**:
   - `id: string`, `thoiGian: string`, `maChungTu: string`, `hangHoaId: string`, `maHang: string`, `tenHang: string`, `loaiBienDong: 'NHAP_KHO' | 'XUAT_BAN' | 'HOAN_KHO' | 'KIEM_KE'`, `soLuongThayDoi: number` (`+X` hoặc `-X`), `tonSauGiaoDich: number`, `nguoiThucHienId: string`, `tenNguoiThucHien: string`, `ghiChu: string`
7. **`KhachHang` (`customers`)**:
   - `id: string`, `maKhachHang: string` (`KH001`), `hoTen: string`, `soDienThoai: string`, `diaChi: string`, `hanMucNo: number`, `tongNoHienTai: number`, `ghiChu: string`, `createdAt: string`
8. **`HoaDon` (`invoices`)**:
   - `id: string`, `maHoaDon: string` (`HD20261129-001`), `ngayTao: string`, `khachHangId: string | null`, `tenKhachHang: string`, `soDienThoaiKhach: string`, `nguoiBanId: string`, `tenNguoiBan: string`
   - `chiTiet: Array<{ hangHoaId, maHang, tenHang, donViTinh, soLuong, donGia, thanhTien }>`
   - `tamTinh: number`, `tyLeChietKhau: number`, `tienChietKhau: number`, `tongThanhToan: number`
   - `phuongThucThanhToan: 'TIEN_MAT' | 'CHUYEN_KHOAN' | 'GHI_NO'`
   - `tienKhachDua: number`, `tienThua: number`, `daXacNhanChuyenKhoan: boolean`
   - `daThanhToan: number`, `conNo: number`
   - `trangThai: 'HOAN_THANH' | 'CHO_DUYET' | 'DA_HUY'`
   - `trangThaiCongNo: 'KHONG_NO' | 'CHUA_THANH_TOAN' | 'THANH_TOAN_MOT_PHAN' | 'DA_TAT_TOAN'`
   - `soLanIn: number` *(0 = chưa in, 1 = đã in bản gốc, >= 2 = "Bản in lại")*
   - `ghiChu: string`
9. **`PhieuThuNo` (`debtReceipts`)**:
   - `id: string`, `maPhieuThu: string` (`PTN20261129-001`), `ngayThu: string`, `khachHangId: string`, `tenKhachHang: string`, `hoaDonId: string | null`, `maHoaDon: string`, `soTienThu: number`, `phuongThuc: 'TIEN_MAT' | 'CHUYEN_KHOAN'`, `nguoiThuId: string`, `tenNguoiThu: string`, `ghiChu: string`
   - `phanBo: Array<{ hoaDonId, maHoaDon, soTien }>`
10. **`YeuCauNgoaiLe` (`approvalRequests`)**:
    - `id: string`, `maYeuCau: string` (`YC20261129-001`), `loaiYeuCau: 'CHIET_KHAU_VUOT_MUC' | 'NO_VUOT_HAN_MUC' | 'HUY_HOA_DON'`, `trangThai: 'CHO_DUYET' | 'DA_DUYET' | 'TU_CHOI'`, `ngayTao: string`, `nguoiGuiId: string`, `tenNguoiGui: string`, `vaiTroNguoiGui: string`, `lyDoGui: string`, `hoaDonId: string | null`, `duLieuDonHang: object | null`, `tomTat: string`, `nguoiDuyetId: string | null`, `tenNguoiDuyet: string | null`, `ngayXuLy: string | null`, `ghiChuDuyet: string`
11. **`NhatKyThaoTac` (`auditLogs`)**:
    - `id: string`, `thoiGian: string`, `nguoiThucHienId: string`, `tenNguoiThucHien: string`, `vaiTro: string`, `hanhDong: string`, `doiTuong: string`, `moTa: string`

---

## 5. Service Contract (Frontend ↔ Business Services)

Mọi hàm ghi/xử lý nghiệp vụ trong `src/services/*.js` **BẮT BUỘC** trả về kết quả theo chuẩn thống nhất:
- **Thành công**: `{ ok: true, data: ... }`
- **Lỗi**: `{ ok: false, error: 'Thông báo lỗi tiếng Việt rõ ràng', code: 'VALIDATION_ERROR' | 'FORBIDDEN' | 'NOT_FOUND' | 'CONFLICT' }`

### 5.1. `src/services/authService.js`
- `login(tenDangNhap, matKhau)` → Kiểm tra rỗng, kiểm tra tồn tại, kiểm tra `trangThai !== 'LOCKED'`, lưu `session`, ghi `NhatKyThaoTac` (`DANG_NHAP`). Trả `{ ok: true, data: session }`.
- `logout()` → Xóa `session`.
- `getCurrentUser()` → Trả `session | null`.
- `switchDemoRole(vaiTro)` → Chuyển nhanh sang tài khoản đại diện của vai trò (`QuanLy` / `NhanVienBanHang` / `NhanVienKho`), ghi `NhatKyThaoTac`. Trả `{ ok: true, data: session }`.
- `canAccessRoute(vaiTro, route)` → `boolean`.
- `canPerform(vaiTro, action)` → `boolean` (kiểm tra quyền chi tiết: `EDIT_PRICE`, `EDIT_CREDIT_LIMIT`, `APPROVE_EXCEPTION`, `MANAGE_ACCOUNTS`, `CREATE_IMPORT`, `ADJUST_STOCK`, `POS_SELL`, `COLLECT_DEBT`, `VIEW_REPORTS`).
- `getDefaultRoute(vaiTro)` → `'#/reports' | '#/pos' | '#/inventory'`.

### 5.2. `src/services/posService.js`
- `searchProducts(keyword)` → Tìm theo `maHang`, `maVach`, `tenHang` (không phân biệt hoa/thường & dấu tiếng Việt).
- `calculateOrderTotals({ items, tyLeChietKhau, tienChietKhauTuyChinh })` → Trả `{ tamTinh, tyLeChietKhau, tienChietKhau, tongThanhToan, vuotNguongChietKhau }`.
- `createInvoice(payload)` → Chốt đơn trực tiếp:
  - Validate giỏ hàng không rỗng, số lượng `<= tonHienTai`, Tiền mặt đủ tiền, Chuyển khoản đã xác nhận, Ghi nợ có khách quen & không vượt hạn mức (trừ khi `QuanLy`).
  - Sinh `maHoaDon`, trừ `tonHienTai`, ghi `TheKho` (`XUAT_BAN`), cộng `tongNoHienTai` nếu `GHI_NO`, lưu `HoaDon`, ghi `NhatKyThaoTac` (`CHOT_DON`).
- `submitExceptionOrder(payload)` → Tạo `YeuCauNgoaiLe` (`CHIET_KHAU_VUOT_MUC` hoặc `NO_VUOT_HAN_MUC`) trạng thái `CHO_DUYET`, lưu kèm `duLieuDonHang`, ghi `NhatKyThaoTac` (`GUI_NGOAI_LE`). Không trừ tồn kho trước khi duyệt.
- `markInvoicePrinted(hoaDonId)` → Tăng `soLanIn += 1`, ghi `NhatKyThaoTac` (`IN_HOA_DON`). Trả `{ ok: true, data: invoice }`.
- `requestCancelInvoice(hoaDonId, lyDo)` → Kiểm tra lý do không rỗng & hóa đơn ở trạng thái `HOAN_THANH`, tạo `YeuCauNgoaiLe` (`HUY_HOA_DON`) trạng thái `CHO_DUYET`, ghi `NhatKyThaoTac`.
- `getRecentInvoices(filter)` → Danh sách hóa đơn mới nhất trước (lọc theo trạng thái / từ khóa).
- `getInvoiceById(hoaDonId)` → Trả `HoaDon | null`.

### 5.3. `src/services/inventoryService.js`
- `getProducts({ keyword, onlyLowStock, nhomHang })` → Trả danh sách mặt hàng kèm trường tính toán `mucDoTon: 'HET_HANG' | 'SAP_HET' | 'DU_HANG'`.
- `createProduct(payload)` → Chỉ `QuanLy`. Validate trùng `maHang`/`maVach`, `giaBan >= 0`.
- `updateProduct(id, payload)` → Chỉ `QuanLy` được sửa `giaBan` và thông tin hàng hóa.
- `getSuppliers()` → Danh sách `NhaCungCap`.
- `createImportReceipt({ nhaCungCapId, ghiChu, items })` → Chỉ `QuanLy` hoặc `NhanVienKho`. Validate NCC & `items` (`soLuong > 0`, `donGiaNhap >= 0`). Sinh `maPhieuNhap`, cộng `tonHienTai`, ghi `TheKho` (`NHAP_KHO`), ghi `NhatKyThaoTac`.
- `getImportReceipts()` → Lịch sử phiếu nhập mới nhất trước.
- `adjustStockAudit({ hangHoaId, tonThucTe, lyDo })` → Chỉ `QuanLy` hoặc `NhanVienKho`. Validate `tonThucTe >= 0`, `tonThucTe !== tonHienTai`, `lyDo` không rỗng. Cập nhật `tonHienTai = tonThucTe`, ghi `TheKho` (`KIEM_KE`), ghi `NhatKyThaoTac`.
- `getStockCards({ hangHoaId, loaiBienDong })` → Lịch sử thẻ kho mới nhất trước.

### 5.4. `src/services/debtService.js`
- `getCustomers(keyword)` → Danh sách khách quen kèm `tyLeSuDungHanMuc` (%).
- `createCustomer(payload)` → `QuanLy` hoặc `NhanVienBanHang`. Nếu là Thu ngân, tự ép `hanMucNo = config.defaultCustomerCreditLimit`.
- `updateCustomer(id, payload)` → Chỉ `QuanLy` được cập nhật `hanMucNo`; Thu ngân chỉ sửa tên, SĐT, địa chỉ, ghi chú.
- `getCustomerDebtDetail(khachHangId)` → Trả `{ customer, debtInvoices, debtReceipts }`.
- `createDebtReceipt({ khachHangId, hoaDonId, soTienThu, phuongThuc, ghiChu })` → Validate `soTienThu > 0` và `<= soConNo`. Nếu chọn `hoaDonId` thì trừ trực tiếp hóa đơn đó; nếu để trống thì tự phân bổ từ hóa đơn cũ nhất. Cập nhật `daThanhToan`, `conNo`, `trangThaiCongNo`, giảm `tongNoHienTai`, lưu `PhieuThuNo`, ghi `NhatKyThaoTac` (`THU_NO`).

### 5.5. `src/services/adminService.js`
- `getAccountList()` → Join `TaiKhoan` + `NguoiDung` (chỉ `QuanLy`).
- `createAccount({ hoTen, soDienThoai, email, tenDangNhap, matKhau, vaiTro })` → Kiểm tra trùng `tenDangNhap`.
- `updateAccount(taiKhoanId, { hoTen, soDienThoai, vaiTro })` → Cập nhật `NguoiDung` + `TaiKhoan`.
- `toggleAccountLock(taiKhoanId)` → Chặn tự khóa tài khoản đang đăng nhập (`session.taiKhoanId`).
- `resetPassword(taiKhoanId, newPassword = '123456')` → Đặt lại mật khẩu + ghi `NhatKyThaoTac`.
- `getApprovalRequests({ trangThai, loaiYeuCau })` → Danh sách yêu cầu ngoại lệ mới nhất trước.
- `getPendingApprovalCount()` → Số yêu cầu `CHO_DUYET` (hiển thị badge trên Sidebar).
- `approveRequest(requestId, ghiChuDuyet)` → Chỉ `QuanLy`:
  - `CHIET_KHAU_VUOT_MUC` / `NO_VUOT_HAN_MUC`: Tự động chốt đơn từ `duLieuDonHang` (sinh `HoaDon`, trừ tồn kho, ghi `TheKho` `XUAT_BAN`, cộng nợ nếu `GHI_NO`).
  - `HUY_HOA_DON`: Đổi `HoaDon.trangThai = 'DA_HUY'`, cộng hoàn tồn kho cho toàn bộ `chiTiet`, ghi `TheKho` (`HOAN_KHO`), giảm `KhachHang.tongNoHienTai -= hoaDon.conNo` (nếu có nợ) và đặt `hoaDon.conNo = 0`.
  - Ghi `NhatKyThaoTac` (`DUYET_NGOAI_LE`).
- `rejectRequest(requestId, lyDoTuChoi)` → Bắt buộc `lyDoTuChoi` không rỗng. Đổi trạng thái `TU_CHOI`, không đổi tồn/nợ, ghi `NhatKyThaoTac` (`TU_CHOI_NGOAI_LE`).
- `getAuditLogs({ hanhDong, keyword })` → Lịch sử nhật ký thao tác mới nhất trước.
- `getDashboardReport(range = '7_DAYS')` → `range: 'TODAY' | '7_DAYS' | 'THIS_MONTH'`. Trả `{ kpi, revenueByDay, topProducts, lowStockProducts, topDebtors }`.

---

## 6. Cơ chế In Hóa Đơn (`@media print`)

- `index.html` có 2 container cấp root:
  1. `<div id="app"></div>` — Toàn bộ ứng dụng.
  2. `<div id="print-area" aria-hidden="true"></div>` — Khu vực in hóa đơn (ẩn trên màn hình bình thường).
- Khi người dùng bấm **In hóa đơn (F10)** trong `InvoiceModal.js`:
  1. Gọi `posService.markInvoicePrinted(hoaDonId)` để tăng `soLanIn` (từ lần 2 trở đi hiển thị nhãn nổi bật **"Bản in lại (Lần X)"**).
  2. Render HTML hóa đơn vào `#print-area`.
  3. Gắn class `print-80mm` hoặc `print-a5` lên `document.body`.
  4. Gọi `window.print()`, sau đó dọn class ở sự kiện `afterprint`.
- Trong `src/styles/print.css`: `@media print` ẩn `#app` (`display: none !important`), hiển thị `#print-area` đúng kích thước khổ giấy `80mm` hoặc `A5` không bị vỡ dòng.

---

## 7. Danh sách File & Phân công theo Phòng ban (Kanban Mapping)

### 7.1. Designer (`agent-designer`) — Ticket T2
**Input cần đọc**: `docs/PRD.md`, `docs/ARCHITECTURE.md`
**Danh sách file cần tạo (5 file)**:
1. `src/styles/tokens.css` — Bảng màu Light Mode tương phản cao (WCAG AA >= 4.5:1), font hệ thống tiếng Việt, spacing, border-radius, shadows.
2. `src/styles/base.css` — CSS reset, chuẩn chữ số thẳng hàng `.num { font-variant-numeric: tabular-nums; text-align: right; }`, trạng thái focus rõ ràng.
3. `src/styles/layout.css` — App Shell (Sidebar 240px + Topbar 60px), bố cục POS 2 cột tối ưu cho `1366x768` không tràn ngang, bố cục Login 2 phần / card trung tâm.
4. `src/styles/components.css` — Button (primary/secondary/danger/ghost + badge phím tắt `[F9]`), Input/Select, Card KPI, Table sticky header, Badge trạng thái, Modal, Alert cảnh báo tồn thấp/ngoại lệ, Toast notification, Tabs, Bar Chart CSS.
5. `src/styles/print.css` — Style in hóa đơn chuẩn khổ `80mm` và `A5`, nhãn "Bản in lại".

### 7.2. Backend Dev (`agent-backend`) — Ticket T3 (Tầng Server, Data, Store & Services)
**Input cần đọc**: `docs/PRD.md`, `docs/ARCHITECTURE.md`
**Danh sách file cần tạo (11 file)**:
1. `package.json` — `"type": "module"`, scripts: `start`, `dev`, `test`.
2. `server.js` — Static HTTP server 0-dependency (Node.js `http`, `fs`, `path`) chạy tại `http://localhost:3000`, có kiểm tra chống Path Traversal.
3. `src/utils/format.js` — `formatVnd(n)`, `formatDateTime(iso)`, `formatDate(iso)`, `removeVietnameseTones(str)`.
4. `src/utils/validators.js` — Validate SĐT, số nguyên dương, số tiền, tồn kho, tên đăng nhập.
5. `src/data/mockData.js` — Dữ liệu mẫu tiếng Việt hoàn chỉnh (15 mặt hàng tạp hóa có mã vạch, 4 mặt hàng dưới tồn tối thiểu; 3 NCC; 6 khách quen có nợ; 6 hóa đơn trong 7 ngày gần nhất; 3 phiếu thu nợ; 3 yêu cầu ngoại lệ đang chờ duyệt đủ 3 loại; 4 tài khoản đủ 3 vai trò; nhật ký mẫu).
6. `src/services/storage.js` — Đọc/ghi `localStorage` (`pos_store_v1`), fallback bộ nhớ khi chạy trên Node.js, `resetState()`, `generateCode()`, phát event `store:changed`.
7. `src/services/authService.js` — Đăng nhập, đăng xuất, chuyển nhanh vai trò demo, kiểm tra phân quyền RBAC.
8. `src/services/posService.js` — Tìm hàng, tính tiền, chốt đơn liên thông, gửi ngoại lệ, đếm số lần in, gửi yêu cầu hủy hóa đơn.
9. `src/services/inventoryService.js` — Danh sách & CRUD hàng hóa (khóa giá bán theo quyền), lập phiếu nhập kho, kiểm kê tồn kho, lịch sử thẻ kho.
10. `src/services/debtService.js` — Danh sách & CRUD khách quen (khóa hạn mức nợ theo quyền), chi tiết công nợ hóa đơn, lập phiếu thu nợ phân bổ tự động.
11. `src/services/adminService.js` — CRUD tài khoản (`NguoiDung` + `TaiKhoan`), phê duyệt/từ chối ngoại lệ liên thông tồn & nợ, nhật ký thao tác, tổng hợp số liệu báo cáo Màn hình 6.

### 7.3. Frontend Dev (`agent-frontend`) — Tickets T4, T5, T6, T7
**Input cần đọc**: `docs/PRD.md`, `docs/ARCHITECTURE.md`, toàn bộ CSS từ Designer và Services từ Backend Dev.
**Danh sách file cần tạo (15 file)**:
- **Core & App Shell (T4)**:
  1. `index.html` — Trang gốc nạp CSS và `<script type="module" src="./src/main.js"></script>`.
  2. `src/main.js` — Router hash (`#/login`, `#/pos`, `#/inventory`, `#/customers`, `#/admin`, `#/reports`), RBAC guard, khởi tạo dữ liệu mẫu.
  3. `src/utils/dom.js` — `escapeHtml()`, `showToast()`, `showConfirmModal()`.
  4. `src/utils/icons.js` — Bộ SVG icons nội bộ.
  5. `src/components/AppShell.js` — Sidebar điều hướng theo phân quyền + Badge số yêu cầu chờ duyệt + Topbar.
  6. `src/components/RoleSwitcher.js` — Thanh chuyển nhanh 3 vai trò demo + nút "Khôi phục dữ liệu mẫu" có xác nhận.
  7. `src/pages/LoginPage.js` — Màn hình 1: Form đăng nhập, hiện/ẩn mật khẩu, 3 nút đăng nhập 1 chạm theo vai trò.
- **POS & Hóa đơn (T5)**:
  8. `src/components/VietQrBox.js` — Render mã VietQR SVG nội bộ + thông tin chuyển khoản.
  9. `src/components/InvoiceModal.js` — Modal xem trước hóa đơn (chuyển đổi 80mm/A5), hiển thị nhãn **"Bản in lại"**, nút In (`F10`).
  10. `src/components/RecentInvoicesModal.js` — Danh sách hóa đơn đã bán, nút In lại và nút Gửi yêu cầu hủy/trả hàng (cho Thu ngân).
  11. `src/pages/PosPage.js` — Màn hình 2: Bố cục 2 cột, phím tắt `F1`/`F2`/`F9`/`F10`, gợi ý mệnh giá tiền mặt, cảnh báo tồn thấp, 3 hình thức thanh toán, luồng gửi duyệt ngoại lệ.
- **Kho & Công nợ (T6)**:
  12. `src/pages/InventoryPage.js` — Màn hình 3: Tab Danh sách hàng hóa (lọc tồn thấp, Quản lý thêm/sửa giá), Tab Lập phiếu nhập kho, Tab Kiểm kê tồn kho, Tab Thẻ kho (lọc 4 loại biến động).
  13. `src/pages/CustomersDebtPage.js` — Màn hình 4: Danh sách khách quen, thêm/sửa hồ sơ (khóa hạn mức nợ với Thu ngân), panel chi tiết công nợ theo hóa đơn, form Lập phiếu thu nợ.
- **Quản trị & Báo cáo (T7)**:
  14. `src/pages/AdminApprovalPage.js` — Màn hình 5: Tab Quản lý tài khoản (`NguoiDung` + `TaiKhoan`), Tab Phê duyệt ngoại lệ (3 loại, Đồng ý duyệt / Từ chối), Tab Nhật ký thao tác.
  15. `src/pages/ReportsPage.js` — Màn hình 6: Bộ lọc thời gian (`Hôm nay`/`7 ngày qua`/`Tháng này`), 4 thẻ KPI, Biểu đồ doanh thu theo ngày, Top mặt hàng bán chạy, Bảng tồn kho thấp & Công nợ cần thu.

### 7.4. QA Engineer (`agent-qa`) — Ticket T8
**Danh sách file cần tạo (3 file)**:
1. `tests/services.test.js` — Test tự động luồng liên thông nghiệp vụ chạy bằng `npm test` (`node --test`).
2. `docs/QA_REPORT.md` — Kết quả nghiệm thu 100% Acceptance Criteria trong `docs/PRD.md`.
3. `docs/DEMO_GUIDE.md` — Hướng dẫn chạy `npm start` và kịch bản chụp ảnh 6 màn hình cho Chương 3 báo cáo đồ án.
