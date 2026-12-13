/**
 * Tiện ích DOM an toàn (chống XSS), Toast notification và Confirm/Prompt Modal chuẩn WCAG AA.
 */

import { icon } from './icons.js';

export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatShortcutBadge(key) {
  return `<span class="kbd">${escapeHtml(key)}</span>`;
}

export function getInitials(fullName = '') {
  const parts = String(fullName).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'NV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Hiển thị thông báo Toast góc trên bên phải.
 * @param {string} message
 * @param {'success'|'warning'|'danger'|'info'} type
 * @param {number} duration
 */
export function showToast(message, type = 'success', duration = 3500) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    container.setAttribute('aria-live', 'polite');
    document.body.appendChild(container);
  }

  const iconName =
    type === 'danger' ? 'warning' : type === 'warning' ? 'warning' : type === 'info' ? 'info' : 'checkCircle';
  const colorClass =
    type === 'danger' ? 'text-danger' : type === 'warning' ? 'text-warning' : type === 'info' ? 'text-info' : 'text-success';

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.setAttribute('role', type === 'danger' ? 'alert' : 'status');
  toast.innerHTML = `
    <span class="alert-icon ${colorClass}">${icon(iconName)}</span>
    <div class="flex-1 text-sm font-medium">${escapeHtml(message)}</div>
    <button type="button" class="btn btn-ghost btn-icon-sm" aria-label="Đóng thông báo">${icon('x')}</button>
  `;

  const remove = () => {
    if (toast.parentNode) {
      toast.parentNode.removeChild(toast);
    }
  };

  toast.querySelector('button').addEventListener('click', remove);
  container.appendChild(toast);

  if (duration > 0) {
    window.setTimeout(remove, duration);
  }
}

/**
 * Hộp thoại xác nhận chuẩn WCAG AA (hỗ trợ Esc, focus tự động, tùy chọn nhập lý do).
 */
export function showConfirmModal({
  title = 'Xác nhận thao tác',
  message = '',
  confirmText = 'Xác nhận',
  cancelText = 'Hủy bỏ',
  variant = 'primary', // 'primary' | 'danger' | 'success' | 'warning'
  requireInput = false,
  inputLabel = 'Lý do / Ghi chú',
  inputPlaceholder = 'Nhập nội dung...',
  optionalInput = false,
} = {}) {
  return new Promise((resolve) => {
    const modalId = `confirm-title-${Date.now()}`;
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-dialog modal-dialog--sm" role="dialog" aria-modal="true" aria-labelledby="${modalId}">
        <div class="modal-header">
          <h2 id="${modalId}">${escapeHtml(title)}</h2>
          <button type="button" class="btn btn-ghost btn-icon-sm" data-action="cancel" aria-label="Đóng hộp thoại">
            ${icon('x')}
          </button>
        </div>
        <div class="modal-body flex-col gap-3">
          <p class="text-secondary text-base">${escapeHtml(message)}</p>
          ${
            requireInput || optionalInput
              ? `
                <div class="form-group mt-2">
                  <label class="form-label" for="confirm-modal-input">
                    ${escapeHtml(inputLabel)}${requireInput ? '<span class="required">*</span>' : ''}
                  </label>
                  <textarea id="confirm-modal-input" class="form-textarea" placeholder="${escapeHtml(inputPlaceholder)}"></textarea>
                  <div id="confirm-modal-error" class="field-error hidden" role="alert"></div>
                </div>
              `
              : ''
          }
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-action="cancel">${escapeHtml(cancelText)}</button>
          <button type="button" class="btn btn-${escapeHtml(variant)}" data-action="confirm">${escapeHtml(confirmText)}</button>
        </div>
      </div>
    `;

    const cleanup = (result) => {
      document.removeEventListener('keydown', onKeyDown);
      if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
      resolve(result);
    };

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        cleanup({ confirmed: false, value: '' });
      }
    };

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        cleanup({ confirmed: false, value: '' });
      }
    });

    backdrop.querySelectorAll('[data-action="cancel"]').forEach((btn) => {
      btn.addEventListener('click', () => cleanup({ confirmed: false, value: '' }));
    });

    backdrop.querySelector('[data-action="confirm"]').addEventListener('click', () => {
      const inputEl = backdrop.querySelector('#confirm-modal-input');
      const errorEl = backdrop.querySelector('#confirm-modal-error');
      const val = inputEl ? inputEl.value.trim() : '';
      if (requireInput && !val) {
        if (errorEl) {
          errorEl.textContent = 'Vui lòng nhập đầy đủ thông tin bắt buộc.';
          errorEl.classList.remove('hidden');
        }
        if (inputEl) {
          inputEl.classList.add('input-error');
          inputEl.focus();
        }
        return;
      }
      cleanup({ confirmed: true, value: val });
    });

    document.addEventListener('keydown', onKeyDown);
    document.body.appendChild(backdrop);

    const firstFocus = backdrop.querySelector('#confirm-modal-input') || backdrop.querySelector('[data-action="confirm"]');
    if (firstFocus) firstFocus.focus();
  });
}

/**
 * Mở modal tùy chỉnh và trả về hàm close().
 */
export function openModal({ title, bodyHtml, footerHtml = '', size = 'md', onClose = null }) {
  const modalId = `modal-title-${Date.now()}`;
  const sizeClass = size === 'lg' ? 'modal-dialog--lg' : size === 'sm' ? 'modal-dialog--sm' : '';
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal-dialog ${sizeClass}" role="dialog" aria-modal="true" aria-labelledby="${modalId}">
      <div class="modal-header">
        <h2 id="${modalId}">${escapeHtml(title)}</h2>
        <button type="button" class="btn btn-ghost btn-icon-sm" data-modal-close aria-label="Đóng cửa sổ">
          ${icon('x')}
        </button>
      </div>
      <div class="modal-body">${bodyHtml}</div>
      ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
    </div>
  `;

  const close = () => {
    document.removeEventListener('keydown', onKeyDown);
    if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
    if (typeof onClose === 'function') onClose();
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  };

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  backdrop.querySelectorAll('[data-modal-close]').forEach((btn) => {
    btn.addEventListener('click', close);
  });

  document.addEventListener('keydown', onKeyDown);
  document.body.appendChild(backdrop);

  const focusable = backdrop.querySelector('input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([data-modal-close])');
  if (focusable) focusable.focus();

  return { backdrop, close };
}
