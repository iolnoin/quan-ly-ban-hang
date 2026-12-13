/**
 * Màn hình 1: Đăng nhập hệ thống & Đăng nhập nhanh 3 vai trò Demo.
 */

import { getDefaultRoute, getRoleLabel, login } from '../services/authService.js';
import { getState } from '../services/storage.js';
import { escapeHtml, showToast } from '../utils/dom.js';
import { icon } from '../utils/icons.js';

const SAMPLE_ACCOUNTS = [
  { role: 'Quản lý', username: 'quanly01', password: '123456', desc: 'Toàn quyền & Duyệt' },
  { role: 'NV Bán hàng', username: 'thungan01', password: '123456', desc: 'Quầy POS & Thu nợ' },
  { role: 'NV Kho', username: 'thukho01', password: '123456', desc: 'Nhập kho & Kiểm kê' },
];

export function renderLoginPage(container, { onNavigate }) {
  const { config } = getState();
  let showPassword = false;

  container.innerHTML = `
    <div class="login-page">
      <section class="login-hero" aria-label="Giới thiệu hệ thống">
        <div class="login-hero-content">
          <div class="login-hero-badge">
            ${icon('store')}
            <span>Hệ thống Bán lẻ Tại quầy • Local-First</span>
          </div>
          <h1 class="login-hero-title">${escapeHtml(config.storeName)}</h1>
          <p class="login-hero-desc">
            Giải pháp quản lý bán hàng tại quầy, theo dõi tồn kho tức thời và kiểm soát công nợ khách quen dành cho cửa hàng bán lẻ.
          </p>
          <ul class="login-feature-list">
            <li>${icon('checkCircle')}<span>Bán hàng 2 cột hỗ trợ phím tắt F1, F2, F9, F10 & in hóa đơn 80mm/A5</span></li>
            <li>${icon('checkCircle')}<span>Tự động trừ tồn kho, ghi Thẻ kho và cảnh báo hàng sắp hết</span></li>
            <li>${icon('checkCircle')}<span>Quản lý công nợ theo hóa đơn, lập phiếu thu nợ & phê duyệt ngoại lệ</span></li>
            <li>${icon('checkCircle')}<span>Phân quyền rõ 3 vai trò và lưu nhật ký thao tác đầy đủ</span></li>
          </ul>
        </div>
      </section>

      <main class="login-panel">
        <div class="login-card">
          <div class="mb-4">
            <h1>Đăng nhập hệ thống</h1>
            <p class="page-subtitle">Nhập tài khoản được cấp để bắt đầu ca làm việc</p>
          </div>

          <div id="login-error" class="alert alert-danger mb-4 hidden" role="alert">
            <span class="alert-icon">${icon('warning')}</span>
            <div class="alert-body" id="login-error-text"></div>
          </div>

          <form id="login-form" class="flex-col gap-4" novalidate>
            <div class="form-group">
              <label class="form-label" for="login-username">
                Tên đăng nhập<span class="required">*</span>
              </label>
              <input
                type="text"
                id="login-username"
                name="username"
                class="form-input"
                placeholder="VD: thungan01, quanly01, thukho01"
                autocomplete="username"
                required
              />
            </div>

            <div class="form-group">
              <label class="form-label" for="login-password">
                Mật khẩu<span class="required">*</span>
              </label>
              <div class="input-with-action">
                <input
                  type="password"
                  id="login-password"
                  name="password"
                  class="form-input"
                  placeholder="Nhập mật khẩu..."
                  autocomplete="current-password"
                  required
                />
                <button
                  type="button"
                  id="btn-toggle-password"
                  class="btn btn-ghost btn-icon-sm input-action-right"
                  aria-label="Hiện mật khẩu"
                  title="Hiện hoặc ẩn mật khẩu"
                >
                  ${icon('eye')}
                </button>
              </div>
            </div>

            <button type="submit" class="btn btn-primary btn-lg btn-block" id="btn-login-submit">
              Đăng nhập
            </button>
          </form>

          <div class="divider-text">Đăng nhập nhanh theo 3 vai trò mẫu</div>

          <div class="login-demo-grid">
            ${SAMPLE_ACCOUNTS.map(
              (acc) => `
                <button
                  type="button"
                  class="demo-account-btn"
                  data-demo-user="${escapeHtml(acc.username)}"
                  data-demo-pass="${escapeHtml(acc.password)}"
                >
                  <span class="demo-account-role">${escapeHtml(acc.role)}</span>
                  <span class="demo-account-user">${escapeHtml(acc.username)}</span>
                  <span class="text-xs text-muted">${escapeHtml(acc.desc)}</span>
                </button>
              `
            ).join('')}
          </div>
          <p class="field-hint mt-3 text-center">
            Mật khẩu mặc định của các tài khoản mẫu: <strong class="mono">123456</strong>
          </p>
        </div>
      </main>
    </div>
  `;

  const form = container.querySelector('#login-form');
  const userInput = container.querySelector('#login-username');
  const passInput = container.querySelector('#login-password');
  const toggleBtn = container.querySelector('#btn-toggle-password');
  const errorBox = container.querySelector('#login-error');
  const errorText = container.querySelector('#login-error-text');

  const showError = (msg) => {
    errorText.textContent = msg;
    errorBox.classList.remove('hidden');
  };

  const clearError = () => {
    errorBox.classList.add('hidden');
    errorText.textContent = '';
  };

  const performLogin = (username, password) => {
    clearError();
    const res = login(username, password);
    if (!res.ok) {
      showError(res.error);
      return;
    }
    showToast(`Chào mừng ${res.data.hoTen} (${getRoleLabel(res.data.vaiTro)})!`, 'success');
    onNavigate(getDefaultRoute(res.data.vaiTro), true);
  };

  toggleBtn.addEventListener('click', () => {
    showPassword = !showPassword;
    passInput.type = showPassword ? 'text' : 'password';
    toggleBtn.innerHTML = showPassword ? icon('eyeOff') : icon('eye');
    toggleBtn.setAttribute('aria-label', showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    performLogin(userInput.value, passInput.value);
  });

  container.querySelectorAll('[data-demo-user]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const u = btn.getAttribute('data-demo-user');
      const p = btn.getAttribute('data-demo-pass');
      userInput.value = u;
      passInput.value = p;
      performLogin(u, p);
    });
  });

  userInput.focus();
}
