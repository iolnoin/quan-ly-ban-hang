/**
 * Các hàm kiểm tra tính hợp lệ (Validation) đầu vào dùng chung cho toàn bộ Services.
 */

export function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function normalizePhone(phone) {
  if (typeof phone !== 'string') {
    return '';
  }
  return phone.replace(/[\s.-]/g, '').trim();
}

export function isValidPhone(phone) {
  const normalized = normalizePhone(phone);
  return /^(0|\+84)\d{8,10}$/.test(normalized);
}

export function isValidUsername(username) {
  if (typeof username !== 'string') {
    return false;
  }
  const trimmed = username.trim();
  return /^[a-zA-Z0-9._-]{3,32}$/.test(trimmed);
}

export function isValidPassword(password) {
  return typeof password === 'string' && password.trim().length >= 4;
}

export function isPositiveInteger(value) {
  const num = Number(value);
  return Number.isInteger(num) && num > 0;
}

export function isNonNegativeInteger(value) {
  const num = Number(value);
  return Number.isInteger(num) && num >= 0;
}

export function isNonNegativeNumber(value) {
  const num = Number(value);
  return Number.isFinite(num) && num >= 0;
}

export function isPositiveNumber(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0;
}

export function validateStockQuantity(requestedQty, availableQty, productName = '') {
  if (!isPositiveInteger(requestedQty)) {
    return {
      ok: false,
      error: `Số lượng mua${productName ? ` của "${productName}"` : ''} phải là số nguyên dương.`,
      code: 'VALIDATION_ERROR',
    };
  }
  if (requestedQty > availableQty) {
    return {
      ok: false,
      error: `Số lượng mua${productName ? ` "${productName}"` : ''} vượt quá tồn kho hiện tại (${availableQty}).`,
      code: 'VALIDATION_ERROR',
    };
  }
  return { ok: true };
}

export function validateRequiredText(value, fieldLabel) {
  if (!isNonEmptyString(value)) {
    return {
      ok: false,
      error: `Vui lòng nhập ${fieldLabel}.`,
      code: 'VALIDATION_ERROR',
    };
  }
  return { ok: true };
}
