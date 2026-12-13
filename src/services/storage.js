/**
 * Tầng lưu trữ nguyên tử Local-First trên localStorage ('pos_store_v1').
 * Hỗ trợ fallback in-memory khi chạy unit test trên Node.js.
 */

import { createInitialData } from '../data/mockData.js';

export const STORAGE_KEY = 'pos_store_v1';

let memoryStore = null;

function hasLocalStorage() {
  try {
    return typeof globalThis !== 'undefined' && typeof globalThis.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function emitStoreChanged(detail = {}) {
  if (typeof globalThis !== 'undefined' && typeof globalThis.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    globalThis.dispatchEvent(new CustomEvent('store:changed', { detail }));
  }
}

function migrateStateIfNeeded(parsed) {
  if ((parsed.version || 1) >= 2) return parsed;
  if (parsed.config && typeof parsed.config === 'object') {
    parsed.config.storeName = 'Quản Lý Bán Hàng';
    parsed.config.storeAddress = '';
    if (parsed.config.bankInfo) {
      parsed.config.bankInfo.accountHolder = 'QUAN LY BAN HANG';
    }
  }
  if (Array.isArray(parsed.users)) {
    parsed.users.forEach((u) => {
      if (u.hoTen === 'Nguyễn Minh Phát') u.hoTen = 'Quản trị viên';
      if (typeof u.email === 'string') u.email = u.email.replace('@minhphat.vn', '@qlbh.vn');
    });
  }
  if (Array.isArray(parsed.invoices)) {
    parsed.invoices.forEach((inv) => {
      if (inv.tenNguoiBan === 'Nguyễn Minh Phát') inv.tenNguoiBan = 'Quản trị viên';
    });
  }
  if (Array.isArray(parsed.debtPayments)) {
    parsed.debtPayments.forEach((dp) => {
      if (dp.tenNguoiThu === 'Nguyễn Minh Phát') dp.tenNguoiThu = 'Quản trị viên';
    });
  }
  if (parsed.session && parsed.session.hoTen === 'Nguyễn Minh Phát') {
    parsed.session.hoTen = 'Quản trị viên';
  }
  parsed.version = 2;
  saveState(parsed, false);
  return parsed;
}

export function getState() {
  if (hasLocalStorage()) {
    try {
      const raw = globalThis.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && Array.isArray(parsed.products)) {
          return migrateStateIfNeeded(parsed);
        }
      }
    } catch {
      // Fallback sang dữ liệu khởi tạo nếu JSON hỏng
    }
    const initial = createInitialData();
    saveState(initial, false);
    return initial;
  }

  if (!memoryStore) {
    memoryStore = createInitialData();
  }
  return deepClone(memoryStore);
}

export function saveState(nextState, notify = true) {
  const cloned = deepClone(nextState);
  if (hasLocalStorage()) {
    try {
      globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(cloned));
    } catch {
      memoryStore = cloned;
    }
  } else {
    memoryStore = cloned;
  }
  if (notify) {
    emitStoreChanged();
  }
  return cloned;
}

export function updateState(updater) {
  const current = getState();
  const next = updater(current) || current;
  return saveState(next, true);
}

export function resetState(keepSession = true) {
  const currentSession = keepSession ? getState().session : null;
  const fresh = createInitialData();
  if (keepSession && currentSession) {
    const matched = fresh.accounts.find((a) => a.tenDangNhap === currentSession.tenDangNhap);
    if (matched) {
      const user = fresh.users.find((u) => u.id === matched.nguoiDungId);
      fresh.session = {
        taiKhoanId: matched.id,
        nguoiDungId: matched.nguoiDungId,
        tenDangNhap: matched.tenDangNhap,
        hoTen: user ? user.hoTen : matched.tenDangNhap,
        vaiTro: matched.vaiTro,
      };
    }
  }
  return saveState(fresh, true);
}

export function generateId(prefix = 'id') {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

/**
 * Sinh mã chứng từ duy nhất theo ngày: VD HD20261129-001, PNK20261129-001, PTN20261129-001, YC20261129-001
 */
export function generateDocumentCode(prefix, existingCodes = []) {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const base = `${prefix}${y}${m}${d}-`;

  let maxSeq = 0;
  for (const code of existingCodes) {
    if (typeof code === 'string' && code.startsWith(base)) {
      const seq = Number.parseInt(code.slice(base.length), 10);
      if (Number.isFinite(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  }
  return `${base}${String(maxSeq + 1).padStart(3, '0')}`;
}

export function appendAuditLog(state, { hanhDong, doiTuong, moTa, actor = null }) {
  const user = actor || state.session;
  state.auditLogs.unshift({
    id: generateId('log'),
    thoiGian: new Date().toISOString(),
    nguoiThucHienId: user ? user.nguoiDungId : 'system',
    tenNguoiThucHien: user ? user.hoTen : 'Hệ thống',
    vaiTro: user ? user.vaiTro : 'QuanLy',
    hanhDong,
    doiTuong: doiTuong || '',
    moTa,
  });
}
