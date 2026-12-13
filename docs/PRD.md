# Product Requirements Document (PRD)
## Hệ thống Quản lý Bán hàng, Tồn kho và Công nợ tại Cửa hàng

- **Phiên bản**: 1.0 (MVP Prototype)
- **Người lập**: Alex — Product Manager / Business Analyst
- **Trạng thái**: Sẵn sàng bàn giao Tech Lead (Define Gate Passed)
- **Kiểm tra hiện trạng Workspace**: Đã rà soát toàn bộ workspace hiện tại — workspace đang trống, chưa có sẵn skill/template thiết kế giao diện web hay mã nguồn nền. Đội ngũ Design & Engineering sẽ thiết kế và xây dựng mới hoàn toàn theo tiêu chuẩn trong tài liệu này.

---

## 1. Tóm tắt điều hành (Executive Summary)

**Mục tiêu sản phẩm**: Xây dựng một ứng dụng web nội bộ (UI prototype hoàn chỉnh, chạy trực tiếp trên trình duyệt) phục vụ đồ án **"Hệ thống Quản lý Bán hàng, Tồn kho và Công nợ tại Cửa hàng"** dành cho cửa hàng bán lẻ vừa và nhỏ thao tác trực tiếp tại quầy trên máy tính.

**Vấn đề cần giải quyết**: Các cửa hàng bán lẻ vừa và nhỏ thường gặp tình trạng tính tiền chậm, thất thoát tồn kho, nhầm lẫn công nợ khách quen và thiếu cơ chế kiểm soát ngoại lệ (giảm giá tự ý, bán nợ quá hạn mức, tự ý xóa hóa đơn) khi nhân viên thao tác trực tiếp tại quầy.

**Giá trị cốt lõi**:
1. **Nhanh & Chính xác tại quầy (POS)**: Thao tác bán hàng 2 cột trên 1 màn hình, hỗ trợ phím tắt `F1`, `F2`, `F9`, `F10`, tính tiền thừa tự động, đối chiếu chuyển khoản VietQR thủ công và in hóa đơn tức thì.
2. **Liên thông dữ liệu thời gian thực (Local-First)**: Mọi thao tác **Bán hàng → Trừ tồn kho → Ghi thẻ kho → Ghi nợ → Thu nợ → Phê duyệt ngoại lệ → Báo cáo** liên thông trực tiếp thông qua `localStorage`, sẵn sàng thuyết trình và chụp ảnh cho Chương 3 báo cáo đồ án.
3. **Phân quyền rõ ràng & Kiểm soát rủi ro**: Tách bạch 3 vai trò (`Quản lý`, `Nhân viên bán hàng`, `Nhân viên kho`), có thanh chuyển nhanh vai trò demo ở góc trên và ghi nhận đầy đủ `Nhật ký thao tác`.

---

## 2. Đối tượng người dùng & Ma trận phân quyền (RBAC)

### 2.1. 3 Vai trò người dùng
1. **Quản lý (`QuanLy`)** — Kiêm đối chiếu công nợ & báo cáo: Giám sát toàn diện hoạt động cửa hàng, quản lý giá bán, kiểm soát tài khoản và phê duyệt các tình huống ngoại lệ.
2. **Nhân viên bán hàng / Thu ngân (`NhanVienBanHang`)**: Thao tác trực tiếp tại quầy để bán hàng, thu tiền, in hóa đơn, chăm sóc hồ sơ khách quen và thu nợ.
3. **Nhân viên kho / Thủ kho (`NhanVienKho`)**: Quản lý nhập hàng từ nhà cung cấp, theo dõi biến động thẻ kho, kiểm kê tồn kho và theo dõi cảnh báo hàng sắp hết.

### 2.2. Ma trận phân quyền chi tiết

| Chức năng / Màn hình | Quản lý (`QuanLy`) | Thu ngân (`NhanVienBanHang`) | Thủ kho (`NhanVienKho`) |
| :--- | :---: | :---: | :---: |
| M1. Đăng nhập & Thanh chuyển nhanh vai trò demo | Có | Có | Có |
| M2. Bán hàng tại quầy (POS) & Chốt đơn | Có | Có | Không |
| M2. Xem trước & In hóa đơn (đánh dấu "Bản in lại") | Có | Có | Không |
| M2. Gửi yêu cầu ngoại lệ (chiết khấu, nợ vượt mức, hủy đơn) | Tự duyệt / Có | Có (chỉ gửi duyệt) | Không |
| M2. Tự xóa / hủy trực tiếp hóa đơn đã chốt | Thông qua duyệt hủy | **Cấm** | **Cấm** |
| M3. Xem danh sách hàng hóa & cảnh báo tồn thấp | Có | Chỉ xem (không sửa) | Có |
| M3. Thêm/Sửa danh mục hàng hóa & **Giá bán** | Có | **Cấm** | **Cấm sửa giá bán** |
| M3. Lập phiếu nhập kho, Xem thẻ kho, Kiểm kê tồn kho | Có | Không | Có |
| M4. Xem & thêm/sửa hồ sơ khách quen | Có | Có (không sửa hạn mức nợ) | Không |
| M4. Điều chỉnh hạn mức nợ khách hàng | Có | **Cấm** | Không |
| M4. Xem công nợ theo hóa đơn & Lập phiếu thu nợ | Có | Có | Không |
| M5. Quản lý tài khoản (`NguoiDung` + `TaiKhoan`) | Có | **Cấm** | **Cấm** |
| M5. Phê duyệt ngoại lệ & Xem Nhật ký thao tác | Có | **Cấm** | **Cấm** |
| M6. Báo cáo Doanh thu, Tồn kho & Công nợ | Có | **Cấm** | **Cấm** |

---

## 3. Core User Loop & Ma trận phạm vi (MoSCoW)

### 3.1. Core User Loop (Luồng nghiệp vụ trọng tâm — Ưu tiên P0)
```text
[Đăng nhập / Chọn vai trò Demo]
        ↓
[M2 POS: Quét/Tìm hàng (F2) → Điều chỉnh SL → Cảnh báo tồn thấp]
        ↓
[Chọn Khách hàng → Chiết khấu (kiểm tra ngưỡng) → Chọn PT Thanh toán]
        ↓
[Chốt đơn (F9): Trừ tồn kho + Ghi Thẻ kho (Xuất bán) + Cộng công nợ (nếu ghi nợ) + Sinh mã HĐ]
        ↓
[Modal Xem trước Hóa đơn (80mm/A5) → In hóa đơn (F10) / Bản in lại]
        ↓
[Liên thông sang M3 (Nhập kho/Thẻ kho/Kiểm kê), M4 (Thu nợ), M5 (Duyệt ngoại lệ/Nhật ký), M6 (Báo cáo)]
```

### 3.2. Phân loại tính năng theo MoSCoW

#### Must-Have (MVP — Bắt buộc hoàn thiện 100%)
- **F01**: Màn hình Đăng nhập + Gợi ý 3 tài khoản mẫu đăng nhập 1 chạm + Thanh chuyển nhanh vai trò demo ở thanh điều hướng trên cùng (kèm nút Khôi phục dữ liệu mẫu).
- **F02**: Màn hình Bán hàng & Thanh toán tại quầy (POS) 2 cột với phím tắt `F1`, `F2`, `F9`, `F10`, tìm kiếm mã/tên/mã vạch, cảnh báo tồn tối thiểu, 3 hình thức thanh toán (Tiền mặt tính tiền thừa, Chuyển khoản VietQR mẫu + xác nhận thủ công, Ghi nợ kiểm tra hồ sơ & hạn mức), xử lý ngoại lệ chiết khấu/hạn mức nợ, chốt đơn tự trừ tồn & sinh mã hóa đơn duy nhất.
- **F03**: Modal Xem trước & In hóa đơn (hỗ trợ chuyển mẫu Bán lẻ 80mm / A5), quản lý danh sách hóa đơn đã bán trong ngày, đánh dấu **"Bản in lại"** từ lần in thứ 2 trở đi, và nút gửi yêu cầu hủy/trả hàng cho Thu ngân.
- **F04**: Màn hình Quản lý Hàng hóa, Nhập kho & Thẻ kho (lọc hàng dưới mức tồn tối thiểu, Quản lý thêm/sửa hàng hóa & giá bán, lập phiếu nhập kho theo nhà cung cấp, kiểm kê điều chỉnh tồn kho, bảng lịch sử Thẻ kho với 4 loại: `Nhập kho`, `Xuất bán`, `Hoàn kho`, `Kiểm kê`).
- **F05**: Màn hình Quản lý Khách hàng & Công nợ (danh sách khách quen kèm hạn mức nợ & tổng nợ hiện tại, thêm/sửa hồ sơ khách, chi tiết công nợ theo từng hóa đơn, lập Phiếu thu nợ tự cập nhật số đã thu & giảm tổng nợ).
- **F06**: Màn hình Quản lý Tài khoản & Phê duyệt Ngoại lệ dành cho Quản lý (Tab Tài khoản theo mô hình `NguoiDung` + `TaiKhoan` hỗ trợ thêm/sửa/khóa/mở khóa/đặt lại mật khẩu; Tab Phê duyệt ngoại lệ cho 3 loại yêu cầu kèm nút Đồng ý duyệt / Từ chối xử lý liên thông dữ liệu; Tab/Bảng Nhật ký thao tác).
- **F07**: Màn hình Báo cáo Doanh thu, Tồn kho & Công nợ dành cho Quản lý (thẻ KPI tổng quan theo ngày/tháng, biểu đồ/bảng doanh thu theo ngày & mặt hàng bán chạy, danh sách cảnh báo tồn kho thấp, danh sách công nợ cần thu).
- **F08**: Tầng dữ liệu mẫu tiếng Việt thực tế (cửa hàng tạp hóa & hàng tiêu dùng) lưu bền vững trên `localStorage`, đồng bộ tức thì giữa toàn bộ 6 màn hình.

#### Should-Have (Ưu tiên P2 — Nếu dư thời gian)
- Bộ nút gợi ý mệnh giá tiền mặt nhanh tại quầy POS (`100.000`, `200.000`, `500.000`, `Vừa đủ`).
- Xuất in nhanh Phiếu nhập kho / Phiếu thu nợ từ giao diện chi tiết.
- Thanh trạng thái hiển thị số lượng yêu cầu ngoại lệ đang chờ duyệt (badge đếm số) ngay trên menu Quản lý.

#### Out-of-Scope (Không nằm trong phạm vi MVP này)
- Kết nối máy chủ backend thật, cơ sở dữ liệu SQL, hay API cổng thanh toán ngân hàng/VietQR thời gian thực.
- Tích hợp phần cứng máy quét mã vạch vật lý qua USB HID driver đặc thù (chỉ cần hỗ trợ nhập/Enter nhanh trong ô tìm kiếm tương thích máy quét giả lập bàn phím).
- Đa chi nhánh, quản lý ca làm việc phức tạp, xuất hóa đơn điện tử cơ quan thuế (e-Invoice), hay quản lý lương nhân viên.

---

## 4. User Stories & Acceptance Criteria (Tiêu chí nghiệm thu chi tiết)

### Quy ước chung cho toàn hệ thống
- **Ngôn ngữ UI**: 100% tiếng Việt tự nhiên, gần gũi nghiệp vụ bán hàng tại quầy (không dùng thuật ngữ tiếng Anh trên giao diện người dùng cuối như "Dashboard", "Submit", "Checkout", "Stock" — thay bằng "Tổng quan", "Lưu", "Thanh toán & Chốt đơn", "Tồn kho").
- **Định dạng tiền tệ**: Luôn hiển thị đơn vị `VNĐ` với dấu chấm phân cách hàng nghìn (VD: `549.100 VNĐ`, `0 VNĐ`).
- **Định dạng ngày giờ**: `dd/MM/yyyy HH:mm` theo chuẩn Việt Nam.
- **Ngưỡng quy định mặc định (có thể hiển thị rõ trên UI)**:
  - Ngưỡng chiết khấu tối đa Thu ngân được tự áp dụng: **5%** tổng tiền hàng (vượt > 5% cần Quản lý duyệt).

---

### Feature 1: Đăng nhập & Chuyển đổi vai trò Demo (Màn hình 1)
> **User Story**: As a nhân viên cửa hàng hoặc người thuyết trình đồ án, I want đăng nhập bằng tài khoản tương ứng vai trò hoặc bấm chọn tài khoản mẫu / thanh chuyển vai trò nhanh, so that tôi truy cập đúng các chức năng được phân quyền và dễ dàng trình diễn cả 3 vai trò.

**Acceptance Criteria**:
- [ ] **AC1.1 (Happy Path — Đăng nhập thường)**:
  - **Given** người dùng đang ở Màn hình 1 (Đăng nhập).
  - **When** nhập đúng tên đăng nhập và mật khẩu của một tài khoản đang hoạt động (VD: `thungan01` / `123456`) và bấm "Đăng nhập".
  - **Then** hệ thống chuyển vào màn hình mặc định của vai trò đó (`Quản lý` → Màn hình 6 Báo cáo; `Nhân viên bán hàng` → Màn hình 2 POS; `Nhân viên kho` → Màn hình 3 Hàng hóa & Kho), đồng thời ghi nhận sự kiện đăng nhập vào Nhật ký thao tác.
- [ ] **AC1.2 (Happy Path — Hiện/ẩn mật khẩu & Đăng nhập nhanh 3 vai trò)**:
  - **Given** người dùng ở Màn hình 1.
  - **When** bấm biểu tượng mắt ở ô mật khẩu → mật khẩu chuyển đổi giữa dạng ẩn (`password`) và hiện (`text`).
  - **When** bấm 1 trong 3 thẻ tài khoản mẫu (`Quản lý`, `Nhân viên bán hàng`, `Nhân viên kho`) → hệ thống điền sẵn thông tin và/hoặc đăng nhập ngay vào đúng vai trò tương ứng.
- [ ] **AC1.3 (Happy Path — Thanh chuyển nhanh vai trò demo)**:
  - **Given** người dùng đã đăng nhập vào ứng dụng.
  - **When** bấm chọn vai trò khác trên thanh chuyển nhanh vai trò ở góc trên bên phải.
  - **Then** hệ thống cập nhật phiên làm việc sang vai trò mới, ẩn/hiện menu bên trái đúng theo ma trận phân quyền, và tự động điều hướng về màn hình hợp lệ nếu màn hình hiện tại không thuộc quyền của vai trò mới.
- [ ] **AC1.4 (Validation Path — Sai thông tin & Tài khoản bị khóa)**:
  - **Given** người dùng ở Màn hình 1.
  - **When** để trống tên đăng nhập/mật khẩu hoặc nhập sai mật khẩu → hiển thị thông báo lỗi tiếng Việt rõ ràng ngay trên form ("Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu" / "Tên đăng nhập hoặc mật khẩu không chính xác"), không reload trang.
  - **When** đăng nhập bằng tài khoản có trạng thái `Bị khóa` → chặn đăng nhập và hiển thị "Tài khoản này đã bị khóa. Vui lòng liên hệ Quản lý.".
- [ ] **AC1.5 (Persistence)**:
  - **Given** người dùng đã đăng nhập.
  - **When** tải lại trang (`F5`).
  - **Then** phiên đăng nhập hiện tại và toàn bộ dữ liệu nghiệp vụ vẫn được giữ nguyên từ `localStorage`.

---

### Feature 2: Bán hàng & Thanh toán tại quầy — POS (Màn hình 2)
> **User Story**: As a Nhân viên bán hàng (Thu ngân), I want tìm hàng nhanh bằng tên/mã/mã vạch, điều chỉnh giỏ hàng, tính tiền theo Tiền mặt / VietQR / Ghi nợ và in hóa đơn bằng phím tắt ngay trên 1 màn hình 2 cột, so that tôi thanh toán cho khách nhanh chóng, không nhầm lẫn và kiểm soát được tồn kho/công nợ.

**Acceptance Criteria**:
- [ ] **AC2.1 (Layout & Phím tắt tại quầy)**:
  - **Given** người dùng đang ở Màn hình 2 trên màn hình độ phân giải `1366x768` trở lên.
  - **Then** giao diện hiển thị bố cục **2 cột** trên 1 khung hình chính: Cột trái (Tìm kiếm + Bảng giỏ hàng + Cảnh báo tồn thấp), Cột phải (Khách hàng + Tổng kết tiền + Chiết khấu + Hình thức thanh toán + Các nút thao tác).
  - **When** nhấn `F1` → làm mới giỏ hàng tạo đơn mới (có xác nhận nếu giỏ hiện tại đang có hàng).
  - **When** nhấn `F2` → con trỏ nhảy ngay vào ô "Tìm theo mã hàng, tên hàng hoặc mã vạch".
  - **When** nhấn `F9` → kích hoạt "Thanh toán & Chốt đơn".
  - **When** nhấn `F10` → kích hoạt "In hóa đơn" (mở xem trước/lệnh in của hóa đơn hiện tại hoặc hóa đơn vừa chốt).
- [ ] **AC2.2 (Happy Path — Tìm hàng, giỏ hàng & Cảnh báo tồn tối thiểu)**:
  - **Given** Thu ngân gõ mã hàng, tên hàng hoặc mã vạch vào ô tìm kiếm (hoặc bấm chọn từ danh sách gợi ý).
  - **When** chọn 1 mặt hàng còn tồn kho → mặt hàng được thêm vào bảng giỏ hàng với đủ cột: `STT`, `Tên mặt hàng`, `ĐVT`, `Số lượng` (nút `-` / `+` và nhập số), `Đơn giá` (chỉ đọc đối với Thu ngân), `Thành tiền`, nút xóa dòng. Nếu mặt hàng đã có trong giỏ thì tự động tăng số lượng lên 1.
  - **When** mặt hàng có `tồn kho hiện tại - số lượng mua <= mức tồn tối thiểu` → hiển thị ngay khung cảnh báo nổi bật màu vàng/cam ở cột trái ghi rõ tên mặt hàng, tồn còn lại dự kiến và mức tồn tối thiểu.
- [ ] **AC2.3 (Happy Path — 3 Hình thức thanh toán)**:
  - **Tiền mặt**: Nhập "Tiền khách đưa" → tự động tính và hiển thị "Tiền thừa trả khách" = `Tiền khách đưa - Tổng thanh toán` định dạng VNĐ. Nếu tiền khách đưa < tổng thanh toán → hiển thị thiếu bao nhiêu và không cho chốt đơn.
  - **Chuyển khoản QR**: Hiển thị thẻ mã **VietQR mẫu** kèm tên ngân hàng, số tài khoản, chủ tài khoản, số tiền chính xác cần chuyển và nội dung chuyển khoản (VD: `TT DON HANG ...`), kèm nút/hộp kiểm **"Xác nhận đã nhận chuyển khoản tại quầy"**. Chỉ cho phép chốt đơn khi đã tích/bấm xác nhận.
  - **Ghi nợ**: Chỉ khả dụng khi đã chọn **Khách quen có hồ sơ** (nếu đang chọn "Khách lẻ" → hiển thị thông báo yêu cầu chọn khách quen hoặc tạo hồ sơ mới). Hệ thống hiển thị rõ `Nợ hiện tại`, `Hạn mức nợ`, `Nợ dự kiến sau đơn này`.
- [ ] **AC2.4 (Happy Path — Chốt đơn liên thông & Hóa đơn)**:
  - **Given** giỏ hàng có ít nhất 1 sản phẩm hợp lệ và điều kiện thanh toán đạt yêu cầu.
  - **When** bấm **"Thanh toán & Chốt đơn (F9)"**.
  - **Then** hệ thống thực hiện đồng bộ:
    1. Sinh mã hóa đơn duy nhất (VD: `HD20261129-001`).
    2. Tự động trừ số lượng tồn kho của từng mặt hàng trong dữ liệu cửa hàng.
    3. Tự động ghi tương ứng từng dòng `Xuất bán` vào **Thẻ kho**.
    4. Nếu hình thức là `Ghi nợ`: cộng tổng thanh toán vào `Tổng nợ hiện tại` của khách hàng và lưu trạng thái công nợ của hóa đơn (`Chưa thanh toán`).
    5. Lưu hóa đơn vào danh sách hóa đơn đã chốt và ghi **Nhật ký thao tác**.
    6. Tự động mở **Modal Xem trước hóa đơn** (cho phép chuyển đổi giữa mẫu `Hóa đơn bán lẻ (80mm)` và `Khổ A5`, có nút `In hóa đơn (F10)`).
- [ ] **AC2.5 (Happy Path — In lại hóa đơn & Gửi yêu cầu hủy/trả hàng)**:
  - **Given** một hóa đơn đã được in lần đầu tiên (từ modal chốt đơn hoặc danh sách hóa đơn gần đây).
  - **When** mở xem trước/in lại từ lần thứ 2 trở đi.
  - **Then** trên tiêu đề hóa đơn hiển thị rõ nhãn nổi bật **"Bản in lại"** (kèm số lần in).
  - **When** Thu ngân mở chi tiết 1 hóa đơn đã chốt và bấm **"Gửi yêu cầu hủy/trả hàng"** kèm lý do → hệ thống tạo 1 bản ghi `Hủy hóa đơn đã chốt` trạng thái `Chờ duyệt` trong Màn hình 5 (không tự xóa hóa đơn, không tự hoàn kho trước khi Quản lý duyệt).
- [ ] **AC2.6 (Edge Case & Validation — Ngoại lệ chiết khấu & Nợ vượt hạn mức)**:
  - **Chiết khấu vượt mức**: Khi Thu ngân nhập chiết khấu `> 5%` tổng tiền hàng → hiển thị cảnh báo trạng thái **"Vượt mức chiết khấu quy định (5%) — Cần Quản lý duyệt"**, thay nút chốt đơn trực tiếp bằng nút **"Gửi Quản lý duyệt đơn"**. Khi gửi → lưu đơn ở trạng thái `Chờ duyệt` và tạo yêu cầu `Chiết khấu vượt mức` ở Màn hình 5. (Lưu ý: Nếu người thao tác là `Quản lý` thì được phép chốt trực tiếp kèm ghi nhật ký).
  - **Nợ vượt hạn mức**: Khi chọn Ghi nợ mà `Nợ hiện tại + Tổng thanh toán > Hạn mức nợ` → hiển thị cảnh báo đỏ số tiền vượt hạn mức, khóa chốt đơn trực tiếp đối với Thu ngân và cung cấp nút **"Gửi Quản lý duyệt nợ vượt hạn mức"** tạo yêu cầu ở Màn hình 5.
  - **Validation giỏ hàng**: Không cho chốt đơn khi giỏ hàng trống (hiển thị Empty State hướng dẫn gõ `F2` tìm hàng); không cho tăng số lượng vượt quá số lượng tồn hiện tại của mặt hàng (hiển thị thông báo "Số lượng mua vượt quá tồn kho hiện tại (X)").

---

### Feature 3: Quản lý Hàng hóa, Nhập kho & Thẻ kho (Màn hình 3)
> **User Story**: As a Nhân viên kho (Thủ kho) hoặc Quản lý, I want theo dõi danh mục hàng hóa dưới mức tồn tối thiểu, lập phiếu nhập kho từ nhà cung cấp, kiểm kê điều chỉnh tồn kho và tra cứu lịch sử thẻ kho, so that tồn kho luôn khớp thực tế và không bị đứt hàng.

**Acceptance Criteria**:
- [ ] **AC3.1 (Happy Path — Danh sách hàng hóa & Bộ lọc tồn thấp)**:
  - **Given** người dùng mở Màn hình 3.
  - **When** xem bảng Danh sách mặt hàng → hiển thị đầy đủ: Mã hàng, Mã vạch, Tên mặt hàng, Nhóm hàng, ĐVT, Giá bán (VNĐ), Tồn hiện tại, Mức tồn tối thiểu, Trạng thái (`Đủ hàng` / `Sắp hết hàng` / `Hết hàng`).
  - **When** bật bộ lọc **"Hàng dưới mức tồn tối thiểu"** → chỉ hiển thị các mặt hàng có `tồn hiện tại <= mức tồn tối thiểu` kèm tổng số mặt hàng cần nhập.
  - **When** vai trò là `Quản lý` → hiển thị nút **"Thêm mặt hàng"** và **"Sửa"** (bao gồm sửa Giá bán); khi vai trò là `Nhân viên kho` hoặc `Nhân viên bán hàng` → ẩn/khóa hoàn toàn quyền sửa Giá bán.
- [ ] **AC3.2 (Happy Path — Lập phiếu nhập kho theo nhà cung cấp)**:
  - **Given** Thủ kho hoặc Quản lý mở khu vực/tab **Lập phiếu nhập kho**.
  - **When** chọn Nhà cung cấp, thêm ít nhất 1 mặt hàng với số lượng `> 0` và đơn giá nhập `>= 0`, rồi bấm **"Lưu phiếu nhập kho"**.
  - **Then** sinh mã phiếu nhập duy nhất (VD: `PNK20261129-001`), tự động **cộng số lượng nhập vào tồn kho** của từng mặt hàng, tự động **ghi dòng `Nhập kho` vào Thẻ kho**, lưu lịch sử phiếu nhập và ghi Nhật ký thao tác.
- [ ] **AC3.3 (Happy Path — Kiểm kê điều chỉnh tồn kho)**:
  - **Given** Thủ kho hoặc Quản lý mở chức năng **Kiểm kê điều chỉnh tồn kho**.
  - **When** chọn mặt hàng, nhập `Tồn thực tế (>= 0)` khác `Tồn hệ thống`, nhập lý do kiểm kê (VD: "Kiểm kê cuối ngày — vỡ 1 chai") và bấm **"Xác nhận điều chỉnh"**.
  - **Then** hệ thống tự tính chênh lệch (`+` hoặc `-`), cập nhật tồn kho về đúng `Tồn thực tế`, tự động ghi dòng `Kiểm kê` vào Thẻ kho kèm lý do và ghi Nhật ký thao tác.
- [ ] **AC3.4 (Happy Path — Lịch sử Thẻ kho)**:
  - **Given** người dùng mở tab **Thẻ kho**.
  - **Then** hiển thị bảng biến động theo thứ tự mới nhất trước, gồm: Thời gian, Mã chứng từ, Mặt hàng, Loại biến động (badge màu phân biệt 4 loại: `Nhập kho`, `Xuất bán`, `Hoàn kho`, `Kiểm kê`), Biến động SL (`+X` / `-X`), Tồn sau GD, Người thực hiện, Ghi chú. Hỗ trợ lọc theo mặt hàng và loại biến động.
- [ ] **AC3.5 (Validation & Empty State)**:
  - **When** lưu phiếu nhập kho chưa chọn nhà cung cấp, chưa có dòng hàng nào, hoặc số lượng `<= 0` → hiển thị lỗi validation cụ thể, không lưu dữ liệu rác.
  - **When** bộ lọc không khớp bản ghi nào → hiển thị Empty State thân thiện ("Không tìm thấy mặt hàng/biến động kho phù hợp").

---

### Feature 4: Quản lý Khách hàng & Công nợ (Màn hình 4)
> **User Story**: As a Nhân viên bán hàng (Thu ngân) hoặc Quản lý, I want tra cứu danh sách khách quen kèm hạn mức và tổng nợ hiện tại, xem chi tiết công nợ từng hóa đơn và lập phiếu thu nợ, so that công nợ được đối chiếu minh bạch và cập nhật chính xác sau mỗi lần thu tiền.

**Acceptance Criteria**:
- [ ] **AC4.1 (Happy Path — Danh sách khách quen & Chi tiết công nợ theo hóa đơn)**:
  - **Given** Thu ngân hoặc Quản lý mở Màn hình 4.
  - **Then** hiển thị danh sách khách quen gồm: Mã KH, Tên khách hàng, Số điện thoại, Hạn mức nợ (VNĐ), Tổng nợ hiện tại (VNĐ), Trạng thái nợ (có cảnh báo nếu nợ >= 80% hạn mức).
  - **When** bấm vào 1 khách hàng → hiển thị bảng **Chi tiết công nợ theo từng hóa đơn** (Mã HĐ, Ngày bán, Tổng tiền HĐ, Đã thanh toán, Còn nợ, Trạng thái) và lịch sử các **Phiếu thu nợ** đã lập của khách đó.
- [ ] **AC4.2 (Happy Path — Lập Phiếu thu nợ liên thông)**:
  - **Given** đang xem khách hàng có `Tổng nợ hiện tại > 0`.
  - **When** bấm **"Lập phiếu thu nợ"**, chọn hóa đơn cần thu (hoặc thu chung tự phân bổ từ hóa đơn cũ nhất), nhập `Số tiền thu > 0` và `<= Số còn nợ`, chọn phương thức (`Tiền mặt` / `Chuyển khoản`), bấm **"Xác nhận thu nợ"**.
  - **Then** hệ thống sinh mã phiếu thu (VD: `PTN20261129-001`), cập nhật tăng `Đã thanh toán` & giảm `Còn nợ` trên hóa đơn tương ứng (chuyển sang `Đã tất toán` nếu còn nợ = 0), giảm tương ứng `Tổng nợ hiện tại` của khách hàng, hiển thị phiếu thu mới trong lịch sử, đồng bộ lại hạn mức khả dụng bên POS (Màn hình 2) và Báo cáo công nợ (Màn hình 6), đồng thời ghi Nhật ký thao tác.
- [ ] **AC4.3 (Happy Path — Thêm/Sửa hồ sơ khách hàng & Phân quyền hạn mức)**:
  - **When** bấm **"Thêm khách hàng"** và điền Họ tên, SĐT hợp lệ → lưu khách quen mới và chọn được ngay bên màn hình POS.
  - **When** Thu ngân thêm/sửa khách hàng → ô `Hạn mức nợ` hiển thị giá trị mặc định (VD: `2.000.000 VNĐ`) ở chế độ chỉ đọc; chỉ `Quản lý` mới được chỉnh sửa `Hạn mức nợ`.
- [ ] **AC4.4 (Validation & Empty State)**:
  - **When** nhập số tiền thu nợ `<= 0` hoặc `> số tiền còn nợ` → hiển thị thông báo lỗi rõ ràng, không cho xác nhận.
  - **When** khách hàng có `Tổng nợ hiện tại = 0 VNĐ` → hiển thị trạng thái "Khách hàng không có công nợ" và vô hiệu hóa nút "Lập phiếu thu nợ".

---

### Feature 5: Quản lý Tài khoản, Phê duyệt Ngoại lệ & Nhật ký thao tác (Màn hình 5 — Chỉ Quản lý)
> **User Story**: As a Quản lý, I want quản lý danh sách tài khoản nhân viên, phê duyệt hoặc từ chối các yêu cầu ngoại lệ từ quầy bán hàng và rà soát nhật ký thao tác, so that mọi hành động nhạy cảm đều được kiểm soát và truy vết rõ ràng.

**Acceptance Criteria**:
- [ ] **AC5.1 (Happy Path — Tab Quản lý tài khoản theo cấu trúc `NguoiDung` + `TaiKhoan`)**:
  - **Given** Quản lý mở Màn hình 5 → Tab **Quản lý tài khoản**.
  - **Then** hiển thị danh sách nhân sự gắn với tài khoản gồm: Mã ND, Họ tên, SĐT (`NguoiDung`), Tên đăng nhập, Vai trò (`Quản lý` / `Nhân viên bán hàng` / `Nhân viên kho`), Trạng thái (`Đang hoạt động` / `Bị khóa`) (`TaiKhoan`).
  - **When** bấm **"Thêm tài khoản"**, điền đầy đủ thông tin và lưu → tài khoản mới xuất hiện trong bảng và có thể dùng đăng nhập ngay tại Màn hình 1.
  - **When** bấm **"Sửa"** → cập nhật được Họ tên, SĐT, Vai trò.
  - **When** bấm **"Khóa" / "Mở khóa"** → đổi trạng thái tài khoản ngay lập tức (khi bị khóa không đăng nhập được ở Màn hình 1).
  - **When** bấm **"Đặt lại mật khẩu"** → cập nhật mật khẩu mới (hoặc reset về mật khẩu mặc định `123456` kèm thông báo rõ cho Quản lý) và ghi Nhật ký thao tác.
- [ ] **AC5.2 (Happy Path — Tab Phê duyệt ngoại lệ & Tác động liên thông)**:
  - **Given** Quản lý mở Tab **Phê duyệt ngoại lệ**.
  - **Then** hiển thị danh sách yêu cầu có sẵn dữ liệu mẫu (và các yêu cầu mới phát sinh từ Màn hình 2) phân loại rõ 3 nhóm: `Chiết khấu vượt mức`, `Nợ vượt hạn mức`, `Hủy hóa đơn đã chốt`, lọc theo trạng thái (`Chờ duyệt`, `Đã duyệt`, `Từ chối`).
  - **When** Quản lý bấm **"Đồng ý duyệt"** (có thể nhập ghi chú duyệt):
    - Với `Chiết khấu vượt mức` hoặc `Nợ vượt hạn mức`: Tự động hoàn tất chốt đơn chờ duyệt (sinh mã hóa đơn chính thức, trừ tồn kho, ghi Thẻ kho `Xuất bán`, cộng công nợ nếu là đơn ghi nợ).
    - Với `Hủy hóa đơn đã chốt`: Tự động đổi trạng thái hóa đơn thành `Đã hủy`, **cộng hoàn tồn kho** cho tất cả mặt hàng trong hóa đơn, ghi dòng **`Hoàn kho`** vào Thẻ kho, và **giảm trừ phần công nợ chưa thu** của hóa đơn đó (nếu là đơn ghi nợ).
    - Tự động ghi nhận 1 dòng mới vào **Nhật ký thao tác**.
  - **When** Quản lý bấm **"Từ chối"** (bắt buộc nhập lý do từ chối):
    - Đổi trạng thái yêu cầu thành `Từ chối`, không thay đổi tồn kho/công nợ, giữ nguyên trạng thái hóa đơn (nếu là yêu cầu hủy) hoặc hủy bản nháp chờ duyệt, và ghi nhận vào **Nhật ký thao tác**.
- [ ] **AC5.3 (Happy Path — Tab/Bảng Nhật ký thao tác)**:
  - **Given** Quản lý xem **Nhật ký thao tác**.
  - **Then** hiển thị đầy đủ lịch sử hành động quan trọng (Đăng nhập, Chốt đơn, Nhập kho, Kiểm kê, Thu nợ, Tạo/Khóa/Reset mật khẩu tài khoản, Duyệt/Từ chối ngoại lệ) với thời gian, người thực hiện, vai trò, hành động và mô tả chi tiết.
- [ ] **AC5.4 (Validation & Bảo vệ an toàn)**:
  - Không cho phép thêm tài khoản trùng `Tên đăng nhập` (hiển thị lỗi "Tên đăng nhập đã tồn tại").
  - Không cho phép Quản lý tự bấm **Khóa** tài khoản đang đăng nhập hiện tại (hiển thị cảnh báo bảo vệ).
  - Bắt buộc nhập lý do khi bấm "Từ chối" yêu cầu ngoại lệ.
  - Khi danh sách chờ duyệt trống → hiển thị Empty State "Hiện không có yêu cầu ngoại lệ nào đang chờ duyệt".

---

### Feature 6: Báo cáo Doanh thu, Tồn kho & Công nợ (Màn hình 6 — Chỉ Quản lý)
> **User Story**: As a Quản lý, I want xem nhanh bức tranh doanh thu, mặt hàng bán chạy, cảnh báo tồn kho thấp và danh sách công nợ cần thu theo thời gian thực, so that tôi ra quyết định nhập hàng và thu hồi công nợ kịp thời.

**Acceptance Criteria**:
- [ ] **AC6.1 (Happy Path — Bộ lọc & 4 Thẻ KPI tổng quan)**:
  - **Given** Quản lý mở Màn hình 6.
  - **When** chuyển đổi bộ lọc `Hôm nay` / `7 ngày qua` / `Tháng này`.
  - **Then** 4 thẻ số liệu tổng quan cập nhật chính xác theo dữ liệu thực tế trong `localStorage`:
    1. **Doanh thu thuần** (VNĐ — loại trừ hóa đơn đã hủy).
    2. **Số đơn hàng thành công** (và số đơn chờ duyệt/đã hủy).
    3. **Cảnh báo tồn kho thấp** (số lượng mặt hàng `<= tồn tối thiểu` trên tổng số mặt hàng).
    4. **Tổng công nợ phải thu** (VNĐ — tổng nợ hiện tại của toàn bộ khách quen).
- [ ] **AC6.2 (Happy Path — Biểu đồ/Bảng Doanh thu & Top bán chạy)**:
  - **Then** hiển thị trực quan **Biểu đồ doanh thu theo ngày** (cột dọc có nhãn VNĐ & tooltip/giá trị rõ ràng) và **Bảng Mặt hàng bán chạy** (xếp hạng theo số lượng bán / doanh thu).
  - **When** thực hiện chốt 1 đơn mới ở Màn hình 2 (hoặc thu nợ ở Màn hình 4, hoặc duyệt hủy đơn ở Màn hình 5) rồi quay lại Màn hình 6 → toàn bộ số liệu KPI, biểu đồ, tồn kho thấp và công nợ tự động cập nhật khớp 100%.
- [ ] **AC6.3 (Happy Path — Danh sách Cảnh báo tồn thấp & Công nợ cần thu)**:
  - **Then** hiển thị bảng **Hàng dưới mức tồn tối thiểu** (kèm nút "Nhập hàng ngay" chuyển sang Màn hình 3) và bảng **Công nợ cần thu** (sắp xếp theo tổng nợ giảm dần, kèm nút "Thu nợ" chuyển sang Màn hình 4).
- [ ] **AC6.4 (Empty State)**:
  - **When** không có mặt hàng nào dưới mức tồn tối thiểu hoặc không có khách hàng còn nợ → hiển thị trạng thái tích cực rõ ràng ("Tồn kho đang ở mức an toàn" / "Không có công nợ quá hạn cần thu").

---

## 5. Yêu cầu phi chức năng (NFR) & Rủi ro kỹ thuật

### 5.1. Yêu cầu phi chức năng (Đo lường được)
1. **Tương thích màn hình & Bố cục**: Hiển thị tối ưu, không tràn ngang (no horizontal page scroll) ở độ phân giải `1366x768`, `1440x900` và `1920x1080`.
2. **Thẩm mỹ & Khả năng đọc tại quầy**:
   - Giao diện nền sáng (Light Mode), bảng màu sạch sẽ, độ tương phản văn bản chính đạt tối thiểu WCAG AA (`>= 4.5:1`).
   - Nút thao tác chính ("Thanh toán & Chốt đơn (F9)", "Lưu phiếu nhập", "Đồng ý duyệt") nổi bật rõ ràng về kích thước và màu sắc.
   - Bảng dữ liệu số (đơn giá, thành tiền, tổng nợ) dùng chữ số thẳng hàng (`font-variant-numeric: tabular-nums`) và căn phải.
3. **Hiệu năng & Trải nghiệm Local-First**:
   - Chạy trực tiếp trên trình duyệt máy local không cần cài đặt database hay kết nối Internet (không phụ thuộc CDN bắt buộc cho logic cốt lõi; font/icon có fallback local sạch sẽ).
   - Phản hồi thao tác tìm hàng, cập nhật giỏ hàng và phím tắt `< 100ms`.
   - Không có lỗi runtime trên Browser Console trong toàn bộ kịch bản demo.
4. **Tính bền vững & Hỗ trợ Demo Báo cáo**:
   - Toàn bộ state lưu vào `localStorage` dưới namespace rõ ràng (VD: `pos_store_v1`).
   - Có nút **"Khôi phục dữ liệu mẫu"** (có hộp thoại xác nhận) để đưa dữ liệu về trạng thái chuẩn ban đầu bất cứ lúc nào khi thuyết trình hoặc chụp ảnh Chương 3.

### 5.2. Rủi ro kỹ thuật & Giải pháp Local-First Fallback

| Rủi ro | Mức độ | Giải pháp giảm thiểu (Fallback) |
| :--- | :---: | :--- |
| Trình duyệt chặn phím tắt `F1` (mở Help) hoặc `F10` (mở Menu) | Cao | Bắt sự kiện `window.addEventListener('keydown')` với `e.preventDefault()`, đồng thời hiển thị rõ nút bấm trên UI có badge `[F1]`, `[F2]`, `[F9]`, `[F10]` để click chuột dự phòng. |
| Hiển thị mã VietQR cần ảnh từ internet bị lỗi khi offline | Trung bình | Render mã QR nội bộ bằng SVG/Canvas thuần (hoặc khối mã QR SVG vector chất lượng cao tạo trực tiếp bằng code) kết hợp thông tin ngân hàng + số tiền + nội dung chuyển khoản rõ ràng. |
| In hóa đơn bị vỡ bố cục trang khi bấm In | Trung bình | Thiết kế riêng `@media print` CSS chỉ in nội dung Modal hóa đơn (hỗ trợ 2 chế độ khổ 80mm và A5), ẩn toàn bộ sidebar và thanh điều hướng. |
| Lệch dữ liệu giữa các màn hình khi demo liên hoàn | Cao | Tập trung toàn bộ nghiệp vụ cập nhật (chốt đơn, nhập kho, kiểm kê, thu nợ, duyệt ngoại lệ) vào 1 tầng Store/Service thống nhất (`store.js` / `services.js`) đọc/ghi nguyên tử vào `localStorage`. |

---

## 6. Phân chia phạm vi công việc & Kế hoạch Kanban Tickets

Để các phòng ban phối hợp nhịp nhàng, không chồng chéo và đạt đủ 6 cổng chất lượng (Define → Plan → Build → Verify → Review → Ship), dự án được chia thành **8 Kanban Tickets** có thứ tự phụ thuộc rõ ràng:

### T1 — Thiết kế Kiến trúc Kỹ thuật & Mô hình Dữ liệu `[P0]`
- **Assignee**: `Tech Lead`
- **Dependencies**: `docs/PRD.md` (đã hoàn thành)
- **Input cần đọc**: `docs/PRD.md`
- **File cần tạo/sửa**: `docs/ARCHITECTURE.md` (và scaffold cấu trúc thư mục dự án, lựa chọn kiến trúc web tĩnh chạy trực tiếp trên trình duyệt hoặc Vite build rõ ràng).
- **Nội dung**: Chốt cấu trúc thư mục, schema chi tiết cho 10 thực thể (`NguoiDung`, `TaiKhoan`, `HangHoa`, `NhaCungCap`, `PhieuNhap`, `TheKho`, `KhachHang`, `HoaDon`, `PhieuThuNo`, `YeuCauNgoaiLe`, `NhatKyThaoTac`), kiến trúc state/localStorage, cơ chế điều hướng 6 màn hình và bản đồ CSS `@media print`.
- **Definition of Done**: File `docs/ARCHITECTURE.md` đầy đủ, không mơ hồ; Tech Lead xác nhận phương án chạy trực tiếp trên trình duyệt đơn giản nhất.

### T2 — Thiết kế Design System, Layout tổng thể & Styles nền tảng `[P0]`
- **Assignee**: `agent-designer`
- **Dependencies**: `T1`
- **Input cần đọc**: `docs/PRD.md`, `docs/ARCHITECTURE.md`
- **File cần tạo/sửa**: `src/styles/tokens.css`, `src/styles/base.css`, `src/styles/layout.css`, `src/styles/print.css` (hoặc cấu trúc tương ứng trong `docs/ARCHITECTURE.md`).
- **Nội dung**: Xây dựng bảng màu nền sáng tương phản cao (Light POS theme), typography tiếng Việt rõ ràng + `tabular-nums`, bố cục App Shell (Sidebar điều hướng + Topbar có Thanh chuyển nhanh vai trò demo + Badge chờ duyệt + Nút khôi phục dữ liệu mẫu), hệ thống component chuẩn (Button, Input, Badge, Card, Table, Modal, Alert, Toast) và CSS in hóa đơn 80mm/A5.
- **Definition of Done**: Hệ thống CSS hoàn chỉnh, hiển thị đẹp không tràn ngang ở `1366x768`, độ tương phản đạt chuẩn, sẵn sàng cho Frontend ráp màn hình.

### T3 — Xây dựng Tầng Dữ liệu mẫu tiếng Việt, LocalStorage Store & Business Services `[P0]`
- **Assignee**: `agent-backend`
- **Dependencies**: `T1`
- **Input cần đọc**: `docs/PRD.md`, `docs/ARCHITECTURE.md`
- **File cần tạo/sửa**: `src/data/mockData.js`, `src/services/storage.js`, `src/services/authService.js`, `src/services/posService.js`, `src/services/inventoryService.js`, `src/services/debtService.js`, `src/services/adminService.js`, `src/utils/format.js`.
- **Nội dung**:
  - Tạo bộ dữ liệu mẫu tiếng Việt chân thực (cửa hàng bán lẻ tạp hóa/tiêu dùng với tối thiểu 12-15 mặt hàng có mã vạch, trong đó có 3-4 mặt hàng đang dưới mức tồn tối thiểu; 3+ nhà cung cấp; 5-6 khách quen có hạn mức nợ & nợ hiện tại; 4-6 hóa đơn mẫu trong 7 ngày gần nhất để Báo cáo có số liệu đẹp; 3+ phiếu thu nợ; 3+ yêu cầu ngoại lệ đang chờ duyệt đủ cả 3 loại; 4+ tài khoản đủ 3 vai trò; nhật ký thao tác mẫu).
  - Cài đặt đầy đủ logic liên thông (chốt đơn trừ tồn + ghi thẻ kho + ghi nợ; nhập kho cộng tồn + ghi thẻ kho; kiểm kê điều chỉnh tồn + ghi thẻ kho; thu nợ giảm nợ hóa đơn & tổng nợ; duyệt ngoại lệ tự chốt đơn hoặc hủy đơn hoàn kho + hoàn công nợ; ghi nhận Nhật ký thao tác tự động).
  - Hàm định dạng `VNĐ` (`549.100 VNĐ`), ngày giờ Việt Nam, hàm reset `localStorage`.
- **Definition of Done**: Tất cả service hoạt động độc lập, không có placeholder/TODO, xử lý đủ validation & edge cases, đồng bộ chính xác qua `localStorage`.

### T4 — Xây dựng App Shell, Màn hình 1 (Đăng nhập) & Cơ chế Phân quyền/Chuyển vai trò `[P0]`
- **Assignee**: `agent-frontend`
- **Dependencies**: `T2`, `T3`
- **Input cần đọc**: `docs/PRD.md`, `docs/ARCHITECTURE.md`, các file từ `T2` & `T3`.
- **File cần tạo/sửa**: `index.html`, `src/main.js` (hoặc `src/App.*`), `src/pages/LoginPage.*`, `src/components/AppShell.*`, `src/components/RoleSwitcher.*`.
- **Nội dung**: Dựng Màn hình 1 (form đăng nhập, hiện/ẩn mật khẩu, thông báo lỗi, 3 nút tài khoản mẫu bấm đăng nhập nhanh), khung ứng dụng với Sidebar phân quyền theo 3 vai trò, Topbar có thanh chuyển nhanh vai trò demo và nút khôi phục dữ liệu mẫu.
- **Definition of Done**: Đạt 100% tiêu chí AC1.1–AC1.5; chuyển vai trò ẩn/hiện menu và bảo vệ route tức thì.

### T5 — Xây dựng Màn hình 2 (POS Bán hàng & Thanh toán) & Modal Xem trước/In Hóa đơn `[P0]`
- **Assignee**: `agent-frontend`
- **Dependencies**: `T4`
- **Input cần đọc**: `docs/PRD.md` (Feature 2), `src/services/posService.js`.
- **File cần tạo/sửa**: `src/pages/PosPage.*`, `src/components/InvoiceModal.*`, `src/components/VietQrBox.*`, `src/components/RecentInvoicesModal.*`.
- **Nội dung**: Dựng trọn vẹn Màn hình 2 bố cục 2 cột (tìm kiếm nhanh, giỏ hàng, cảnh báo tồn tối thiểu, chọn khách hàng & hiển thị nợ/hạn mức, chiết khấu kèm luồng gửi duyệt vượt mức, 3 phương thức thanh toán Tiền mặt / VietQR SVG / Ghi nợ, phím tắt `F1`/`F2`/`F9`/`F10`), Modal xem trước & in hóa đơn 80mm/A5 có nhãn **"Bản in lại"**, và danh sách hóa đơn đã chốt hỗ trợ in lại + Thu ngân gửi yêu cầu hủy/trả hàng.
- **Definition of Done**: Đạt 100% tiêu chí AC2.1–AC2.6; luồng chốt đơn trừ tồn kho và ghi nợ hoạt động trơn tru trên `1366x768`.

### T6 — Xây dựng Màn hình 3 (Hàng hóa, Nhập kho & Thẻ kho) và Màn hình 4 (Khách hàng & Công nợ) `[P1]`
- **Assignee**: `agent-frontend`
- **Dependencies**: `T4`
- **Input cần đọc**: `docs/PRD.md` (Feature 3 & Feature 4), `src/services/inventoryService.js`, `src/services/debtService.js`.
- **File cần tạo/sửa**: `src/pages/InventoryPage.*`, `src/pages/CustomersDebtPage.*`.
- **Nội dung**:
  - Màn hình 3: Danh sách hàng hóa + lọc tồn tối thiểu + Quản lý thêm/sửa hàng hóa & giá bán; Form lập phiếu nhập kho theo nhà cung cấp; Form kiểm kê điều chỉnh tồn kho; Bảng Thẻ kho có bộ lọc 4 loại biến động.
  - Màn hình 4: Danh sách khách quen + thêm/sửa hồ sơ (khóa hạn mức nợ với Thu ngân); Panel/Modal chi tiết công nợ theo từng hóa đơn; Form lập Phiếu thu nợ tự trừ nợ & lưu lịch sử.
- **Definition of Done**: Đạt 100% tiêu chí AC3.1–AC3.5 và AC4.1–AC4.4; dữ liệu nhập kho/kiểm kê/thu nợ phản ánh ngay sang POS.

### T7 — Xây dựng Màn hình 5 (Tài khoản, Phê duyệt Ngoại lệ & Nhật ký) và Màn hình 6 (Báo cáo) `[P1]`
- **Assignee**: `agent-frontend`
- **Dependencies**: `T4`
- **Input cần đọc**: `docs/PRD.md` (Feature 5 & Feature 6), `src/services/adminService.js`.
- **File cần tạo/sửa**: `src/pages/AdminApprovalPage.*`, `src/pages/ReportsPage.*`.
- **Nội dung**:
  - Màn hình 5: Tab Quản lý tài khoản (`NguoiDung` + `TaiKhoan`: thêm/sửa/khóa/mở khóa/đặt lại mật khẩu); Tab Phê duyệt ngoại lệ (3 loại yêu cầu, Đồng ý duyệt / Từ chối kèm liên thông tồn kho & công nợ); Tab Nhật ký thao tác.
  - Màn hình 6: Bộ lọc thời gian, 4 thẻ KPI, Biểu đồ doanh thu theo ngày, Bảng Top mặt hàng bán chạy, Bảng cảnh báo tồn kho thấp và Bảng công nợ cần thu.
- **Definition of Done**: Đạt 100% tiêu chí AC5.1–AC5.4 và AC6.1–AC6.4; chỉ Quản lý mới truy cập được.

### T8 — Kiểm thử Nghiệm thu (QA), Kiểm tra Liên thông & Tài liệu Hướng dẫn Demo Chương 3 `[P0]`
- **Assignee**: `agent-qa`
- **Dependencies**: `T5`, `T6`, `T7`
- **Input cần đọc**: `docs/PRD.md`, `docs/ARCHITECTURE.md`, toàn bộ mã nguồn dự án.
- **File cần tạo/sửa**: Báo cáo kiểm thử `docs/QA_REPORT.md` và Hướng dẫn chạy & kịch bản chụp ảnh Chương 3 `docs/DEMO_GUIDE.md` (hoặc `README.md`).
- **Nội dung**:
  - Kiểm tra chạy/build không lỗi, 0 lỗi console, kiểm tra giao diện tại `1366x768`, kiểm tra 100% tiếng Việt và định dạng `VNĐ`.
  - Test end-to-end kịch bản liên hoàn: `Đăng nhập → Bán hàng ghi nợ → Trừ tồn kho & ghi Thẻ kho → In hóa đơn & In lại ("Bản in lại") → Lập phiếu thu nợ → Nhập kho & Kiểm kê → Gửi yêu cầu chiết khấu vượt mức / hủy đơn → Chuyển vai trò Quản lý duyệt → Kiểm tra Hoàn kho & Nhật ký thao tác → Kiểm tra Báo cáo Màn hình 6 → F5 giữ dữ liệu`.
  - Lập hướng dẫn chạy trực tiếp trên trình duyệt và tóm tắt chi tiết 6 màn hình + góc chụp đề xuất đưa vào Chương 3 báo cáo đồ án.
- **Definition of Done**: 100% Acceptance Criteria trong `docs/PRD.md` đạt PASS; sẵn sàng PM tổng hợp Báo cáo Nghiệm thu gửi Giám đốc.

---

## 7. Checklist Bàn Giao Định Hướng Cho Chương 3 Báo Cáo Đồ Án

Khi hoàn tất dự án, sản phẩm phải hỗ trợ người dùng dễ dàng chụp đủ bộ ảnh minh họa cho Chương 3:
1. Ảnh Màn hình 1: Giao diện Đăng nhập với 3 tài khoản mẫu minh họa phân quyền.
2. Ảnh Màn hình 2: Giao diện POS 2 cột đang có sản phẩm, cảnh báo tồn thấp, hiển thị VietQR hoặc tính tiền thừa, và Modal Xem trước Hóa đơn (kèm ví dụ nhãn "Bản in lại").
3. Ảnh Màn hình 3: Danh sách hàng hóa lọc dưới mức tồn tối thiểu, Form lập phiếu nhập kho và Bảng Thẻ kho.
4. Ảnh Màn hình 4: Danh sách khách quen, chi tiết công nợ theo hóa đơn và Form lập Phiếu thu nợ.
5. Ảnh Màn hình 5: Tab Quản lý tài khoản (`NguoiDung` + `TaiKhoan`), Tab Phê duyệt ngoại lệ và Nhật ký thao tác.
6. Ảnh Màn hình 6: Màn hình Báo cáo Doanh thu, biểu đồ theo ngày, tồn kho thấp và công nợ cần thu.
