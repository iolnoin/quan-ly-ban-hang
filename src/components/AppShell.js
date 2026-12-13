/**
 * Khung giao diện chính (App Shell): Sidebar phân quyền RBAC, Badge yêu cầu chờ duyệt & Topbar.
 */

import { canAccessRoute, getRoleLabel, logout } from '../services/authService.js';
import { getPendingApprovalCount } from '../services/adminService.js';
import { getState } from '../services/storage.js';
import { escapeHtml, getInitials, showConfirmModal, showToast } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { bindRoleSwitcherEvents, renderRoleSwitcherHtml } from './RoleSwitcher.js';

const NAV_ITEMS = [
  { route: '#/pos', label: 'Bán hàng (POS)', iconName: 'pos', section: 'Vận hành' },
  { route: '#/inventory', label: 'Hàng hóa & Kho', iconName: 'inventory', section: 'Vận hành' },
  { route: '#/customers', label: 'Khách & Công nợ', iconName: 'customers', section: 'Vận hành' },
  { route: '#/admin', label: 'Quản trị & Duyệt', iconName: 'shield', section: 'Quản lý', showPendingBadge: true },
  { route: '#/reports', label: 'Báo cáo tổng quan', iconName: 'chart', section: 'Quản lý' },
];

export const ROUTE_TITLES = {
  '#/pos': 'Bán hàng & Thanh toán tại quầy (POS)',
  '#/inventory': 'Quản lý Hàng hóa, Nhập kho & Thẻ kho',
  '#/customers': 'Quản lý Khách hàng & Công nợ',
  '#/admin': 'Tài khoản, Phê duyệt Ngoại lệ & Nhật ký',
  '#/reports': 'Báo cáo Doanh thu, Tồn kho & Công nợ',
};

export function renderAppShell(container, { user, currentRoute, onNavigate }) {
  const state = getState();
  const pendingCount = user.vaiTro === 'QuanLy' ? getPendingApprovalCount() : 0;
  const allowedItems = NAV_ITEMS.filter((item) => canAccessRoute(user.vaiTro, item.route));

  const operationItems = allowedItems.filter((i) => i.section === 'Vận hành');
  const managerItems = allowedItems.filter((i) => i.section === 'Quản lý');

  const renderNavLink = (item) => {
    const isActive = currentRoute === item.route;
    const badgeHtml =
      item.showPendingBadge && pendingCount > 0
        ? `<span class="nav-badge-count" id="sidebar-pending-badge" title="${pendingCount} yêu cầu chờ duyệt">${pendingCount}</span>`
        : '';
    return `
      <a
        href="${item.route}"
        class="nav-item ${isActive ? 'active' : ''}"
        aria-current="${isActive ? 'page' : 'false'}"
        data-nav-route="${item.route}"
      >
        <span class="nav-item-icon">${icon(item.iconName)}</span>
        <span class="nav-item-label">${escapeHtml(item.label)}</span>
        ${badgeHtml}
      </a>
    `;
  };

  container.innerHTML = `
    <div class="app-shell">
      <div class="sidebar-backdrop" id="sidebar-backdrop"></div>
      <aside class="app-sidebar" id="app-sidebar" aria-label="Điều hướng chính">
        <div class="sidebar-brand">
          <div class="sidebar-logo" aria-hidden="true">${icon('store')}</div>
          <div class="sidebar-brand-text">
            <div class="sidebar-brand-name truncate">Quản Lý Bán Hàng</div>
            <div class="sidebar-brand-sub truncate">Bán hàng • Kho • Công nợ</div>
          </div>
        </div>

        <nav class="sidebar-nav">
          ${
            operationItems.length > 0
              ? `<div class="sidebar-section-label">Nghiệp vụ quầy & kho</div>${operationItems.map(renderNavLink).join('')}`
              : ''
          }
          ${
            managerItems.length > 0
              ? `<div class="sidebar-section-label">Kiểm soát & Báo cáo</div>${managerItems.map(renderNavLink).join('')}`
              : ''
          }
        </nav>

        <div class="sidebar-footer">
          <div class="sidebar-user">
            <div class="sidebar-avatar" aria-hidden="true">${escapeHtml(getInitials(user.hoTen))}</div>
            <div class="sidebar-user-meta">
              <div class="sidebar-user-name truncate">${escapeHtml(user.hoTen)}</div>
              <div class="sidebar-user-role truncate">${escapeHtml(getRoleLabel(user.vaiTro))}</div>
            </div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm btn-block" id="btn-logout">
            ${icon('logout')}
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      <div class="app-body">
        <header class="app-topbar">
          <div class="topbar-left">
            <button
              type="button"
              class="btn btn-ghost btn-icon topbar-menu-btn"
              id="btn-toggle-sidebar"
              aria-label="Mở thanh điều hướng"
            >
              ${icon('menu')}
            </button>
            <div class="topbar-title">${escapeHtml(ROUTE_TITLES[currentRoute] || 'Hệ thống Quản lý Bán hàng')}</div>
          </div>
          <div class="topbar-right">
            ${renderRoleSwitcherHtml(user.vaiTro)}
          </div>
        </header>

        <main class="app-main ${currentRoute === '#/pos' ? 'app-main--pos' : ''}" id="page-root"></main>
      </div>
    </div>
  `;

  // Sự kiện đóng/mở sidebar trên tablet/mobile
  const sidebar = container.querySelector('#app-sidebar');
  const backdrop = container.querySelector('#sidebar-backdrop');
  const toggleBtn = container.querySelector('#btn-toggle-sidebar');

  const closeMobileSidebar = () => {
    sidebar?.classList.remove('is-open');
    backdrop?.classList.remove('is-open');
  };

  toggleBtn?.addEventListener('click', () => {
    sidebar?.classList.toggle('is-open');
    backdrop?.classList.toggle('is-open');
  });

  backdrop?.addEventListener('click', closeMobileSidebar);

  container.querySelectorAll('[data-nav-route]').forEach((link) => {
    link.addEventListener('click', () => {
      closeMobileSidebar();
    });
  });

  // Sự kiện Đăng xuất
  container.querySelector('#btn-logout')?.addEventListener('click', async () => {
    const { confirmed } = await showConfirmModal({
      title: 'Đăng xuất khỏi hệ thống',
      message: 'Bạn có chắc chắn muốn kết thúc phiên làm việc hiện tại?',
      confirmText: 'Đăng xuất',
      variant: 'danger',
    });
    if (!confirmed) return;
    logout();
    showToast('Đã đăng xuất khỏi hệ thống.', 'info');
    onNavigate('#/login', true);
  });

  bindRoleSwitcherEvents(container, currentRoute, onNavigate);

  return container.querySelector('#page-root');
}

export function updateSidebarPendingBadge() {
  const adminLink = document.querySelector('[data-nav-route="#/admin"]');
  if (!adminLink) return;
  const count = getPendingApprovalCount();
  let badge = adminLink.querySelector('#sidebar-pending-badge');
  if (count > 0) {
    if (!badge) {
      badge = document.createElement('span');
      badge.id = 'sidebar-pending-badge';
      badge.className = 'nav-badge-count';
      adminLink.appendChild(badge);
    }
    badge.textContent = String(count);
    badge.title = `${count} yêu cầu chờ duyệt`;
  } else if (badge) {
    badge.remove();
  }
}
