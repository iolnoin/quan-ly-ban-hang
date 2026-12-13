/**
 * Dịch vụ Quản lý Khách hàng quen & Công nợ, Phiếu thu nợ (Màn hình 4).
 */

import {
  appendAuditLog,
  generateDocumentCode,
  generateId,
  getState,
  saveState,
} from './storage.js';
import { canPerform } from './authService.js';
import { formatVnd, removeVietnameseTones } from '../utils/format.js';
import {
  isNonEmptyString,
  isNonNegativeNumber,
  isPositiveNumber,
  isValidPhone,
  normalizePhone,
} from '../utils/validators.js';

function enrichCustomer(customer) {
  const tyLeSuDungHanMuc =
    customer.hanMucNo > 0
      ? Math.round((customer.tongNoHienTai / customer.hanMucNo) * 100)
      : customer.tongNoHienTai > 0
        ? 100
        : 0;
  return {
    ...customer,
    tyLeSuDungHanMuc,
    canhBaoHanMuc: tyLeSuDungHanMuc >= 80,
  };
}

function generateNextCustomerCode(customers) {
  let maxNum = 0;
  for (const c of customers) {
    const match = /^KH(\d+)$/i.exec(c.maKhachHang || '');
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `KH${String(maxNum + 1).padStart(3, '0')}`;
}

export function getCustomers(keyword = '') {
  const state = getState();
  const q = removeVietnameseTones(keyword);

  return state.customers
    .filter((c) => {
      if (!q) return true;
      return (
        removeVietnameseTones(c.maKhachHang).includes(q) ||
        removeVietnameseTones(c.hoTen).includes(q) ||
        removeVietnameseTones(c.soDienThoai).includes(q)
      );
    })
    .map(enrichCustomer);
}

export function createCustomer(payload) {
  const state = getState();
  const session = state.session;
  if (!session || !canPerform(session.vaiTro, 'MANAGE_CUSTOMERS')) {
    return {
      ok: false,
      error: 'Bạn không có quyền thêm hồ sơ khách hàng.',
      code: 'FORBIDDEN',
    };
  }

  const { hoTen, soDienThoai, diaChi = '', hanMucNo, ghiChu = '' } = payload || {};

  if (!isNonEmptyString(hoTen)) {
    return { ok: false, error: 'Vui lòng nhập họ tên khách hàng.', code: 'VALIDATION_ERROR' };
  }
  if (!isValidPhone(soDienThoai)) {
    return { ok: false, error: 'Số điện thoại khách hàng không hợp lệ.', code: 'VALIDATION_ERROR' };
  }

  const cleanPhone = normalizePhone(soDienThoai);
  if (state.customers.some((c) => normalizePhone(c.soDienThoai) === cleanPhone)) {
    return { ok: false, error: 'Số điện thoại này đã thuộc về một khách hàng khác.', code: 'CONFLICT' };
  }

  const canEditLimit = canPerform(session.vaiTro, 'EDIT_CREDIT_LIMIT');
  let finalLimit = state.config.defaultCustomerCreditLimit ?? 2000000;
  if (canEditLimit && hanMucNo !== undefined && hanMucNo !== null && hanMucNo !== '') {
    if (!isNonNegativeNumber(hanMucNo)) {
      return { ok: false, error: 'Hạn mức nợ phải là số không âm.', code: 'VALIDATION_ERROR' };
    }
    finalLimit = Math.round(Number(hanMucNo));
  }

  const customer = {
    id: generateId('kh'),
    maKhachHang: generateNextCustomerCode(state.customers),
    hoTen: hoTen.trim(),
    soDienThoai: cleanPhone,
    diaChi: String(diaChi || '').trim(),
    hanMucNo: finalLimit,
    tongNoHienTai: 0,
    ghiChu: String(ghiChu || '').trim(),
    createdAt: new Date().toISOString(),
  };

  state.customers.unshift(customer);
  appendAuditLog(state, {
    hanhDong: 'THEM_KHACH_HANG',
    doiTuong: customer.maKhachHang,
    moTa: `Thêm khách hàng ${customer.maKhachHang} — ${customer.hoTen} (Hạn mức nợ: ${formatVnd(customer.hanMucNo)})`,
  });

  saveState(state);
  return { ok: true, data: enrichCustomer(customer) };
}

export function updateCustomer(id, payload) {
  const state = getState();
  const session = state.session;
  if (!session || !canPerform(session.vaiTro, 'MANAGE_CUSTOMERS')) {
    return {
      ok: false,
      error: 'Bạn không có quyền cập nhật hồ sơ khách hàng.',
      code: 'FORBIDDEN',
    };
  }

  const customer = state.customers.find((c) => c.id === id);
  if (!customer) {
    return { ok: false, error: 'Không tìm thấy hồ sơ khách hàng.', code: 'NOT_FOUND' };
  }

  const {
    hoTen = customer.hoTen,
    soDienThoai = customer.soDienThoai,
    diaChi = customer.diaChi,
    hanMucNo,
    ghiChu = customer.ghiChu,
  } = payload || {};

  if (!isNonEmptyString(hoTen)) {
    return { ok: false, error: 'Vui lòng nhập họ tên khách hàng.', code: 'VALIDATION_ERROR' };
  }
  if (!isValidPhone(soDienThoai)) {
    return { ok: false, error: 'Số điện thoại khách hàng không hợp lệ.', code: 'VALIDATION_ERROR' };
  }

  const cleanPhone = normalizePhone(soDienThoai);
  if (state.customers.some((c) => c.id !== id && normalizePhone(c.soDienThoai) === cleanPhone)) {
    return { ok: false, error: 'Số điện thoại này đã thuộc về một khách hàng khác.', code: 'CONFLICT' };
  }

  const oldLimit = customer.hanMucNo;
  let limitChangedNote = '';

  if (hanMucNo !== undefined && hanMucNo !== null && hanMucNo !== '') {
    if (canPerform(session.vaiTro, 'EDIT_CREDIT_LIMIT')) {
      if (!isNonNegativeNumber(hanMucNo)) {
        return { ok: false, error: 'Hạn mức nợ phải là số không âm.', code: 'VALIDATION_ERROR' };
      }
      const nextLimit = Math.round(Number(hanMucNo));
      if (nextLimit !== oldLimit) {
        customer.hanMucNo = nextLimit;
        limitChangedNote = ` (Đổi hạn mức nợ: ${formatVnd(oldLimit)} -> ${formatVnd(nextLimit)})`;
      }
    }
  }

  customer.hoTen = hoTen.trim();
  customer.soDienThoai = cleanPhone;
  customer.diaChi = String(diaChi || '').trim();
  customer.ghiChu = String(ghiChu || '').trim();

  appendAuditLog(state, {
    hanhDong: 'SUA_KHACH_HANG',
    doiTuong: customer.maKhachHang,
    moTa: `Cập nhật hồ sơ khách hàng ${customer.maKhachHang} — ${customer.hoTen}${limitChangedNote}`,
  });

  saveState(state);
  return { ok: true, data: enrichCustomer(customer) };
}

export function getCustomerDebtDetail(khachHangId) {
  const state = getState();
  const customer = state.customers.find((c) => c.id === khachHangId);
  if (!customer) {
    return null;
  }

  const debtInvoices = state.invoices.filter(
    (inv) =>
      inv.khachHangId === khachHangId &&
      inv.phuongThucThanhToan === 'GHI_NO' &&
      inv.trangThai === 'HOAN_THANH'
  );

  const debtReceipts = state.debtReceipts.filter(
    (rec) => rec.khachHangId === khachHangId
  );

  return {
    customer: enrichCustomer(customer),
    debtInvoices,
    debtReceipts,
  };
}

export function createDebtReceipt({
  khachHangId,
  hoaDonId = null,
  soTienThu,
  phuongThuc = 'TIEN_MAT',
  ghiChu = '',
} = {}) {
  const state = getState();
  const session = state.session;
  if (!session || !canPerform(session.vaiTro, 'COLLECT_DEBT')) {
    return {
      ok: false,
      error: 'Bạn không có quyền lập phiếu thu nợ.',
      code: 'FORBIDDEN',
    };
  }

  const customer = state.customers.find((c) => c.id === khachHangId);
  if (!customer) {
    return { ok: false, error: 'Không tìm thấy hồ sơ khách hàng.', code: 'NOT_FOUND' };
  }

  if (customer.tongNoHienTai <= 0) {
    return {
      ok: false,
      error: 'Khách hàng hiện không có công nợ cần thu.',
      code: 'VALIDATION_ERROR',
    };
  }

  if (!isPositiveNumber(soTienThu)) {
    return {
      ok: false,
      error: 'Số tiền thu nợ phải lớn hơn 0 VNĐ.',
      code: 'VALIDATION_ERROR',
    };
  }

  const amount = Math.round(Number(soTienThu));
  if (phuongThuc !== 'TIEN_MAT' && phuongThuc !== 'CHUYEN_KHOAN') {
    return {
      ok: false,
      error: 'Phương thức thu nợ không hợp lệ (chỉ hỗ trợ Tiền mặt hoặc Chuyển khoản).',
      code: 'VALIDATION_ERROR',
    };
  }

  const phanBo = [];
  let targetMaHoaDon = 'Thu chung theo hóa đơn cũ nhất';

  if (hoaDonId) {
    const invoice = state.invoices.find(
      (inv) =>
        inv.id === hoaDonId &&
        inv.khachHangId === khachHangId &&
        inv.trangThai === 'HOAN_THANH'
    );
    if (!invoice) {
      return { ok: false, error: 'Không tìm thấy hóa đơn công nợ hợp lệ.', code: 'NOT_FOUND' };
    }
    if (invoice.conNo <= 0) {
      return { ok: false, error: 'Hóa đơn này đã được tất toán.', code: 'CONFLICT' };
    }
    if (amount > invoice.conNo) {
      return {
        ok: false,
        error: `Số tiền thu (${formatVnd(amount)}) vượt quá số còn nợ của hóa đơn ${invoice.maHoaDon} (${formatVnd(invoice.conNo)}).`,
        code: 'VALIDATION_ERROR',
      };
    }

    invoice.daThanhToan += amount;
    invoice.conNo -= amount;
    invoice.trangThaiCongNo = invoice.conNo === 0 ? 'DA_TAT_TOAN' : 'THANH_TOAN_MOT_PHAN';
    targetMaHoaDon = invoice.maHoaDon;
    phanBo.push({
      hoaDonId: invoice.id,
      maHoaDon: invoice.maHoaDon,
      soTien: amount,
    });
  } else {
    if (amount > customer.tongNoHienTai) {
      return {
        ok: false,
        error: `Số tiền thu (${formatVnd(amount)}) vượt quá tổng công nợ hiện tại (${formatVnd(customer.tongNoHienTai)}).`,
        code: 'VALIDATION_ERROR',
      };
    }

    const unpaidInvoices = state.invoices
      .filter(
        (inv) =>
          inv.khachHangId === khachHangId &&
          inv.trangThai === 'HOAN_THANH' &&
          inv.conNo > 0
      )
      .sort((a, b) => new Date(a.ngayTao) - new Date(b.ngayTao));

    let remaining = amount;
    for (const inv of unpaidInvoices) {
      if (remaining <= 0) break;
      const applied = Math.min(remaining, inv.conNo);
      inv.daThanhToan += applied;
      inv.conNo -= applied;
      inv.trangThaiCongNo = inv.conNo === 0 ? 'DA_TAT_TOAN' : 'THANH_TOAN_MOT_PHAN';
      phanBo.push({
        hoaDonId: inv.id,
        maHoaDon: inv.maHoaDon,
        soTien: applied,
      });
      remaining -= applied;
    }

    if (phanBo.length === 1) {
      targetMaHoaDon = phanBo[0].maHoaDon;
    }
  }

  customer.tongNoHienTai = Math.max(0, customer.tongNoHienTai - amount);

  const maPhieuThu = generateDocumentCode(
    'PTN',
    state.debtReceipts.map((r) => r.maPhieuThu)
  );
  const now = new Date().toISOString();

  const receipt = {
    id: generateId('ptn'),
    maPhieuThu,
    ngayThu: now,
    khachHangId: customer.id,
    tenKhachHang: customer.hoTen,
    hoaDonId: hoaDonId || (phanBo.length === 1 ? phanBo[0].hoaDonId : null),
    maHoaDon: targetMaHoaDon,
    soTienThu: amount,
    phuongThuc,
    nguoiThuId: session.nguoiDungId,
    tenNguoiThu: session.hoTen,
    ghiChu: String(ghiChu || '').trim(),
    phanBo,
  };

  state.debtReceipts.unshift(receipt);
  appendAuditLog(state, {
    hanhDong: 'THU_NO',
    doiTuong: maPhieuThu,
    moTa: `Thu nợ ${formatVnd(amount)} từ ${customer.hoTen} (${phuongThuc === 'TIEN_MAT' ? 'Tiền mặt' : 'Chuyển khoản'}) — Nợ còn lại: ${formatVnd(customer.tongNoHienTai)}`,
  });

  saveState(state);
  return { ok: true, data: receipt };
}
