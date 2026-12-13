/**
 * Modal danh sách hóa đơn gần đây: hỗ trợ Xem & In lại ("Bản in lại") và Gửi yêu cầu hủy/trả hàng.
 */

import { getRecentInvoices, requestCancelInvoice } from '../services/posService.js';
import { formatDateTime, formatVnd } from '../utils/format.js';
import { escapeHtml, showConfirmModal, showToast } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { openInvoiceModal } from './InvoiceModal.js';

const STATUS_BADGE = {
  HOAN_THANH: { label: 'Hoàn thành', cls: 'badge-success' },
  CHO_DUYET: { label: 'Chờ duyệt', cls: 'badge-warning' },
  DA_HUY: { label: 'Đã hủy', cls: 'badge-danger' },
};

const PAYMENT_SHORT = {
  TIEN_MAT: 'Tiền mặt',
  CHUYEN_KHOAN: 'Chuyển khoản',
  GHI_NO: 'Ghi nợ',
};

export function openRecentInvoicesModal() {
  let keyword = '';
  let statusFilter = '';
  const modalId = `recent-inv-${Date.now()}`;

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';

  const close = () => {
    document.removeEventListener('keydown', onKeyDown);
    if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  };

  const renderTable = () => {
    const tbody = backdrop.querySelector('#recent-invoices-tbody');
    if (!tbody) return;
    const list = getRecentInvoices({ trangThai: statusFilter, keyword });

    if (list.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7">
            <div class="empty-state">
              <div class="empty-state-icon">${icon('receipt')}</div>
              <div class="empty-state-title">Không tìm thấy hóa đơn phù hợp</div>
              <div class="empty-state-desc">Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái.</div>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = list
      .map((inv) => {
        const st = STATUS_BADGE[inv.trangThai] || { label: inv.trangThai, cls: 'badge-neutral' };
        return `
          <tr>
            <td>
              <div class="mono font-semibold">${escapeHtml(inv.maHoaDon)}</div>
              <div class="text-xs text-muted">${escapeHtml(formatDateTime(inv.ngayTao))}</div>
            </td>
            <td>
              <div class="font-medium">${escapeHtml(inv.tenKhachHang)}</div>
              ${inv.soDienThoaiKhach ? `<div class="text-xs text-muted">${escapeHtml(inv.soDienThoaiKhach)}</div>` : ''}
            </td>
            <td>${escapeHtml(PAYMENT_SHORT[inv.phuongThucThanhToan] || inv.phuongThucThanhToan)}</td>
            <td class="num font-semibold">${escapeHtml(formatVnd(inv.tongThanhToan))}</td>
            <td class="num-center">
              ${
                inv.soLanIn > 0
                  ? `<span class="badge badge-info">${inv.soLanIn} lần</span>`
                  : `<span class="text-xs text-muted">Chưa in</span>`
              }
            </td>
            <td><span class="badge ${st.cls}">${escapeHtml(st.label)}</span></td>
            <td>
              <div class="flex items-center justify-end gap-2">
                <button type="button" class="btn btn-secondary btn-sm" data-print-inv="${escapeHtml(inv.id)}">
                  ${icon('printer')}
                  <span>${inv.soLanIn > 0 ? 'In lại' : 'Xem & In'}</span>
                </button>
                ${
                  inv.trangThai === 'HOAN_THANH'
                    ? `
                      <button type="button" class="btn btn-danger-outline btn-sm" data-cancel-inv="${escapeHtml(inv.id)}" data-inv-code="${escapeHtml(inv.maHoaDon)}">
                        Yêu cầu hủy
                      </button>
                    `
                    : ''
                }
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    tbody.querySelectorAll('[data-print-inv]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openInvoiceModal(btn.getAttribute('data-print-inv'), {
          onPrinted: () => renderTable(),
        });
      });
    });

    tbody.querySelectorAll('[data-cancel-inv]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const invId = btn.getAttribute('data-cancel-inv');
        const invCode = btn.getAttribute('data-inv-code');
        const { confirmed, value } = await showConfirmModal({
          title: `Gửi yêu cầu hủy hóa đơn ${invCode}`,
          message:
            'Thu ngân không được tự xóa hóa đơn đã chốt. Yêu cầu sẽ được chuyển lên Quản lý phê duyệt trước khi hoàn kho và điều chỉnh công nợ.',
          confirmText: 'Gửi Quản lý duyệt',
          variant: 'danger',
          requireInput: true,
          inputLabel: 'Lý do hủy / trả hàng',
          inputPlaceholder: 'VD: Khách đổi sang mặt hàng khác, nhầm số lượng...',
        });
        if (!confirmed) return;
        const res = requestCancelInvoice(invId, value);
        if (!res.ok) {
          showToast(res.error, 'danger');
          return;
        }
        showToast(`Đã gửi yêu cầu hủy hóa đơn ${invCode} (${res.data.maYeuCau}) chờ Quản lý duyệt.`, 'success');
      });
    });
  };

  backdrop.innerHTML = `
    <div class="modal-dialog modal-dialog--lg" role="dialog" aria-modal="true" aria-labelledby="${modalId}">
      <div class="modal-header">
        <h2 id="${modalId}">Danh sách hóa đơn đã bán</h2>
        <button type="button" class="btn btn-ghost btn-icon-sm" data-close aria-label="Đóng cửa sổ">
          ${icon('x')}
        </button>
      </div>
      <div class="modal-body flex-col gap-4">
        <div class="filter-bar">
          <div class="input-with-icon flex-1">
            <span class="input-icon-left">${icon('search')}</span>
            <input
              type="text"
              id="recent-inv-search"
              class="form-input"
              placeholder="Tìm theo mã hóa đơn, tên hoặc SĐT khách hàng..."
            />
          </div>
          <select id="recent-inv-status" class="form-select" style="width: 190px;" aria-label="Lọc trạng thái hóa đơn">
            <option value="">Tất cả trạng thái</option>
            <option value="HOAN_THANH">Hoàn thành</option>
            <option value="DA_HUY">Đã hủy</option>
          </select>
        </div>

        <div class="table-wrap" style="max-height: 420px;">
          <table class="data-table">
            <thead>
              <tr>
                <th>Mã hóa đơn</th>
                <th>Khách hàng</th>
                <th>Thanh toán</th>
                <th class="num">Tổng tiền</th>
                <th class="num-center">Lần in</th>
                <th>Trạng thái</th>
                <th class="num">Thao tác</th>
              </tr>
            </thead>
            <tbody id="recent-invoices-tbody"></tbody>
          </table>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-close>Đóng</button>
      </div>
    </div>
  `;

  backdrop.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', close));
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  backdrop.querySelector('#recent-inv-search').addEventListener('input', (e) => {
    keyword = e.target.value;
    renderTable();
  });

  backdrop.querySelector('#recent-inv-status').addEventListener('change', (e) => {
    statusFilter = e.target.value;
    renderTable();
  });

  document.addEventListener('keydown', onKeyDown);
  document.body.appendChild(backdrop);
  renderTable();
  backdrop.querySelector('#recent-inv-search')?.focus();
}
