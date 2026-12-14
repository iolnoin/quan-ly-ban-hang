import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { resetState, getState } from '../src/services/storage.js';
import {
  login,
  logout,
  switchDemoRole,
  canAccessRoute,
  canPerform,
  getDefaultRoute,
} from '../src/services/authService.js';
import {
  searchProducts,
  calculateOrderTotals,
  createInvoice,
  submitExceptionOrder,
  markInvoicePrinted,
  requestCancelInvoice,
  getInvoiceById,
} from '../src/services/posService.js';
import {
  getProducts,
  updateProduct,
  getSuppliers,
  createSupplier,
  updateSupplier,
  toggleSupplierStatus,
  createImportReceipt,
  adjustStockAudit,
  getStockCards,
} from '../src/services/inventoryService.js';
import {
  getCustomers,
  createCustomer,
  getCustomerDebtDetail,
  createDebtReceipt,
} from '../src/services/debtService.js';
import {
  getAccountList,
  createAccount,
  toggleAccountLock,
  resetPassword,
  getApprovalRequests,
  approveRequest,
  rejectRequest,
  getAuditLogs,
  getDashboardReport,
} from '../src/services/adminService.js';

describe('Hệ thống Quản lý Bán hàng, Tồn kho & Công nợ — Integration Tests', () => {
  beforeEach(() => {
    resetState(false);
  });

  it('AC1: Đăng nhập, validation tài khoản bị khóa và phân quyền RBAC', () => {
    const emptyRes = login('', '');
    assert.equal(emptyRes.ok, false);

    const wrongRes = login('thungan01', 'sai-mat-khau');
    assert.equal(wrongRes.ok, false);

    const okRes = login('thungan01', '123456');
    assert.equal(okRes.ok, true);
    assert.equal(okRes.data.vaiTro, 'NhanVienBanHang');
    assert.equal(getDefaultRoute('NhanVienBanHang'), '#/pos');

    assert.equal(canAccessRoute('NhanVienBanHang', '#/pos'), true);
    assert.equal(canAccessRoute('NhanVienBanHang', '#/admin'), false);
    assert.equal(canAccessRoute('NhanVienBanHang', '#/reports'), false);
    assert.equal(canPerform('NhanVienBanHang', 'EDIT_PRICE'), false);
    assert.equal(canPerform('NhanVienKho', 'EDIT_PRICE'), false);
    assert.equal(canPerform('QuanLy', 'EDIT_PRICE'), true);

    logout();
    const switchRes = switchDemoRole('QuanLy');
    assert.equal(switchRes.ok, true);
    assert.equal(switchRes.data.vaiTro, 'QuanLy');
  });

  it('AC2: POS chốt đơn tiền mặt, trừ tồn kho, ghi Thẻ kho và đánh dấu Bản in lại', () => {
    login('thungan01', '123456');
    const products = searchProducts('');
    assert.ok(products.length >= 12);

    const target = products.find((p) => p.tonHienTai >= 5);
    assert.ok(target);
    const oldStock = target.tonHienTai;

    const totals = calculateOrderTotals({
      items: [{ hangHoaId: target.id, soLuong: 2, donGia: target.giaBan }],
      tyLeChietKhau: 0,
    });
    assert.equal(totals.vuotNguongChietKhau, false);
    assert.equal(totals.tongThanhToan, target.giaBan * 2);

    const invRes = createInvoice({
      items: [{ hangHoaId: target.id, soLuong: 2 }],
      tyLeChietKhau: 0,
      phuongThucThanhToan: 'TIEN_MAT',
      tienKhachDua: totals.tongThanhToan + 10000,
    });
    assert.equal(invRes.ok, true);
    assert.equal(invRes.data.tienThua, 10000);
    assert.equal(invRes.data.soLanIn, 0);

    const updatedProduct = getState().products.find((p) => p.id === target.id);
    assert.equal(updatedProduct.tonHienTai, oldStock - 2);

    const stockCards = getStockCards({ hangHoaId: target.id, loaiBienDong: 'XUAT_BAN' });
    assert.ok(stockCards.some((sc) => sc.maChungTu === invRes.data.maHoaDon && sc.soLuongThayDoi === -2));

    const print1 = markInvoicePrinted(invRes.data.id);
    assert.equal(print1.ok, true);
    assert.equal(print1.data.soLanIn, 1);

    const print2 = markInvoicePrinted(invRes.data.id);
    assert.equal(print2.ok, true);
    assert.equal(print2.data.soLanIn, 2);
  });

  it('AC3: Nhập kho cộng tồn, Kiểm kê điều chỉnh tồn và chặn Thủ kho sửa giá bán', () => {
    switchDemoRole('NhanVienKho');
    const products = getProducts({});
    const target = products[0];
    const oldStock = target.tonHienTai;

    const forbiddenEdit = updateProduct(target.id, { giaBan: target.giaBan + 5000 });
    assert.equal(forbiddenEdit.ok, false);

    const suppliers = getSuppliers();
    assert.ok(suppliers.length >= 1);

    const impRes = createImportReceipt({
      nhaCungCapId: suppliers[0].id,
      ghiChu: 'Nhập hàng kiểm thử QA',
      items: [{ hangHoaId: target.id, soLuong: 10, donGiaNhap: target.giaNhap }],
    });
    assert.equal(impRes.ok, true);

    const afterImport = getState().products.find((p) => p.id === target.id);
    assert.equal(afterImport.tonHienTai, oldStock + 10);

    const auditRes = adjustStockAudit({
      hangHoaId: target.id,
      tonThucTe: afterImport.tonHienTai - 2,
      lyDo: 'Kiểm kê cuối ngày — hư hỏng 2 sản phẩm',
    });
    assert.equal(auditRes.ok, true);

    const afterAudit = getState().products.find((p) => p.id === target.id);
    assert.equal(afterAudit.tonHienTai, oldStock + 8);
  });

  it('AC4: Tạo khách quen (khóa hạn mức Thu ngân) và Lập phiếu thu nợ liên thông', () => {
    switchDemoRole('NhanVienBanHang');

    const newCus = createCustomer({
      hoTen: 'Nguyễn Văn Kiểm Thử',
      soDienThoai: '0912345678',
      diaChi: 'Quận 5, TP.HCM',
      hanMucNo: 99999999,
    });
    assert.equal(newCus.ok, true);
    assert.equal(newCus.data.hanMucNo, getState().config.defaultCustomerCreditLimit);

    const debtor = getCustomers('').find((c) => c.tongNoHienTai > 0);
    assert.ok(debtor);
    const oldDebt = debtor.tongNoHienTai;
    const payAmount = Math.min(100000, oldDebt);

    const payRes = createDebtReceipt({
      khachHangId: debtor.id,
      hoaDonId: null,
      soTienThu: payAmount,
      phuongThuc: 'TIEN_MAT',
      ghiChu: 'Thu nợ kiểm thử QA',
    });
    assert.equal(payRes.ok, true);

    const detail = getCustomerDebtDetail(debtor.id);
    assert.equal(detail.customer.tongNoHienTai, oldDebt - payAmount);
  });

  it('AC5 & AC6: Ngoại lệ chiết khấu, Hủy hóa đơn hoàn kho, Tài khoản và Báo cáo M6', () => {
    // 1. Thu ngân gửi yêu cầu chiết khấu > 5%
    switchDemoRole('NhanVienBanHang');
    const target = getProducts({}).find((p) => p.tonHienTai >= 5);
    const oldStock = target.tonHienTai;

    const exRes = submitExceptionOrder({
      loaiYeuCau: 'CHIET_KHAU_VUOT_MUC',
      lyDoGui: 'Khách VIP mua số lượng lớn',
      items: [{ hangHoaId: target.id, soLuong: 2 }],
      tyLeChietKhau: 10,
      phuongThucThanhToan: 'TIEN_MAT',
      tienKhachDua: target.giaBan * 2,
    });
    assert.equal(exRes.ok, true);
    // Chưa trừ tồn kho trước khi duyệt
    assert.equal(getState().products.find((p) => p.id === target.id).tonHienTai, oldStock);

    // 2. Quản lý duyệt yêu cầu -> tự chốt đơn & trừ tồn kho
    switchDemoRole('QuanLy');
    const approveRes = approveRequest(exRes.data.id, 'Đồng ý chiết khấu VIP');
    assert.equal(approveRes.ok, true);
    assert.equal(getState().products.find((p) => p.id === target.id).tonHienTai, oldStock - 2);

    // 3. Thu ngân gửi yêu cầu hủy hóa đơn vừa chốt -> Quản lý duyệt -> Hoàn kho
    const createdInvoiceId = approveRes.data.hoaDonId || getState().invoices[0].id;
    switchDemoRole('NhanVienBanHang');
    const cancelReq = requestCancelInvoice(createdInvoiceId, 'Khách đổi ý trả hàng');
    assert.equal(cancelReq.ok, true);

    switchDemoRole('QuanLy');
    const approveCancel = approveRequest(cancelReq.data.id, 'Đã kiểm hàng nguyên vẹn');
    assert.equal(approveCancel.ok, true);
    assert.equal(getInvoiceById(createdInvoiceId).trangThai, 'DA_HUY');
    assert.equal(getState().products.find((p) => p.id === target.id).tonHienTai, oldStock);

    // 4. Từ chối yêu cầu bắt buộc có lý do
    const pendingList = getApprovalRequests({ trangThai: 'CHO_DUYET' });
    if (pendingList.length > 0) {
      const badReject = rejectRequest(pendingList[0].id, '');
      assert.equal(badReject.ok, false);
      const okReject = rejectRequest(pendingList[0].id, 'Không đạt điều kiện');
      assert.equal(okReject.ok, true);
    }

    // 5. Quản lý tài khoản: chặn tự khóa chính mình, tạo & khóa & reset mật khẩu
    const currentAccId = getState().session.taiKhoanId;
    const selfLock = toggleAccountLock(currentAccId);
    assert.equal(selfLock.ok, false);

    const accRes = createAccount({
      hoTen: 'Nhân Viên Mới',
      soDienThoai: '0987654321',
      email: 'nvmoi@minhphat.vn',
      tenDangNhap: 'nvmoi01',
      matKhau: '123456',
      vaiTro: 'NhanVienBanHang',
    });
    assert.equal(accRes.ok, true);
    assert.ok(getAccountList().some((a) => a.tenDangNhap === 'nvmoi01'));

    const createdAccId = accRes.data.account?.id || accRes.data.id;
    const resetRes = resetPassword(createdAccId, '654321');
    assert.equal(resetRes.ok, true);

    const lockRes = toggleAccountLock(createdAccId);
    assert.equal(lockRes.ok, true);
    logout();
    const lockedLogin = login('nvmoi01', '654321');
    assert.equal(lockedLogin.ok, false);

    // 6. Kiểm tra Nhật ký & Báo cáo M6
    switchDemoRole('QuanLy');
    assert.ok(getAuditLogs({}).length > 0);
    const report = getDashboardReport('7_DAYS');
    assert.ok(typeof report.kpi.doanhThuThuan === 'number');
    assert.ok(typeof report.kpi.tongCongNoPhaiThu === 'number');
    assert.ok(Array.isArray(report.revenueByDay));
    assert.ok(Array.isArray(report.topProducts));
  });

  it('AC7: Quản lý Nhà cung cấp (Thêm, Sửa, Thống kê nhập kho & Ngừng/Mở lại)', () => {
    switchDemoRole('NhanVienBanHang');
    const denied = createSupplier({ tenNcc: 'NCC Test', soDienThoai: '0901234567' });
    assert.equal(denied.ok, false);

    switchDemoRole('NhanVienKho');
    const created = createSupplier({
      tenNcc: 'Công ty Thực phẩm An Khang',
      soDienThoai: '0909888777',
      email: 'ankhang@example.vn',
      diaChi: '12 Lê Lợi, Q1, TP. HCM',
      nhomHangCungCap: 'Sữa & Đồ uống',
    });
    assert.equal(created.ok, true);
    assert.match(created.data.maNcc, /^NCC\d+/);

    const updated = updateSupplier(created.data.id, { ghiChu: 'Giao sáng thứ 2' });
    assert.equal(updated.ok, true);
    assert.equal(updated.data.ghiChu, 'Giao sáng thứ 2');

    const prod = getProducts({})[0];
    const imp = createImportReceipt({
      nhaCungCapId: created.data.id,
      items: [{ hangHoaId: prod.id, soLuong: 4, donGiaNhap: 25000 }],
    });
    assert.equal(imp.ok, true);

    const fetched = getSuppliers({ keyword: 'An Khang' }).find((s) => s.id === created.data.id);
    assert.equal(fetched.soPhieuNhap, 1);
    assert.equal(fetched.tongGiaTriNhap, 100000);

    const toggled = toggleSupplierStatus(created.data.id);
    assert.equal(toggled.ok, true);
    assert.equal(toggled.data.trangThai, 'INACTIVE');
    assert.equal(getSuppliers({ trangThai: 'ACTIVE' }).some((s) => s.id === created.data.id), false);
  });
});
