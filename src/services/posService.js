/**
 * Dịch vụ Bán hàng tại quầy (POS), Hóa đơn & Yêu cầu ngoại lệ.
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
import { isNonEmptyString, validateStockQuantity } from '../utils/validators.js';

export function searchProducts(keyword = '') {
  const state = getState();
  const q = removeVietnameseTones(keyword);
  const active = state.products.filter((p) => p.trangThai !== 'INACTIVE');
  if (!q) return active;

  return active.filter((p) => {
    const code = removeVietnameseTones(p.maHang);
    const barcode = removeVietnameseTones(p.maVach);
    const name = removeVietnameseTones(p.tenHang);
    return code.includes(q) || barcode.includes(q) || name.includes(q);
  });
}

export function calculateOrderTotals({ items = [], tyLeChietKhau = 0, tienChietKhauTuyChinh = null }) {
  const state = getState();
  const maxPct = state.config.maxCashierDiscountPercent ?? 5;
  const tamTinh = items.reduce((sum, item) => sum + Number(item.donGia) * Number(item.soLuong), 0);

  let tienChietKhau = 0;
  let effectivePct = 0;

  if (tienChietKhauTuyChinh !== null && tienChietKhauTuyChinh !== undefined && tienChietKhauTuyChinh !== '') {
    tienChietKhau = Math.max(0, Math.min(tamTinh, Math.round(Number(tienChietKhauTuyChinh) || 0)));
    effectivePct = tamTinh > 0 ? Number(((tienChietKhau / tamTinh) * 100).toFixed(2)) : 0;
  } else {
    effectivePct = Math.max(0, Math.min(100, Number(tyLeChietKhau) || 0));
    tienChietKhau = Math.round((tamTinh * effectivePct) / 100);
  }

  const tongThanhToan = Math.max(0, tamTinh - tienChietKhau);
  const vuotNguongChietKhau = effectivePct > maxPct;

  return {
    tamTinh,
    tyLeChietKhau: effectivePct,
    tienChietKhau,
    tongThanhToan,
    vuotNguongChietKhau,
    maxCashierDiscountPercent: maxPct,
  };
}

function buildValidatedOrderData(state, payload) {
  const {
    items = [],
    khachHangId = null,
    tyLeChietKhau = 0,
    tienChietKhauTuyChinh = null,
    phuongThucThanhToan = 'TIEN_MAT',
    tienKhachDua = 0,
    daXacNhanChuyenKhoan = false,
    ghiChu = '',
  } = payload || {};

  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, error: 'Giỏ hàng đang trống. Vui lòng thêm ít nhất 1 mặt hàng.', code: 'VALIDATION_ERROR' };
  }

  const chiTiet = [];
  for (const row of items) {
    const product = state.products.find((p) => p.id === row.hangHoaId);
    if (!product) {
      return { ok: false, error: 'Có mặt hàng không tồn tại trong hệ thống.', code: 'NOT_FOUND' };
    }
    const check = validateStockQuantity(Number(row.soLuong), product.tonHienTai, product.tenHang);
    if (!check.ok) {
      return check;
    }
    const qty = Number(row.soLuong);
    chiTiet.push({
      hangHoaId: product.id,
      maHang: product.maHang,
      tenHang: product.tenHang,
      donViTinh: product.donViTinh,
      soLuong: qty,
      donGia: product.giaBan,
      thanhTien: qty * product.giaBan,
    });
  }

  const totals = calculateOrderTotals({ items: chiTiet, tyLeChietKhau, tienChietKhauTuyChinh });

  let customer = null;
  if (khachHangId) {
    customer = state.customers.find((c) => c.id === khachHangId);
    if (!customer) {
      return { ok: false, error: 'Không tìm thấy hồ sơ khách hàng được chọn.', code: 'NOT_FOUND' };
    }
  }

  if (phuongThucThanhToan === 'GHI_NO' && !customer) {
    return {
      ok: false,
      error: 'Hình thức Ghi nợ yêu cầu chọn Khách quen có hồ sơ. Không áp dụng cho Khách lẻ.',
      code: 'VALIDATION_ERROR',
    };
  }

  let cashReceived = Number(tienKhachDua) || 0;
  let change = 0;
  if (phuongThucThanhToan === 'TIEN_MAT') {
    if (cashReceived < totals.tongThanhToan) {
      return {
        ok: false,
        error: `Tiền khách đưa chưa đủ. Còn thiếu ${formatVnd(totals.tongThanhToan - cashReceived)}.`,
        code: 'VALIDATION_ERROR',
      };
    }
    change = cashReceived - totals.tongThanhToan;
  } else if (phuongThucThanhToan === 'CHUYEN_KHOAN') {
    if (!daXacNhanChuyenKhoan) {
      return {
        ok: false,
        error: 'Vui lòng xác nhận đã nhận chuyển khoản tại quầy trước khi chốt đơn.',
        code: 'VALIDATION_ERROR',
      };
    }
    cashReceived = totals.tongThanhToan;
    change = 0;
  } else if (phuongThucThanhToan === 'GHI_NO') {
    cashReceived = 0;
    change = 0;
  } else {
    return { ok: false, error: 'Phương thức thanh toán không hợp lệ.', code: 'VALIDATION_ERROR' };
  }

  return {
    ok: true,
    data: {
      customer,
      khachHangId: customer ? customer.id : null,
      tenKhachHang: customer ? customer.hoTen : 'Khách lẻ',
      soDienThoaiKhach: customer ? customer.soDienThoai : '',
      chiTiet,
      ...totals,
      phuongThucThanhToan,
      tienKhachDua: cashReceived,
      tienThua: change,
      daXacNhanChuyenKhoan: Boolean(daXacNhanChuyenKhoan),
      ghiChu: String(ghiChu || '').trim(),
    },
  };
}

export function createInvoice(payload) {
  const state = getState();
  const session = state.session;
  if (!session || !canPerform(session.vaiTro, 'POS_SELL')) {
    return { ok: false, error: 'Bạn không có quyền bán hàng tại quầy.', code: 'FORBIDDEN' };
  }

  const built = buildValidatedOrderData(state, payload);
  if (!built.ok) return built;
  const order = built.data;

  // Kiểm tra ngoại lệ với Thu ngân
  if (session.vaiTro !== 'QuanLy') {
    if (order.vuotNguongChietKhau) {
      return {
        ok: false,
        error: `Chiết khấu ${order.tyLeChietKhau}% vượt ngưỡng tối đa ${order.maxCashierDiscountPercent}% của Thu ngân. Vui lòng gửi Quản lý duyệt.`,
        code: 'FORBIDDEN',
      };
    }
    if (order.phuongThucThanhToan === 'GHI_NO' && order.customer) {
      const projectedDebt = order.customer.tongNoHienTai + order.tongThanhToan;
      if (projectedDebt > order.customer.hanMucNo) {
        return {
          ok: false,
          error: `Công nợ dự kiến (${formatVnd(projectedDebt)}) vượt hạn mức (${formatVnd(order.customer.hanMucNo)}). Vui lòng gửi Quản lý duyệt.`,
          code: 'FORBIDDEN',
        };
      }
    }
  }

  const maHoaDon = generateDocumentCode(
    'HD',
    state.invoices.map((i) => i.maHoaDon)
  );
  const now = new Date().toISOString();

  // Trừ tồn kho + ghi Thẻ kho
  for (const item of order.chiTiet) {
    const product = state.products.find((p) => p.id === item.hangHoaId);
    product.tonHienTai -= item.soLuong;
    product.updatedAt = now;
    state.stockCards.unshift({
      id: generateId('tkho'),
      thoiGian: now,
      maChungTu: maHoaDon,
      hangHoaId: product.id,
      maHang: product.maHang,
      tenHang: product.tenHang,
      loaiBienDong: 'XUAT_BAN',
      soLuongThayDoi: -item.soLuong,
      tonSauGiaoDich: product.tonHienTai,
      nguoiThucHienId: session.nguoiDungId,
      tenNguoiThucHien: session.hoTen,
      ghiChu: `Xuất bán theo hóa đơn ${maHoaDon}`,
    });
  }

  // Cộng công nợ nếu Ghi nợ
  const isDebt = order.phuongThucThanhToan === 'GHI_NO';
  if (isDebt && order.customer) {
    order.customer.tongNoHienTai += order.tongThanhToan;
  }

  const invoice = {
    id: generateId('hd'),
    maHoaDon,
    ngayTao: now,
    khachHangId: order.khachHangId,
    tenKhachHang: order.tenKhachHang,
    soDienThoaiKhach: order.soDienThoaiKhach,
    nguoiBanId: session.nguoiDungId,
    tenNguoiBan: session.hoTen,
    chiTiet: order.chiTiet,
    tamTinh: order.tamTinh,
    tyLeChietKhau: order.tyLeChietKhau,
    tienChietKhau: order.tienChietKhau,
    tongThanhToan: order.tongThanhToan,
    phuongThucThanhToan: order.phuongThucThanhToan,
    tienKhachDua: order.tienKhachDua,
    tienThua: order.tienThua,
    daXacNhanChuyenKhoan: order.daXacNhanChuyenKhoan,
    daThanhToan: isDebt ? 0 : order.tongThanhToan,
    conNo: isDebt ? order.tongThanhToan : 0,
    trangThai: 'HOAN_THANH',
    trangThaiCongNo: isDebt ? 'CHUA_THANH_TOAN' : 'KHONG_NO',
    soLanIn: 0,
    ghiChu: order.ghiChu,
  };

  state.invoices.unshift(invoice);
  appendAuditLog(state, {
    hanhDong: 'CHOT_DON',
    doiTuong: maHoaDon,
    moTa: `Chốt hóa đơn ${maHoaDon} (${formatVnd(invoice.tongThanhToan)} — ${order.phuongThucThanhToan === 'TIEN_MAT' ? 'Tiền mặt' : order.phuongThucThanhToan === 'CHUYEN_KHOAN' ? 'Chuyển khoản' : 'Ghi nợ'})`,
  });

  saveState(state);
  return { ok: true, data: invoice };
}

export function submitExceptionOrder(payload) {
  const state = getState();
  const session = state.session;
  if (!session || !canPerform(session.vaiTro, 'POS_SELL')) {
    return { ok: false, error: 'Bạn không có quyền gửi yêu cầu ngoại lệ.', code: 'FORBIDDEN' };
  }

  const built = buildValidatedOrderData(state, payload);
  if (!built.ok) return built;
  const order = built.data;

  const lyDoGui = String(payload.lyDoGui || '').trim();
  if (!isNonEmptyString(lyDoGui)) {
    return { ok: false, error: 'Vui lòng nhập lý do gửi Quản lý phê duyệt.', code: 'VALIDATION_ERROR' };
  }

  let loaiYeuCau = payload.loaiYeuCau;
  if (!loaiYeuCau) {
    if (order.phuongThucThanhToan === 'GHI_NO' && order.customer && order.customer.tongNoHienTai + order.tongThanhToan > order.customer.hanMucNo) {
      loaiYeuCau = 'NO_VUOT_HAN_MUC';
    } else {
      loaiYeuCau = 'CHIET_KHAU_VUOT_MUC';
    }
  }

  const maYeuCau = generateDocumentCode(
    'YC',
    state.approvalRequests.map((r) => r.maYeuCau)
  );
  const now = new Date().toISOString();

  const tomTat =
    loaiYeuCau === 'NO_VUOT_HAN_MUC'
      ? `Ghi nợ ${formatVnd(order.tongThanhToan)} vượt hạn mức — ${order.tenKhachHang}`
      : `Chiết khấu ${order.tyLeChietKhau}% (${formatVnd(order.tienChietKhau)}) trên đơn ${formatVnd(order.tamTinh)} — ${order.tenKhachHang}`;

  const request = {
    id: generateId('yc'),
    maYeuCau,
    loaiYeuCau,
    trangThai: 'CHO_DUYET',
    ngayTao: now,
    nguoiGuiId: session.nguoiDungId,
    tenNguoiGui: session.hoTen,
    vaiTroNguoiGui: session.vaiTro,
    lyDoGui,
    hoaDonId: null,
    duLieuDonHang: {
      khachHangId: order.khachHangId,
      tenKhachHang: order.tenKhachHang,
      soDienThoaiKhach: order.soDienThoaiKhach,
      chiTiet: order.chiTiet,
      tamTinh: order.tamTinh,
      tyLeChietKhau: order.tyLeChietKhau,
      tienChietKhau: order.tienChietKhau,
      tongThanhToan: order.tongThanhToan,
      phuongThucThanhToan: order.phuongThucThanhToan,
      tienKhachDua: order.tienKhachDua,
      tienThua: order.tienThua,
      daXacNhanChuyenKhoan: order.daXacNhanChuyenKhoan,
      ghiChu: order.ghiChu,
    },
    tomTat,
    nguoiDuyetId: null,
    tenNguoiDuyet: null,
    ngayXuLy: null,
    ghiChuDuyet: '',
  };

  state.approvalRequests.unshift(request);
  appendAuditLog(state, {
    hanhDong: 'GUI_NGOAI_LE',
    doiTuong: maYeuCau,
    moTa: `Gửi yêu cầu ngoại lệ ${maYeuCau}: ${tomTat}`,
  });

  saveState(state);
  return { ok: true, data: request };
}

export function markInvoicePrinted(hoaDonId) {
  const state = getState();
  const invoice = state.invoices.find((i) => i.id === hoaDonId);
  if (!invoice) {
    return { ok: false, error: 'Không tìm thấy hóa đơn cần in.', code: 'NOT_FOUND' };
  }
  invoice.soLanIn = (invoice.soLanIn || 0) + 1;
  appendAuditLog(state, {
    hanhDong: 'IN_HOA_DON',
    doiTuong: invoice.maHoaDon,
    moTa:
      invoice.soLanIn === 1
        ? `In bản gốc hóa đơn ${invoice.maHoaDon}`
        : `In lại hóa đơn ${invoice.maHoaDon} (Bản in lại lần ${invoice.soLanIn})`,
  });
  saveState(state);
  return { ok: true, data: invoice };
}

export function requestCancelInvoice(hoaDonId, lyDo) {
  const state = getState();
  const session = state.session;
  if (!session || !canPerform(session.vaiTro, 'POS_SELL')) {
    return { ok: false, error: 'Bạn không có quyền gửi yêu cầu hủy hóa đơn.', code: 'FORBIDDEN' };
  }

  if (!isNonEmptyString(lyDo)) {
    return { ok: false, error: 'Vui lòng nhập lý do hủy/trả hàng.', code: 'VALIDATION_ERROR' };
  }

  const invoice = state.invoices.find((i) => i.id === hoaDonId);
  if (!invoice) {
    return { ok: false, error: 'Không tìm thấy hóa đơn.', code: 'NOT_FOUND' };
  }
  if (invoice.trangThai !== 'HOAN_THANH') {
    return { ok: false, error: 'Chỉ có thể gửi yêu cầu hủy cho hóa đơn đang ở trạng thái Hoàn thành.', code: 'CONFLICT' };
  }

  const existingPending = state.approvalRequests.find(
    (r) => r.loaiYeuCau === 'HUY_HOA_DON' && r.hoaDonId === hoaDonId && r.trangThai === 'CHO_DUYET'
  );
  if (existingPending) {
    return { ok: false, error: 'Hóa đơn này đã có yêu cầu hủy đang chờ Quản lý duyệt.', code: 'CONFLICT' };
  }

  const maYeuCau = generateDocumentCode(
    'YC',
    state.approvalRequests.map((r) => r.maYeuCau)
  );
  const request = {
    id: generateId('yc'),
    maYeuCau,
    loaiYeuCau: 'HUY_HOA_DON',
    trangThai: 'CHO_DUYET',
    ngayTao: new Date().toISOString(),
    nguoiGuiId: session.nguoiDungId,
    tenNguoiGui: session.hoTen,
    vaiTroNguoiGui: session.vaiTro,
    lyDoGui: lyDo.trim(),
    hoaDonId: invoice.id,
    duLieuDonHang: null,
    tomTat: `Yêu cầu hủy hóa đơn ${invoice.maHoaDon} (${formatVnd(invoice.tongThanhToan)}) — ${invoice.tenKhachHang}`,
    nguoiDuyetId: null,
    tenNguoiDuyet: null,
    ngayXuLy: null,
    ghiChuDuyet: '',
  };

  state.approvalRequests.unshift(request);
  appendAuditLog(state, {
    hanhDong: 'GUI_NGOAI_LE',
    doiTuong: maYeuCau,
    moTa: `Gửi yêu cầu hủy hóa đơn ${invoice.maHoaDon}: ${lyDo.trim()}`,
  });

  saveState(state);
  return { ok: true, data: request };
}

export function getRecentInvoices({ trangThai = '', keyword = '' } = {}) {
  const state = getState();
  const q = removeVietnameseTones(keyword);
  return state.invoices.filter((inv) => {
    if (trangThai && inv.trangThai !== trangThai) return false;
    if (!q) return true;
    return (
      removeVietnameseTones(inv.maHoaDon).includes(q) ||
      removeVietnameseTones(inv.tenKhachHang).includes(q) ||
      removeVietnameseTones(inv.soDienThoaiKhach).includes(q)
    );
  });
}

export function getInvoiceById(hoaDonId) {
  return getState().invoices.find((i) => i.id === hoaDonId) || null;
}
