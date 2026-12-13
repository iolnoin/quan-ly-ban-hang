/**
 * Thanh chuyển nhanh 3 vai trò Demo & nút Khôi phục dữ liệu mẫu ở Topbar.
 */

import { canAccessRoute, getDefaultRoute, getRoleLabel, switchDemoRole } from '../services/authService.js';
import { resetState } from '../services/storage.js';
import { escapeHtml, showConfirmModal, showToast } from '../utils/dom.js';
import { icon } from '../utils/icons.js';

const DEMO_ROLES = [
  { key: 'QuanLy', shortLabel: 'Quản lý' },
  { key: 'NhanVienBanHang', shortLabel: 'Thu ngân' },
  { key: 'NhanVienKho', shortLabel: 'Thủ kho' },
];

export function renderRoleSwitcherHtml(currentRole) {
  return `
    <div class="role-switcher" role="group" aria-label="Chuyển nhanh vai trò demo">
      <span class="role-switcher-label">Vai trò Demo:</span>
      ${DEMO_ROLES.map(
        (r) => `
          <button
            type="button"
            class="role-pill ${currentRole === r.key ? 'active' : ''}"
            data-switch-role="${r.key}"
            aria-pressed="${currentRole === r.key ? 'true' : 'false'}"
          >
            ${escapeHtml(r.shortLabel)}
          </button>
        `
      ).join('')}
    </div>
    <button
      type="button"
      class="btn btn-secondary btn-sm"
      id="btn-reset-demo-data"
      title="Khôi phục toàn bộ dữ liệu mẫu ban đầu"
    >
      ${icon('refresh')}
      <span>Khôi phục mẫu</span>
    </button>
  `;
}

export function bindRoleSwitcherEvents(root, currentRoute, onNavigate) {
  root.querySelectorAll('[data-switch-role]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetRole = btn.getAttribute('data-switch-role');
      const res = switchDemoRole(targetRole);
      if (!res.ok) {
        showToast(res.error, 'danger');
        return;
      }
      showToast(`Đã chuyển sang vai trò ${getRoleLabel(targetRole)} (${res.data.hoTen})`, 'info');
      const nextRoute = canAccessRoute(targetRole, currentRoute)
        ? currentRoute
        : getDefaultRoute(targetRole);
      onNavigate(nextRoute, true);
    });
  });

  const resetBtn = root.querySelector('#btn-reset-demo-data');
  if (resetBtn) {
    resetBtn.addEventListener('click', async () => {
      const { confirmed } = await showConfirmModal({
        title: 'Khôi phục dữ liệu mẫu',
        message:
          'Toàn bộ hóa đơn, tồn kho, công nợ và nhật ký hiện tại sẽ được đưa về dữ liệu mẫu ban đầu. Bạn có chắc chắn muốn tiếp tục?',
        confirmText: 'Khôi phục ngay',
        variant: 'danger',
      });
      if (!confirmed) return;
      resetState(true);
      showToast('Đã khôi phục toàn bộ dữ liệu mẫu ban đầu thành công.', 'success');
      onNavigate(currentRoute, true);
    });
  }
}
