/**
 * Màn hình 4: Quản lý Khách hàng quen & Công nợ, Lập phiếu thu nợ.
 * Bố cục Master-Detail 2 cột: Trái (Danh sách khách quen), Phải (Chi tiết công nợ theo hóa đơn & Lịch sử phiếu thu).
 */

import { canPerform } from '../services/authService.js';
import {
  createCustomer,
  createDebtReceipt,
  getCustomerDebtDetail,
  getCustomers,
  updateCustomer,
} from '../services/debtService.js';
import { getState } from '../services/storage.js';
import { escapeHtml, openModal, showToast } from '../utils/dom.js';
import { formatDateTime, formatVnd } from '../utils/format.js';
import { icon } from '../utils/icons.js';

function renderDebtStatusBadge(status) {
  if (status === 'DA_TAT_TOAN') return '<span class="badge badge-success">Đã tất toán</span>';
  if (status === 'THANH_TOAN_MOT_PHAN') return '<span class="badge badge-warning">Thu một phần</span>';
  return '<span class="badge badge-danger">Chưa thanh toán</span>';
}

export function renderCustomersDebtPage(container, { user, params }) {
  const canEditLimit = canPerform(user.vaiTro, 'EDIT_CREDIT_LIMIT');
  const defaultLimit = getState().config.defaultCustomerCreditLimit ?? 2000000;

  const initialCustomerId = params && params.get('customerId') ? params.get('customerId') : '';

  const state = {
    keyword: '',
    selectedId: initialCustomerId,
  };

  function openCustomerModal(customer = null) {
    const isEdit = Boolean(customer);
    const limitValue = customer ? customer.hanMucNo : defaultLimit;

    const bodyHtml = `
      <form id="customer-form" class="flex-col gap-3" novalidate>
        <div id="customer-form-error" class="alert alert-danger hidden" role="alert"></div>
        <div class="form-group">
          <label class="form-label" for="cust-name">Họ và tên khách hàng<span class="required">*</span></label>
          <input id="cust-name" name="hoTen" type="text" class="form-input" required
            placeholder="VD: Nguyễn Văn Hùng"
            value="${escapeHtml(customer ? customer.hoTen : '')}" />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="cust-phone">Số điện thoại<span class="required">*</span></label>
            <input id="cust-phone" name="soDienThoai" type="tel" class="form-input" required
              placeholder="VD: 0912345678"
              value="${escapeHtml(customer ? customer.soDienThoai : '')}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="cust-limit">Hạn mức nợ (VNĐ)</label>
            <input id="cust-limit" name="hanMucNo" type="number" min="0" step="100000" class="form-input num"
              value="${limitValue}" ${canEditLimit ? '' : 'disabled'} />
            ${
              !canEditLimit
                ? '<span class="form-hint">Chỉ Quản lý mới được điều chỉnh hạn mức nợ.</span>'
                : ''
            }
          </div>
        </div>
        <div class="form-group">
          <label class="form-label" for="cust-address">Địa chỉ</label>
          <input id="cust-address" name="diaChi" type="text" class="form-input"
            placeholder="VD: 45 Lê Lợi, Quận 5"
            value="${escapeHtml(customer ? customer.diaChi : '')}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="cust-note">Ghi chú</label>
          <textarea id="cust-note" name="ghiChu" class="form-textarea" rows="2"
            placeholder="Ghi chú thêm về khách quen...">${escapeHtml(customer ? customer.ghiChu : '')}</textarea>
        </div>
      </form>
    `;

    const footerHtml = `
      <button type="button" class="btn btn-secondary" data-modal-close>Hủy bỏ</button>
      <button type="submit" form="customer-form" class="btn btn-primary">
        ${isEdit ? 'Lưu thay đổi' : 'Thêm khách hàng'}
      </button>
    `;

    const { backdrop, close } = openModal({
      title: isEdit ? `Cập nhật hồ sơ ${customer.maKhachHang}` : 'Thêm khách hàng quen mới',
      bodyHtml,
      footerHtml,
      size: 'md',
    });

    const form = backdrop.querySelector('#customer-form');
    const errEl = backdrop.querySelector('#customer-form-error');

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      errEl.classList.add('hidden');
      const fd = new FormData(form);
      const payload = {
        hoTen: fd.get('hoTen'),
        soDienThoai: fd.get('soDienThoai'),
        diaChi: fd.get('diaChi'),
        ghiChu: fd.get('ghiChu'),
      };
      if (canEditLimit) {
        payload.hanMucNo = Number(fd.get('hanMucNo') || 0);
      }

      const res = isEdit ? updateCustomer(customer.id, payload) : createCustomer(payload);
      if (!res.ok) {
        errEl.textContent = res.error;
        errEl.classList.remove('hidden');
        return;
      }

      state.selectedId = res.data.id;
      close();
      showToast(
        isEdit
          ? `Đã cập nhật hồ sơ khách hàng ${res.data.hoTen}.`
          : `Đã thêm khách hàng ${res.data.maKhachHang} — ${res.data.hoTen}.`,
        'success'
      );
      render();
    });
  }

  function openCollectDebtModal(detail) {
    const { customer, debtInvoices } = detail;
    const unpaidInvoices = debtInvoices.filter((inv) => inv.conNo > 0);

    const bodyHtml = `
      <form id="debt-receipt-form" class="flex-col gap-3" novalidate>
        <div id="debt-form-error" class="alert alert-danger hidden" role="alert"></div>
        <div class="stat-mini-grid">
          <div class="stat-mini-card">
            <span class="text-xs text-muted">Khách hàng</span>
            <strong class="text-base">${escapeHtml(customer.hoTen)}</strong>
          </div>
          <div class="stat-mini-card">
            <span class="text-xs text-muted">Tổng nợ hiện tại</span>
            <strong class="text-base text-danger num">${escapeHtml(formatVnd(customer.tongNoHienTai))}</strong>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="debt-invoice-select">Chọn hóa đơn cần thu</label>
          <select id="debt-invoice-select" name="hoaDonId" class="form-select">
            <option value="">Thu chung (tự phân bổ từ hóa đơn cũ nhất — Tối đa ${escapeHtml(formatVnd(customer.tongNoHienTai))})</option>
            ${unpaidInvoices
              .map(
                (inv) =>
                  `<option value="${escapeHtml(inv.id)}" data-remaining="${inv.conNo}">${escapeHtml(inv.maHoaDon)} — Còn nợ: ${escapeHtml(formatVnd(inv.conNo))}</option>`
              )
              .join('')}
          </select>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="debt-amount">Số tiền thu (VNĐ)<span class="required">*</span></label>
            <input id="debt-amount" name="soTienThu" type="number" min="1000" step="1000" class="form-input num" required
              value="${customer.tongNoHienTai}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="debt-method">Phương thức thanh toán<span class="required">*</span></label>
            <select id="debt-method" name="phuongThuc" class="form-select">
              <option value="TIEN_MAT">Tiền mặt</option>
              <option value="CHUYEN_KHOAN">Chuyển khoản</option>
            </select>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="debt-note">Ghi chú phiếu thu</label>
          <input id="debt-note" name="ghiChu" type="text" class="form-input"
            placeholder="VD: Khách trả trước một phần công nợ tháng này" />
        </div>
      </form>
    `;

    const footerHtml = `
      <button type="button" class="btn btn-secondary" data-modal-close>Hủy bỏ</button>
      <button type="submit" form="debt-receipt-form" class="btn btn-success">
        ${icon('checkCircle')} <span>Xác nhận thu nợ</span>
      </button>
    `;

    const { backdrop, close } = openModal({
      title: `Lập phiếu thu nợ — ${customer.maKhachHang}`,
      bodyHtml,
      footerHtml,
      size: 'md',
    });

    const form = backdrop.querySelector('#debt-receipt-form');
    const errEl = backdrop.querySelector('#debt-form-error');
    const invSelect = backdrop.querySelector('#debt-invoice-select');
    const amountInput = backdrop.querySelector('#debt-amount');

    invSelect.addEventListener('change', () => {
      const opt = invSelect.selectedOptions[0];
      if (opt && opt.dataset.remaining) {
        amountInput.value = Number(opt.dataset.remaining);
      } else {
        amountInput.value = customer.tongNoHienTai;
      }
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      errEl.classList.add('hidden');
      const fd = new FormData(form);
      const res = createDebtReceipt({
        khachHangId: customer.id,
        hoaDonId: fd.get('hoaDonId') || null,
        soTienThu: Number(fd.get('soTienThu') || 0),
        phuongThuc: fd.get('phuongThuc'),
        ghiChu: fd.get('ghiChu'),
      });

      if (!res.ok) {
        errEl.textContent = res.error;
        errEl.classList.remove('hidden');
        return;
      }

      close();
      showToast(
        `Đã lập phiếu thu nợ ${res.data.maPhieuThu} (${formatVnd(res.data.soTienThu)}) thành công.`,
        'success'
      );
      render();
    });
  }

  function render() {
    const customers = getCustomers(state.keyword);
    if (customers.length > 0 && !customers.some((c) => c.id === state.selectedId)) {
      state.selectedId = customers[0].id;
    }

    const detail = state.selectedId ? getCustomerDebtDetail(state.selectedId) : null;

    container.innerHTML = `
      <div class="flex-col gap-5">
        <div class="page-header">
          <div>
            <h1>Khách hàng quen & Công nợ</h1>
            <p class="page-subtitle">Quản lý hồ sơ khách quen, hạn mức công nợ, chi tiết hóa đơn ghi nợ và lập phiếu thu nợ.</p>
          </div>
          <button type="button" id="btn-add-customer" class="btn btn-primary">
            ${icon('userPlus')} <span>Thêm khách hàng</span>
          </button>
        </div>

        <div class="master-detail-grid">
          <!-- Cột trái: Danh sách khách quen -->
          <div class="card">
            <div class="card-header">
              <h2>Danh sách khách quen (${customers.length})</h2>
            </div>
            <div class="card-body flex-col gap-3">
              <div>
                <label class="sr-only" for="cust-search">Tìm khách hàng</label>
                <input id="cust-search" type="search" class="form-input"
                  placeholder="Tìm theo mã KH, họ tên hoặc SĐT..."
                  value="${escapeHtml(state.keyword)}" />
              </div>

              ${
                customers.length === 0
                  ? `
                    <div class="empty-state">
                      <div class="empty-state-icon">${icon('customers')}</div>
                      <h3>Không tìm thấy khách hàng</h3>
                      <p>Thử từ khóa khác hoặc thêm hồ sơ khách quen mới.</p>
                    </div>
                  `
                  : `
                    <div class="customer-list" role="listbox" aria-label="Danh sách khách hàng quen">
                      ${customers
                        .map((c) => {
                          const pct = Math.min(100, c.tyLeSuDungHanMuc);
                          const fillClass =
                            pct >= 100
                              ? 'progress-fill--danger'
                              : pct >= 80
                                ? 'progress-fill--warning'
                                : '';
                          return `
                            <button type="button"
                              class="customer-list-item ${c.id === state.selectedId ? 'is-selected' : ''}"
                              data-select-customer="${escapeHtml(c.id)}"
                              role="option"
                              aria-selected="${c.id === state.selectedId}">
                              <div class="flex items-center justify-between gap-2 w-full">
                                <div class="text-left">
                                  <div class="font-semibold text-base">${escapeHtml(c.hoTen)}</div>
                                  <div class="text-xs text-muted font-mono">${escapeHtml(c.maKhachHang)} · ${escapeHtml(c.soDienThoai)}</div>
                                </div>
                                <div class="text-right">
                                  <div class="num font-bold ${c.tongNoHienTai > 0 ? 'text-danger' : 'text-success'}">
                                    ${escapeHtml(formatVnd(c.tongNoHienTai))}
                                  </div>
                                  <div class="text-xs text-muted">Hạn mức: ${escapeHtml(formatVnd(c.hanMucNo))}</div>
                                </div>
                              </div>
                              <div class="w-full mt-2">
                                <div class="progress-track">
                                  <div class="progress-fill ${fillClass}" style="width: ${pct}%"></div>
                                </div>
                                <div class="flex justify-between text-xs mt-1">
                                  <span class="${c.canhBaoHanMuc ? 'text-warning font-semibold' : 'text-muted'}">
                                    ${
                                      c.tongNoHienTai === 0
                                        ? 'Không có công nợ'
                                        : c.canhBaoHanMuc
                                          ? `Đã dùng ${c.tyLeSuDungHanMuc}% hạn mức (Cần lưu ý)`
                                          : `Đã dùng ${c.tyLeSuDungHanMuc}% hạn mức`
                                    }
                                  </span>
                                </div>
                              </div>
                            </button>
                          `;
                        })
                        .join('')}
                    </div>
                  `
              }
            </div>
          </div>

          <!-- Cột phải: Chi tiết công nợ & Phiếu thu -->
          <div class="flex-col gap-4">
            ${
              !detail
                ? `
                  <div class="card">
                    <div class="card-body">
                      <div class="empty-state">
                        <div class="empty-state-icon">${icon('wallet')}</div>
                        <h3>Chọn một khách hàng để xem công nợ</h3>
                        <p>Thông tin chi tiết các hóa đơn ghi nợ và lịch sử phiếu thu nợ sẽ hiển thị tại đây.</p>
                      </div>
                    </div>
                  </div>
                `
                : `
                  <div class="card">
                    <div class="card-header">
                      <div>
                        <h2>${escapeHtml(detail.customer.hoTen)} <span class="font-mono text-sm text-muted">(${escapeHtml(detail.customer.maKhachHang)})</span></h2>
                        <p class="text-sm text-muted">
                          SĐT: ${escapeHtml(detail.customer.soDienThoai)}
                          ${detail.customer.diaChi ? ` · ${escapeHtml(detail.customer.diaChi)}` : ''}
                        </p>
                      </div>
                      <div class="flex gap-2">
                        <button type="button" id="btn-edit-customer" class="btn btn-secondary btn-sm">
                          ${icon('edit')} <span>Sửa hồ sơ</span>
                        </button>
                        <button type="button" id="btn-collect-debt" class="btn btn-success btn-sm"
                          ${detail.customer.tongNoHienTai <= 0 ? 'disabled' : ''}>
                          ${icon('wallet')} <span>Lập phiếu thu nợ</span>
                        </button>
                      </div>
                    </div>
                    <div class="card-body flex-col gap-4">
                      <div class="stat-mini-grid">
                        <div class="stat-mini-card">
                          <span class="text-xs text-muted">Hạn mức nợ được cấp</span>
                          <strong class="text-lg num">${escapeHtml(formatVnd(detail.customer.hanMucNo))}</strong>
                        </div>
                        <div class="stat-mini-card">
                          <span class="text-xs text-muted">Tổng nợ hiện tại</span>
                          <strong class="text-lg num ${detail.customer.tongNoHienTai > 0 ? 'text-danger' : 'text-success'}">
                            ${escapeHtml(formatVnd(detail.customer.tongNoHienTai))}
                          </strong>
                        </div>
                      </div>

                      ${
                        detail.customer.tongNoHienTai === 0
                          ? `
                            <div class="alert alert-success">
                              <span class="alert-icon">${icon('checkCircle')}</span>
                              <div class="alert-body text-sm">Khách hàng không có công nợ cần thu.</div>
                            </div>
                          `
                          : detail.customer.canhBaoHanMuc
                            ? `
                              <div class="alert alert-warning">
                                <span class="alert-icon">${icon('warning')}</span>
                                <div class="alert-body text-sm">
                                  Công nợ hiện tại đã đạt <strong>${detail.customer.tyLeSuDungHanMuc}%</strong> hạn mức cho phép. Nên nhắc khách thanh toán trước khi ghi nợ thêm.
                                </div>
                              </div>
                            `
                            : ''
                      }

                      <div>
                        <h3 class="mb-2">Chi tiết công nợ theo hóa đơn (${detail.debtInvoices.length})</h3>
                        ${
                          detail.debtInvoices.length === 0
                            ? `<p class="text-sm text-muted">Khách hàng chưa có hóa đơn ghi nợ nào.</p>`
                            : `
                              <div class="table-wrap">
                                <table class="data-table">
                                  <thead>
                                    <tr>
                                      <th>Mã HĐ</th>
                                      <th>Ngày bán</th>
                                      <th class="num">Tổng tiền HĐ</th>
                                      <th class="num">Đã thanh toán</th>
                                      <th class="num">Còn nợ</th>
                                      <th>Trạng thái</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    ${detail.debtInvoices
                                      .map(
                                        (inv) => `
                                          <tr>
                                            <td class="font-mono font-semibold">${escapeHtml(inv.maHoaDon)}</td>
                                            <td class="text-sm">${escapeHtml(formatDateTime(inv.ngayTao))}</td>
                                            <td class="num">${escapeHtml(formatVnd(inv.tongThanhToan))}</td>
                                            <td class="num text-success">${escapeHtml(formatVnd(inv.daThanhToan))}</td>
                                            <td class="num font-bold ${inv.conNo > 0 ? 'text-danger' : ''}">${escapeHtml(formatVnd(inv.conNo))}</td>
                                            <td>${renderDebtStatusBadge(inv.trangThaiCongNo)}</td>
                                          </tr>
                                        `
                                      )
                                      .join('')}
                                  </tbody>
                                </table>
                              </div>
                            `
                        }
                      </div>

                      <div>
                        <h3 class="mb-2">Lịch sử phiếu thu nợ (${detail.debtReceipts.length})</h3>
                        ${
                          detail.debtReceipts.length === 0
                            ? `<p class="text-sm text-muted">Chưa có phiếu thu nợ nào được lập cho khách hàng này.</p>`
                            : `
                              <div class="table-wrap">
                                <table class="data-table">
                                  <thead>
                                    <tr>
                                      <th>Mã phiếu thu</th>
                                      <th>Thời gian thu</th>
                                      <th>Áp dụng cho</th>
                                      <th class="num">Số tiền thu</th>
                                      <th>Phương thức</th>
                                      <th>Người thu</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    ${detail.debtReceipts
                                      .map(
                                        (rec) => `
                                          <tr>
                                            <td class="font-mono font-semibold text-primary">${escapeHtml(rec.maPhieuThu)}</td>
                                            <td class="text-sm">${escapeHtml(formatDateTime(rec.ngayThu))}</td>
                                            <td class="text-sm">${escapeHtml(rec.maHoaDon)}</td>
                                            <td class="num font-bold text-success">${escapeHtml(formatVnd(rec.soTienThu))}</td>
                                            <td>
                                              <span class="badge ${rec.phuongThuc === 'CHUYEN_KHOAN' ? 'badge-info' : 'badge-neutral'}">
                                                ${rec.phuongThuc === 'CHUYEN_KHOAN' ? 'Chuyển khoản' : 'Tiền mặt'}
                                              </span>
                                            </td>
                                            <td class="text-secondary text-sm">${escapeHtml(rec.tenNguoiThu)}</td>
                                          </tr>
                                        `
                                      )
                                      .join('')}
                                  </tbody>
                                </table>
                              </div>
                            `
                        }
                      </div>
                    </div>
                  </div>
                `
            }
          </div>
        </div>
      </div>
    `;

    bindEvents(detail);
  }

  function bindEvents(detail) {
    const searchEl = container.querySelector('#cust-search');
    if (searchEl) {
      searchEl.addEventListener('input', (e) => {
        state.keyword = e.target.value;
        render();
        const nextSearch = container.querySelector('#cust-search');
        if (nextSearch) {
          nextSearch.focus();
          nextSearch.setSelectionRange(state.keyword.length, state.keyword.length);
        }
      });
    }

    const addBtn = container.querySelector('#btn-add-customer');
    if (addBtn) {
      addBtn.addEventListener('click', () => openCustomerModal(null));
    }

    container.querySelectorAll('[data-select-customer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedId = btn.dataset.selectCustomer;
        render();
      });
    });

    if (detail) {
      const editBtn = container.querySelector('#btn-edit-customer');
      if (editBtn) {
        editBtn.addEventListener('click', () => openCustomerModal(detail.customer));
      }
      const collectBtn = container.querySelector('#btn-collect-debt');
      if (collectBtn) {
        collectBtn.addEventListener('click', () => openCollectDebtModal(detail));
      }
    }
  }

  render();
  return null;
}
