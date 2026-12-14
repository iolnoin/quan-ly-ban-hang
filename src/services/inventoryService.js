/**
 * Dịch vụ Quản lý Hàng hóa, Nhập kho, Kiểm kê & Thẻ kho (Màn hình 3).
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
  isNonNegativeInteger,
  isNonNegativeNumber,
  isPositiveInteger,
} from '../utils/validators.js';

function computeStockLevel(product) {
  if (product.tonHienTai <= 0) return 'HET_HANG';
  if (product.tonHienTai <= product.tonToiThieu) return 'SAP_HET';
  return 'DU_HANG';
}

function generateNextProductCode(products) {
  let maxNum = 0;
  for (const p of products) {
    const match = /^SP(\d+)$/i.exec(p.maHang || '');
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `SP${String(maxNum + 1).padStart(3, '0')}`;
}

export function getProducts({ keyword = '', onlyLowStock = false, nhomHang = '' } = {}) {
  const state = getState();
  const q = removeVietnameseTones(keyword);

  return state.products
    .filter((p) => {
      if (p.trangThai === 'INACTIVE') return false;
      if (onlyLowStock && p.tonHienTai > p.tonToiThieu) return false;
      if (nhomHang && p.nhomHang !== nhomHang) return false;
      if (!q) return true;
      return (
        removeVietnameseTones(p.maHang).includes(q) ||
        removeVietnameseTones(p.maVach).includes(q) ||
        removeVietnameseTones(p.tenHang).includes(q) ||
        removeVietnameseTones(p.nhomHang).includes(q)
      );
    })
    .map((p) => ({
      ...p,
      mucDoTon: computeStockLevel(p),
    }));
}

export function getProductCategories() {
  const state = getState();
  const set = new Set(
    state.products
      .filter((p) => p.trangThai !== 'INACTIVE' && p.nhomHang)
      .map((p) => p.nhomHang)
  );
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
}

export function createProduct(payload) {
  const state = getState();
  const session = state.session;
  if (!session || !canPerform(session.vaiTro, 'CREATE_PRODUCT')) {
    return {
      ok: false,
      error: 'Chỉ Quản lý mới có quyền thêm mặt hàng mới.',
      code: 'FORBIDDEN',
    };
  }

  const {
    maHang,
    maVach = '',
    tenHang,
    nhomHang = 'Hàng tiêu dùng',
    donViTinh,
    giaNhap = 0,
    giaBan,
    tonHienTai = 0,
    tonToiThieu = 0,
  } = payload || {};

  if (!isNonEmptyString(tenHang)) {
    return { ok: false, error: 'Vui lòng nhập tên mặt hàng.', code: 'VALIDATION_ERROR' };
  }
  if (!isNonEmptyString(donViTinh)) {
    return { ok: false, error: 'Vui lòng nhập đơn vị tính.', code: 'VALIDATION_ERROR' };
  }
  if (!isNonNegativeNumber(giaBan)) {
    return { ok: false, error: 'Giá bán phải là số không âm.', code: 'VALIDATION_ERROR' };
  }
  if (!isNonNegativeNumber(giaNhap)) {
    return { ok: false, error: 'Giá nhập phải là số không âm.', code: 'VALIDATION_ERROR' };
  }
  if (!isNonNegativeInteger(tonHienTai)) {
    return { ok: false, error: 'Tồn hiện tại phải là số nguyên không âm.', code: 'VALIDATION_ERROR' };
  }
  if (!isNonNegativeInteger(tonToiThieu)) {
    return { ok: false, error: 'Mức tồn tối thiểu phải là số nguyên không âm.', code: 'VALIDATION_ERROR' };
  }

  const finalCode = isNonEmptyString(maHang)
    ? maHang.trim().toUpperCase()
    : generateNextProductCode(state.products);
  const finalBarcode = String(maVach || '').trim();

  if (state.products.some((p) => p.maHang.toLowerCase() === finalCode.toLowerCase())) {
    return { ok: false, error: `Mã hàng "${finalCode}" đã tồn tại.`, code: 'CONFLICT' };
  }
  if (finalBarcode && state.products.some((p) => p.maVach && p.maVach === finalBarcode)) {
    return { ok: false, error: `Mã vạch "${finalBarcode}" đã tồn tại.`, code: 'CONFLICT' };
  }

  const now = new Date().toISOString();
  const product = {
    id: generateId('sp'),
    maHang: finalCode,
    maVach: finalBarcode,
    tenHang: tenHang.trim(),
    nhomHang: isNonEmptyString(nhomHang) ? nhomHang.trim() : 'Hàng tiêu dùng',
    donViTinh: donViTinh.trim(),
    giaNhap: Math.round(Number(giaNhap)),
    giaBan: Math.round(Number(giaBan)),
    tonHienTai: Number(tonHienTai),
    tonToiThieu: Number(tonToiThieu),
    trangThai: 'ACTIVE',
    updatedAt: now,
  };

  state.products.unshift(product);
  appendAuditLog(state, {
    hanhDong: 'THEM_HANG_HOA',
    doiTuong: product.maHang,
    moTa: `Thêm mặt hàng ${product.maHang} — ${product.tenHang} (Giá bán: ${formatVnd(product.giaBan)})`,
  });

  saveState(state);
  return { ok: true, data: { ...product, mucDoTon: computeStockLevel(product) } };
}

export function updateProduct(id, payload) {
  const state = getState();
  const session = state.session;
  if (!session || !canPerform(session.vaiTro, 'EDIT_PRICE')) {
    return {
      ok: false,
      error: 'Chỉ Quản lý mới có quyền sửa thông tin và giá bán mặt hàng.',
      code: 'FORBIDDEN',
    };
  }

  const product = state.products.find((p) => p.id === id);
  if (!product) {
    return { ok: false, error: 'Không tìm thấy mặt hàng cần cập nhật.', code: 'NOT_FOUND' };
  }

  const {
    maHang = product.maHang,
    maVach = product.maVach,
    tenHang = product.tenHang,
    nhomHang = product.nhomHang,
    donViTinh = product.donViTinh,
    giaNhap = product.giaNhap,
    giaBan = product.giaBan,
    tonToiThieu = product.tonToiThieu,
  } = payload || {};

  if (!isNonEmptyString(tenHang)) {
    return { ok: false, error: 'Vui lòng nhập tên mặt hàng.', code: 'VALIDATION_ERROR' };
  }
  if (!isNonEmptyString(donViTinh)) {
    return { ok: false, error: 'Vui lòng nhập đơn vị tính.', code: 'VALIDATION_ERROR' };
  }
  if (!isNonNegativeNumber(giaBan)) {
    return { ok: false, error: 'Giá bán phải là số không âm.', code: 'VALIDATION_ERROR' };
  }
  if (!isNonNegativeNumber(giaNhap)) {
    return { ok: false, error: 'Giá nhập phải là số không âm.', code: 'VALIDATION_ERROR' };
  }
  if (!isNonNegativeInteger(tonToiThieu)) {
    return { ok: false, error: 'Mức tồn tối thiểu phải là số nguyên không âm.', code: 'VALIDATION_ERROR' };
  }

  const finalCode = isNonEmptyString(maHang) ? maHang.trim().toUpperCase() : product.maHang;
  const finalBarcode = String(maVach || '').trim();

  if (state.products.some((p) => p.id !== id && p.maHang.toLowerCase() === finalCode.toLowerCase())) {
    return { ok: false, error: `Mã hàng "${finalCode}" đã tồn tại.`, code: 'CONFLICT' };
  }
  if (finalBarcode && state.products.some((p) => p.id !== id && p.maVach && p.maVach === finalBarcode)) {
    return { ok: false, error: `Mã vạch "${finalBarcode}" đã tồn tại.`, code: 'CONFLICT' };
  }

  const oldPrice = product.giaBan;
  product.maHang = finalCode;
  product.maVach = finalBarcode;
  product.tenHang = tenHang.trim();
  product.nhomHang = isNonEmptyString(nhomHang) ? nhomHang.trim() : product.nhomHang;
  product.donViTinh = donViTinh.trim();
  product.giaNhap = Math.round(Number(giaNhap));
  product.giaBan = Math.round(Number(giaBan));
  product.tonToiThieu = Number(tonToiThieu);
  product.updatedAt = new Date().toISOString();

  const priceChangeNote =
    oldPrice !== product.giaBan
      ? ` (Đổi giá bán: ${formatVnd(oldPrice)} -> ${formatVnd(product.giaBan)})`
      : '';

  appendAuditLog(state, {
    hanhDong: 'SUA_HANG_HOA',
    doiTuong: product.maHang,
    moTa: `Cập nhật mặt hàng ${product.maHang} — ${product.tenHang}${priceChangeNote}`,
  });

  saveState(state);
  return { ok: true, data: { ...product, mucDoTon: computeStockLevel(product) } };
}

export function getSuppliers({ keyword = '', trangThai = '' } = {}) {
  const state = getState();
  const q = keyword.trim().toLowerCase();

  return state.suppliers
    .map((s) => {
      const receipts = state.importReceipts.filter((r) => r.nhaCungCapId === s.id);
      const tongGiaTriNhap = receipts.reduce((sum, r) => sum + Number(r.tongTien || 0), 0);
      return {
        email: '',
        nhomHangCungCap: '',
        ghiChu: '',
        trangThai: 'ACTIVE',
        ...s,
        soPhieuNhap: receipts.length,
        tongGiaTriNhap,
      };
    })
    .filter((s) => {
      if (trangThai && s.trangThai !== trangThai) return false;
      if (q) {
        const hay = `${s.maNcc} ${s.tenNcc} ${s.soDienThoai} ${s.diaChi} ${s.nhomHangCungCap}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
}

export function createSupplier(input = {}) {
  const state = getState();
  const session = state.session;
  if (!session || !canPerform(session.vaiTro, 'CREATE_IMPORT')) {
    return {
      ok: false,
      error: 'Bạn không có quyền thêm nhà cung cấp.',
      code: 'FORBIDDEN',
    };
  }

  const tenNcc = String(input.tenNcc || '').trim();
  const soDienThoai = String(input.soDienThoai || '').trim();
  const diaChi = String(input.diaChi || '').trim();

  if (!tenNcc) {
    return { ok: false, error: 'Tên nhà cung cấp là bắt buộc.', code: 'VALIDATION_ERROR' };
  }
  if (!soDienThoai) {
    return { ok: false, error: 'Số điện thoại nhà cung cấp là bắt buộc.', code: 'VALIDATION_ERROR' };
  }

  let maNcc = String(input.maNcc || '').trim().toUpperCase();
  if (!maNcc) {
    const nums = state.suppliers
      .map((s) => parseInt(String(s.maNcc || '').replace(/\D+/g, ''), 10))
      .filter((n) => !Number.isNaN(n));
    const nextNum = (nums.length > 0 ? Math.max(...nums) : 0) + 1;
    maNcc = `NCC${String(nextNum).padStart(2, '0')}`;
  } else if (state.suppliers.some((s) => s.maNcc.toUpperCase() === maNcc)) {
    return {
      ok: false,
      error: `Mã nhà cung cấp "${maNcc}" đã tồn tại.`,
      code: 'DUPLICATE',
    };
  }

  const supplier = {
    id: generateId('ncc'),
    maNcc,
    tenNcc,
    soDienThoai,
    email: String(input.email || '').trim(),
    diaChi,
    nhomHangCungCap: String(input.nhomHangCungCap || '').trim(),
    ghiChu: String(input.ghiChu || '').trim(),
    trangThai: 'ACTIVE',
    updatedAt: new Date().toISOString(),
  };

  state.suppliers.unshift(supplier);
  appendAuditLog(state, {
    hanhDong: 'CREATE_SUPPLIER',
    doiTuong: supplier.maNcc,
    moTa: `Thêm nhà cung cấp ${supplier.maNcc} — ${supplier.tenNcc}`,
  });
  saveState(state);

  return { ok: true, data: { ...supplier, soPhieuNhap: 0, tongGiaTriNhap: 0 } };
}

export function updateSupplier(id, patch = {}) {
  const state = getState();
  const session = state.session;
  if (!session || !canPerform(session.vaiTro, 'CREATE_IMPORT')) {
    return {
      ok: false,
      error: 'Bạn không có quyền cập nhật nhà cung cấp.',
      code: 'FORBIDDEN',
    };
  }

  const supplier = state.suppliers.find((s) => s.id === id);
  if (!supplier) {
    return { ok: false, error: 'Không tìm thấy nhà cung cấp.', code: 'NOT_FOUND' };
  }

  if (patch.tenNcc !== undefined) {
    const name = String(patch.tenNcc).trim();
    if (!name) return { ok: false, error: 'Tên nhà cung cấp không được trống.', code: 'VALIDATION_ERROR' };
    supplier.tenNcc = name;
  }
  if (patch.soDienThoai !== undefined) {
    const phone = String(patch.soDienThoai).trim();
    if (!phone) return { ok: false, error: 'Số điện thoại không được trống.', code: 'VALIDATION_ERROR' };
    supplier.soDienThoai = phone;
  }
  if (patch.email !== undefined) supplier.email = String(patch.email).trim();
  if (patch.diaChi !== undefined) supplier.diaChi = String(patch.diaChi).trim();
  if (patch.nhomHangCungCap !== undefined) supplier.nhomHangCungCap = String(patch.nhomHangCungCap).trim();
  if (patch.ghiChu !== undefined) supplier.ghiChu = String(patch.ghiChu).trim();
  if (patch.trangThai !== undefined) supplier.trangThai = patch.trangThai === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';
  supplier.updatedAt = new Date().toISOString();

  appendAuditLog(state, {
    hanhDong: 'UPDATE_SUPPLIER',
    doiTuong: supplier.maNcc,
    moTa: `Cập nhật thông tin nhà cung cấp ${supplier.maNcc} — ${supplier.tenNcc}`,
  });
  saveState(state);
  return { ok: true, data: supplier };
}

export function toggleSupplierStatus(id) {
  const state = getState();
  const supplier = state.suppliers.find((s) => s.id === id);
  if (!supplier) {
    return { ok: false, error: 'Không tìm thấy nhà cung cấp.', code: 'NOT_FOUND' };
  }
  const nextStatus = supplier.trangThai === 'INACTIVE' ? 'ACTIVE' : 'INACTIVE';
  return updateSupplier(id, { trangThai: nextStatus });
}

export function createImportReceipt({ nhaCungCapId, ghiChu = '', items = [] } = {}) {
  const state = getState();
  const session = state.session;
  if (!session || !canPerform(session.vaiTro, 'CREATE_IMPORT')) {
    return {
      ok: false,
      error: 'Bạn không có quyền lập phiếu nhập kho.',
      code: 'FORBIDDEN',
    };
  }

  const supplier = state.suppliers.find((s) => s.id === nhaCungCapId);
  if (!supplier) {
    return {
      ok: false,
      error: 'Vui lòng chọn nhà cung cấp hợp lệ.',
      code: 'VALIDATION_ERROR',
    };
  }

  if (!Array.isArray(items) || items.length === 0) {
    return {
      ok: false,
      error: 'Phiếu nhập kho phải có ít nhất 1 mặt hàng.',
      code: 'VALIDATION_ERROR',
    };
  }

  const chiTiet = [];
  let tongTien = 0;

  for (const row of items) {
    const product = state.products.find((p) => p.id === row.hangHoaId);
    if (!product) {
      return {
        ok: false,
        error: 'Có mặt hàng không tồn tại trong danh mục.',
        code: 'NOT_FOUND',
      };
    }
    const qty = Number(row.soLuong);
    const unitCost = Number(row.donGiaNhap);

    if (!isPositiveInteger(qty)) {
      return {
        ok: false,
        error: `Số lượng nhập của "${product.tenHang}" phải là số nguyên lớn hơn 0.`,
        code: 'VALIDATION_ERROR',
      };
    }
    if (!isNonNegativeNumber(unitCost)) {
      return {
        ok: false,
        error: `Đơn giá nhập của "${product.tenHang}" phải là số không âm.`,
        code: 'VALIDATION_ERROR',
      };
    }

    const roundedCost = Math.round(unitCost);
    const thanhTien = qty * roundedCost;
    tongTien += thanhTien;
    chiTiet.push({
      hangHoaId: product.id,
      maHang: product.maHang,
      tenHang: product.tenHang,
      donViTinh: product.donViTinh,
      soLuong: qty,
      donGiaNhap: roundedCost,
      thanhTien,
    });
  }

  const maPhieuNhap = generateDocumentCode(
    'PNK',
    state.importReceipts.map((r) => r.maPhieuNhap)
  );
  const now = new Date().toISOString();
  const note = String(ghiChu || '').trim();

  for (const item of chiTiet) {
    const product = state.products.find((p) => p.id === item.hangHoaId);
    product.tonHienTai += item.soLuong;
    if (item.donGiaNhap > 0) {
      product.giaNhap = item.donGiaNhap;
    }
    product.updatedAt = now;

    state.stockCards.unshift({
      id: generateId('tkho'),
      thoiGian: now,
      maChungTu: maPhieuNhap,
      hangHoaId: product.id,
      maHang: product.maHang,
      tenHang: product.tenHang,
      loaiBienDong: 'NHAP_KHO',
      soLuongThayDoi: item.soLuong,
      tonSauGiaoDich: product.tonHienTai,
      nguoiThucHienId: session.nguoiDungId,
      tenNguoiThucHien: session.hoTen,
      ghiChu: note || `Nhập kho từ ${supplier.tenNcc}`,
    });
  }

  const receipt = {
    id: generateId('pnk'),
    maPhieuNhap,
    nhaCungCapId: supplier.id,
    tenNhaCungCap: supplier.tenNcc,
    nguoiLapId: session.nguoiDungId,
    tenNguoiLap: session.hoTen,
    ngayNhap: now,
    ghiChu: note,
    tongTien,
    chiTiet,
  };

  state.importReceipts.unshift(receipt);
  appendAuditLog(state, {
    hanhDong: 'NHAP_KHO',
    doiTuong: maPhieuNhap,
    moTa: `Lập phiếu nhập kho ${maPhieuNhap} từ ${supplier.tenNcc} (${chiTiet.length} mặt hàng — tổng ${formatVnd(tongTien)})`,
  });

  saveState(state);
  return { ok: true, data: receipt };
}

export function getImportReceipts() {
  return getState().importReceipts;
}

export function adjustStockAudit({ hangHoaId, tonThucTe, lyDo } = {}) {
  const state = getState();
  const session = state.session;
  if (!session || !canPerform(session.vaiTro, 'ADJUST_STOCK')) {
    return {
      ok: false,
      error: 'Bạn không có quyền kiểm kê điều chỉnh tồn kho.',
      code: 'FORBIDDEN',
    };
  }

  const product = state.products.find((p) => p.id === hangHoaId);
  if (!product) {
    return {
      ok: false,
      error: 'Vui lòng chọn mặt hàng cần kiểm kê.',
      code: 'NOT_FOUND',
    };
  }

  const actualQty = Number(tonThucTe);
  if (!isNonNegativeInteger(actualQty)) {
    return {
      ok: false,
      error: 'Tồn thực tế phải là số nguyên lớn hơn hoặc bằng 0.',
      code: 'VALIDATION_ERROR',
    };
  }

  if (actualQty === product.tonHienTai) {
    return {
      ok: false,
      error: 'Tồn thực tế trùng khớp tồn hệ thống, không có chênh lệch để điều chỉnh.',
      code: 'VALIDATION_ERROR',
    };
  }

  if (!isNonEmptyString(lyDo)) {
    return {
      ok: false,
      error: 'Vui lòng nhập lý do kiểm kê điều chỉnh tồn kho.',
      code: 'VALIDATION_ERROR',
    };
  }

  const oldQty = product.tonHienTai;
  const diff = actualQty - oldQty;
  const now = new Date().toISOString();
  const maChungTu = generateDocumentCode(
    'KK',
    state.stockCards.map((s) => s.maChungTu)
  );

  product.tonHienTai = actualQty;
  product.updatedAt = now;

  const stockCard = {
    id: generateId('tkho'),
    thoiGian: now,
    maChungTu,
    hangHoaId: product.id,
    maHang: product.maHang,
    tenHang: product.tenHang,
    loaiBienDong: 'KIEM_KE',
    soLuongThayDoi: diff,
    tonSauGiaoDich: actualQty,
    nguoiThucHienId: session.nguoiDungId,
    tenNguoiThucHien: session.hoTen,
    ghiChu: lyDo.trim(),
  };

  state.stockCards.unshift(stockCard);
  appendAuditLog(state, {
    hanhDong: 'KIEM_KE',
    doiTuong: product.maHang,
    moTa: `Kiểm kê ${product.tenHang}: tồn ${oldQty} -> ${actualQty} (${diff > 0 ? `+${diff}` : diff}) — ${lyDo.trim()}`,
  });

  saveState(state);
  return {
    ok: true,
    data: {
      product: { ...product, mucDoTon: computeStockLevel(product) },
      stockCard,
      chenhLech: diff,
    },
  };
}

export function getStockCards({ hangHoaId = '', loaiBienDong = '' } = {}) {
  const state = getState();
  return state.stockCards.filter((card) => {
    if (hangHoaId && card.hangHoaId !== hangHoaId) return false;
    if (loaiBienDong && card.loaiBienDong !== loaiBienDong) return false;
    return true;
  });
}
