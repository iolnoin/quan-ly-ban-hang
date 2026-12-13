/**
 * Dịch vụ Xác thực (Auth) và Phân quyền theo vai trò (RBAC).
 */

import { appendAuditLog, getState, saveState } from './storage.js';
import { isNonEmptyString } from '../utils/validators.js';

export const ROLES = {
  QuanLy: 'Quản lý',
  NhanVienBanHang: 'Nhân viên bán hàng',
  NhanVienKho: 'Nhân viên kho',
};

const ROUTE_PERMISSIONS = {
  '#/login': ['QuanLy', 'NhanVienBanHang', 'NhanVienKho'],
  '#/pos': ['QuanLy', 'NhanVienBanHang'],
  '#/inventory': ['QuanLy', 'NhanVienKho', 'NhanVienBanHang'],
  '#/customers': ['QuanLy', 'NhanVienBanHang'],
  '#/admin': ['QuanLy'],
  '#/reports': ['QuanLy'],
};

const ACTION_PERMISSIONS = {
  POS_SELL: ['QuanLy', 'NhanVienBanHang'],
  EDIT_PRICE: ['QuanLy'],
  CREATE_PRODUCT: ['QuanLy'],
  CREATE_IMPORT: ['QuanLy', 'NhanVienKho'],
  ADJUST_STOCK: ['QuanLy', 'NhanVienKho'],
  VIEW_STOCK_CARD: ['QuanLy', 'NhanVienKho'],
  MANAGE_CUSTOMERS: ['QuanLy', 'NhanVienBanHang'],
  EDIT_CREDIT_LIMIT: ['QuanLy'],
  COLLECT_DEBT: ['QuanLy', 'NhanVienBanHang'],
  MANAGE_ACCOUNTS: ['QuanLy'],
  APPROVE_EXCEPTION: ['QuanLy'],
  VIEW_AUDIT_LOGS: ['QuanLy'],
  VIEW_REPORTS: ['QuanLy'],
};

export function getRoleLabel(vaiTro) {
  return ROLES[vaiTro] || vaiTro;
}

export function getCurrentUser() {
  return getState().session || null;
}

export function getDefaultRoute(vaiTro) {
  if (vaiTro === 'QuanLy') return '#/reports';
  if (vaiTro === 'NhanVienKho') return '#/inventory';
  return '#/pos';
}

export function canAccessRoute(vaiTro, route) {
  if (!vaiTro) return route === '#/login';
  const allowed = ROUTE_PERMISSIONS[route];
  if (!allowed) return false;
  return allowed.includes(vaiTro);
}

export function canPerform(vaiTro, action) {
  if (!vaiTro) return false;
  const allowed = ACTION_PERMISSIONS[action];
  if (!allowed) return false;
  return allowed.includes(vaiTro);
}

export function login(tenDangNhap, matKhau) {
  if (!isNonEmptyString(tenDangNhap) || !isNonEmptyString(matKhau)) {
    return {
      ok: false,
      error: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.',
      code: 'VALIDATION_ERROR',
    };
  }

  const state = getState();
  const normalizedUser = tenDangNhap.trim().toLowerCase();
  const account = state.accounts.find(
    (acc) => acc.tenDangNhap.toLowerCase() === normalizedUser
  );

  if (!account || account.matKhau !== matKhau) {
    return {
      ok: false,
      error: 'Tên đăng nhập hoặc mật khẩu không chính xác.',
      code: 'VALIDATION_ERROR',
    };
  }

  if (account.trangThai === 'LOCKED') {
    return {
      ok: false,
      error: 'Tài khoản này đã bị khóa. Vui lòng liên hệ Quản lý.',
      code: 'FORBIDDEN',
    };
  }

  const user = state.users.find((u) => u.id === account.nguoiDungId);
  const session = {
    taiKhoanId: account.id,
    nguoiDungId: account.nguoiDungId,
    tenDangNhap: account.tenDangNhap,
    hoTen: user ? user.hoTen : account.tenDangNhap,
    vaiTro: account.vaiTro,
  };

  state.session = session;
  appendAuditLog(state, {
    hanhDong: 'DANG_NHAP',
    doiTuong: account.tenDangNhap,
    moTa: `${session.hoTen} (${getRoleLabel(session.vaiTro)}) đăng nhập hệ thống`,
    actor: session,
  });
  saveState(state);

  return { ok: true, data: session };
}

export function logout() {
  const state = getState();
  if (state.session) {
    appendAuditLog(state, {
      hanhDong: 'DANG_XUAT',
      doiTuong: state.session.tenDangNhap,
      moTa: `${state.session.hoTen} đăng xuất khỏi hệ thống`,
    });
  }
  state.session = null;
  saveState(state);
  return { ok: true, data: null };
}

export function switchDemoRole(vaiTro) {
  if (!ROLES[vaiTro]) {
    return { ok: false, error: 'Vai trò không hợp lệ.', code: 'VALIDATION_ERROR' };
  }
  const state = getState();
  const account = state.accounts.find(
    (acc) => acc.vaiTro === vaiTro && acc.trangThai === 'ACTIVE'
  );
  if (!account) {
    return {
      ok: false,
      error: `Không tìm thấy tài khoản đang hoạt động cho vai trò ${getRoleLabel(vaiTro)}.`,
      code: 'NOT_FOUND',
    };
  }

  const user = state.users.find((u) => u.id === account.nguoiDungId);
  const session = {
    taiKhoanId: account.id,
    nguoiDungId: account.nguoiDungId,
    tenDangNhap: account.tenDangNhap,
    hoTen: user ? user.hoTen : account.tenDangNhap,
    vaiTro: account.vaiTro,
  };

  state.session = session;
  appendAuditLog(state, {
    hanhDong: 'CHUYEN_VAI_TRO_DEMO',
    doiTuong: account.tenDangNhap,
    moTa: `Chuyển nhanh sang vai trò ${getRoleLabel(vaiTro)} (${session.hoTen})`,
    actor: session,
  });
  saveState(state);

  return { ok: true, data: session };
}
