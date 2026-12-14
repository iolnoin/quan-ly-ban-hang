/**
 * Màn hình 3: Quản lý Hàng hóa, Lập phiếu nhập kho, Kiểm kê tồn kho & Thẻ kho.
 * Phân quyền:
 * - QuanLy: Full quyền (xem, lọc, thêm/sửa mặt hàng & giá bán, lập phiếu nhập, kiểm kê, thẻ kho).
 * - NhanVienKho: Xem/lọc hàng hóa (khóa giá bán), lập phiếu nhập, kiểm kê, thẻ kho.
 * - NhanVienBanHang: Chỉ xem danh sách hàng hóa & cảnh báo tồn thấp.
 */

import { canPerform } from '../services/authService.js';
import {
  adjustStockAudit,
  createImportReceipt,
  createProduct,
  createSupplier,
  getImportReceipts,
  getProductCategories,
  getProducts,
  getStockCards,
  getSuppliers,
  toggleSupplierStatus,
  updateProduct,
  updateSupplier,
} from '../services/inventoryService.js';
import { escapeHtml, openModal, showToast } from '../utils/dom.js';
import { formatDateTime, formatVnd } from '../utils/format.js';
import { icon } from '../utils/icons.js';

const STOCK_CARD_TYPE_MAP = {
  NHAP_KHO: { label: 'Nhập kho', badge: 'badge-success' },
  XUAT_BAN: { label: 'Xuất bán', badge: 'badge-warning' },
  HOAN_KHO: { label: 'Hoàn kho', badge: 'badge-info' },
  KIEM_KE: { label: 'Kiểm kê', badge: 'badge-neutral' },
};

function renderStockLevelBadge(level) {
  if (level === 'HET_HANG') return '<span class="badge badge-danger">Hết hàng</span>';
  if (level === 'SAP_HET') return '<span class="badge badge-warning">Sắp hết hàng</span>';
  return '<span class="badge badge-success">Đủ hàng</span>';
}

export function renderInventoryPage(container, { user, params }) {
  const canEditPrice = canPerform(user.vaiTro, 'EDIT_PRICE');
  const canCreateProduct = canPerform(user.vaiTro, 'CREATE_PRODUCT');
  const canCreateImport = canPerform(user.vaiTro, 'CREATE_IMPORT');
  const canAdjustStock = canPerform(user.vaiTro, 'ADJUST_STOCK');
  const canViewStockCards = user.vaiTro === 'QuanLy' || user.vaiTro === 'NhanVienKho';

  const initialTab = params && params.get('tab') ? params.get('tab') : 'products';
  const validTabs = ['products'];
  if (canCreateImport) validTabs.push('import');
  if (canAdjustStock) validTabs.push('audit');
  if (canViewStockCards) {
    validTabs.push('stockcards');
    validTabs.push('suppliers');
  }

  const state = {
    activeTab: validTabs.includes(initialTab) ? initialTab : 'products',
    keyword: '',
    nhomHang: '',
    onlyLowStock: params && params.get('lowStock') === '1',
    // Import form state
    importSupplierId: '',
    importNote: '',
    importItems: [],
    // Audit form state
    auditProductId: '',
    auditActualQty: '',
    auditReason: '',
    // Stock cards filter
    cardProductId: '',
    cardType: '',
    // Suppliers filter
    supplierKeyword: '',
    supplierStatus: '',
  };

  function openProductModal(product = null) {
    const isEdit = Boolean(product);
    const categories = getProductCategories();
    const bodyHtml = `
      <form id="product-form" class="flex-col gap-3" novalidate>
        <div id="product-form-error" class="alert alert-danger hidden" role="alert"></div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="prod-code">Mã hàng</label>
            <input id="prod-code" name="maHang" type="text" class="form-input font-mono"
              placeholder="Để trống để tự sinh (VD: SP016)"
              value="${escapeHtml(product ? product.maHang : '')}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="prod-barcode">Mã vạch</label>
            <input id="prod-barcode" name="maVach" type="text" class="form-input font-mono"
              placeholder="VD: 8934567890123"
              value="${escapeHtml(product ? product.maVach : '')}" />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label" for="prod-name">Tên mặt hàng<span class="required">*</span></label>
          <input id="prod-name" name="tenHang" type="text" class="form-input" required
            placeholder="VD: Gạo ST25 túi 5kg"
            value="${escapeHtml(product ? product.tenHang : '')}" />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="prod-category">Nhóm hàng</label>
            <input id="prod-category" name="nhomHang" type="text" class="form-input" list="prod-category-list"
              placeholder="VD: Thực phẩm khô"
              value="${escapeHtml(product ? product.nhomHang : 'Hàng tiêu dùng')}" />
            <datalist id="prod-category-list">
              ${categories.map((c) => `<option value="${escapeHtml(c)}"></option>`).join('')}
            </datalist>
          </div>
          <div class="form-group">
            <label class="form-label" for="prod-unit">Đơn vị tính<span class="required">*</span></label>
            <input id="prod-unit" name="donViTinh" type="text" class="form-input" required
              placeholder="VD: Chai, Túi, Thùng, Hộp"
              value="${escapeHtml(product ? product.donViTinh : '')}" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="prod-import-price">Giá nhập (VNĐ)</label>
            <input id="prod-import-price" name="giaNhap" type="number" min="0" step="500" class="form-input num"
              value="${product ? product.giaNhap : 0}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="prod-sell-price">Giá bán (VNĐ)<span class="required">*</span></label>
            <input id="prod-sell-price" name="giaBan" type="number" min="0" step="500" class="form-input num" required
              value="${product ? product.giaBan : 0}" />
          </div>
        </div>
        <div class="form-row">
          ${
            !isEdit
              ? `
                <div class="form-group">
                  <label class="form-label" for="prod-stock">Tồn kho ban đầu</label>
                  <input id="prod-stock" name="tonHienTai" type="number" min="0" step="1" class="form-input num" value="0" />
                </div>
              `
              : `
                <div class="form-group">
                  <label class="form-label" for="prod-stock-ro">Tồn kho hiện tại</label>
                  <input id="prod-stock-ro" type="text" class="form-input num" value="${product.tonHienTai}" disabled />
                  <span class="form-hint">Để thay đổi tồn kho, vui lòng dùng Nhập kho hoặc Kiểm kê.</span>
                </div>
              `
          }
          <div class="form-group">
            <label class="form-label" for="prod-min-stock">Mức tồn tối thiểu<span class="required">*</span></label>
            <input id="prod-min-stock" name="tonToiThieu" type="number" min="0" step="1" class="form-input num" required
              value="${product ? product.tonToiThieu : 5}" />
          </div>
        </div>
      </form>
    `;

    const footerHtml = `
      <button type="button" class="btn btn-secondary" data-modal-close>Hủy bỏ</button>
      <button type="submit" form="product-form" class="btn btn-primary">
        ${isEdit ? 'Lưu thay đổi' : 'Thêm mặt hàng'}
      </button>
    `;

    const { backdrop, close } = openModal({
      title: isEdit ? `Cập nhật mặt hàng ${product.maHang}` : 'Thêm mặt hàng mới',
      bodyHtml,
      footerHtml,
      size: 'md',
    });

    const form = backdrop.querySelector('#product-form');
    const errorEl = backdrop.querySelector('#product-form-error');

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const payload = {
        maHang: fd.get('maHang'),
        maVach: fd.get('maVach'),
        tenHang: fd.get('tenHang'),
        nhomHang: fd.get('nhomHang'),
        donViTinh: fd.get('donViTinh'),
        giaNhap: Number(fd.get('giaNhap') || 0),
        giaBan: Number(fd.get('giaBan') || 0),
        tonToiThieu: Number(fd.get('tonToiThieu') || 0),
      };
      if (!isEdit) {
        payload.tonHienTai = Number(fd.get('tonHienTai') || 0);
      }

      const res = isEdit ? updateProduct(product.id, payload) : createProduct(payload);
      if (!res.ok) {
        errorEl.textContent = res.error;
        errorEl.classList.remove('hidden');
        return;
      }

      close();
      showToast(
        isEdit
          ? `Đã cập nhật mặt hàng ${res.data.maHang} — ${res.data.tenHang}`
          : `Đã thêm mặt hàng ${res.data.maHang} — ${res.data.tenHang}`,
        'success'
      );
      render();
    });
  }

  function renderProductsTab() {
    const allProducts = getProducts({});
    const lowCount = allProducts.filter((p) => p.tonHienTai <= p.tonToiThieu).length;
    const categories = getProductCategories();
    const filtered = getProducts({
      keyword: state.keyword,
      onlyLowStock: state.onlyLowStock,
      nhomHang: state.nhomHang,
    });

    return `
      <div class="card">
        <div class="card-body flex-col gap-4">
          <div class="filter-bar">
            <div class="flex-1" style="min-width: 240px;">
              <label class="sr-only" for="inv-search">Tìm kiếm hàng hóa</label>
              <input id="inv-search" type="search" class="form-input"
                placeholder="Tìm theo mã hàng, mã vạch, tên mặt hàng..."
                value="${escapeHtml(state.keyword)}" />
            </div>
            <div style="min-width: 180px;">
              <label class="sr-only" for="inv-category">Lọc nhóm hàng</label>
              <select id="inv-category" class="form-select">
                <option value="">Tất cả nhóm hàng</option>
                ${categories
                  .map(
                    (c) =>
                      `<option value="${escapeHtml(c)}" ${state.nhomHang === c ? 'selected' : ''}>${escapeHtml(c)}</option>`
                  )
                  .join('')}
              </select>
            </div>
            <button type="button" id="btn-toggle-low-stock"
              class="filter-toggle-chip ${state.onlyLowStock ? 'active' : ''}"
              aria-pressed="${state.onlyLowStock ? 'true' : 'false'}">
              ${icon('warning')}
              <span>Hàng dưới mức tồn tối thiểu (${lowCount})</span>
            </button>
            ${
              canCreateProduct
                ? `<button type="button" id="btn-add-product" class="btn btn-primary">${icon('plus')} <span>Thêm mặt hàng</span></button>`
                : ''
            }
          </div>

          ${
            !canEditPrice
              ? `
                <div class="alert alert-info">
                  <span class="alert-icon">${icon('info')}</span>
                  <div class="alert-body text-sm">
                    Vai trò hiện tại chỉ có quyền xem danh mục và tồn kho. Quyền thêm/sửa <strong>Giá bán</strong> chỉ dành cho Quản lý.
                  </div>
                </div>
              `
              : ''
          }

          ${
            filtered.length === 0
              ? `
                <div class="empty-state">
                  <div class="empty-state-icon">${icon('inventory')}</div>
                  <h3>Không tìm thấy mặt hàng phù hợp</h3>
                  <p>Thử thay đổi từ khóa tìm kiếm hoặc tắt bộ lọc tồn kho tối thiểu.</p>
                  ${
                    state.keyword || state.nhomHang || state.onlyLowStock
                      ? `<button type="button" id="btn-clear-prod-filter" class="btn btn-secondary mt-2">Xóa bộ lọc</button>`
                      : ''
                  }
                </div>
              `
              : `
                <div class="table-wrap">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Mã hàng</th>
                        <th>Mã vạch</th>
                        <th>Tên mặt hàng</th>
                        <th>Nhóm hàng</th>
                        <th>ĐVT</th>
                        <th class="num">Giá bán</th>
                        <th class="num">Tồn hiện tại</th>
                        <th class="num">Tồn tối thiểu</th>
                        <th>Trạng thái</th>
                        ${canEditPrice ? '<th class="text-right">Thao tác</th>' : ''}
                      </tr>
                    </thead>
                    <tbody>
                      ${filtered
                        .map(
                          (p) => `
                            <tr>
                              <td class="font-mono font-semibold">${escapeHtml(p.maHang)}</td>
                              <td class="font-mono text-muted text-sm">${escapeHtml(p.maVach || '—')}</td>
                              <td class="font-medium">${escapeHtml(p.tenHang)}</td>
                              <td class="text-secondary text-sm">${escapeHtml(p.nhomHang)}</td>
                              <td>${escapeHtml(p.donViTinh)}</td>
                              <td class="num font-semibold">${escapeHtml(formatVnd(p.giaBan))}</td>
                              <td class="num font-bold ${p.tonHienTai <= p.tonToiThieu ? 'text-danger' : ''}">${p.tonHienTai}</td>
                              <td class="num text-muted">${p.tonToiThieu}</td>
                              <td>${renderStockLevelBadge(p.mucDoTon)}</td>
                              ${
                                canEditPrice
                                  ? `
                                    <td class="text-right">
                                      <button type="button" class="btn btn-ghost btn-sm" data-edit-product="${escapeHtml(p.id)}">
                                        ${icon('edit')} <span>Sửa</span>
                                      </button>
                                    </td>
                                  `
                                  : ''
                              }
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
    `;
  }

  function renderImportTab() {
    const suppliers = getSuppliers({ trangThai: 'ACTIVE' });
    const products = getProducts({});
    const receipts = getImportReceipts();
    if (!state.importSupplierId && suppliers.length > 0) {
      state.importSupplierId = suppliers[0].id;
    }

    const totalImport = state.importItems.reduce(
      (sum, item) => sum + Number(item.soLuong || 0) * Number(item.donGiaNhap || 0),
      0
    );

    return `
      <div class="flex-col gap-5">
        <div class="card">
          <div class="card-header">
            <div>
              <h2>Lập phiếu nhập kho từ nhà cung cấp</h2>
              <p class="text-sm text-muted">Lưu phiếu sẽ tự động cộng tồn kho và ghi nhận dòng Nhập kho vào Thẻ kho.</p>
            </div>
          </div>
          <div class="card-body flex-col gap-4">
            <div id="import-error" class="alert alert-danger hidden" role="alert"></div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label" for="import-supplier">Nhà cung cấp<span class="required">*</span></label>
                <select id="import-supplier" class="form-select">
                  <option value="">-- Chọn nhà cung cấp --</option>
                  ${suppliers
                    .map(
                      (s) =>
                        `<option value="${escapeHtml(s.id)}" ${state.importSupplierId === s.id ? 'selected' : ''}>${escapeHtml(s.maNcc)} — ${escapeHtml(s.tenNcc)}</option>`
                    )
                    .join('')}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="import-note">Ghi chú phiếu nhập</label>
                <input id="import-note" type="text" class="form-input"
                  placeholder="VD: Nhập bổ sung hàng bán chạy cuối tuần"
                  value="${escapeHtml(state.importNote)}" />
              </div>
            </div>

            <div class="filter-bar" style="background: var(--bg-subtle); padding: var(--space-3); border-radius: var(--radius-md); border: 1px solid var(--border-default);">
              <div class="flex-1" style="min-width: 240px;">
                <label class="form-label" for="import-add-product">Chọn mặt hàng cần nhập</label>
                <select id="import-add-product" class="form-select">
                  <option value="">-- Chọn mặt hàng --</option>
                  ${products
                    .map(
                      (p) =>
                        `<option value="${escapeHtml(p.id)}">${escapeHtml(p.maHang)} — ${escapeHtml(p.tenHang)} (Tồn: ${p.tonHienTai} ${escapeHtml(p.donViTinh)})</option>`
                    )
                    .join('')}
                </select>
              </div>
              <div style="width: 120px;">
                <label class="form-label" for="import-add-qty">Số lượng</label>
                <input id="import-add-qty" type="number" min="1" step="1" class="form-input num" value="10" />
              </div>
              <div style="width: 160px;">
                <label class="form-label" for="import-add-cost">Đơn giá nhập (VNĐ)</label>
                <input id="import-add-cost" type="number" min="0" step="500" class="form-input num" value="0" />
              </div>
              <div style="align-self: flex-end;">
                <button type="button" id="btn-add-import-line" class="btn btn-secondary">
                  ${icon('plus')} <span>Thêm dòng</span>
                </button>
              </div>
            </div>

            ${
              state.importItems.length === 0
                ? `
                  <div class="empty-state" style="padding: var(--space-6);">
                    <p class="text-muted">Chưa có mặt hàng nào trong phiếu nhập. Chọn mặt hàng ở trên và bấm <strong>Thêm dòng</strong>.</p>
                  </div>
                `
                : `
                  <div class="table-wrap">
                    <table class="data-table">
                      <thead>
                        <tr>
                          <th>STT</th>
                          <th>Mã hàng</th>
                          <th>Tên mặt hàng</th>
                          <th>ĐVT</th>
                          <th class="num">Số lượng nhập</th>
                          <th class="num">Đơn giá nhập</th>
                          <th class="num">Thành tiền</th>
                          <th class="text-right">Xóa</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${state.importItems
                          .map(
                            (item, idx) => `
                              <tr>
                                <td>${idx + 1}</td>
                                <td class="font-mono">${escapeHtml(item.maHang)}</td>
                                <td class="font-medium">${escapeHtml(item.tenHang)}</td>
                                <td>${escapeHtml(item.donViTinh)}</td>
                                <td class="num font-semibold">${item.soLuong}</td>
                                <td class="num">${escapeHtml(formatVnd(item.donGiaNhap))}</td>
                                <td class="num font-semibold">${escapeHtml(formatVnd(item.soLuong * item.donGiaNhap))}</td>
                                <td class="text-right">
                                  <button type="button" class="btn btn-ghost btn-icon-sm text-danger"
                                    data-remove-import-idx="${idx}" aria-label="Xóa dòng ${escapeHtml(item.tenHang)}">
                                    ${icon('trash')}
                                  </button>
                                </td>
                              </tr>
                            `
                          )
                          .join('')}
                      </tbody>
                    </table>
                  </div>
                `
            }

            <div class="flex items-center justify-between pt-2" style="border-top: 1px solid var(--border-default);">
              <div class="text-base">
                Tổng giá trị phiếu nhập:
                <strong class="text-xl text-primary ml-2 num">${escapeHtml(formatVnd(totalImport))}</strong>
              </div>
              <button type="button" id="btn-save-import" class="btn btn-primary" ${state.importItems.length === 0 ? 'disabled' : ''}>
                ${icon('checkCircle')} <span>Lưu phiếu nhập kho</span>
              </button>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h2>Lịch sử phiếu nhập kho (${receipts.length})</h2>
          </div>
          <div class="card-body">
            ${
              receipts.length === 0
                ? `<div class="empty-state"><p class="text-muted">Chưa có phiếu nhập kho nào.</p></div>`
                : `
                  <div class="table-wrap">
                    <table class="data-table">
                      <thead>
                        <tr>
                          <th>Mã phiếu</th>
                          <th>Thời gian nhập</th>
                          <th>Nhà cung cấp</th>
                          <th>Người lập</th>
                          <th class="num">Số mặt hàng</th>
                          <th class="num">Tổng tiền nhập</th>
                          <th>Ghi chú</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${receipts
                          .map(
                            (r) => `
                              <tr>
                                <td class="font-mono font-semibold text-primary">${escapeHtml(r.maPhieuNhap)}</td>
                                <td class="text-sm">${escapeHtml(formatDateTime(r.ngayNhap))}</td>
                                <td class="font-medium">${escapeHtml(r.tenNhaCungCap)}</td>
                                <td class="text-secondary">${escapeHtml(r.tenNguoiLap)}</td>
                                <td class="num">${r.chiTiet.length}</td>
                                <td class="num font-semibold">${escapeHtml(formatVnd(r.tongTien))}</td>
                                <td class="text-sm text-muted">${escapeHtml(r.ghiChu || '—')}</td>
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
    `;
  }

  function renderAuditTab() {
    const products = getProducts({});
    if (!state.auditProductId && products.length > 0) {
      state.auditProductId = products[0].id;
    }
    const selectedProduct = products.find((p) => p.id === state.auditProductId) || null;
    const actualVal = state.auditActualQty === '' ? '' : Number(state.auditActualQty);
    const diff =
      selectedProduct && state.auditActualQty !== '' && !Number.isNaN(actualVal)
        ? actualVal - selectedProduct.tonHienTai
        : null;

    const auditHistory = getStockCards({ loaiBienDong: 'KIEM_KE' });

    return `
      <div class="flex-col gap-5">
        <div class="card">
          <div class="card-header">
            <div>
              <h2>Kiểm kê & Điều chỉnh tồn kho</h2>
              <p class="text-sm text-muted">Cập nhật tồn thực tế khi kiểm kê cuối ngày, hàng hư hỏng hoặc thất thoát. Hệ thống tự động ghi Thẻ kho.</p>
            </div>
          </div>
          <div class="card-body">
            <form id="audit-form" class="flex-col gap-4" novalidate>
              <div id="audit-error" class="alert alert-danger hidden" role="alert"></div>

              <div class="form-row">
                <div class="form-group">
                  <label class="form-label" for="audit-product">Chọn mặt hàng kiểm kê<span class="required">*</span></label>
                  <select id="audit-product" class="form-select">
                    ${products
                      .map(
                        (p) =>
                          `<option value="${escapeHtml(p.id)}" ${state.auditProductId === p.id ? 'selected' : ''}>${escapeHtml(p.maHang)} — ${escapeHtml(p.tenHang)} (Tồn hệ thống: ${p.tonHienTai} ${escapeHtml(p.donViTinh)})</option>`
                      )
                      .join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label" for="audit-system-qty">Tồn hệ thống hiện tại</label>
                  <input id="audit-system-qty" type="text" class="form-input num font-semibold" disabled
                    value="${selectedProduct ? `${selectedProduct.tonHienTai} ${selectedProduct.donViTinh}` : '—'}" />
                </div>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label class="form-label" for="audit-actual-qty">Tồn thực tế kiểm đếm<span class="required">*</span></label>
                  <input id="audit-actual-qty" type="number" min="0" step="1" class="form-input num"
                    placeholder="Nhập số lượng thực tế tại kho"
                    value="${escapeHtml(state.auditActualQty)}" />
                </div>
                <div class="form-group">
                  <label class="form-label" for="audit-diff">Chênh lệch dự kiến</label>
                  <input id="audit-diff" type="text" class="form-input num font-bold ${
                    diff === null ? '' : diff > 0 ? 'text-success' : diff < 0 ? 'text-danger' : ''
                  }" disabled
                    value="${diff === null ? '—' : diff > 0 ? `+${diff}` : String(diff)}" />
                </div>
              </div>

              <div class="form-group">
                <label class="form-label" for="audit-reason">Lý do kiểm kê / điều chỉnh<span class="required">*</span></label>
                <input id="audit-reason" type="text" class="form-input"
                  placeholder="VD: Kiểm kê cuối ngày — vỡ 1 chai khi sắp xếp kệ"
                  value="${escapeHtml(state.auditReason)}" />
              </div>

              <div class="flex justify-end">
                <button type="submit" class="btn btn-primary">
                  ${icon('checkCircle')} <span>Xác nhận điều chỉnh tồn kho</span>
                </button>
              </div>
            </form>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h2>Lịch sử kiểm kê gần đây (${auditHistory.length})</h2>
          </div>
          <div class="card-body">
            ${
              auditHistory.length === 0
                ? `<div class="empty-state"><p class="text-muted">Chưa có phiếu điều chỉnh kiểm kê nào.</p></div>`
                : `
                  <div class="table-wrap">
                    <table class="data-table">
                      <thead>
                        <tr>
                          <th>Thời gian</th>
                          <th>Mã chứng từ</th>
                          <th>Mặt hàng</th>
                          <th class="num">Chênh lệch</th>
                          <th class="num">Tồn sau kiểm kê</th>
                          <th>Người thực hiện</th>
                          <th>Lý do</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${auditHistory
                          .map(
                            (c) => `
                              <tr>
                                <td class="text-sm">${escapeHtml(formatDateTime(c.thoiGian))}</td>
                                <td class="font-mono font-semibold">${escapeHtml(c.maChungTu)}</td>
                                <td class="font-medium">${escapeHtml(c.maHang)} — ${escapeHtml(c.tenHang)}</td>
                                <td class="num font-bold ${c.soLuongThayDoi > 0 ? 'text-success' : 'text-danger'}">
                                  ${c.soLuongThayDoi > 0 ? `+${c.soLuongThayDoi}` : c.soLuongThayDoi}
                                </td>
                                <td class="num font-semibold">${c.tonSauGiaoDich}</td>
                                <td class="text-secondary">${escapeHtml(c.tenNguoiThucHien)}</td>
                                <td class="text-sm">${escapeHtml(c.ghiChu)}</td>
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
    `;
  }

  function renderStockCardsTab() {
    const products = getProducts({});
    const cards = getStockCards({
      hangHoaId: state.cardProductId,
      loaiBienDong: state.cardType,
    });

    return `
      <div class="card">
        <div class="card-body flex-col gap-4">
          <div class="filter-bar">
            <div class="flex-1" style="min-width: 240px;">
              <label class="sr-only" for="card-filter-product">Lọc theo mặt hàng</label>
              <select id="card-filter-product" class="form-select">
                <option value="">Tất cả mặt hàng</option>
                ${products
                  .map(
                    (p) =>
                      `<option value="${escapeHtml(p.id)}" ${state.cardProductId === p.id ? 'selected' : ''}>${escapeHtml(p.maHang)} — ${escapeHtml(p.tenHang)}</option>`
                  )
                  .join('')}
              </select>
            </div>
            <div style="min-width: 200px;">
              <label class="sr-only" for="card-filter-type">Lọc theo loại biến động</label>
              <select id="card-filter-type" class="form-select">
                <option value="">Tất cả loại biến động</option>
                <option value="NHAP_KHO" ${state.cardType === 'NHAP_KHO' ? 'selected' : ''}>Nhập kho</option>
                <option value="XUAT_BAN" ${state.cardType === 'XUAT_BAN' ? 'selected' : ''}>Xuất bán</option>
                <option value="HOAN_KHO" ${state.cardType === 'HOAN_KHO' ? 'selected' : ''}>Hoàn kho</option>
                <option value="KIEM_KE" ${state.cardType === 'KIEM_KE' ? 'selected' : ''}>Kiểm kê</option>
              </select>
            </div>
          </div>

          ${
            cards.length === 0
              ? `
                <div class="empty-state">
                  <div class="empty-state-icon">${icon('clock')}</div>
                  <h3>Không có biến động thẻ kho phù hợp</h3>
                  <p>Thử thay đổi bộ lọc mặt hàng hoặc loại biến động.</p>
                </div>
              `
              : `
                <div class="table-wrap">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Thời gian</th>
                        <th>Mã chứng từ</th>
                        <th>Mặt hàng</th>
                        <th>Loại biến động</th>
                        <th class="num">Biến động SL</th>
                        <th class="num">Tồn sau GD</th>
                        <th>Người thực hiện</th>
                        <th>Ghi chú</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${cards
                        .map((c) => {
                          const meta = STOCK_CARD_TYPE_MAP[c.loaiBienDong] || {
                            label: c.loaiBienDong,
                            badge: 'badge-neutral',
                          };
                          return `
                            <tr>
                              <td class="text-sm">${escapeHtml(formatDateTime(c.thoiGian))}</td>
                              <td class="font-mono font-semibold">${escapeHtml(c.maChungTu)}</td>
                              <td class="font-medium">${escapeHtml(c.maHang)} — ${escapeHtml(c.tenHang)}</td>
                              <td><span class="badge ${meta.badge}">${escapeHtml(meta.label)}</span></td>
                              <td class="num font-bold ${c.soLuongThayDoi > 0 ? 'text-success' : 'text-danger'}">
                                ${c.soLuongThayDoi > 0 ? `+${c.soLuongThayDoi}` : c.soLuongThayDoi}
                              </td>
                              <td class="num font-semibold">${c.tonSauGiaoDich}</td>
                              <td class="text-secondary">${escapeHtml(c.tenNguoiThucHien)}</td>
                              <td class="text-sm text-muted">${escapeHtml(c.ghiChu || '—')}</td>
                            </tr>
                          `;
                        })
                        .join('')}
                    </tbody>
                  </table>
                </div>
              `
          }
        </div>
      </div>
    `;
  }

    function openSupplierModal(supplier = null) {
      const isEdit = Boolean(supplier);
      const bodyHtml = `
        <form id="supplier-form" class="flex-col gap-3" novalidate>
          <div id="supplier-form-error" class="alert alert-danger hidden" role="alert"></div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="sup-code">Mã nhà cung cấp</label>
              <input id="sup-code" name="maNcc" type="text" class="form-input font-mono"
                placeholder="Để trống để tự sinh (VD: NCC04)"
                ${isEdit ? 'disabled' : ''}
                value="${escapeHtml(supplier ? supplier.maNcc : '')}" />
            </div>
            <div class="form-group">
              <label class="form-label" for="sup-phone">Số điện thoại<span class="required">*</span></label>
              <input id="sup-phone" name="soDienThoai" type="text" class="form-input font-mono" required
                placeholder="VD: 02838551234"
                value="${escapeHtml(supplier ? supplier.soDienThoai : '')}" />
            </div>
          </div>
          <div class="form-group">
            <label class="form-label" for="sup-name">Tên nhà cung cấp<span class="required">*</span></label>
            <input id="sup-name" name="tenNcc" type="text" class="form-input" required
              placeholder="VD: Công ty TNHH Thực phẩm An Khang"
              value="${escapeHtml(supplier ? supplier.tenNcc : '')}" />
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="sup-email">Email liên hệ</label>
              <input id="sup-email" name="email" type="email" class="form-input"
                placeholder="VD: lienhe@ankhang.vn"
                value="${escapeHtml(supplier ? supplier.email || '' : '')}" />
            </div>
            <div class="form-group">
              <label class="form-label" for="sup-group">Nhóm hàng cung cấp</label>
              <input id="sup-group" name="nhomHangCungCap" type="text" class="form-input"
                placeholder="VD: Sữa, Đồ uống, Thực phẩm khô"
                value="${escapeHtml(supplier ? supplier.nhomHangCungCap || '' : '')}" />
            </div>
          </div>
          <div class="form-group">
            <label class="form-label" for="sup-address">Địa chỉ</label>
            <input id="sup-address" name="diaChi" type="text" class="form-input"
              placeholder="Số nhà, đường, quận/huyện, tỉnh/thành"
              value="${escapeHtml(supplier ? supplier.diaChi || '' : '')}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="sup-note">Ghi chú hợp tác / Công nợ</label>
            <input id="sup-note" name="ghiChu" type="text" class="form-input"
              placeholder="VD: Chiết khấu 3%, giao hàng thứ 2 & thứ 5"
              value="${escapeHtml(supplier ? supplier.ghiChu || '' : '')}" />
          </div>
          <div class="flex justify-end gap-2 mt-2">
            <button type="button" class="btn btn-secondary" data-close-sup-modal>Hủy</button>
            <button type="submit" class="btn btn-primary">
              ${icon('checkCircle')} <span>${isEdit ? 'Lưu thay đổi' : 'Thêm nhà cung cấp'}</span>
            </button>
          </div>
        </form>
      `;

      const modal = openModal({
        title: isEdit ? `Cập nhật NCC: ${supplier.maNcc}` : 'Thêm nhà cung cấp mới',
        bodyHtml,
      });

      const closeBtn = modal.element.querySelector('[data-close-sup-modal]');
      if (closeBtn) closeBtn.addEventListener('click', () => modal.close());

      const form = modal.element.querySelector('#supplier-form');
      const errEl = modal.element.querySelector('#supplier-form-error');
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        errEl.classList.add('hidden');
        const fd = new FormData(form);
        const payload = {
          maNcc: fd.get('maNcc'),
          tenNcc: fd.get('tenNcc'),
          soDienThoai: fd.get('soDienThoai'),
          email: fd.get('email'),
          nhomHangCungCap: fd.get('nhomHangCungCap'),
          diaChi: fd.get('diaChi'),
          ghiChu: fd.get('ghiChu'),
        };

        const res = isEdit ? updateSupplier(supplier.id, payload) : createSupplier(payload);
        if (!res.ok) {
          errEl.textContent = res.error;
          errEl.classList.remove('hidden');
          return;
        }
        modal.close();
        showToast(
          isEdit
            ? `Đã cập nhật nhà cung cấp ${res.data.tenNcc}.`
            : `Đã thêm nhà cung cấp ${res.data.maNcc} — ${res.data.tenNcc}.`,
          'success'
        );
        render();
      });
    }

    function openSupplierHistoryModal(supplier) {
      const receipts = getImportReceipts().filter((r) => r.nhaCungCapId === supplier.id);
      const bodyHtml =
        receipts.length === 0
          ? `<div class="empty-state"><p class="text-muted">Chưa có phiếu nhập kho nào từ ${escapeHtml(supplier.tenNcc)}.</p></div>`
          : `
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Mã phiếu nhập</th>
                    <th>Thời gian</th>
                    <th class="num">Số mặt hàng</th>
                    <th class="num">Tổng tiền</th>
                    <th>Ghi chú</th>
                  </tr>
                </thead>
                <tbody>
                  ${receipts
                    .map(
                      (r) => `
                        <tr>
                          <td class="font-mono font-semibold text-primary">${escapeHtml(r.maPhieuNhap)}</td>
                          <td class="text-sm">${escapeHtml(formatDateTime(r.thoiGian))}</td>
                          <td class="num">${r.chiTiet.length}</td>
                          <td class="num font-bold">${formatVnd(r.tongTien)}</td>
                          <td class="text-sm text-muted">${escapeHtml(r.ghiChu || '—')}</td>
                        </tr>
                      `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          `;
      openModal({
        title: `Lịch sử nhập hàng — ${supplier.tenNcc}`,
        bodyHtml,
        size: 'lg',
      });
    }

    function renderSuppliersTab() {
      const suppliers = getSuppliers({
        keyword: state.supplierKeyword,
        trangThai: state.supplierStatus,
      });

      return `
        <div class="card">
          <div class="card-body flex-col gap-4">
            <div class="filter-bar">
              <div class="flex-1" style="min-width: 240px;">
                <input id="sup-search" type="search" class="form-input"
                  placeholder="Tìm theo mã NCC, tên, SĐT, địa chỉ, nhóm hàng..."
                  value="${escapeHtml(state.supplierKeyword)}" />
              </div>
              <select id="sup-status-filter" class="form-select" style="width: 190px;" aria-label="Lọc trạng thái nhà cung cấp">
                <option value="">Tất cả trạng thái</option>
                <option value="ACTIVE" ${state.supplierStatus === 'ACTIVE' ? 'selected' : ''}>Đang hợp tác</option>
                <option value="INACTIVE" ${state.supplierStatus === 'INACTIVE' ? 'selected' : ''}>Ngừng hợp tác</option>
              </select>
              ${
                canCreateImport
                  ? `
                    <button type="button" id="btn-add-supplier" class="btn btn-primary">
                      ${icon('plus')} <span>Thêm nhà cung cấp</span>
                    </button>
                  `
                  : ''
              }
            </div>

            ${
              suppliers.length === 0
                ? `<div class="empty-state"><h3>Chưa có nhà cung cấp phù hợp</h3><p class="text-muted">Thử thay đổi từ khóa tìm kiếm hoặc bấm "Thêm nhà cung cấp".</p></div>`
                : `
                  <div class="table-wrap">
                    <table class="data-table">
                      <thead>
                        <tr>
                          <th>Mã NCC</th>
                          <th>Nhà cung cấp</th>
                          <th>Liên hệ</th>
                          <th>Mặt hàng cung cấp</th>
                          <th class="num">Số phiếu nhập</th>
                          <th class="num">Tổng giá trị nhập</th>
                          <th>Trạng thái</th>
                          <th>Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${suppliers
                          .map((s) => {
                            const isActive = s.trangThai !== 'INACTIVE';
                            return `
                              <tr>
                                <td class="font-mono font-semibold text-primary">${escapeHtml(s.maNcc)}</td>
                                <td>
                                  <div class="font-medium">${escapeHtml(s.tenNcc)}</div>
                                  <div class="text-xs text-muted">${escapeHtml(s.diaChi || 'Chưa cập nhật địa chỉ')}</div>
                                </td>
                                <td>
                                  <div class="font-mono text-sm">${escapeHtml(s.soDienThoai)}</div>
                                  ${s.email ? `<div class="text-xs text-muted">${escapeHtml(s.email)}</div>` : ''}
                                </td>
                                <td class="text-sm">
                                  <div>${escapeHtml(s.nhomHangCungCap || '—')}</div>
                                  ${s.ghiChu ? `<div class="text-xs text-muted">${escapeHtml(s.ghiChu)}</div>` : ''}
                                </td>
                                <td class="num font-semibold">${s.soPhieuNhap}</td>
                                <td class="num font-bold">${formatVnd(s.tongGiaTriNhap)}</td>
                                <td>
                                  <span class="badge ${isActive ? 'badge-success' : 'badge-neutral'}">
                                    ${isActive ? 'Đang hợp tác' : 'Ngừng hợp tác'}
                                  </span>
                                </td>
                                <td>
                                  <div class="flex items-center gap-1">
                                    <button type="button" class="btn btn-secondary btn-sm" data-sup-history="${escapeHtml(s.id)}">
                                      Lịch sử
                                    </button>
                                    ${
                                      canCreateImport
                                        ? `
                                          <button type="button" class="btn btn-secondary btn-sm" data-sup-edit="${escapeHtml(s.id)}">
                                            Sửa
                                          </button>
                                          <button type="button" class="btn btn-ghost btn-sm" data-sup-toggle="${escapeHtml(s.id)}">
                                            ${isActive ? 'Ngừng' : 'Mở lại'}
                                          </button>
                                        `
                                        : ''
                                    }
                                  </div>
                                </td>
                              </tr>
                            `;
                          })
                          .join('')}
                      </tbody>
                    </table>
                  </div>
                `
            }
          </div>
        </div>
      `;
    }

  function render() {
    container.innerHTML = `
      <div class="flex-col gap-5">
        <div class="page-header">
          <div>
            <h1>Quản lý Hàng hóa, Nhập kho & Thẻ kho</h1>
            <p class="page-subtitle">Theo dõi danh mục hàng hóa, cảnh báo tồn tối thiểu, lập phiếu nhập kho và tra cứu biến động thẻ kho.</p>
          </div>
        </div>

        <div class="tabs-bar" role="tablist" aria-label="Chức năng kho hàng">
          <button type="button" role="tab" class="tab-btn ${state.activeTab === 'products' ? 'active' : ''}"
            data-tab="products" aria-selected="${state.activeTab === 'products'}">
            Danh sách hàng hóa
          </button>
          ${
            canCreateImport
              ? `
                <button type="button" role="tab" class="tab-btn ${state.activeTab === 'import' ? 'active' : ''}"
                  data-tab="import" aria-selected="${state.activeTab === 'import'}">
                  Lập phiếu nhập kho
                </button>
              `
              : ''
          }
          ${
            canAdjustStock
              ? `
                <button type="button" role="tab" class="tab-btn ${state.activeTab === 'audit' ? 'active' : ''}"
                  data-tab="audit" aria-selected="${state.activeTab === 'audit'}">
                  Kiểm kê tồn kho
                </button>
              `
              : ''
          }
          ${
            canViewStockCards
              ? `
                <button type="button" role="tab" class="tab-btn ${state.activeTab === 'stockcards' ? 'active' : ''}"
                  data-tab="stockcards" aria-selected="${state.activeTab === 'stockcards'}">
                  Thẻ kho
                </button>
                <button type="button" role="tab" class="tab-btn ${state.activeTab === 'suppliers' ? 'active' : ''}"
                  data-tab="suppliers" aria-selected="${state.activeTab === 'suppliers'}">
                  Nhà cung cấp
                </button>
              `
              : ''
          }
        </div>

        <div id="inventory-tab-content">
          ${
            state.activeTab === 'products'
              ? renderProductsTab()
              : state.activeTab === 'import'
                ? renderImportTab()
                : state.activeTab === 'audit'
                  ? renderAuditTab()
                  : state.activeTab === 'suppliers'
                    ? renderSuppliersTab()
                    : renderStockCardsTab()
          }
        </div>
      </div>
    `;

    bindEvents();
  }

  function bindEvents() {
    container.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeTab = btn.dataset.tab;
        render();
      });
    });

    if (state.activeTab === 'products') {
      const searchEl = container.querySelector('#inv-search');
      if (searchEl) {
        searchEl.addEventListener('input', (e) => {
          state.keyword = e.target.value;
          render();
          const nextSearch = container.querySelector('#inv-search');
          if (nextSearch) {
            nextSearch.focus();
            nextSearch.setSelectionRange(state.keyword.length, state.keyword.length);
          }
        });
      }

      const catEl = container.querySelector('#inv-category');
      if (catEl) {
        catEl.addEventListener('change', (e) => {
          state.nhomHang = e.target.value;
          render();
        });
      }

      const lowBtn = container.querySelector('#btn-toggle-low-stock');
      if (lowBtn) {
        lowBtn.addEventListener('click', () => {
          state.onlyLowStock = !state.onlyLowStock;
          render();
        });
      }

      const clearBtn = container.querySelector('#btn-clear-prod-filter');
      if (clearBtn) {
        clearBtn.addEventListener('click', () => {
          state.keyword = '';
          state.nhomHang = '';
          state.onlyLowStock = false;
          render();
        });
      }

      const addBtn = container.querySelector('#btn-add-product');
      if (addBtn) {
        addBtn.addEventListener('click', () => openProductModal(null));
      }

      container.querySelectorAll('[data-edit-product]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const prod = getProducts({}).find((p) => p.id === btn.dataset.editProduct);
          if (prod) openProductModal(prod);
        });
      });
    }

    if (state.activeTab === 'import') {
      const supplierEl = container.querySelector('#import-supplier');
      const noteEl = container.querySelector('#import-note');
      const prodSel = container.querySelector('#import-add-product');
      const qtyEl = container.querySelector('#import-add-qty');
      const costEl = container.querySelector('#import-add-cost');
      const errEl = container.querySelector('#import-error');

      if (supplierEl) {
        supplierEl.addEventListener('change', (e) => {
          state.importSupplierId = e.target.value;
        });
      }
      if (noteEl) {
        noteEl.addEventListener('input', (e) => {
          state.importNote = e.target.value;
        });
      }
      if (prodSel && costEl) {
        prodSel.addEventListener('change', () => {
          const p = getProducts({}).find((item) => item.id === prodSel.value);
          if (p) costEl.value = p.giaNhap || 0;
        });
      }

      const addLineBtn = container.querySelector('#btn-add-import-line');
      if (addLineBtn) {
        addLineBtn.addEventListener('click', () => {
          errEl.classList.add('hidden');
          const productId = prodSel.value;
          const qty = Number(qtyEl.value);
          const cost = Number(costEl.value);
          const product = getProducts({}).find((p) => p.id === productId);
          if (!product) {
            errEl.textContent = 'Vui lòng chọn mặt hàng cần nhập.';
            errEl.classList.remove('hidden');
            return;
          }
          if (!Number.isInteger(qty) || qty <= 0) {
            errEl.textContent = 'Số lượng nhập phải là số nguyên lớn hơn 0.';
            errEl.classList.remove('hidden');
            return;
          }
          if (Number.isNaN(cost) || cost < 0) {
            errEl.textContent = 'Đơn giá nhập phải là số không âm.';
            errEl.classList.remove('hidden');
            return;
          }

          const existing = state.importItems.find((i) => i.hangHoaId === product.id);
          if (existing) {
            existing.soLuong += qty;
            existing.donGiaNhap = Math.round(cost);
          } else {
            state.importItems.push({
              hangHoaId: product.id,
              maHang: product.maHang,
              tenHang: product.tenHang,
              donViTinh: product.donViTinh,
              soLuong: qty,
              donGiaNhap: Math.round(cost),
            });
          }
          render();
        });
      }

      container.querySelectorAll('[data-remove-import-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.removeImportIdx);
          state.importItems.splice(idx, 1);
          render();
        });
      });

      const saveImportBtn = container.querySelector('#btn-save-import');
      if (saveImportBtn) {
        saveImportBtn.addEventListener('click', () => {
          errEl.classList.add('hidden');
          const res = createImportReceipt({
            nhaCungCapId: state.importSupplierId,
            ghiChu: state.importNote,
            items: state.importItems,
          });
          if (!res.ok) {
            errEl.textContent = res.error;
            errEl.classList.remove('hidden');
            return;
          }
          state.importItems = [];
          state.importNote = '';
          showToast(`Đã lưu phiếu nhập kho ${res.data.maPhieuNhap} thành công.`, 'success');
          render();
        });
      }
    }

    if (state.activeTab === 'audit') {
      const prodSel = container.querySelector('#audit-product');
      const actualEl = container.querySelector('#audit-actual-qty');
      const reasonEl = container.querySelector('#audit-reason');
      const form = container.querySelector('#audit-form');
      const errEl = container.querySelector('#audit-error');

      if (prodSel) {
        prodSel.addEventListener('change', (e) => {
          state.auditProductId = e.target.value;
          state.auditActualQty = '';
          render();
        });
      }
      if (actualEl) {
        actualEl.addEventListener('input', (e) => {
          state.auditActualQty = e.target.value;
          const products = getProducts({});
          const p = products.find((item) => item.id === state.auditProductId);
          const diffEl = container.querySelector('#audit-diff');
          if (p && diffEl) {
            const val = e.target.value === '' ? null : Number(e.target.value);
            if (val === null || Number.isNaN(val)) {
              diffEl.value = '—';
              diffEl.className = 'form-input num font-bold';
            } else {
              const d = val - p.tonHienTai;
              diffEl.value = d > 0 ? `+${d}` : String(d);
              diffEl.className = `form-input num font-bold ${d > 0 ? 'text-success' : d < 0 ? 'text-danger' : ''}`;
            }
          }
        });
      }
      if (reasonEl) {
        reasonEl.addEventListener('input', (e) => {
          state.auditReason = e.target.value;
        });
      }
      if (form) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          errEl.classList.add('hidden');
          const res = adjustStockAudit({
            hangHoaId: state.auditProductId,
            tonThucTe: state.auditActualQty === '' ? -1 : Number(state.auditActualQty),
            lyDo: state.auditReason,
          });
          if (!res.ok) {
            errEl.textContent = res.error;
            errEl.classList.remove('hidden');
            return;
          }
          state.auditActualQty = '';
          state.auditReason = '';
          showToast(
            `Đã điều chỉnh tồn kho ${res.data.product.tenHang} (chứng từ ${res.data.stockCard.maChungTu}).`,
            'success'
          );
          render();
        });
      }
    }

    if (state.activeTab === 'stockcards') {
      const prodSel = container.querySelector('#card-filter-product');
      const typeSel = container.querySelector('#card-filter-type');
      if (prodSel) {
        prodSel.addEventListener('change', (e) => {
          state.cardProductId = e.target.value;
          render();
        });
      }
      if (typeSel) {
        typeSel.addEventListener('change', (e) => {
          state.cardType = e.target.value;
          render();
        });
      }
    }

    if (state.activeTab === 'suppliers') {
      const searchEl = container.querySelector('#sup-search');
      const statusSel = container.querySelector('#sup-status-filter');
      const addBtn = container.querySelector('#btn-add-supplier');

      if (searchEl) {
        searchEl.addEventListener('input', (e) => {
          state.supplierKeyword = e.target.value;
          render();
          const next = container.querySelector('#sup-search');
          if (next) {
            next.focus();
            next.setSelectionRange(next.value.length, next.value.length);
          }
        });
      }
      if (statusSel) {
        statusSel.addEventListener('change', (e) => {
          state.supplierStatus = e.target.value;
          render();
        });
      }
      if (addBtn) {
        addBtn.addEventListener('click', () => openSupplierModal(null));
      }

      container.querySelectorAll('[data-sup-edit]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const sup = getSuppliers().find((s) => s.id === btn.dataset.supEdit);
          if (sup) openSupplierModal(sup);
        });
      });

      container.querySelectorAll('[data-sup-history]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const sup = getSuppliers().find((s) => s.id === btn.dataset.supHistory);
          if (sup) openSupplierHistoryModal(sup);
        });
      });

      container.querySelectorAll('[data-sup-toggle]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const res = toggleSupplierStatus(btn.dataset.supToggle);
          if (!res.ok) {
            showToast(res.error, 'danger');
            return;
          }
          showToast(
            res.data.trangThai === 'INACTIVE'
              ? `Đã ngừng hợp tác với ${res.data.tenNcc}.`
              : `Đã mở lại hợp tác với ${res.data.tenNcc}.`,
            'info'
          );
          render();
        });
      });
    }
  }

  render();
  return null;
}
