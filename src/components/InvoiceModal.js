/**
 * Modal Xem trước & In hóa đơn (hỗ trợ khổ Bán lẻ 80mm / A5, nhãn nổi bật "Bản in lại").
 */

import { getInvoiceById, markInvoicePrinted } from '../services/posService.js';
import { getState } from '../services/storage.js';
import { formatDateTime, formatVnd } from '../utils/format.js';
import { escapeHtml, formatShortcutBadge, showToast } from '../utils/dom.js';
import { icon } from '../utils/icons.js';

const PAYMENT_LABELS = {
  TIEN_MAT: 'Tiền mặt',
  CHUYEN_KHOAN: 'Chuyển khoản (VietQR)',
  GHI_NO: 'Ghi nợ khách quen',
};

function buildInvoiceSheetHtml(invoice, config, paperSize = '80mm', isReprintPreview = false, nextPrintNumber = 1) {
  const sheetClass = paperSize === 'a5' ? 'invoice-sheet--a5' : 'invoice-sheet--80mm';
  const showReprintBadge = isReprintPreview || (invoice.soLanIn || 0) >= 1;
  const displayPrintNum = Math.max(2, nextPrintNumber);

  return `
    <div class="invoice-sheet ${sheetClass}">
      <div class="invoice-header">
        <div class="invoice-store-name">${escapeHtml(config.storeName)}</div>
        <div class="invoice-doc-title">Hóa đơn bán hàng</div>
        ${
          showReprintBadge
            ? `<div class="invoice-reprint-badge">Bản in lại (Lần ${displayPrintNum})</div>`
            : ''
        }
      </div>

      <div class="invoice-meta">
        <div><strong>Số HĐ:</strong> <span class="mono">${escapeHtml(invoice.maHoaDon)}</span></div>
        <div><strong>Ngày:</strong> ${escapeHtml(formatDateTime(invoice.ngayTao))}</div>
        <div><strong>Khách hàng:</strong> ${escapeHtml(invoice.tenKhachHang)}</div>
        <div><strong>Thu ngân:</strong> ${escapeHtml(invoice.tenNguoiBan)}</div>
        ${
          invoice.soDienThoaiKhach
            ? `<div><strong>SĐT khách:</strong> ${escapeHtml(invoice.soDienThoaiKhach)}</div>`
            : ''
        }
        <div><strong>Thanh toán:</strong> ${escapeHtml(PAYMENT_LABELS[invoice.phuongThucThanhToan] || invoice.phuongThucThanhToan)}</div>
      </div>

      <table class="invoice-table">
        <thead>
          <tr>
            <th>Mặt hàng</th>
            <th class="num">SL</th>
            <th class="num">Đơn giá</th>
            <th class="num">T.Tiền</th>
          </tr>
        </thead>
        <tbody>
          ${(invoice.chiTiet || [])
            .map(
              (item) => `
                <tr>
                  <td>
                    <div class="font-medium">${escapeHtml(item.tenHang)}</div>
                    <div class="text-xs text-muted">${escapeHtml(item.donViTinh)}</div>
                  </td>
                  <td class="num">${escapeHtml(item.soLuong)}</td>
                  <td class="num">${escapeHtml(formatVnd(item.donGia).replace(' VNĐ', ''))}</td>
                  <td class="num font-semibold">${escapeHtml(formatVnd(item.thanhTien).replace(' VNĐ', ''))}</td>
                </tr>
              `
            )
            .join('')}
        </tbody>
      </table>

      <div class="invoice-totals">
        <div class="invoice-total-row">
          <span>Tạm tính:</span>
          <span class="num">${escapeHtml(formatVnd(invoice.tamTinh))}</span>
        </div>
        ${
          invoice.tienChietKhau > 0
            ? `
              <div class="invoice-total-row">
                <span>Chiết khấu (${escapeHtml(invoice.tyLeChietKhau)}%):</span>
                <span class="num">-${escapeHtml(formatVnd(invoice.tienChietKhau))}</span>
              </div>
            `
            : ''
        }
        <div class="invoice-total-row invoice-total-grand">
          <span>TỔNG THANH TOÁN:</span>
          <span class="num">${escapeHtml(formatVnd(invoice.tongThanhToan))}</span>
        </div>
        ${
          invoice.phuongThucThanhToan === 'TIEN_MAT'
            ? `
              <div class="invoice-total-row">
                <span>Tiền khách đưa:</span>
                <span class="num">${escapeHtml(formatVnd(invoice.tienKhachDua))}</span>
              </div>
              <div class="invoice-total-row">
                <span>Tiền thừa trả khách:</span>
                <span class="num">${escapeHtml(formatVnd(invoice.tienThua))}</span>
              </div>
            `
            : ''
        }
        ${
          invoice.phuongThucThanhToan === 'GHI_NO'
            ? `
              <div class="invoice-total-row">
                <span>Ghi nợ hóa đơn:</span>
                <span class="num font-semibold">${escapeHtml(formatVnd(invoice.tongThanhToan))}</span>
              </div>
            `
            : ''
        }
      </div>

      ${
        invoice.ghiChu
          ? `<div class="mt-2 text-xs text-secondary"><strong>Ghi chú:</strong> ${escapeHtml(invoice.ghiChu)}</div>`
          : ''
      }

      <div class="invoice-footer">
        <div>Cảm ơn Quý khách đã mua hàng tại ${escapeHtml(config.storeName)}!</div>
        <div>Hẹn gặp lại Quý khách.</div>
      </div>
    </div>
  `;
}

export function openInvoiceModal(hoaDonId, { onPrinted = null } = {}) {
  const initialInvoice = getInvoiceById(hoaDonId);
  if (!initialInvoice) {
    showToast('Không tìm thấy thông tin hóa đơn.', 'danger');
    return;
  }

  let paperSize = '80mm';
  let invoice = initialInvoice;
  const { config } = getState();
  const modalId = `invoice-modal-${Date.now()}`;

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';

  const renderContent = () => {
    const isReprint = (invoice.soLanIn || 0) >= 1;
    const nextPrintNum = (invoice.soLanIn || 0) + 1;

    backdrop.innerHTML = `
      <div class="modal-dialog modal-dialog--lg" role="dialog" aria-modal="true" aria-labelledby="${modalId}">
        <div class="modal-header">
          <div class="flex items-center gap-3 flex-wrap">
            <h2 id="${modalId}">Xem trước hóa đơn ${escapeHtml(invoice.maHoaDon)}</h2>
            ${
              invoice.soLanIn > 0
                ? `<span class="badge badge-info">Đã in ${invoice.soLanIn} lần</span>`
                : `<span class="badge badge-success">Bản gốc</span>`
            }
          </div>
          <div class="flex items-center gap-2">
            <div class="segmented-control" role="group" aria-label="Chọn khổ giấy in">
              <button type="button" class="segmented-btn ${paperSize === '80mm' ? 'active' : ''}" data-paper="80mm">
                Bán lẻ 80mm
              </button>
              <button type="button" class="segmented-btn ${paperSize === 'a5' ? 'active' : ''}" data-paper="a5">
                Khổ A5
              </button>
            </div>
            <button type="button" class="btn btn-ghost btn-icon-sm" data-close aria-label="Đóng cửa sổ">
              ${icon('x')}
            </button>
          </div>
        </div>
        <div class="modal-body">
          ${
            isReprint
              ? `
                <div class="alert alert-info mb-3">
                  <span class="alert-icon">${icon('info')}</span>
                  <div class="alert-body">
                    Hóa đơn này đã được in trước đó. Khi in tiếp sẽ tự động đánh dấu <strong>Bản in lại (Lần ${nextPrintNum})</strong>.
                  </div>
                </div>
              `
              : ''
          }
          <div class="invoice-preview-stage">
            ${buildInvoiceSheetHtml(invoice, config, paperSize, isReprint, nextPrintNum)}
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-close>Đóng</button>
          <button type="button" class="btn btn-primary" id="btn-trigger-print">
            ${icon('printer')}
            <span>${isReprint ? 'In lại hóa đơn' : 'In hóa đơn'}</span>
            ${formatShortcutBadge('F10')}
          </button>
        </div>
      </div>
    `;

    backdrop.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', close);
    });

    backdrop.querySelectorAll('[data-paper]').forEach((btn) => {
      btn.addEventListener('click', () => {
        paperSize = btn.getAttribute('data-paper');
        renderContent();
      });
    });

    backdrop.querySelector('#btn-trigger-print')?.addEventListener('click', handlePrint);
  };

  const handlePrint = () => {
    const res = markInvoicePrinted(invoice.id);
    if (!res.ok) {
      showToast(res.error, 'danger');
      return;
    }
    invoice = res.data;
    const isReprintNow = invoice.soLanIn >= 2;
    const printArea = document.getElementById('print-area');
    if (printArea) {
      printArea.innerHTML = buildInvoiceSheetHtml(
        invoice,
        config,
        paperSize,
        isReprintNow,
        invoice.soLanIn
      );
    }

    const printClass = paperSize === 'a5' ? 'print-a5' : 'print-80mm';
    document.body.classList.remove('print-80mm', 'print-a5');
    document.body.classList.add(printClass);

    const cleanupAfterPrint = () => {
      document.body.classList.remove('print-80mm', 'print-a5');
      window.removeEventListener('afterprint', cleanupAfterPrint);
    };
    window.addEventListener('afterprint', cleanupAfterPrint);

    renderContent();
    showToast(
      invoice.soLanIn === 1
        ? `Đã gửi lệnh in bản gốc hóa đơn ${invoice.maHoaDon}.`
        : `Đã gửi lệnh in lại hóa đơn ${invoice.maHoaDon} (Bản in lại lần ${invoice.soLanIn}).`,
      'success'
    );
    if (typeof onPrinted === 'function') onPrinted(invoice);
    window.print();
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'F10') {
      e.preventDefault();
      e.stopPropagation();
      handlePrint();
    }
  };

  const close = () => {
    document.removeEventListener('keydown', onKeyDown, true);
    if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
  };

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  document.addEventListener('keydown', onKeyDown, true);
  renderContent();
  document.body.appendChild(backdrop);
}
