/**
 * Entry point ứng dụng: Hash-based SPA Router, RBAC Guard và đồng bộ store:changed.
 */

import { canAccessRoute, getCurrentUser, getDefaultRoute } from './services/authService.js';
import { getState } from './services/storage.js';
import { renderAppShell, updateSidebarPendingBadge } from './components/AppShell.js';
import { renderLoginPage } from './pages/LoginPage.js';
import { renderPosPage } from './pages/PosPage.js';
import { renderInventoryPage } from './pages/InventoryPage.js';
import { renderCustomersDebtPage } from './pages/CustomersDebtPage.js';
import { renderAdminApprovalPage } from './pages/AdminApprovalPage.js';
import { renderReportsPage } from './pages/ReportsPage.js';
import { showToast } from './utils/dom.js';

const VALID_ROUTES = ['#/login', '#/pos', '#/inventory', '#/customers', '#/admin', '#/reports'];

let currentCleanup = null;

function parseRoute() {
  const raw = window.location.hash || '';
  const [path, queryStr] = raw.split('?');
  const params = new URLSearchParams(queryStr || '');
  return { path: path || '', params };
}

function navigate(route, forceRender = false) {
  const target = route.startsWith('#') ? route : `#${route}`;
  if (window.location.hash === target) {
    if (forceRender) renderApp();
    return;
  }
  window.location.hash = target;
}

function renderApp() {
  if (typeof currentCleanup === 'function') {
    currentCleanup();
    currentCleanup = null;
  }

  const appRoot = document.getElementById('app');
  if (!appRoot) return;

  // Khởi tạo dữ liệu mẫu vào localStorage ngay lần đầu mở app
  getState();

  const user = getCurrentUser();
  const { path, params } = parseRoute();

  // Chưa đăng nhập -> luôn chuyển về #/login
  if (!user) {
    if (path !== '#/login') {
      window.location.hash = '#/login';
      return;
    }
    renderLoginPage(appRoot, { onNavigate: navigate });
    return;
  }

  // Đã đăng nhập nhưng truy cập #/login hoặc route trống/không hợp lệ
  if (!path || path === '#/login' || !VALID_ROUTES.includes(path)) {
    window.location.hash = getDefaultRoute(user.vaiTro);
    return;
  }

  // Kiểm tra phân quyền RBAC
  if (!canAccessRoute(user.vaiTro, path)) {
    showToast('Vai trò hiện tại không có quyền truy cập màn hình này.', 'warning');
    window.location.hash = getDefaultRoute(user.vaiTro);
    return;
  }

  const pageRoot = renderAppShell(appRoot, {
    user,
    currentRoute: path,
    onNavigate: navigate,
  });

  const ctx = { user, params, onNavigate: navigate };

  switch (path) {
    case '#/pos':
      currentCleanup = renderPosPage(pageRoot, ctx) || null;
      break;
    case '#/inventory':
      currentCleanup = renderInventoryPage(pageRoot, ctx) || null;
      break;
    case '#/customers':
      currentCleanup = renderCustomersDebtPage(pageRoot, ctx) || null;
      break;
    case '#/admin':
      currentCleanup = renderAdminApprovalPage(pageRoot, ctx) || null;
      break;
    case '#/reports':
      currentCleanup = renderReportsPage(pageRoot, ctx) || null;
      break;
    default:
      window.location.hash = getDefaultRoute(user.vaiTro);
  }
}

window.addEventListener('hashchange', renderApp);
window.addEventListener('store:changed', () => {
  updateSidebarPendingBadge();
});
if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', renderApp);
} else {
  renderApp();
}
