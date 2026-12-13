# Design System & Wireframe UI
## Hệ thống Quản lý Bán hàng, Tồn kho và Công nợ tại Cửa hàng

- **Phiên bản**: 1.1 (Light POS Theme — Local-First, chuẩn hóa thương hiệu **Quản Lý Bán Hàng**)
- **Người lập**: Linh — Senior UI/UX Designer (Design Studio)
- **Đầu vào**: [`docs/PRD.md`](./PRD.md), [`docs/ARCHITECTURE.md`](./ARCHITECTURE.md)
- **Đầu ra kỹ thuật đi kèm**:
  - `src/styles/tokens.css`
  - `src/styles/base.css`
  - `src/styles/layout.css`
  - `src/styles/components.css`
  - `src/styles/print.css`

---

## 1. Định hướng Thẩm mỹ (Art Direction)

### 1.1. Nguyên tắc thiết kế "Emerald Ledger"
Hệ thống hướng tới nhân viên bán hàng, thủ kho và quản lý thao tác liên tục 8 giờ/ngày trên màn hình máy tính tại quầy (`1366x768` trở lên) trong môi trường ánh sáng cửa hàng, đồng thời tối ưu độ sắc nét khi chụp ảnh đưa vào Chương 3 báo cáo đồ án.

1. **Nền sáng sạch sẽ, phân tầng 3 lớp (3-Tier Surface Hierarchy)**:
   - Không dùng gradient tím-xanh rập khuôn, không lạm dụng đổ bóng nặng.
   - Tách lớp bằng độ chênh sáng tinh tế (`Canvas #F3F5F8` → `Surface #FFFFFF` → `Subtle #F8FAFC`) kết hợp viền mảnh `1px solid #E2E8F0`.
2. **Màu sắc có chủ đích**:
   - **1 màu chủ đạo (Primary)**: Deep Teal (`#0F766E`) — tạo cảm giác tin cậy, chuyên nghiệp cho nghiệp vụ tài chính/bán lẻ và dịu mắt hơn màu xanh dương chói.
   - **1 màu nhấn (Accent)**: Warm Amber (`#B45309` / `#D97706`) — dẫn hướng cho cảnh báo tồn kho tối thiểu, trạng thái chờ duyệt ngoại lệ và chỉ dấu phím tắt.
3. **Nhịp điệu thị giác & Không gian thở**:
   - Mỗi màn hình chỉ có **1 Primary CTA nổi bật nhất** (VD: `Thanh toán & Chốt đơn [F9]` ở POS, `Lưu phiếu nhập kho` ở Kho, `Đồng ý duyệt` ở Phê duyệt).
   - Mọi số liệu tiền tệ (`VNĐ`), số lượng, tồn kho đều dùng chữ số thẳng hàng (`font-variant-numeric: tabular-nums`) và căn phải.
4. **100% Tiếng Việt tự nhiên & Offline-First**:
   - Không dùng thuật ngữ tiếng Anh trên giao diện người dùng cuối.
   - Font hệ thống hỗ trợ đầy đủ dấu tiếng Việt không cần Internet/CDN.
5. **Nhận diện Thương hiệu Trung lập (Brand Fidelity)**:
   - Tên hiển thị duy nhất trên toàn bộ giao diện (Sidebar, Màn hình Đăng nhập, Tiêu đề trang, Hóa đơn in): **Quản Lý Bán Hàng**.
   - Vì đây là dự án báo cáo, **không hiển thị địa chỉ cửa hàng** và **không hiển thị tên chủ cửa hàng riêng** trên trang web hay mẫu hóa đơn.

---

## 2. Color Tokens & Chuẩn Tương Phản WCAG AA

Toàn bộ token được định nghĩa trong `src/styles/tokens.css`. Tỷ lệ tương phản chữ/nền đều đạt chuẩn **WCAG AA (`>= 4.5:1` cho văn bản thường, `>= 3.0:1` cho tiêu đề lớn & thành phần UI)**.

### 2.1. Surface & Border Tokens

| Token CSS | Mã Hex | Vai trò sử dụng |
| :--- | :--- | :--- |
| `--bg-canvas` | `#F3F5F8` | Nền tổng thể của ứng dụng (phía sau card/panel) |
| `--bg-surface` | `#FFFFFF` | Nền chính của Card, Table, Modal, Sidebar, Topbar |
| `--bg-subtle` | `#F8FAFC` | Nền phụ (header bảng, dòng zebra, khung tổng kết, ô chỉ đọc) |
| `--bg-hover` | `#F1F5F9` | Nền khi hover dòng bảng, mục menu, nút Ghost |
| `--bg-overlay` | `rgba(15, 23, 42, 0.52)` | Lớp phủ nền phía sau Modal / Dialog |
| `--border-default` | `#E2E8F0` | Viền mặc định cho Card, Sidebar, Table |
| `--border-strong` | `#CBD5E1` | Viền cho Input, Select, nút Secondary |
| `--border-focus` | `#0F766E` | Viền focus tương ứng màu Primary |

### 2.2. Brand & Accent Tokens

| Token CSS | Mã Hex | Tương phản trên nền | Vai trò sử dụng |
| :--- | :--- | :---: | :--- |
| `--color-primary` | `#0F766E` | `5.47:1` (chữ trắng `#FFF`) | Nút Primary CTA, mục menu active, tab active, số tổng thanh toán |
| `--color-primary-hover` | `#115E59` | `7.46:1` (chữ trắng `#FFF`) | Trạng thái hover nút Primary |
| `--color-primary-active` | `#134E4A` | `9.38:1` (chữ trắng `#FFF`) | Trạng thái nhấn giữ (active) |
| `--color-primary-soft` | `#F0FDFA` | `5.20:1` (chữ `#0F766E`) | Nền mục Sidebar active, highlight dòng giỏ hàng |
| `--color-primary-border` | `#99F6E4` | — | Viền nhấn cho khung thông tin nổi bật |
| `--color-accent` | `#D97706` | — | Icon cảnh báo, đường viền nhấn |
| `--color-accent-text` | `#B45309` | `5.02:1` (trên `#FFF`) | Chữ cảnh báo tồn thấp, chiết khấu vượt mức |
| `--color-accent-soft` | `#FFFBEB` | `4.81:1` (chữ `#B45309`) | Nền hộp cảnh báo tồn kho thấp |

### 2.3. Text Tokens

| Token CSS | Mã Hex | Tương phản trên `#FFFFFF` | Vai trò sử dụng |
| :--- | :--- | :---: | :--- |
| `--text-primary` | `#0F172A` | `17.4:1` (AAA) | Tiêu đề, nội dung chính, số tiền quan trọng |
| `--text-secondary` | `#334155` | `10.0:1` (AAA) | Nhãn form, nội dung bảng phụ, mô tả |
| `--text-muted` | `#64748B` | `4.76:1` (AA) | Chú thích, mã hàng phụ, timestamp, placeholder |
| `--text-inverse` | `#FFFFFF` | — | Chữ trên nút Primary / Danger / Success |

### 2.4. Semantic Tokens (Trạng thái nghiệp vụ)

| Nhóm | Text Token | Solid Token | Soft BG | Border | Ngữ cảnh áp dụng |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Success** | `--color-success-text` (`#15803D`, 5.13:1) | `--color-success` (`#15803D`) | `#F0FDF4` | `#BBF7D0` | Đủ hàng, Hoàn thành, Nhập kho, Đã duyệt, Đang hoạt động, Đã tất toán |
| **Warning** | `--color-warning-text` (`#B45309`, 5.02:1) | `--color-warning` (`#D97706`) | `#FFFBEB` | `#FDE68A` | Sắp hết hàng, Chờ duyệt, Thanh toán một phần, Chiết khấu vượt mức |
| **Danger** | `--color-danger-text` (`#B91C1C`, 6.47:1) | `--color-danger` (`#DC2626`, 4.83:1) | `#FEF2F2` | `#FECACA` | Hết hàng, Nợ vượt hạn mức, Đã hủy, Bị khóa, Từ chối, Lỗi form |
| **Info** | `--color-info-text` (`#1D4ED8`, 6.70:1) | `--color-info` (`#2563EB`, 5.17:1) | `#EFF6FF` | `#BFDBFE` | Chuyển khoản VietQR, Hoàn kho, Kiểm kê, Bản in lại |

---

## 3. Typography & Phân cấp Thông tin

### 3.1. Font Stack (Tiếng Việt sắc nét, 100% Offline-Safe)
- `--font-sans`: `'Segoe UI', system-ui, -apple-system, BlinkMacSystemFont, 'Roboto', 'Helvetica Neue', Arial, sans-serif`
- `--font-mono`: `'Cascadia Mono', 'Consolas', 'SFMono-Regular', 'Menlo', monospace` (dùng cho mã hóa đơn `HD20261129-001`, mã hàng `SP001`, mã vạch, phím tắt `[F9]`).

### 3.2. Thang Typography

| Cấp độ | Token Size | Weight | Line Height | Letter Spacing | Ứng dụng |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Display / POS Total** | `28px` (`--text-2xl`) | `700` | `1.2` | `-0.025em` | Tổng tiền thanh toán POS, giá trị thẻ KPI lớn |
| **H1 (Page Title)** | `22px` (`--text-xl`) | `700` | `1.25` | `-0.02em` | Tiêu đề chính của từng màn hình |
| **H2 (Section / Modal)** | `17px` (`--text-lg`) | `600` | `1.35` | `-0.015em` | Tiêu đề Card, tiêu đề Modal, tiêu đề khu vực POS |
| **H3 (Card / Group)** | `15px` (`--text-md`) | `600` | `1.4` | `-0.01em` | Tiêu đề nhóm thông tin, tên khách hàng được chọn |
| **Body (Default)** | `14px` (`--text-base`) | `400` / `500` | `1.5` | `0` | Văn bản bảng dữ liệu, input, nội dung mô tả |
| **Small / Label** | `13px` (`--text-sm`) | `500` / `600` | `1.4` | `0` | Nhãn form `<label>`, header cột bảng, nút nhỏ |
| **Caption / Badge** | `12px` (`--text-xs`) | `500` / `600` | `1.35` | `0.01em` | Badge trạng thái, mã phụ, thời gian, phím tắt `[F2]` |

### 3.3. Quy chuẩn Hiển thị Số liệu & Tiền tệ
- Mọi cột giá bán, thành tiền, tổng nợ, số lượng tồn, KPI **BẮT BUỘC** gắn class `.num` (`font-variant-numeric: tabular-nums; text-align: right; white-space: nowrap;`).
- Định dạng tiền tệ chuẩn: `549.100 VNĐ` (dấu chấm phân cách hàng nghìn, đơn vị `VNĐ`).

---

## 4. Spacing, Border Radius, Elevation & Z-Index

### 4.1. Thang Spacing (Bội số 4px)
- `--space-1`: `4px` (khoảng cách icon – text nhỏ)
- `--space-2`: `8px` (khoảng cách các nút cạnh nhau, padding badge)
- `--space-3`: `12px` (padding ô bảng, gap trong cụm form)
- `--space-4`: `16px` (padding Card tiêu chuẩn, gap giữa 2 cột POS)
- `--space-5`: `20px` (padding Modal body, khoảng cách nhóm nội dung)
- `--space-6`: `24px` (padding vùng nội dung chính trang)
- `--space-8`: `32px` (khoảng cách giữa các khu vực lớn, padding Login card)

### 4.2. Border Radius
- `--radius-sm`: `6px` (badge phím tắt, nút nhỏ, checkbox)
- `--radius-md`: `8px` (Input, Select, Button tiêu chuẩn)
- `--radius-lg`: `12px` (Card, Table wrapper, Alert banner, VietQR box)
- `--radius-xl`: `16px` (Modal, Login card)
- `--radius-full`: `9999px` (Badge trạng thái dạng pill, RoleSwitcher pill, avatar)

### 4.3. Shadows & Z-Index
- `--shadow-xs`: `0 1px 2px rgba(15, 23, 42, 0.05)` (Card thường, Input)
- `--shadow-sm`: `0 2px 6px rgba(15, 23, 42, 0.06), 0 1px 2px rgba(15, 23, 42, 0.04)` (Dropdown gợi ý POS)
- `--shadow-md`: `0 8px 20px rgba(15, 23, 42, 0.08), 0 2px 6px rgba(15, 23, 42, 0.04)` (Toast, Popover)
- `--shadow-lg`: `0 20px 40px rgba(15, 23, 42, 0.16)` (Modal Xem trước hóa đơn, Confirm Dialog)
- **Z-Index Layers**:
  - `--z-sticky: 20` (Table sticky header)
  - `--z-topbar: 40` (Topbar cố định)
  - `--z-sidebar: 50` (Sidebar / Mobile drawer)
  - `--z-dropdown: 60` (Danh sách gợi ý tìm hàng POS)
  - `--z-modal: 100` (Modal & Confirm Dialog)
  - `--z-toast: 200` (Toast Notification)

---

## 5. Quy chuẩn Component & Nút bấm

### 5.1. Hệ thống Nút bấm (Button Architecture)
Mọi nút bấm tiêu chuẩn có `min-height: 40px` (đạt chuẩn tap target `>= 40px`), nút nhỏ trong bảng có vùng bấm tối thiểu `36px–40px`, transition `150ms ease-out`.

| Biến thể (Class) | Hình thái | Mục đích sử dụng |
| :--- | :--- | :--- |
| **Primary** (`.btn-primary`) | Nền `#0F766E`, chữ `#FFFFFF` | 1 hành động chính duy nhất mỗi màn hình (`Thanh toán & Chốt đơn [F9]`, `Lưu phiếu nhập`, `Đăng nhập`) |
| **Secondary** (`.btn-secondary`) | Nền `#FFFFFF`, viền `#CBD5E1`, chữ `#0F172A` | Hành động phụ (`Đơn mới [F1]`, `In hóa đơn [F10]`, `Hủy bỏ`, `Xuất xem trước`) |
| **Ghost** (`.btn-ghost`) | Nền trong suốt, chữ `#334155`, hover `#F1F5F9` | Nút đóng modal (`×`), nút lọc phụ, nút xem chi tiết trên dòng bảng |
| **Destructive** (`.btn-danger`) | Nền `#DC2626`, chữ `#FFFFFF` (hoặc `.btn-danger-outline`) | Hành động nhạy cảm (`Khóa tài khoản`, `Từ chối yêu cầu`, `Gửi yêu cầu hủy đơn`, `Khôi phục dữ liệu mẫu`) |
| **Success** (`.btn-success`) | Nền `#15803D`, chữ `#FFFFFF` | Hành động xác nhận tích cực (`Đồng ý duyệt`, `Xác nhận thu nợ`) |
| **Warning** (`.btn-warning`) | Nền `#B45309`, chữ `#FFFFFF` | Hành động gửi ngoại lệ (`Gửi Quản lý duyệt đơn`) |
| **Icon-Only** (`.btn-icon`) | `40px × 40px`, căn giữa icon | Bắt buộc có `aria-label` và `title` (VD: nút hiện/ẩn mật khẩu, xóa dòng giỏ hàng, đóng modal) |

- **Shortcut Badge (`.kbd`)**: Nhãn phím tắt nhỏ gắn trực tiếp trong nút (`F1`, `F2`, `F9`, `F10`) giúp nhân viên vừa nhớ phím tắt vừa có thể bấm chuột khi trình duyệt chặn phím chức năng.

---

## 6. Ma trận 5 Trạng Thái Tương Tác & Micro-Interactions

Mọi màn hình và luồng thao tác phải tuân thủ đầy đủ 5 trạng thái:

| Trạng thái | Quy chuẩn hiển thị & Class CSS |
| :--- | :--- |
| **1. Default / Hover / Focus / Active** | Transition `150ms ease-out` cho màu nền/viền. Focus bằng bàn phím luôn hiển thị `outline: 2px solid #0F766E; outline-offset: 2px;` (`:focus-visible`). |
| **2. Loading** | Dùng `.skeleton` (shimmer animation nhẹ) cho bảng/thẻ KPI đang tải; nút bấm đang xử lý gắn `.is-loading` + `.spinner` và `disabled` để chống double-submit. |
| **3. Empty State** | Dùng `.empty-state`: icon SVG 40px trong vòng tròn `#F1F5F9` + tiêu đề ngắn + mô tả hướng dẫn + nút CTA hành động (VD: POS trống → *"Giỏ hàng đang trống — Nhấn F2 hoặc gõ mã hàng để thêm sản phẩm"*). |
| **4. Error / Warning State** | Dùng `.alert.alert-danger` hoặc `.alert.alert-warning` (biểu tượng + thông điệp tiếng Việt cụ thể + hành động khắc phục). Lỗi từng ô input gắn `.input-error` + `.field-error` ngay bên dưới. |
| **5. Success Feedback** | Dùng `.toast-container` + `.toast.toast-success` xuất hiện góc trên bên phải (`200ms ease-out`, tự đóng sau 3.5 giây hoặc bấm đóng), xác nhận rõ mã chứng từ vừa tạo (VD: *"Đã chốt hóa đơn HD20261129-001 thành công"*). |

---

## 7. Accessibility (WCAG AA) & Keyboard UX

1. **Tương phản**: Toàn bộ cặp màu chữ/nền đạt `>= 4.5:1` (đã kiểm chứng ở mục 2).
2. **Form & Label**: Mọi `<input>`, `<select>`, `<textarea>` bắt buộc có `<label htmlFor="...">` rõ ràng; lỗi validation gắn `role="alert"`.
3. **Icon-only Controls**: Mọi nút chỉ có icon (xóa dòng, tăng/giảm số lượng, hiện/ẩn mật khẩu, đóng modal) bắt buộc có `aria-label` tiếng Việt.
4. **Modal Accessibility**:
   - Container có `role="dialog" aria-modal="true" aria-labelledby="..."`.
   - Hỗ trợ đóng bằng phím `Esc` và bấm nút `×` (hoặc backdrop).
   - Khi mở modal, đặt focus vào phần tử tương tác đầu tiên bên trong.
5. **Phím tắt quầy POS**:
   - `F1`: Tạo đơn mới (`e.preventDefault()`).
   - `F2`: Focus vào ô tìm hàng.
   - `F9`: Thanh toán & Chốt đơn.
   - `F10`: In hóa đơn hiện tại / vừa chốt.
6. **Giảm chuyển động (`prefers-reduced-motion`)**: `src/styles/base.css` tự động vô hiệu hóa animation/transition dài khi hệ điều hành bật chế độ Reduce Motion (WCAG 2.2 AA).

---

## 8. Responsive Grid & Breakpoints

Thiết kế ưu tiên không gian làm việc desktop tại quầy (`1366x768`, `1440x900`, `1920x1080`) không bao giờ tràn ngang (`overflow-x: hidden` ở app shell, `.table-wrap { overflow-x: auto }` cho bảng rộng), đồng thời co giãn gọn gàng trên tablet và mobile:

| Breakpoint | Kích thước | Hành vi bố cục |
| :--- | :--- | :--- |
| **Desktop Wide** | `>= 1440px` | Sidebar cố định `240px`, POS 2 cột `1fr : 420px`, KPI 4 cột. |
| **Desktop POS Chuẩn** | `1200px – 1439px` *(bao gồm `1366x768`)* | Sidebar `224px`, POS 2 cột `1fr : 380px`, KPI 4 cột, vừa khít 1 màn hình không tràn ngang. |
| **Tablet** | `768px – 1199px` | Sidebar thu gọn thành Drawer mở bằng nút menu ở Topbar; POS xếp dọc hoặc 2 cột gọn; KPI 2 cột. |
| **Mobile** | `< 768px` | 1 cột toàn bộ, bảng cuộn ngang trong `.table-wrap`, Topbar ẩn nhãn phụ giữ RoleSwitcher gọn. |

---

## 9. Wireframe 6 Màn Hình Chính

### 9.1. App Shell (Khung ứng dụng chung cho M2–M6)
```text
+----------------------------------------------------------------------------------+
| [Quản Lý Bán Hàng]   | TOPBAR (60px): Tiêu đề màn hình                           |
| SIDEBAR (224-240px)  | [Vai trò Demo: Quản lý | Thu ngân | Thủ kho] [Khôi phục]  |
+----------------------+-----------------------------------------------------------+
| [●] Bán hàng (POS)   |                                                           |
| [ ] Hàng hóa & Kho   |                 VÙNG NỘI DUNG CHÍNH                       |
| [ ] Khách & Công nợ  |              (.app-main / .page-content)                  |
| [ ] Quản trị  [3]    |                                                           |
| [ ] Báo cáo          |                                                           |
|                      |                                                           |
| -------------------- |                                                           |
| Trần Thị Lan         |                                                           |
| Nhân viên bán hàng   |                                                           |
| [Đăng xuất]          |                                                           |
+----------------------+-----------------------------------------------------------+
```
*(Ghi chú: Badge `[3]` màu đỏ/cam cạnh mục Quản trị hiển thị số yêu cầu ngoại lệ đang chờ duyệt; menu tự động ẩn/hiện theo vai trò RBAC.)*

---

### 9.2. Màn hình 1: Đăng nhập (`#/login`)
Bố cục Split-Screen cân đối trên desktop (cột trái: thương hiệu **Quản Lý Bán Hàng** + tóm tắt nghiệp vụ thực tế, không hiển thị địa chỉ hay tên chủ cửa hàng; cột phải: form đăng nhập + 3 thẻ tài khoản mẫu bấm 1 chạm).
```text
+------------------------------------+---------------------------------------------+
|  [Logo] QUẢN LÝ BÁN HÀNG           |  ĐĂNG NHẬP HỆ THỐNG                         |
|  Quản lý Bán hàng, Kho & Công nợ   |  Nhập tài khoản được cấp để bắt đầu ca làm  |
|                                    |                                             |
|  • Bán hàng tại quầy với F1-F10    |  [Banner lỗi nếu sai MK / tài khoản khóa]   |
|  • Tự động trừ tồn & ghi Thẻ kho   |  Tên đăng nhập: [ thungan01              ]  |
|  • Kiểm soát công nợ & duyệt lệch  |  Mật khẩu:      [ ••••••••          (👁) ]  |
|                                    |  [           ĐĂNG NHẬP (Primary)         ]  |
|  Phiên bản Local-First Prototype   |                                             |
|  Dữ liệu lưu cục bộ trình duyệt    |  --- Đăng nhập nhanh theo vai trò demo ---  |
|                                    |  [Quản lý]  [NV Bán hàng]  [NV Kho]         |
+------------------------------------+---------------------------------------------+
```

---

### 9.3. Màn hình 2: Bán hàng & Thanh toán tại quầy — POS (`#/pos`)
Bố cục **2 cột vừa khít 1 màn hình `1366x768`** (`.pos-grid`: Cột trái linh hoạt `1fr`, Cột phải cố định `380px–410px`).
```text
+-----------------------------------------------+----------------------------------+
| [🔍 Tìm mã hàng, tên hàng, mã vạch...  [F2] ] | KHÁCH HÀNG                       |
|  (Dropdown gợi ý sản phẩm + tồn + giá bán)    | [Khách lẻ / Tìm khách quen v] [+] |
+-----------------------------------------------+ [Box Nợ hiện tại / Hạn mức nợ]   |
| [⚠ Cảnh báo tồn thấp: Sữa Vinamilk còn 3/5]   +----------------------------------+
+-----------------------------------------------+ TỔNG KẾT THANH TOÁN              |
| GIỎ HÀNG (3 mặt hàng)    [Hóa đơn gần đây]    | Tạm tính:            578.000 VNĐ |
| +---+----------------+---+-----+------+-----+ | Chiết khấu (%): [ 5 ] -28.900 VNĐ|
| |STT| Tên mặt hàng   |ĐVT| SL  |Đ.Giá |T.Tiền| | [⚠ Vượt 5% - Cần Quản lý duyệt]  |
| +---+----------------+---+-----+------+-----+ | TỔNG THANH TOÁN:     549.100 VNĐ |
| | 1 | Gạo ST25 5kg   |Túi|[-1+]|185.000|... | +----------------------------------+
| | 2 | Dầu ăn Simply  |Chai|[-2+]|65.000|... | | PHƯƠNG THỨC THANH TOÁN           |
| |   |                |   |     |      |     | | [Tiền mặt] [Chuyển khoản] [Nợ]   |
| |   | (Empty state   |   |     |      |     | |                                  |
| |   |  nếu giỏ trống)|   |     |      |     | | (Tiền mặt: Ô nhập + Chip mệnh    |
| +---+----------------+---+-----+------+-----+ |  giá + Tiền thừa trả khách)      |
|                                               | (VietQR: SVG QR + STK + Checkbox |
| Phím tắt: [F1] Đơn mới | [F2] Tìm hàng        |  xác nhận đã nhận tiền)          |
|           [F9] Chốt đơn | [F10] In hóa đơn    | (Ghi nợ: Hiện nợ sau đơn + CB)   |
|                                               +----------------------------------+
|                                               | [THANH TOÁN & CHỐT ĐƠN  [F9] ]   |
|                                               | [Đơn mới [F1]]  [In hóa đơn[F10]]|
+-----------------------------------------------+----------------------------------+
```

**Modal Xem trước & In hóa đơn (`InvoiceModal`)**:
- Header: Tiêu đề + Chuyển đổi khổ giấy `[Hóa đơn 80mm | Khổ A5]` + Nút đóng `×`.
- Body: Khung giấy hóa đơn trắng căn giữa mô phỏng khổ `80mm` hoặc `A5`, hiển thị tên hệ thống **Quản Lý Bán Hàng** (không hiển thị địa chỉ hay tên chủ cửa hàng), mã hóa đơn, **nhãn nổi bật `BẢN IN LẠI (Lần 2)`** nếu `soLanIn >= 1`, bảng chi tiết, tổng tiền, tiền khách đưa/thừa.
- Footer: `[Đóng]` + `[In hóa đơn (F10)]` (Primary).

---

### 9.4. Màn hình 3: Hàng hóa, Nhập kho & Thẻ kho (`#/inventory`)
Sử dụng hệ thống **4 Tabs ngang** rõ ràng ngay dưới tiêu đề trang:
1. **Tab Danh sách hàng hóa**: Thanh tìm kiếm + Bộ lọc nhóm hàng + Toggle `[⚠ Chỉ xem hàng dưới mức tồn tối thiểu (4)]` + Nút Primary `[+ Thêm mặt hàng]` *(chỉ Quản lý)*. Bảng danh sách có badge `Đủ hàng` / `Sắp hết hàng` / `Hết hàng`, cột Giá bán chỉ cho phép Quản lý sửa.
2. **Tab Lập phiếu nhập kho**: Bố cục 2 phần — Form chọn Nhà cung cấp + chọn hàng nhập (SL, Đơn giá nhập) + bảng chi tiết phiếu nhập + nút `[Lưu phiếu nhập kho]`; phía dưới là bảng Lịch sử phiếu nhập.
3. **Tab Kiểm kê tồn kho**: Form chọn mặt hàng (hiện tồn hệ thống) → nhập Tồn thực tế → tự tính Chênh lệch (`+`/`-`) → nhập Lý do kiểm kê → `[Xác nhận điều chỉnh]`.
4. **Tab Thẻ kho**: Bộ lọc theo Mặt hàng + Loại biến động (`Nhập kho`, `Xuất bán`, `Hoàn kho`, `Kiểm kê`) → Bảng lịch sử biến động có badge màu phân biệt 4 loại và cột `Biến động SL` tô màu xanh (`+`) / đỏ (`-`).

---

### 9.5. Màn hình 4: Khách hàng & Công nợ (`#/customers`)
Bố cục **Master-Detail 2 cột bất đối xứng** (`1fr : 1.15fr` trên desktop):
```text
+-----------------------------------+----------------------------------------------+
| DANH SÁCH KHÁCH QUEN   [+ Thêm KH]| CHI TIẾT CÔNG NỢ: Nguyễn Văn Hùng (KH001)    |
| [🔍 Tìm tên hoặc SĐT...]          | SĐT: 0912 345 678 | ĐC: 45 Lê Lợi, Q.5       |
|                                   | +------------------+-----------------------+ |
| > Nguyễn Văn Hùng   Nợ: 1.850.000 | | Hạn mức: 2.000.000| Đang nợ: 1.850.000   | |
|   [█████████░ 92% - Gần chạm mức] | +------------------+-----------------------+ |
|                                   | [Sửa hồ sơ]          [Lập phiếu thu nợ]      |
|   Lê Thị Mai        Nợ:   650.000 |                                              |
|   [███░░░░░░░ 32%]                | Bảng 1: Công nợ theo từng hóa đơn            |
|                                   | Mã HĐ | Ngày | Tổng | Đã thu | Còn nợ | TT   |
|   Phạm Minh Tuấn    Nợ:         0 |                                              |
|   [Không có công nợ]              | Bảng 2: Lịch sử Phiếu thu nợ                 |
|                                   | Mã PT | Ngày | Số tiền | P.Thức | Người thu  |
+-----------------------------------+----------------------------------------------+
```

---

### 9.6. Màn hình 5: Quản lý Tài khoản, Phê duyệt Ngoại lệ & Nhật ký (`#/admin` — Chỉ Quản lý)
Sử dụng **3 Tabs chính**:
1. **Tab Phê duyệt ngoại lệ (Mặc định mở nếu có yêu cầu chờ duyệt)**: Bộ lọc Loại (`Chiết khấu vượt mức`, `Nợ vượt hạn mức`, `Hủy hóa đơn đã chốt`) + Trạng thái (`Chờ duyệt`, `Đã duyệt`, `Từ chối`). Mỗi yêu cầu hiển thị dưới dạng **Approval Card** có viền màu theo loại, tóm tắt rõ số tiền/tác động, người gửi, lý do, và cụm nút `[Đồng ý duyệt]` (Success) + `[Từ chối]` (Danger Outline).
2. **Tab Quản lý tài khoản**: Bảng kết hợp `NguoiDung` + `TaiKhoan` + nút `[+ Thêm tài khoản]`. Các thao tác trên dòng: `[Sửa]`, `[Khóa / Mở khóa]` (disable cho tài khoản đang đăng nhập), `[Đặt lại mật khẩu]`.
3. **Tab Nhật ký thao tác**: Bộ lọc theo hành động / từ khóa → Bảng thời gian thực ghi vết đầy đủ người thực hiện, vai trò, hành động và mô tả chi tiết.

---

### 9.7. Màn hình 6: Báo cáo Doanh thu, Tồn kho & Công nợ (`#/reports` — Chỉ Quản lý)
Bố cục **Bento Dashboard nhịp điệu rõ ràng**:
- **Header**: Tiêu đề + Bộ lọc thời gian dạng segmented control `[Hôm nay | 7 ngày qua | Tháng này]`.
- **Hàng 1 — 4 Thẻ KPI (`.kpi-grid`)**:
  1. Doanh thu thuần (`VNĐ`) — nhấn màu Primary Teal
  2. Số đơn hàng thành công (kèm phụ chú chờ duyệt / đã hủy)
  3. Cảnh báo tồn kho thấp (`X / Y mặt hàng`) — nhấn màu Amber nếu `> 0`
  4. Tổng công nợ phải thu (`VNĐ`) — nhấn màu Red/Amber
- **Hàng 2 — Bố cục bất đối xứng (`1.4fr : 1fr`)**:
  - Trái: **Biểu đồ cột Doanh thu theo ngày** (CSS/SVG Bar Chart nội bộ, nhãn VNĐ rõ ràng, hover highlight).
  - Phải: **Top mặt hàng bán chạy** (xếp hạng 1..5 kèm thanh tỷ trọng và doanh thu).
- **Hàng 3 — 2 Bảng hành động nhanh (`1fr : 1fr`)**:
  - Trái: **Hàng dưới mức tồn tối thiểu** kèm nút `[Nhập hàng ngay →]` điều hướng sang `#/inventory`.
  - Phải: **Công nợ cần thu** (sắp xếp nợ giảm dần) kèm nút `[Thu nợ →]` điều hướng sang `#/customers`.

---

## 10. Hướng dẫn Kế thừa CSS cho Frontend Dev

Thứ tự nạp stylesheet trong `index.html` **BẮT BUỘC** theo đúng thứ tự sau để đảm bảo cascade chuẩn:
```html
<link rel="stylesheet" href="./src/styles/tokens.css" />
<link rel="stylesheet" href="./src/styles/base.css" />
<link rel="stylesheet" href="./src/styles/layout.css" />
<link rel="stylesheet" href="./src/styles/components.css" />
<link rel="stylesheet" href="./src/styles/print.css" />
```
- Luôn dùng biến CSS (`var(--color-primary)`, `var(--space-4)`, `var(--radius-lg)`) thay vì hardcode mã màu trong HTML/JS.
- Mọi bảng dữ liệu phải bọc trong `<div class="table-wrap">` để không bao giờ gây tràn ngang trang.
- Mọi cột số lượng, đơn giá, thành tiền, công nợ phải gắn class `.num`.

### Bảng tra cứu Class CSS nhanh theo Màn hình

| Màn hình / Thành phần | Class CSS đã định nghĩa sẵn |
| :--- | :--- |
| **App Shell & RoleSwitcher** | `.app-shell`, `.app-sidebar`, `.nav-item.active`, `.nav-badge-count`, `.app-topbar`, `.role-switcher`, `.role-pill.active` |
| **M1. Đăng nhập** | `.login-page`, `.login-hero`, `.login-card`, `.divider-text`, `.login-demo-grid`, `.demo-account-btn` |
| **M2. Bán hàng (POS)** | `.pos-grid`, `.pos-left`, `.pos-right`, `.pos-cart-card`, `.table-scroll-y`, `.search-box-wrap`, `.search-dropdown`, `.qty-stepper`, `.payment-tabs`, `.payment-tab.active`, `.quick-cash-chips`, `.cash-chip`, `.vietqr-box`, `.confirm-check-box.is-checked`, `.pos-summary-total`, `.pos-shortcut-bar`, `.kbd` |
| **Modal Hóa đơn & In** | `.modal-backdrop`, `.modal-dialog--lg`, `.invoice-preview-stage`, `.invoice-sheet--80mm`, `.invoice-sheet--a5`, `.invoice-reprint-badge`, `body.print-80mm`, `body.print-a5` |
| **M3. Hàng hóa & Kho** | `.tabs-bar`, `.tab-btn.active`, `.filter-bar`, `.filter-toggle-chip.active`, `.table-wrap`, `.data-table`, `.badge-*` |
| **M4. Khách hàng & Công nợ** | `.master-detail-grid`, `.customer-list`, `.customer-list-item.is-selected`, `.progress-track`, `.progress-fill`, `.stat-mini-grid`, `.stat-mini-card` |
| **M5. Tài khoản & Phê duyệt** | `.approval-card`, `.approval-card--danger`, `.approval-card--success`, `.approval-card--info` |
| **M6. Báo cáo Tổng quan** | `.segmented-control`, `.segmented-btn.active`, `.kpi-grid`, `.kpi-card`, `.report-main-grid`, `.report-bottom-grid`, `.bar-chart`, `.bar-col`, `.rank-list`, `.rank-item`, `.rank-badge--top`, `.rank-bar-track` |
| **5 Trạng thái UI** | `.btn.is-loading`, `.spinner`, `.skeleton`, `.empty-state`, `.alert`, `.alert-body`, `.alert-actions`, `.toast-container`, `.toast` |
