/**
 * Các hàm tiện ích định dạng tiền tệ VNĐ, ngày giờ Việt Nam và chuẩn hóa chuỗi tìm kiếm.
 */

function pad2(num) {
  return String(num).padStart(2, '0');
}

/**
 * Định dạng số nguyên/thực với dấu chấm phân cách hàng nghìn (VD: 549100 -> "549.100").
 */
export function formatNumber(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return '0';
  }
  const rounded = Math.round(numeric);
  const isNegative = rounded < 0;
  const absStr = String(Math.abs(rounded));
  const formatted = absStr.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return isNegative ? `-${formatted}` : formatted;
}

/**
 * Định dạng tiền tệ VNĐ chuẩn theo PRD (VD: 549100 -> "549.100 VNĐ").
 */
export function formatVnd(value) {
  return `${formatNumber(value)} VNĐ`;
}

/**
 * Định dạng ngày giờ theo chuẩn Việt Nam: dd/MM/yyyy HH:mm
 */
export function formatDateTime(isoString) {
  if (!isoString) {
    return '';
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const day = pad2(date.getDate());
  const month = pad2(date.getMonth() + 1);
  const year = date.getFullYear();
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());
  return `${day}/${month}/${year} ${hours}:${minutes}`;
}

/**
 * Định dạng ngày theo chuẩn Việt Nam: dd/MM/yyyy
 */
export function formatDate(isoString) {
  if (!isoString) {
    return '';
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const day = pad2(date.getDate());
  const month = pad2(date.getMonth() + 1);
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Chuyển đổi Date/ISO thành khóa ngày địa phương YYYY-MM-DD (phục vụ gom nhóm báo cáo).
 */
export function toLocalDateKey(input = new Date()) {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/**
 * Chuyển đổi chuỗi số (có thể chứa dấu chấm phân cách, khoảng trắng, "VNĐ") sang Number.
 */
export function parseNumber(value, fallback = 0) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback;
  }
  if (value === null || value === undefined) {
    return fallback;
  }
  const raw = String(value).trim();
  if (!raw) {
    return fallback;
  }
  // Loại bỏ ký tự phân cách hàng nghìn (dấu chấm hoặc phẩy) và đơn vị tiền tệ
  const cleaned = raw.replace(/VNĐ|VND|đ|₫|\s/gi, '').replace(/\./g, '').replace(/,/g, '.');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/**
 * Loại bỏ dấu tiếng Việt và chuyển về chữ thường để tìm kiếm nhanh.
 */
export function removeVietnameseTones(str) {
  if (!str) {
    return '';
  }
  return String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}
