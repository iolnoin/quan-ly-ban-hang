/**
 * Dịch vụ Quản trị Tài khoản (NguoiDung + TaiKhoan), Phê duyệt Ngoại lệ,
 * Nhật ký thao tác (Màn hình 5) và Tổng hợp Báo cáo (Màn hình 6).
 */

import {
  appendAuditLog,
  generateDocumentCode,
  generateId,
  getState,
  saveState,
} from './storage.js';
import { canPerform, getRoleLabel, ROLES } from './authService.js';
import { formatVnd, removeVietnameseTones, toLocalDateKey } from '../utils/format.js';
import {
  isNonEmptyString,
  isValidPassword,
  isValidPhone,
  isValidUsername,
  normalizePhone,
} from '../utils/validators.js';

function joinAccountView(account, users) {
  const user = users.find((u) => u.id === account.nguoiDungId);
  return {
    id: account.id,
    taiKhoanId: account.id,
    nguoiDungId: account.nguoiDungId,
    maNguoiDung: user ? user.maNguoiDung : '',
    hoTen: user ? user.hoTen : account.tenDangNhap,
    soDienThoai: user ? user.soDienThoai : '',
    email: user ? user.email : '',
    tenDangNhap: account.tenDangNhap,
    vaiTro: account.vaiTro,
    trangThai: account.trangThai,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
  };
}

function generateNextUserCode(users) {
  let maxNum = 0;
  for (const u of users) {
    const match = /^ND(\d+)$/i.exec(u.maNguoiDung || '');
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `ND${String(maxNum + 1).padStart(3, '0')}`;
}

export function getAccountList() {
  const state = getState();
  const session = state.session;
  if (!session || !canPerform(session.vaiTro, 'MANAGE_ACCOUNTS')) {
    return [];
  }
  return state.accounts.map((acc) => joinAccountView(acc, state.users));
}

export function createAccount({
  hoTen,
  soDienThoai,
  email = '',
  tenDangNhap,
  matKhau,
  vaiTro,
} = {}) {
  const state = getState();
  const session = state.session;
  if (!session || !canPerform(session.vaiTro, 'MANAGE_ACCOUNTS')) {
    return {
      ok: false,
      error: 'Chỉ Quản lý mới có quyền tạo tài khoản nhân viên.',
      code: 'FORBIDDEN',
    };
  }

  if (!isNonEmptyString(hoTen)) {
    return { ok: false, error: 'Vui lòng nhập họ tên nhân viên.', code: 'VALIDATION_ERROR' };
  }
  if (!isValidPhone(soDienThoai)) {
    return { ok: false, error: 'Số điện thoại nhân viên không hợp lệ.', code: 'VALIDATION_ERROR' };
  }
  if (!isValidUsername(tenDangNhap)) {
    return {
      ok: false,
      error: 'Tên đăng nhập phải từ 3–32 ký tự (chữ, số, dấu chấm, gạch dưới hoặc gạch ngang).',
      code: 'VALIDATION_ERROR',
    };
  }
  if (!isValidPassword(matKhau)) {
    return { ok: false, error: 'Mật khẩu phải có ít nhất 4 ký tự.', code: 'VALIDATION_ERROR' };
  }
  if (!ROLES[vaiTro]) {
    return { ok: false, error: 'Vai trò được chọn không hợp lệ.', code: 'VALIDATION_ERROR' };
  }

  const normalizedUsername = tenDangNhap.trim().toLowerCase();
  if (state.accounts.some((acc) => acc.tenDangNhap.toLowerCase() === normalizedUsername)) {
    return { ok: false, error: 'Tên đăng nhập đã tồn tại.', code: 'CONFLICT' };
  }

  const now = new Date().toISOString();
  const user = {
    id: generateId('nd'),
    maNguoiDung: generateNextUserCode(state.users),
    hoTen: hoTen.trim(),
    soDienThoai: normalizePhone(soDienThoai),
    email: String(email || '').trim(),
    createdAt: now,
  };

  const account = {
    id: generateId('tk'),
    nguoiDungId: user.id,
    tenDangNhap: tenDangNhap.trim(),
    matKhau: matKhau.trim(),
    vaiTro,
    trangThai: 'ACTIVE',
    createdAt: now,
    updatedAt: now,
  };

  state.users.push(user);
  state.accounts.push(account);

  appendAuditLog(state, {
    hanhDong: 'TAO_TAI_KHOAN',
    doiTuong: account.tenDangNhap,
    moTa: `Tạo tài khoản ${account.tenDangNhap} cho ${user.hoTen} (${getRoleLabel(vaiTro)})`,
  });

  saveState(state);
  return { ok: true, data: joinAccountView(account, state.users) };
}

export function updateAccount(taiKhoanId, { hoTen, soDienThoai, email, vaiTro } = {}) {
  const state = getState();
  const session = state.session;
  if (!session || !canPerform(session.vaiTro, 'MANAGE_ACCOUNTS')) {
    return {
      ok: false,
      error: 'Chỉ Quản lý mới có quyền cập nhật thông tin tài khoản.',
      code: 'FORBIDDEN',
    };
  }

  const account = state.accounts.find((acc) => acc.id === taiKhoanId);
  if (!account) {
    return { ok: false, error: 'Không tìm thấy tài khoản cần cập nhật.', code: 'NOT_FOUND' };
  }
  const user = state.users.find((u) => u.id === account.nguoiDungId);
  if (!user) {
    return { ok: false, error: 'Không tìm thấy hồ sơ người dùng gắn với tài khoản.', code: 'NOT_FOUND' };
  }

  const nextName = hoTen !== undefined ? hoTen : user.hoTen;
  const nextPhone = soDienThoai !== undefined ? soDienThoai : user.soDienThoai;
  const nextRole = vaiTro !== undefined ? vaiTro : account.vaiTro;

  if (!isNonEmptyString(nextName)) {
    return { ok: false, error: 'Vui lòng nhập họ tên nhân viên.', code: 'VALIDATION_ERROR' };
  }
  if (!isValidPhone(nextPhone)) {
    return { ok: false, error: 'Số điện thoại nhân viên không hợp lệ.', code: 'VALIDATION_ERROR' };
  }
  if (!ROLES[nextRole]) {
    return { ok: false, error: 'Vai trò không hợp lệ.', code: 'VALIDATION_ERROR' };
  }
  if (session.taiKhoanId === taiKhoanId && nextRole !== 'QuanLy') {
    return {
      ok: false,
      error: 'Không thể tự hạ quyền Quản lý của tài khoản đang đăng nhập.',
      code: 'CONFLICT',
    };
  }

  user.hoTen = nextName.trim();
  user.soDienThoai = normalizePhone(nextPhone);
  if (email !== undefined) {
    user.email = String(email || '').trim();
  }
  account.vaiTro = nextRole;
  account.updatedAt = new Date().toISOString();

  if (session.taiKhoanId === taiKhoanId) {
    state.session.hoTen = user.hoTen;
  }

  appendAuditLog(state, {
    hanhDong: 'SUA_TAI_KHOAN',
    doiTuong: account.tenDangNhap,
    moTa: `Cập nhật tài khoản ${account.tenDangNhap} — ${user.hoTen} (${getRoleLabel(account.vaiTro)})`,
  });

  saveState(state);
  return { ok: true, data: joinAccountView(account, state.users) };
}

export function toggleAccountLock(taiKhoanId) {
  const state = getState();
  const session = state.session;
  if (!session || !canPerform(session.vaiTro, 'MANAGE_ACCOUNTS')) {
    return {
      ok: false,
      error: 'Chỉ Quản lý mới có quyền khóa hoặc mở khóa tài khoản.',
      code: 'FORBIDDEN',
    };
  }

  const account = state.accounts.find((acc) => acc.id === taiKhoanId);
  if (!account) {
    return { ok: false, error: 'Không tìm thấy tài khoản.', code: 'NOT_FOUND' };
  }

  if (session.taiKhoanId === taiKhoanId) {
    return {
      ok: false,
      error: 'Không thể tự khóa tài khoản đang đăng nhập hiện tại.',
      code: 'CONFLICT',
    };
  }

  account.trangThai = account.trangThai === 'LOCKED' ? 'ACTIVE' : 'LOCKED';
  account.updatedAt = new Date().toISOString();

  const isLocked = account.trangThai === 'LOCKED';
  appendAuditLog(state, {
    hanhDong: isLocked ? 'KHOA_TAI_KHOAN' : 'MO_KHOA_TAI_KHOAN',
    doiTuong: account.tenDangNhap,
    moTa: `${isLocked ? 'Khóa' : 'Mở khóa'} tài khoản ${account.tenDangNhap}`,
  });

  saveState(state);
  return { ok: true, data: joinAccountView(account, state.users) };
}

export function resetPassword(taiKhoanId, newPassword = '123456') {
  const state = getState();
  const session = state.session;
  if (!session || !canPerform(session.vaiTro, 'MANAGE_ACCOUNTS')) {
    return {
      ok: false,
      error: 'Chỉ Quản lý mới có quyền đặt lại mật khẩu.',
      code: 'FORBIDDEN',
    };
  }

  const account = state.accounts.find((acc) => acc.id === taiKhoanId);
  if (!account) {
    return { ok: false, error: 'Không tìm thấy tài khoản.', code: 'NOT_FOUND' };
  }

  if (!isValidPassword(newPassword)) {
    return { ok: false, error: 'Mật khẩu mới phải có ít nhất 4 ký tự.', code: 'VALIDATION_ERROR' };
  }

  account.matKhau = newPassword.trim();
  account.updatedAt = new Date().toISOString();

  appendAuditLog(state, {
    hanhDong: 'DAT_LAI_MAT_KHAU',
    doiTuong: account.tenDangNhap,
    moTa: `Đặt lại mật khẩu cho tài khoản ${account.tenDangNhap}`,
  });

  saveState(state);
  return {
    ok: true,
    data: {
      taiKhoanId: account.id,
      tenDangNhap: account.tenDangNhap,
    },
  };
}

export function getApprovalRequests({ trangThai = '', loaiYeuCau = '' } = {}) {
  const state = getState();
  return state.approvalRequests.filter((req) => {
    if (trangThai && req.trangThai !== trangThai) return false;
    if (loaiYeuCau && req.loaiYeuCau !== loaiYeuCau) return false;
    return true;
  });
}

export function getPendingApprovalCount() {
  const state = getState();
  return state.approvalRequests.filter((r) => r.trangThai === 'CHO_DUYET').length;
}

export function approveRequest(requestId, ghiChuDuyet = '') {
  const state = getState();
  const session = state.session;
  if (!session || !canPerform(session.vaiTro, 'APPROVE_EXCEPTION')) {
    return {
      ok: false,
      error: 'Chỉ Quản lý mới có quyền phê duyệt yêu cầu ngoại lệ.',
      code: 'FORBIDDEN',
    };
  }

  const request = state.approvalRequests.find((r) => r.id === requestId);
  if (!request) {
    return { ok: false, error: 'Không tìm thấy yêu cầu ngoại lệ.', code: 'NOT_FOUND' };
  }
  if (request.trangThai !== 'CHO_DUYET') {
    return { ok: false, error: 'Yêu cầu ngoại lệ này đã được xử lý trước đó.', code: 'CONFLICT' };
  }

  const now = new Date().toISOString();
  const note = String(ghiChuDuyet || '').trim();
  let affectedInvoice = null;

  if (
    request.loaiYeuCau === 'CHIET_KHAU_VUOT_MUC' ||
    request.loaiYeuCau === 'NO_VUOT_HAN_MUC'
  ) {
    const order = request.duLieuDonHang;
    if (!order || !Array.isArray(order.chiTiet) || order.chiTiet.length === 0) {
      return {
        ok: false,
        error: 'Dữ liệu đơn hàng đính kèm yêu cầu không hợp lệ.',
        code: 'VALIDATION_ERROR',
      };
    }

    // Kiểm tra tồn kho khả dụng trước khi trừ nguyên tử
    for (const item of order.chiTiet) {
      const product = state.products.find((p) => p.id === item.hangHoaId);
      if (!product) {
        return {
          ok: false,
          error: `Mặt hàng "${item.tenHang}" không còn tồn tại trong hệ thống.`,
          code: 'NOT_FOUND',
        };
      }
      if (product.tonHienTai < item.soLuong) {
        return {
          ok: false,
          error: `Không đủ tồn kho cho "${product.tenHang}" (cần ${item.soLuong}, còn ${product.tonHienTai}).`,
          code: 'CONFLICT',
        };
      }
    }

    const maHoaDon = generateDocumentCode(
      'HD',
      state.invoices.map((i) => i.maHoaDon)
    );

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
        ghiChu: `Xuất bán theo hóa đơn ${maHoaDon} (Duyệt yêu cầu ${request.maYeuCau})`,
      });
    }

    const isDebt = order.phuongThucThanhToan === 'GHI_NO';
    if (isDebt && order.khachHangId) {
      const customer = state.customers.find((c) => c.id === order.khachHangId);
      if (customer) {
        customer.tongNoHienTai += order.tongThanhToan;
      }
    }

    affectedInvoice = {
      id: generateId('hd'),
      maHoaDon,
      ngayTao: now,
      khachHangId: order.khachHangId || null,
      tenKhachHang: order.tenKhachHang || 'Khách lẻ',
      soDienThoaiKhach: order.soDienThoaiKhach || '',
      nguoiBanId: request.nguoiGuiId,
      tenNguoiBan: request.tenNguoiGui,
      chiTiet: order.chiTiet,
      tamTinh: order.tamTinh,
      tyLeChietKhau: order.tyLeChietKhau,
      tienChietKhau: order.tienChietKhau,
      tongThanhToan: order.tongThanhToan,
      phuongThucThanhToan: order.phuongThucThanhToan,
      tienKhachDua: order.tienKhachDua,
      tienThua: order.tienThua,
      daXacNhanChuyenKhoan: Boolean(order.daXacNhanChuyenKhoan),
      daThanhToan: isDebt ? 0 : order.tongThanhToan,
      conNo: isDebt ? order.tongThanhToan : 0,
      trangThai: 'HOAN_THANH',
      trangThaiCongNo: isDebt ? 'CHUA_THANH_TOAN' : 'KHONG_NO',
      soLanIn: 0,
      ghiChu: [order.ghiChu, `Đã duyệt ngoại lệ ${request.maYeuCau}`].filter(Boolean).join(' — '),
    };

    state.invoices.unshift(affectedInvoice);
    request.hoaDonId = affectedInvoice.id;
  } else if (request.loaiYeuCau === 'HUY_HOA_DON') {
    const invoice = state.invoices.find((i) => i.id === request.hoaDonId);
    if (!invoice) {
      return { ok: false, error: 'Không tìm thấy hóa đơn cần hủy.', code: 'NOT_FOUND' };
    }
    if (invoice.trangThai !== 'HOAN_THANH') {
      return {
        ok: false,
        error: 'Hóa đơn không ở trạng thái Hoàn thành để thực hiện hủy.',
        code: 'CONFLICT',
      };
    }

    invoice.trangThai = 'DA_HUY';
    for (const item of invoice.chiTiet) {
      const product = state.products.find((p) => p.id === item.hangHoaId);
      if (product) {
        product.tonHienTai += item.soLuong;
        product.updatedAt = now;
        state.stockCards.unshift({
          id: generateId('tkho'),
          thoiGian: now,
          maChungTu: invoice.maHoaDon,
          hangHoaId: product.id,
          maHang: product.maHang,
          tenHang: product.tenHang,
          loaiBienDong: 'HOAN_KHO',
          soLuongThayDoi: item.soLuong,
          tonSauGiaoDich: product.tonHienTai,
          nguoiThucHienId: session.nguoiDungId,
          tenNguoiThucHien: session.hoTen,
          ghiChu: `Hoàn kho do duyệt hủy hóa đơn ${invoice.maHoaDon} (${request.maYeuCau})`,
        });
      }
    }

    if (invoice.conNo > 0 && invoice.khachHangId) {
      const customer = state.customers.find((c) => c.id === invoice.khachHangId);
      if (customer) {
        customer.tongNoHienTai = Math.max(0, customer.tongNoHienTai - invoice.conNo);
      }
    }
    invoice.conNo = 0;
    invoice.trangThaiCongNo = 'KHONG_NO';
    affectedInvoice = invoice;
  } else {
    return { ok: false, error: 'Loại yêu cầu ngoại lệ không được hỗ trợ.', code: 'VALIDATION_ERROR' };
  }

  request.trangThai = 'DA_DUYET';
  request.nguoiDuyetId = session.nguoiDungId;
  request.tenNguoiDuyet = session.hoTen;
  request.ngayXuLy = now;
  request.ghiChuDuyet = note;

  appendAuditLog(state, {
    hanhDong: 'DUYET_NGOAI_LE',
    doiTuong: request.maYeuCau,
    moTa: `Duyệt yêu cầu ${request.maYeuCau} (${request.tomTat})${note ? ` — Ghi chú: ${note}` : ''}`,
  });

  saveState(state);
  return { ok: true, data: { request, invoice: affectedInvoice } };
}

export function rejectRequest(requestId, lyDoTuChoi) {
  const state = getState();
  const session = state.session;
  if (!session || !canPerform(session.vaiTro, 'APPROVE_EXCEPTION')) {
    return {
      ok: false,
      error: 'Chỉ Quản lý mới có quyền từ chối yêu cầu ngoại lệ.',
      code: 'FORBIDDEN',
    };
  }

  if (!isNonEmptyString(lyDoTuChoi)) {
    return {
      ok: false,
      error: 'Vui lòng nhập lý do từ chối yêu cầu.',
      code: 'VALIDATION_ERROR',
    };
  }

  const request = state.approvalRequests.find((r) => r.id === requestId);
  if (!request) {
    return { ok: false, error: 'Không tìm thấy yêu cầu ngoại lệ.', code: 'NOT_FOUND' };
  }
  if (request.trangThai !== 'CHO_DUYET') {
    return { ok: false, error: 'Yêu cầu ngoại lệ này đã được xử lý trước đó.', code: 'CONFLICT' };
  }

  request.trangThai = 'TU_CHOI';
  request.nguoiDuyetId = session.nguoiDungId;
  request.tenNguoiDuyet = session.hoTen;
  request.ngayXuLy = new Date().toISOString();
  request.ghiChuDuyet = lyDoTuChoi.trim();

  appendAuditLog(state, {
    hanhDong: 'TU_CHOI_NGOAI_LE',
    doiTuong: request.maYeuCau,
    moTa: `Từ chối yêu cầu ${request.maYeuCau} — Lý do: ${lyDoTuChoi.trim()}`,
  });

  saveState(state);
  return { ok: true, data: request };
}

export function getAuditLogs({ hanhDong = '', keyword = '' } = {}) {
  const state = getState();
  const q = removeVietnameseTones(keyword);

  return state.auditLogs.filter((log) => {
    if (hanhDong && log.hanhDong !== hanhDong) return false;
    if (!q) return true;
    return (
      removeVietnameseTones(log.tenNguoiThucHien).includes(q) ||
      removeVietnameseTones(log.doiTuong).includes(q) ||
      removeVietnameseTones(log.moTa).includes(q) ||
      removeVietnameseTones(log.hanhDong).includes(q)
    );
  });
}

function buildDateWindow(range) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let start = new Date(today);
  if (range === '7_DAYS') {
    start.setDate(today.getDate() - 6);
  } else if (range === 'THIS_MONTH') {
    start = new Date(today.getFullYear(), today.getMonth(), 1);
  }

  const keys = [];
  const cursor = new Date(start);
  while (cursor <= today) {
    const key = toLocalDateKey(cursor);
    const dd = String(cursor.getDate()).padStart(2, '0');
    const mm = String(cursor.getMonth() + 1).padStart(2, '0');
    keys.push({ dateKey: key, label: `${dd}/${mm}`, doanhThu: 0, soDon: 0 });
    cursor.setDate(cursor.getDate() + 1);
  }

  return {
    startKey: keys[0].dateKey,
    endKey: keys[keys.length - 1].dateKey,
    days: keys,
  };
}

export function getDashboardReport(range = '7_DAYS') {
  const state = getState();
  const normalizedRange =
    range === 'TODAY' || range === 'THIS_MONTH' || range === '7_DAYS' ? range : '7_DAYS';
  const { startKey, endKey, days } = buildDateWindow(normalizedRange);
  const dayMap = new Map(days.map((d) => [d.dateKey, d]));

  let doanhThuThuan = 0;
  let soDonThanhCong = 0;
  let soDonDaHuy = 0;
  const productAgg = new Map();

  for (const inv of state.invoices) {
    const invKey = toLocalDateKey(inv.ngayTao);
    if (!invKey || invKey < startKey || invKey > endKey) {
      continue;
    }

    if (inv.trangThai === 'DA_HUY') {
      soDonDaHuy += 1;
      continue;
    }
    if (inv.trangThai !== 'HOAN_THANH') {
      continue;
    }

    soDonThanhCong += 1;
    doanhThuThuan += inv.tongThanhToan;

    const bucket = dayMap.get(invKey);
    if (bucket) {
      bucket.doanhThu += inv.tongThanhToan;
      bucket.soDon += 1;
    }

    for (const item of inv.chiTiet || []) {
      const existing = productAgg.get(item.hangHoaId) || {
        hangHoaId: item.hangHoaId,
        maHang: item.maHang,
        tenHang: item.tenHang,
        donViTinh: item.donViTinh,
        soLuongBan: 0,
        doanhThu: 0,
      };
      existing.soLuongBan += item.soLuong;
      existing.doanhThu += item.thanhTien;
      productAgg.set(item.hangHoaId, existing);
    }
  }

  const activeProducts = state.products.filter((p) => p.trangThai !== 'INACTIVE');
  const lowStockProducts = activeProducts
    .filter((p) => p.tonHienTai <= p.tonToiThieu)
    .sort((a, b) => a.tonHienTai - a.tonToiThieu - (b.tonHienTai - b.tonToiThieu))
    .map((p) => ({
      ...p,
      mucDoTon: p.tonHienTai <= 0 ? 'HET_HANG' : 'SAP_HET',
    }));

  const topDebtors = state.customers
    .filter((c) => c.tongNoHienTai > 0)
    .sort((a, b) => b.tongNoHienTai - a.tongNoHienTai)
    .map((c) => ({
      ...c,
      tyLeSuDungHanMuc:
        c.hanMucNo > 0 ? Math.round((c.tongNoHienTai / c.hanMucNo) * 100) : 100,
    }));

  const tongCongNoPhaiThu = state.customers.reduce((sum, c) => sum + c.tongNoHienTai, 0);
  const soYeuCauChoDuyet = state.approvalRequests.filter((r) => r.trangThai === 'CHO_DUYET').length;

  const topProducts = Array.from(productAgg.values())
    .sort((a, b) => b.doanhThu - a.doanhThu || b.soLuongBan - a.soLuongBan)
    .slice(0, 8);

  return {
    range: normalizedRange,
    kpi: {
      doanhThuThuan,
      soDonThanhCong,
      soDonDaHuy,
      soYeuCauChoDuyet,
      soMatHangTonThap: lowStockProducts.length,
      tongSoMatHang: activeProducts.length,
      tongCongNoPhaiThu,
      soKhachConNo: topDebtors.length,
    },
    revenueByDay: days,
    topProducts,
    lowStockProducts,
    topDebtors,
  };
}
