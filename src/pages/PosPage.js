/**
 * Màn hình 2: Bán hàng & Thanh toán tại quầy (POS) — Bố cục 2 cột + Phím tắt F1, F2, F9, F10.
 */

import {
  calculateOrderTotals,
  createInvoice,
  getRecentInvoices,
  searchProducts,
  submitExceptionOrder,
} from '../services/posService.js';
import { createCustomer, getCustomers } from '../services/debtService.js';
import { getState } from '../services/storage.js';
import { formatVnd, parseNumber } from '../utils/format.js';
import {
  escapeHtml,
  formatShortcutBadge,
  openModal,
  showConfirmModal,
  showToast,
} from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { renderVietQrBoxHtml } from '../components/VietQrBox.js';
import { openInvoiceModal } from '../components/InvoiceModal.js';
import { openRecentInvoicesModal } from '../components/RecentInvoicesModal.js';

export function renderPosPage(container, { user }) {
  const isManager = user.vaiTro === 'QuanLy';

  const posState = {
    cart: [], // { hangHoaId, maHang, tenHang, donViTinh, donGia, soLuong, tonHienTai, tonToiThieu }
    searchKeyword: '',
    dropdownOpen: false,
    khachHangId: '',
    tyLeChietKhau: 0,
    phuongThucThanhToan: 'TIEN_MAT',
    tienKhachDua: '',
    daXacNhanChuyenKhoan: false,
    ghiChu: '',
    lastInvoiceId: getRecentInvoices()[0]?.id || null,
  };

  const refreshCartStockFromStore = () => {
    const products = getState().products;
    posState.cart = posState.cart
      .map((item) => {
        const p = products.find((x) => x.id === item.hangHoaId);
        if (!p) return null;
        return {
          ...item,
          donGia: p.giaBan,
          tonHienTai: p.tonHienTai,
          tonToiThieu: p.tonToiThieu,
          soLuong: Math.min(item.soLuong, Math.max(1, p.tonHienTai)),
        };
      })
      .filter((item) => item && item.tonHienTai > 0);
  };

  const addProductToCart = (product) => {
    if (!product) return;
    if (product.tonHienTai <= 0) {
      showToast(`Mặt hàng "${product.tenHang}" đã hết hàng trong kho.`, 'danger');
      return;
    }

    const existing = posState.cart.find((c) => c.hangHoaId === product.id);
    if (existing) {
      if (existing.soLuong + 1 > product.tonHienTai) {
        showToast(
          `Số lượng mua vượt quá tồn kho hiện tại (${product.tonHienTai}) của "${product.tenHang}".`,
          'warning'
        );
        return;
      }
      existing.soLuong += 1;
      existing.tonHienTai = product.tonHienTai;
    } else {
      posState.cart.push({
        hangHoaId: product.id,
        maHang: product.maHang,
        tenHang: product.tenHang,
        donViTinh: product.donViTinh,
        donGia: product.giaBan,
        soLuong: 1,
        tonHienTai: product.tonHienTai,
        tonToiThieu: product.tonToiThieu,
      });
    }

    posState.searchKeyword = '';
    posState.dropdownOpen = false;
    render();
    container.querySelector('#pos-search-input')?.focus();
  };

  const updateCartQty = (hangHoaId, nextQty) => {
    const item = posState.cart.find((c) => c.hangHoaId === hangHoaId);
    if (!item) return;
    const qty = Math.floor(Number(nextQty));
    if (!Number.isFinite(qty) || qty <= 0) {
      posState.cart = posState.cart.filter((c) => c.hangHoaId !== hangHoaId);
      render();
      return;
    }
    if (qty > item.tonHienTai) {
      showToast(
        `Số lượng mua vượt quá tồn kho hiện tại (${item.tonHienTai}) của "${item.tenHang}".`,
        'warning'
      );
      item.soLuong = item.tonHienTai;
    } else {
      item.soLuong = qty;
    }
    render();
  };

  const resetOrder = async (askConfirm = true) => {
    if (askConfirm && posState.cart.length > 0) {
      const { confirmed } = await showConfirmModal({
        title: 'Tạo đơn hàng mới',
        message: 'Giỏ hàng hiện tại đang có sản phẩm. Bạn có muốn xóa giỏ hàng để tạo đơn mới?',
        confirmText: 'Tạo đơn mới',
        variant: 'warning',
      });
      if (!confirmed) return;
    }
    posState.cart = [];
    posState.khachHangId = '';
    posState.tyLeChietKhau = 0;
    posState.phuongThucThanhToan = 'TIEN_MAT';
    posState.tienKhachDua = '';
    posState.daXacNhanChuyenKhoan = false;
    posState.ghiChu = '';
    render();
    container.querySelector('#pos-search-input')?.focus();
  };

  const openQuickAddCustomerModal = () => {
    const { config } = getState();
    const { backdrop, close } = openModal({
      title: 'Thêm nhanh hồ sơ khách quen',
      size: 'sm',
      bodyHtml: `
        <form id="quick-add-customer-form" class="flex-col gap-3" novalidate>
          <div id="quick-cust-error" class="alert alert-danger hidden" role="alert"></div>
          <div class="form-group">
            <label class="form-label" for="qc-name">Họ và tên<span class="required">*</span></label>
            <input type="text" id="qc-name" class="form-input" placeholder="VD: Nguyễn Văn An" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="qc-phone">Số điện thoại<span class="required">*</span></label>
            <input type="tel" id="qc-phone" class="form-input" placeholder="VD: 0912345678" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="qc-address">Địa chỉ</label>
            <input type="text" id="qc-address" class="form-input" placeholder="Số nhà, đường, quận..." />
          </div>
          <div class="form-group">
            <label class="form-label" for="qc-limit">Hạn mức nợ (VNĐ)</label>
            <input
              type="number"
              id="qc-limit"
              class="form-input num"
              value="${config.defaultCustomerCreditLimit}"
              ${isManager ? '' : 'readonly'}
            />
            ${
              isManager
                ? ''
                : '<span class="field-hint">Hạn mức mặc định do Quản lý quy định (Thu ngân không được sửa).</span>'
            }
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Hủy bỏ</button>
        <button type="submit" form="quick-add-customer-form" class="btn btn-primary">Lưu khách hàng</button>
      `,
    });

    backdrop.querySelector('#quick-add-customer-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const errBox = backdrop.querySelector('#quick-cust-error');
      const res = createCustomer({
        hoTen: backdrop.querySelector('#qc-name').value,
        soDienThoai: backdrop.querySelector('#qc-phone').value,
        diaChi: backdrop.querySelector('#qc-address').value,
        hanMucNo: isManager ? backdrop.querySelector('#qc-limit').value : undefined,
      });
      if (!res.ok) {
        errBox.textContent = res.error;
        errBox.classList.remove('hidden');
        return;
      }
      posState.khachHangId = res.data.id;
      showToast(`Đã thêm khách hàng ${res.data.hoTen} (${res.data.maKhachHang}).`, 'success');
      close();
      render();
    });
  };

  const getOrderAnalysis = () => {
    const customers = getCustomers();
    const selectedCustomer = customers.find((c) => c.id === posState.khachHangId) || null;
    const totals = calculateOrderTotals({
      items: posState.cart,
      tyLeChietKhau: posState.tyLeChietKhau,
    });
    const projectedDebt = selectedCustomer
      ? selectedCustomer.tongNoHienTai + totals.tongThanhToan
      : 0;
    const isOverCreditLimit =
      posState.phuongThucThanhToan === 'GHI_NO' &&
      selectedCustomer &&
      projectedDebt > selectedCustomer.hanMucNo;
    const needsDiscountApproval = !isManager && totals.vuotNguongChietKhau;
    const needsCreditApproval = !isManager && Boolean(isOverCreditLimit);
    const needsApproval = needsDiscountApproval || needsCreditApproval;

    const cashNumber = parseNumber(posState.tienKhachDua, 0);
    const cashChange = cashNumber - totals.tongThanhToan;

    return {
      customers,
      selectedCustomer,
      totals,
      projectedDebt,
      isOverCreditLimit,
      needsDiscountApproval,
      needsCreditApproval,
      needsApproval,
      cashNumber,
      cashChange,
    };
  };

  const handleCheckoutOrSubmitException = async () => {
    if (posState.cart.length === 0) {
      showToast('Giỏ hàng đang trống. Nhấn F2 để tìm và thêm sản phẩm.', 'warning');
      container.querySelector('#pos-search-input')?.focus();
      return;
    }

    const analysis = getOrderAnalysis();
    const payload = {
      items: posState.cart.map((c) => ({ hangHoaId: c.hangHoaId, soLuong: c.soLuong })),
      khachHangId: posState.khachHangId || null,
      tyLeChietKhau: posState.tyLeChietKhau,
      phuongThucThanhToan: posState.phuongThucThanhToan,
      tienKhachDua: analysis.cashNumber,
      daXacNhanChuyenKhoan: posState.daXacNhanChuyenKhoan,
      ghiChu: posState.ghiChu,
    };

    if (analysis.needsApproval) {
      const loaiYeuCau = analysis.needsCreditApproval
        ? 'NO_VUOT_HAN_MUC'
        : 'CHIET_KHAU_VUOT_MUC';
      const title =
        loaiYeuCau === 'NO_VUOT_HAN_MUC'
          ? 'Gửi Quản lý duyệt nợ vượt hạn mức'
          : 'Gửi Quản lý duyệt chiết khấu vượt mức';
      const { confirmed, value } = await showConfirmModal({
        title,
        message:
          loaiYeuCau === 'NO_VUOT_HAN_MUC'
            ? `Khách hàng ${analysis.selectedCustomer.hoTen} sẽ có tổng nợ ${formatVnd(analysis.projectedDebt)} vượt hạn mức ${formatVnd(analysis.selectedCustomer.hanMucNo)}. Đơn hàng sẽ chuyển Quản lý duyệt trước khi trừ kho.`
            : `Mức chiết khấu ${analysis.totals.tyLeChietKhau}% vượt ngưỡng tối đa ${analysis.totals.maxCashierDiscountPercent}% của Thu ngân. Vui lòng nhập lý do gửi Quản lý duyệt.`,
        confirmText: 'Gửi duyệt ngay',
        variant: 'warning',
        requireInput: true,
        inputLabel: 'Lý do đề nghị duyệt',
        inputPlaceholder: 'VD: Khách mua số lượng lớn, khách quen hẹn trả cuối tuần...',
      });
      if (!confirmed) return;

      const res = submitExceptionOrder({ ...payload, loaiYeuCau, lyDoGui: value });
      if (!res.ok) {
        showToast(res.error, 'danger');
        return;
      }
      showToast(
        `Đã gửi yêu cầu ${res.data.maYeuCau} lên Quản lý phê duyệt. Giỏ hàng đã được làm mới.`,
        'success',
        4500
      );
      await resetOrder(false);
      return;
    }

    const res = createInvoice(payload);
    if (!res.ok) {
      showToast(res.error, 'danger');
      return;
    }

    posState.lastInvoiceId = res.data.id;
    showToast(`Đã chốt hóa đơn ${res.data.maHoaDon} thành công!`, 'success');
    await resetOrder(false);
    openInvoiceModal(res.data.id);
  };

  const handlePrintShortcut = () => {
    if (!posState.lastInvoiceId) {
      showToast('Chưa có hóa đơn nào để in. Vui lòng chốt đơn trước.', 'info');
      return;
    }
    openInvoiceModal(posState.lastInvoiceId);
  };

  const renderSearchDropdown = () => {
    const wrap = container.querySelector('#pos-search-dropdown-host');
    if (!wrap) return;
    if (!posState.dropdownOpen) {
      wrap.innerHTML = '';
      return;
    }
    const results = searchProducts(posState.searchKeyword).slice(0, 10);
    if (results.length === 0) {
      wrap.innerHTML = `
        <div class="search-dropdown">
          <div class="empty-state" style="padding: 20px;">
            <div class="empty-state-title">Không tìm thấy mặt hàng</div>
            <div class="empty-state-desc">Không có sản phẩm khớp "${escapeHtml(posState.searchKeyword)}".</div>
          </div>
        </div>
      `;
      return;
    }
    wrap.innerHTML = `
      <div class="search-dropdown" role="listbox" aria-label="Gợi ý mặt hàng">
        ${results
          .map((p) => {
            const outOfStock = p.tonHienTai <= 0;
            const lowStock = p.tonHienTai > 0 && p.tonHienTai <= p.tonToiThieu;
            return `
              <button
                type="button"
                class="search-dropdown-item"
                data-add-product="${escapeHtml(p.id)}"
                ${outOfStock ? 'disabled' : ''}
              >
                <div class="flex-1" style="min-width:0;">
                  <div class="font-semibold truncate">${escapeHtml(p.tenHang)}</div>
                  <div class="text-xs text-muted">
                    <span class="mono">${escapeHtml(p.maHang)}</span>
                    ${p.maVach ? ` • <span class="mono">${escapeHtml(p.maVach)}</span>` : ''}
                    • ĐVT: ${escapeHtml(p.donViTinh)}
                  </div>
                </div>
                <div class="text-right">
                  <div class="font-bold text-brand num">${escapeHtml(formatVnd(p.giaBan))}</div>
                  <div class="text-xs ${outOfStock ? 'text-danger font-semibold' : lowStock ? 'text-warning font-semibold' : 'text-muted'}">
                    ${outOfStock ? 'Hết hàng' : `Tồn: ${p.tonHienTai}`}
                  </div>
                </div>
              </button>
            `;
          })
          .join('')}
      </div>
    `;

    wrap.querySelectorAll('[data-add-product]').forEach((btn) => {
      btn.addEventListener('mousedown', (e) => {
        e.preventDefault();
        const id = btn.getAttribute('data-add-product');
        const p = searchProducts('').find((x) => x.id === id);
        addProductToCart(p);
      });
    });
  };

  const render = () => {
    refreshCartStockFromStore();
    const { config } = getState();
    const analysis = getOrderAnalysis();
    const {
      customers,
      selectedCustomer,
      totals,
      projectedDebt,
      isOverCreditLimit,
      needsDiscountApproval,
      needsCreditApproval,
      needsApproval,
      cashNumber,
      cashChange,
    } = analysis;

    const lowStockWarnings = posState.cart.filter(
      (item) => item.tonHienTai - item.soLuong <= item.tonToiThieu
    );

    const canSubmitDirect =
      posState.cart.length > 0 &&
      (posState.phuongThucThanhToan !== 'TIEN_MAT' || cashNumber >= totals.tongThanhToan) &&
      (posState.phuongThucThanhToan !== 'CHUYEN_KHOAN' || posState.daXacNhanChuyenKhoan) &&
      (posState.phuongThucThanhToan !== 'GHI_NO' || Boolean(selectedCustomer));

    container.innerHTML = `
      <div class="pos-grid">
        <!-- CỘT TRÁI: TÌM HÀNG, CẢNH BÁO TỒN THẤP & GIỎ HÀNG -->
        <section class="pos-left" aria-label="Tìm hàng và giỏ hàng">
          <div class="card">
            <div class="card-body card-body--compact">
              <div class="flex items-center gap-2">
                <div class="search-box-wrap flex-1">
                  <div class="input-with-icon">
                    <span class="input-icon-left">${icon('search')}</span>
                    <input
                      type="text"
                      id="pos-search-input"
                      class="form-input"
                      placeholder="Tìm theo mã hàng, tên hàng hoặc quét mã vạch... [F2]"
                      value="${escapeHtml(posState.searchKeyword)}"
                      autocomplete="off"
                      aria-label="Tìm theo mã hàng, tên hàng hoặc mã vạch"
                    />
                  </div>
                  <div id="pos-search-dropdown-host"></div>
                </div>
                <button type="button" class="btn btn-secondary" id="btn-open-recent-invoices">
                  ${icon('receipt')}
                  <span>Hóa đơn gần đây</span>
                </button>
              </div>
            </div>
          </div>

          ${
            lowStockWarnings.length > 0
              ? `
                <div class="alert alert-warning" role="alert">
                  <span class="alert-icon">${icon('warning')}</span>
                  <div class="alert-body">
                    <div class="alert-title">Cảnh báo tồn kho dưới mức tối thiểu sau đơn này</div>
                    <div>
                      ${lowStockWarnings
                        .map(
                          (w) =>
                            `<strong>${escapeHtml(w.tenHang)}</strong> (còn dự kiến ${w.tonHienTai - w.soLuong} / tối thiểu ${w.tonToiThieu})`
                        )
                        .join(' • ')}
                    </div>
                  </div>
                </div>
              `
              : ''
          }

          <div class="card pos-cart-card">
            <div class="card-header">
              <div class="flex items-center gap-2">
                <h2>Giỏ hàng hiện tại</h2>
                <span class="badge badge-primary">${posState.cart.length} mặt hàng</span>
              </div>
              ${
                posState.cart.length > 0
                  ? `<button type="button" class="btn btn-ghost btn-sm text-danger" id="btn-clear-cart">Xóa giỏ</button>`
                  : ''
              }
            </div>

            <div class="table-wrap table-scroll-y flex-1">
              ${
                posState.cart.length === 0
                  ? `
                    <div class="empty-state">
                      <div class="empty-state-icon">${icon('cart')}</div>
                      <div class="empty-state-title">Giỏ hàng đang trống</div>
                      <div class="empty-state-desc">
                        Nhấn phím <strong>F2</strong> hoặc gõ tên hàng, mã hàng, mã vạch vào ô tìm kiếm phía trên để bắt đầu bán hàng.
                      </div>
                      <button type="button" class="btn btn-primary btn-sm mt-2" id="btn-empty-focus-search">
                        ${icon('search')}
                        <span>Tìm mặt hàng ngay</span>
                      </button>
                    </div>
                  `
                  : `
                    <table class="data-table">
                      <thead>
                        <tr>
                          <th style="width: 44px;">STT</th>
                          <th>Tên mặt hàng</th>
                          <th style="width: 68px;">ĐVT</th>
                          <th style="width: 122px;" class="num-center">Số lượng</th>
                          <th class="num">Đơn giá</th>
                          <th class="num">Thành tiền</th>
                          <th style="width: 44px;"></th>
                        </tr>
                      </thead>
                      <tbody>
                        ${posState.cart
                          .map((item, idx) => {
                            const remaining = item.tonHienTai - item.soLuong;
                            const isLow = remaining <= item.tonToiThieu;
                            return `
                              <tr class="${isLow ? 'is-warning-row' : ''}">
                                <td class="num-center text-muted">${idx + 1}</td>
                                <td>
                                  <div class="font-semibold">${escapeHtml(item.tenHang)}</div>
                                  <div class="text-xs text-muted">
                                    <span class="mono">${escapeHtml(item.maHang)}</span> • Tồn kho: ${item.tonHienTai}
                                    ${isLow ? '<span class="text-warning font-semibold"> • Sắp hết</span>' : ''}
                                  </div>
                                </td>
                                <td>${escapeHtml(item.donViTinh)}</td>
                                <td class="num-center">
                                  <div class="qty-stepper">
                                    <button type="button" class="qty-btn" data-qty-dec="${escapeHtml(item.hangHoaId)}" aria-label="Giảm số lượng ${escapeHtml(item.tenHang)}">−</button>
                                    <input
                                      type="number"
                                      class="qty-input"
                                      min="1"
                                      max="${item.tonHienTai}"
                                      value="${item.soLuong}"
                                      data-qty-input="${escapeHtml(item.hangHoaId)}"
                                      aria-label="Số lượng ${escapeHtml(item.tenHang)}"
                                    />
                                    <button type="button" class="qty-btn" data-qty-inc="${escapeHtml(item.hangHoaId)}" aria-label="Tăng số lượng ${escapeHtml(item.tenHang)}">+</button>
                                  </div>
                                </td>
                                <td class="num">${escapeHtml(formatVnd(item.donGia))}</td>
                                <td class="num font-bold">${escapeHtml(formatVnd(item.donGia * item.soLuong))}</td>
                                <td>
                                  <button
                                    type="button"
                                    class="btn btn-ghost btn-icon-sm text-danger"
                                    data-remove-item="${escapeHtml(item.hangHoaId)}"
                                    aria-label="Xóa ${escapeHtml(item.tenHang)} khỏi giỏ"
                                    title="Xóa dòng"
                                  >
                                    ${icon('trash')}
                                  </button>
                                </td>
                              </tr>
                            `;
                          })
                          .join('')}
                      </tbody>
                    </table>
                  `
              }
            </div>

            <div class="pos-shortcut-bar">
              <span>${formatShortcutBadge('F1')} Đơn mới</span>
              <span>${formatShortcutBadge('F2')} Tìm hàng</span>
              <span>${formatShortcutBadge('F9')} Thanh toán & Chốt đơn</span>
              <span>${formatShortcutBadge('F10')} In hóa đơn</span>
            </div>
          </div>
        </section>

        <!-- CỘT PHẢI: KHÁCH HÀNG, TỔNG KẾT & THANH TOÁN -->
        <aside class="pos-right" aria-label="Thông tin thanh toán">
          <div class="card">
            <div class="card-body card-body--compact flex-col gap-3">
              <div class="form-group">
                <label class="form-label" for="pos-customer-select">Khách hàng</label>
                <div class="flex items-center gap-2">
                  <select id="pos-customer-select" class="form-select flex-1">
                    <option value="">Khách lẻ (vãng lai)</option>
                    ${customers
                      .map(
                        (c) => `
                          <option value="${escapeHtml(c.id)}" ${posState.khachHangId === c.id ? 'selected' : ''}>
                            ${escapeHtml(c.hoTen)} — ${escapeHtml(c.soDienThoai)}
                          </option>
                        `
                      )
                      .join('')}
                  </select>
                  <button
                    type="button"
                    class="btn btn-secondary btn-icon"
                    id="btn-quick-add-customer"
                    aria-label="Thêm nhanh khách quen"
                    title="Thêm nhanh hồ sơ khách quen"
                  >
                    ${icon('userPlus')}
                  </button>
                </div>
              </div>

              ${
                selectedCustomer
                  ? `
                    <div class="flex items-center justify-between gap-2 text-xs" style="padding: 8px 10px; background: var(--bg-subtle); border-radius: var(--radius-md); border: 1px solid var(--border-default);">
                      <div>
                        <span class="text-muted">Nợ hiện tại:</span>
                        <strong class="num ${selectedCustomer.tongNoHienTai > 0 ? 'text-danger' : 'text-success'}">${escapeHtml(formatVnd(selectedCustomer.tongNoHienTai))}</strong>
                      </div>
                      <div>
                        <span class="text-muted">Hạn mức:</span>
                        <strong class="num">${escapeHtml(formatVnd(selectedCustomer.hanMucNo))}</strong>
                      </div>
                    </div>
                  `
                  : ''
              }

              <div class="flex-col gap-1">
                <div class="pos-summary-row">
                  <span class="text-secondary">Tạm tính</span>
                  <span class="num font-semibold">${escapeHtml(formatVnd(totals.tamTinh))}</span>
                </div>
                <div class="pos-summary-row">
                  <label for="pos-discount-input" class="text-secondary">Chiết khấu (%)</label>
                  <div class="flex items-center gap-2">
                    <input
                      type="number"
                      id="pos-discount-input"
                      class="form-input num"
                      style="width: 78px; min-height: 34px; padding: 4px 8px;"
                      min="0"
                      max="100"
                      step="0.5"
                      value="${posState.tyLeChietKhau}"
                    />
                    <span class="num text-danger font-medium">-${escapeHtml(formatVnd(totals.tienChietKhau))}</span>
                  </div>
                </div>

                ${
                  needsDiscountApproval
                    ? `
                      <div class="alert alert-warning mt-1" role="alert">
                        <span class="alert-icon">${icon('warning')}</span>
                        <div class="alert-body text-xs">
                          <strong>Vượt mức chiết khấu quy định (${totals.maxCashierDiscountPercent}%) — Cần Quản lý duyệt</strong>
                        </div>
                      </div>
                    `
                    : ''
                }

                <div class="pos-summary-total">
                  <span class="pos-summary-total-label">TỔNG THANH TOÁN</span>
                  <span class="pos-summary-total-value">${escapeHtml(formatVnd(totals.tongThanhToan))}</span>
                </div>
              </div>

              <div class="form-group">
                <span class="form-label">Hình thức thanh toán</span>
                <div class="payment-tabs" role="tablist">
                  <button type="button" class="payment-tab ${posState.phuongThucThanhToan === 'TIEN_MAT' ? 'active' : ''}" data-pay-method="TIEN_MAT">
                    Tiền mặt
                  </button>
                  <button type="button" class="payment-tab ${posState.phuongThucThanhToan === 'CHUYEN_KHOAN' ? 'active' : ''}" data-pay-method="CHUYEN_KHOAN">
                    VietQR
                  </button>
                  <button type="button" class="payment-tab ${posState.phuongThucThanhToan === 'GHI_NO' ? 'active' : ''}" data-pay-method="GHI_NO">
                    Ghi nợ
                  </button>
                </div>
              </div>

              ${
                posState.phuongThucThanhToan === 'TIEN_MAT'
                  ? `
                    <div class="form-group">
                      <label class="form-label" for="pos-cash-input">Tiền khách đưa (VNĐ)</label>
                      <input
                        type="number"
                        id="pos-cash-input"
                        class="form-input num font-semibold"
                        min="0"
                        step="1000"
                        placeholder="Nhập số tiền khách đưa..."
                        value="${escapeHtml(posState.tienKhachDua)}"
                      />
                      <div class="quick-cash-chips">
                        <button type="button" class="cash-chip" data-quick-cash="${totals.tongThanhToan}">Vừa đủ</button>
                        <button type="button" class="cash-chip" data-quick-cash="100000">100.000</button>
                        <button type="button" class="cash-chip" data-quick-cash="200000">200.000</button>
                        <button type="button" class="cash-chip" data-quick-cash="500000">500.000</button>
                      </div>
                    </div>
                    <div class="flex items-center justify-between text-sm" style="padding: 8px 12px; border-radius: var(--radius-md); background: ${cashChange >= 0 ? 'var(--color-success-soft)' : 'var(--color-danger-soft)'};">
                      <span class="${cashChange >= 0 ? 'text-success' : 'text-danger'} font-medium">
                        ${cashChange >= 0 ? 'Tiền thừa trả khách:' : 'Còn thiếu:'}
                      </span>
                      <strong class="num ${cashChange >= 0 ? 'text-success' : 'text-danger'}">
                        ${escapeHtml(formatVnd(Math.abs(cashChange)))}
                      </strong>
                    </div>
                  `
                  : ''
              }

              ${
                posState.phuongThucThanhToan === 'CHUYEN_KHOAN'
                  ? `
                    ${renderVietQrBoxHtml({
                      bankInfo: config.bankInfo,
                      amount: totals.tongThanhToan,
                      transferNote: `TT DON HANG ${selectedCustomer ? selectedCustomer.maKhachHang : 'KHACH LE'}`,
                    })}
                    <label class="confirm-check-box ${posState.daXacNhanChuyenKhoan ? 'is-checked' : ''}">
                      <input type="checkbox" id="pos-confirm-qr" ${posState.daXacNhanChuyenKhoan ? 'checked' : ''} />
                      <span>Xác nhận đã nhận chuyển khoản tại quầy</span>
                    </label>
                  `
                  : ''
              }

              ${
                posState.phuongThucThanhToan === 'GHI_NO'
                  ? !selectedCustomer
                    ? `
                      <div class="alert alert-danger" role="alert">
                        <span class="alert-icon">${icon('warning')}</span>
                        <div class="alert-body text-xs">
                          Hình thức <strong>Ghi nợ</strong> chỉ áp dụng cho <strong>Khách quen có hồ sơ</strong>. Vui lòng chọn khách ở trên hoặc bấm nút <strong>(+)</strong> để tạo hồ sơ mới.
                        </div>
                      </div>
                    `
                    : `
                      <div class="flex-col gap-2" style="padding: 10px 12px; background: var(--bg-subtle); border: 1px solid var(--border-default); border-radius: var(--radius-md); font-size: var(--text-sm);">
                        <div class="flex justify-between">
                          <span class="text-muted">Nợ hiện tại:</span>
                          <span class="num font-medium">${escapeHtml(formatVnd(selectedCustomer.tongNoHienTai))}</span>
                        </div>
                        <div class="flex justify-between">
                          <span class="text-muted">Nợ dự kiến sau đơn này:</span>
                          <strong class="num ${isOverCreditLimit ? 'text-danger' : 'text-primary'}">${escapeHtml(formatVnd(projectedDebt))}</strong>
                        </div>
                        <div class="flex justify-between">
                          <span class="text-muted">Hạn mức nợ:</span>
                          <span class="num font-medium">${escapeHtml(formatVnd(selectedCustomer.hanMucNo))}</span>
                        </div>
                      </div>
                      ${
                        isOverCreditLimit
                          ? `
                            <div class="alert alert-danger" role="alert">
                              <span class="alert-icon">${icon('warning')}</span>
                              <div class="alert-body text-xs">
                                <strong>Vượt hạn mức ${escapeHtml(formatVnd(projectedDebt - selectedCustomer.hanMucNo))}!</strong>
                                ${
                                  isManager
                                    ? ' Bạn đang thao tác với quyền Quản lý nên có thể chốt trực tiếp.'
                                    : ' Thu ngân cần gửi Quản lý phê duyệt nợ vượt hạn mức.'
                                }
                              </div>
                            </div>
                          `
                          : ''
                      }
                    `
                  : ''
              }

              <div class="flex-col gap-2 mt-1">
                ${
                  needsApproval
                    ? `
                      <button
                        type="button"
                        class="btn btn-warning btn-lg btn-block"
                        id="btn-pos-submit"
                        ${posState.cart.length === 0 ? 'disabled' : ''}
                      >
                        <span>${needsCreditApproval ? 'Gửi Quản lý duyệt nợ vượt mức' : 'Gửi Quản lý duyệt đơn'}</span>
                        ${formatShortcutBadge('F9')}
                      </button>
                    `
                    : `
                      <button
                        type="button"
                        class="btn btn-primary btn-lg btn-block"
                        id="btn-pos-submit"
                        ${!canSubmitDirect ? 'disabled' : ''}
                      >
                        <span>Thanh toán & Chốt đơn</span>
                        ${formatShortcutBadge('F9')}
                      </button>
                    `
                }

                <div class="form-grid-2" style="gap: var(--space-2);">
                  <button type="button" class="btn btn-secondary" id="btn-pos-new">
                    <span>Đơn mới</span>
                    ${formatShortcutBadge('F1')}
                  </button>
                  <button type="button" class="btn btn-secondary" id="btn-pos-print">
                    ${icon('printer')}
                    <span>In hóa đơn</span>
                    ${formatShortcutBadge('F10')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    `;

    bindEvents();
    renderSearchDropdown();
  };

  const bindEvents = () => {
    const searchInput = container.querySelector('#pos-search-input');
    searchInput?.addEventListener('input', (e) => {
      posState.searchKeyword = e.target.value;
      posState.dropdownOpen = true;
      renderSearchDropdown();
    });
    searchInput?.addEventListener('focus', () => {
      posState.dropdownOpen = true;
      renderSearchDropdown();
    });
    searchInput?.addEventListener('blur', () => {
      window.setTimeout(() => {
        posState.dropdownOpen = false;
        renderSearchDropdown();
      }, 160);
    });
    searchInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const matches = searchProducts(posState.searchKeyword).filter((p) => p.tonHienTai > 0);
        if (matches.length > 0) {
          addProductToCart(matches[0]);
        } else {
          showToast('Không tìm thấy mặt hàng còn tồn khớp từ khóa.', 'warning');
        }
      }
    });

    container.querySelector('#btn-empty-focus-search')?.addEventListener('click', () => {
      searchInput?.focus();
    });

    container.querySelector('#btn-open-recent-invoices')?.addEventListener('click', () => {
      openRecentInvoicesModal();
    });

    container.querySelector('#btn-clear-cart')?.addEventListener('click', () => resetOrder(true));

    container.querySelectorAll('[data-qty-dec]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-qty-dec');
        const item = posState.cart.find((c) => c.hangHoaId === id);
        if (item) updateCartQty(id, item.soLuong - 1);
      });
    });

    container.querySelectorAll('[data-qty-inc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-qty-inc');
        const item = posState.cart.find((c) => c.hangHoaId === id);
        if (item) updateCartQty(id, item.soLuong + 1);
      });
    });

    container.querySelectorAll('[data-qty-input]').forEach((inp) => {
      inp.addEventListener('change', (e) => {
        updateCartQty(inp.getAttribute('data-qty-input'), e.target.value);
      });
    });

    container.querySelectorAll('[data-remove-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-remove-item');
        posState.cart = posState.cart.filter((c) => c.hangHoaId !== id);
        render();
      });
    });

    container.querySelector('#pos-customer-select')?.addEventListener('change', (e) => {
      posState.khachHangId = e.target.value;
      render();
    });

    container.querySelector('#btn-quick-add-customer')?.addEventListener('click', openQuickAddCustomerModal);

    container.querySelector('#pos-discount-input')?.addEventListener('change', (e) => {
      const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
      posState.tyLeChietKhau = val;
      render();
    });

    container.querySelectorAll('[data-pay-method]').forEach((btn) => {
      btn.addEventListener('click', () => {
        posState.phuongThucThanhToan = btn.getAttribute('data-pay-method');
        if (posState.phuongThucThanhToan === 'TIEN_MAT' && !posState.tienKhachDua) {
          const { totals } = getOrderAnalysis();
          if (totals.tongThanhToan > 0) {
            posState.tienKhachDua = String(totals.tongThanhToan);
          }
        }
        render();
      });
    });

    container.querySelector('#pos-cash-input')?.addEventListener('input', (e) => {
      posState.tienKhachDua = e.target.value;
      const analysis = getOrderAnalysis();
      const submitBtn = container.querySelector('#btn-pos-submit');
      if (submitBtn && !analysis.needsApproval) {
        submitBtn.disabled = !(
          posState.cart.length > 0 && analysis.cashNumber >= analysis.totals.tongThanhToan
        );
      }
      // Cập nhật hiển thị tiền thừa nhẹ nhàng không mất focus
      const cashDisplay = e.target.closest('.card-body')?.querySelector('.quick-cash-chips')?.parentElement?.nextElementSibling;
      if (cashDisplay) {
        const ok = analysis.cashChange >= 0;
        cashDisplay.style.background = ok ? 'var(--color-success-soft)' : 'var(--color-danger-soft)';
        cashDisplay.innerHTML = `
          <span class="${ok ? 'text-success' : 'text-danger'} font-medium">${ok ? 'Tiền thừa trả khách:' : 'Còn thiếu:'}</span>
          <strong class="num ${ok ? 'text-success' : 'text-danger'}">${escapeHtml(formatVnd(Math.abs(analysis.cashChange)))}</strong>
        `;
      }
    });

    container.querySelectorAll('[data-quick-cash]').forEach((chip) => {
      chip.addEventListener('click', () => {
        posState.tienKhachDua = chip.getAttribute('data-quick-cash');
        render();
      });
    });

    container.querySelector('#pos-confirm-qr')?.addEventListener('change', (e) => {
      posState.daXacNhanChuyenKhoan = e.target.checked;
      render();
    });

    container.querySelector('#btn-pos-submit')?.addEventListener('click', handleCheckoutOrSubmitException);
    container.querySelector('#btn-pos-new')?.addEventListener('click', () => resetOrder(true));
    container.querySelector('#btn-pos-print')?.addEventListener('click', handlePrintShortcut);
  };

  // Phím tắt toàn cục cho màn hình POS: F1, F2, F9, F10
  const onKeyDown = (e) => {
    // Bỏ qua nếu đang có modal mở (trừ khi modal tự xử lý F10)
    if (document.querySelector('.modal-backdrop')) return;
    if (e.key === 'F1') {
      e.preventDefault();
      resetOrder(true);
    } else if (e.key === 'F2') {
      e.preventDefault();
      const input = container.querySelector('#pos-search-input');
      input?.focus();
      input?.select();
    } else if (e.key === 'F9') {
      e.preventDefault();
      handleCheckoutOrSubmitException();
    } else if (e.key === 'F10') {
      e.preventDefault();
      handlePrintShortcut();
    }
  };

  window.addEventListener('keydown', onKeyDown);
  render();

  return () => {
    window.removeEventListener('keydown', onKeyDown);
  };
}
