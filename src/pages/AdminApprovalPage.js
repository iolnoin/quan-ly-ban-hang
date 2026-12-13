/**
 * Màn hình 5: Quản lý Tài khoản (NguoiDung + TaiKhoan), Phê duyệt Ngoại lệ & Nhật ký thao tác.
 * Chỉ dành cho vai trò Quản lý (QuanLy).
 */

import {
  approveRequest,
  createAccount,
  getAccountList,
  getApprovalRequests,
  getAuditLogs,
  getPendingApprovalCount,
  rejectRequest,
  resetPassword,
  toggleAccountLock,
  updateAccount,
} from '../services/adminService.js';
import { getRoleLabel } from '../services/authService.js';
import { escapeHtml, openModal, showConfirmModal, showToast } from '../utils/dom.js';
import { formatDateTime } from '../utils/format.js';
import { icon } from '../utils/icons.js';

const REQUEST_TYPE_META = {
  CHIET_KHAU_VUOT_MUC: { label: 'Chiết khấu vượt mức', badge: 'badge-warning', card: '' },
  NO_VUOT_HAN_MUC: { label: 'Nợ vượt hạn mức', badge: 'badge-danger', card: 'approval-card--danger' },
  HUY_HOA_DON: { label: 'Hủy hóa đơn đã chốt', badge: 'badge-info', card: 'approval-card--info' },
};

const REQUEST_STATUS_META = {
  CHO_DUYET: { label: 'Chờ duyệt', badge: 'badge-warning' },
  DA_DUYET: { label: 'Đã duyệt', badge: 'badge-success' },
  TU_CHOI: { label: 'Từ chối', badge: 'badge-danger' },
};

export function renderAdminApprovalPage(container, { user, params }) {
  const pendingCount = getPendingApprovalCount();
  const initialTab =
    params && params.get('tab')
      ? params.get('tab')
      : pendingCount > 0
        ? 'approvals'
        : 'accounts';

  const state = {
    activeTab: ['approvals', 'accounts', 'audit'].includes(initialTab) ? initialTab : 'approvals',
    filterReqStatus: 'CHO_DUYET',
    filterReqType: '',
    filterAuditAction: '',
    filterAuditKeyword: '',
  };

  function openAccountModal(account = null) {
    const isEdit = Boolean(account);
    const bodyHtml = `
      <form id="account-form" class="flex-col gap-3" novalidate>
        <div id="account-form-error" class="alert alert-danger hidden" role="alert"></div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="acc-name">Họ và tên<span class="required">*</span></label>
            <input id="acc-name" name="hoTen" type="text" class="form-input" required
              placeholder="VD: Nguyễn Minh Khôi"
              value="${escapeHtml(account ? account.hoTen : '')}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="acc-phone">Số điện thoại<span class="required">*</span></label>
            <input id="acc-phone" name="soDienThoai" type="tel" class="form-input" required
              placeholder="VD: 0901234567"
              value="${escapeHtml(account ? account.soDienThoai : '')}" />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label" for="acc-email">Email</label>
          <input id="acc-email" name="email" type="email" class="form-input"
            placeholder="VD: nhanvien@qlbh.vn"
            value="${escapeHtml(account ? account.email : '')}" />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="acc-username">Tên đăng nhập<span class="required">*</span></label>
            <input id="acc-username" name="tenDangNhap" type="text" class="form-input font-mono"
              ${isEdit ? 'disabled' : 'required'}
              placeholder="VD: thungan02"
              value="${escapeHtml(account ? account.tenDangNhap : '')}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="acc-role">Vai trò<span class="required">*</span></label>
            <select id="acc-role" name="vaiTro" class="form-select">
              <option value="NhanVienBanHang" ${account && account.vaiTro === 'NhanVienBanHang' ? 'selected' : ''}>Nhân viên bán hàng</option>
              <option value="NhanVienKho" ${account && account.vaiTro === 'NhanVienKho' ? 'selected' : ''}>Nhân viên kho</option>
              <option value="QuanLy" ${account && account.vaiTro === 'QuanLy' ? 'selected' : ''}>Quản lý</option>
            </select>
          </div>
        </div>
        ${
          !isEdit
            ? `
              <div class="form-group">
                <label class="form-label" for="acc-password">Mật khẩu khởi tạo<span class="required">*</span></label>
                <input id="acc-password" name="matKhau" type="password" class="form-input" required
                  placeholder="Tối thiểu 4 ký tự" value="123456" />
              </div>
            `
            : ''
        }
      </form>
    `;

    const footerHtml = `
      <button type="button" class="btn btn-secondary" data-modal-close>Hủy bỏ</button>
      <button type="submit" form="account-form" class="btn btn-primary">
        ${isEdit ? 'Lưu thay đổi' : 'Tạo tài khoản'}
      </button>
    `;

    const { backdrop, close } = openModal({
      title: isEdit ? `Cập nhật tài khoản ${account.tenDangNhap}` : 'Thêm tài khoản nhân viên mới',
      bodyHtml,
      footerHtml,
      size: 'md',
    });

    const form = backdrop.querySelector('#account-form');
    const errEl = backdrop.querySelector('#account-form-error');

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      errEl.classList.add('hidden');
      const fd = new FormData(form);
      const res = isEdit
        ? updateAccount(account.taiKhoanId, {
            hoTen: fd.get('hoTen'),
            soDienThoai: fd.get('soDienThoai'),
            email: fd.get('email'),
            vaiTro: fd.get('vaiTro'),
          })
        : createAccount({
            hoTen: fd.get('hoTen'),
            soDienThoai: fd.get('soDienThoai'),
            email: fd.get('email'),
            tenDangNhap: fd.get('tenDangNhap'),
            matKhau: fd.get('matKhau'),
            vaiTro: fd.get('vaiTro'),
          });

      if (!res.ok) {
        errEl.textContent = res.error;
        errEl.classList.remove('hidden');
        return;
      }

      close();
      showToast(
        isEdit
          ? `Đã cập nhật tài khoản ${res.data.tenDangNhap}.`
          : `Đã tạo tài khoản ${res.data.tenDangNhap} thành công.`,
        'success'
      );
      render();
    });
  }

  function renderApprovalsTab() {
    const requests = getApprovalRequests({
      trangThai: state.filterReqStatus,
      loaiYeuCau: state.filterReqType,
    });

    return `
      <div class="flex-col gap-4">
        <div class="card">
          <div class="card-body flex-col gap-4">
            <div class="filter-bar">
              <div style="min-width: 200px;">
                <label class="sr-only" for="req-filter-status">Lọc trạng thái</label>
                <select id="req-filter-status" class="form-select">
                  <option value="">Tất cả trạng thái</option>
                  <option value="CHO_DUYET" ${state.filterReqStatus === 'CHO_DUYET' ? 'selected' : ''}>Chờ duyệt</option>
                  <option value="DA_DUYET" ${state.filterReqStatus === 'DA_DUYET' ? 'selected' : ''}>Đã duyệt</option>
                  <option value="TU_CHOI" ${state.filterReqStatus === 'TU_CHOI' ? 'selected' : ''}>Từ chối</option>
                </select>
              </div>
              <div style="min-width: 220px;">
                <label class="sr-only" for="req-filter-type">Lọc loại yêu cầu</label>
                <select id="req-filter-type" class="form-select">
                  <option value="">Tất cả loại ngoại lệ</option>
                  <option value="CHIET_KHAU_VUOT_MUC" ${state.filterReqType === 'CHIET_KHAU_VUOT_MUC' ? 'selected' : ''}>Chiết khấu vượt mức</option>
                  <option value="NO_VUOT_HAN_MUC" ${state.filterReqType === 'NO_VUOT_HAN_MUC' ? 'selected' : ''}>Nợ vượt hạn mức</option>
                  <option value="HUY_HOA_DON" ${state.filterReqType === 'HUY_HOA_DON' ? 'selected' : ''}>Hủy hóa đơn đã chốt</option>
                </select>
              </div>
            </div>

            ${
              requests.length === 0
                ? `
                  <div class="empty-state">
                    <div class="empty-state-icon">${icon('checkCircle')}</div>
                    <h3>${
                      state.filterReqStatus === 'CHO_DUYET'
                        ? 'Hiện không có yêu cầu ngoại lệ nào đang chờ duyệt'
                        : 'Không có yêu cầu ngoại lệ nào phù hợp'
                    }</h3>
                    <p>Mọi yêu cầu chiết khấu vượt mức, nợ vượt hạn mức hoặc hủy hóa đơn từ quầy sẽ xuất hiện tại đây.</p>
                  </div>
                `
                : `
                  <div class="flex-col gap-3">
                    ${requests
                      .map((req) => {
                        const typeMeta = REQUEST_TYPE_META[req.loaiYeuCau] || {
                          label: req.loaiYeuCau,
                          badge: 'badge-neutral',
                          card: '',
                        };
                        const statusMeta = REQUEST_STATUS_META[req.trangThai] || {
                          label: req.trangThai,
                          badge: 'badge-neutral',
                        };
                        const cardModifier =
                          req.trangThai === 'DA_DUYET'
                            ? 'approval-card--success'
                            : req.trangThai === 'TU_CHOI'
                              ? 'approval-card--danger'
                              : typeMeta.card;

                        return `
                          <div class="approval-card ${cardModifier}">
                            <div class="flex items-center justify-between gap-3 flex-wrap">
                              <div class="flex items-center gap-2 flex-wrap">
                                <span class="font-mono font-bold text-primary">${escapeHtml(req.maYeuCau)}</span>
                                <span class="badge ${typeMeta.badge}">${escapeHtml(typeMeta.label)}</span>
                                <span class="badge ${statusMeta.badge}">${escapeHtml(statusMeta.label)}</span>
                              </div>
                              <span class="text-xs text-muted">${escapeHtml(formatDateTime(req.ngayTao))}</span>
                            </div>

                            <div class="mt-2 font-semibold text-base">${escapeHtml(req.tomTat)}</div>
                            <div class="text-sm text-secondary mt-1">
                              <strong>Người gửi:</strong> ${escapeHtml(req.tenNguoiGui)} (${escapeHtml(getRoleLabel(req.vaiTroNguoiGui))})
                              · <strong>Lý do:</strong> ${escapeHtml(req.lyDoGui || 'Không có ghi chú')}
                            </div>

                            ${
                              req.trangThai === 'CHO_DUYET'
                                ? `
                                  <div class="flex items-center justify-end gap-2 mt-3 pt-3" style="border-top: 1px solid var(--border-default);">
                                    <button type="button" class="btn btn-danger-outline btn-sm" data-reject-req="${escapeHtml(req.id)}">
                                      ${icon('x')} <span>Từ chối</span>
                                    </button>
                                    <button type="button" class="btn btn-success btn-sm" data-approve-req="${escapeHtml(req.id)}">
                                      ${icon('checkCircle')} <span>Đồng ý duyệt</span>
                                    </button>
                                  </div>
                                `
                                : `
                                  <div class="text-xs text-muted mt-2 pt-2" style="border-top: 1px solid var(--border-default);">
                                    Xử lý bởi <strong>${escapeHtml(req.tenNguoiDuyet || '—')}</strong> lúc ${escapeHtml(formatDateTime(req.ngayXuLy))}
                                    ${req.ghiChuDuyet ? ` · Ghi chú: "${escapeHtml(req.ghiChuDuyet)}"` : ''}
                                  </div>
                                `
                            }
                          </div>
                        `;
                      })
                      .join('')}
                  </div>
                `
            }
          </div>
        </div>
      </div>
    `;
  }

  function renderAccountsTab() {
    const accounts = getAccountList();
    return `
      <div class="card">
        <div class="card-header">
          <div>
            <h2>Danh sách tài khoản nhân sự (${accounts.length})</h2>
            <p class="text-sm text-muted">Quản lý hồ sơ người dùng (NguoiDung) gắn với tài khoản đăng nhập (TaiKhoan).</p>
          </div>
          <button type="button" id="btn-add-account" class="btn btn-primary btn-sm">
            ${icon('userPlus')} <span>Thêm tài khoản</span>
          </button>
        </div>
        <div class="card-body">
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Mã ND</th>
                  <th>Họ và tên</th>
                  <th>Số điện thoại</th>
                  <th>Tên đăng nhập</th>
                  <th>Vai trò</th>
                  <th>Trạng thái</th>
                  <th class="text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                ${accounts
                  .map((acc) => {
                    const isSelf = acc.taiKhoanId === user.taiKhoanId;
                    const isLocked = acc.trangThai === 'LOCKED';
                    return `
                      <tr>
                        <td class="font-mono font-semibold">${escapeHtml(acc.maNguoiDung)}</td>
                        <td class="font-medium">
                          ${escapeHtml(acc.hoTen)}
                          ${isSelf ? '<span class="badge badge-info ml-1">Đang đăng nhập</span>' : ''}
                        </td>
                        <td class="text-secondary">${escapeHtml(acc.soDienThoai)}</td>
                        <td class="font-mono font-semibold">${escapeHtml(acc.tenDangNhap)}</td>
                        <td><span class="badge badge-neutral">${escapeHtml(getRoleLabel(acc.vaiTro))}</span></td>
                        <td>
                          ${
                            isLocked
                              ? '<span class="badge badge-danger">Bị khóa</span>'
                              : '<span class="badge badge-success">Đang hoạt động</span>'
                          }
                        </td>
                        <td class="text-right">
                          <div class="flex items-center justify-end gap-1">
                            <button type="button" class="btn btn-ghost btn-sm" data-edit-acc="${escapeHtml(acc.taiKhoanId)}">
                              ${icon('edit')} <span>Sửa</span>
                            </button>
                            <button type="button" class="btn btn-ghost btn-sm" data-reset-pw="${escapeHtml(acc.taiKhoanId)}" title="Đặt lại mật khẩu về 123456">
                              ${icon('key')} <span>Đặt lại MK</span>
                            </button>
                            <button type="button"
                              class="btn ${isLocked ? 'btn-secondary' : 'btn-danger-outline'} btn-sm"
                              data-toggle-lock="${escapeHtml(acc.taiKhoanId)}"
                              ${isSelf ? 'disabled title="Không thể tự khóa tài khoản đang đăng nhập"' : ''}>
                              ${icon(isLocked ? 'unlock' : 'lock')}
                              <span>${isLocked ? 'Mở khóa' : 'Khóa'}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    `;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function renderAuditTab() {
    const logs = getAuditLogs({
      hanhDong: state.filterAuditAction,
      keyword: state.filterAuditKeyword,
    });

    return `
      <div class="card">
        <div class="card-body flex-col gap-4">
          <div class="filter-bar">
            <div class="flex-1" style="min-width: 240px;">
              <label class="sr-only" for="audit-search">Tìm kiếm nhật ký</label>
              <input id="audit-search" type="search" class="form-input"
                placeholder="Tìm theo người thực hiện, mã chứng từ, mô tả..."
                value="${escapeHtml(state.filterAuditKeyword)}" />
            </div>
            <div style="min-width: 220px;">
              <label class="sr-only" for="audit-action-filter">Lọc theo hành động</label>
              <select id="audit-action-filter" class="form-select">
                <option value="">Tất cả hành động</option>
                <option value="CHOT_DON" ${state.filterAuditAction === 'CHOT_DON' ? 'selected' : ''}>Chốt đơn bán hàng</option>
                <option value="NHAP_KHO" ${state.filterAuditAction === 'NHAP_KHO' ? 'selected' : ''}>Nhập kho</option>
                <option value="KIEM_KE" ${state.filterAuditAction === 'KIEM_KE' ? 'selected' : ''}>Kiểm kê tồn kho</option>
                <option value="THU_NO" ${state.filterAuditAction === 'THU_NO' ? 'selected' : ''}>Thu công nợ</option>
                <option value="DUYET_NGOAI_LE" ${state.filterAuditAction === 'DUYET_NGOAI_LE' ? 'selected' : ''}>Duyệt ngoại lệ</option>
                <option value="TU_CHOI_NGOAI_LE" ${state.filterAuditAction === 'TU_CHOI_NGOAI_LE' ? 'selected' : ''}>Từ chối ngoại lệ</option>
                <option value="DANG_NHAP" ${state.filterAuditAction === 'DANG_NHAP' ? 'selected' : ''}>Đăng nhập</option>
              </select>
            </div>
          </div>

          ${
            logs.length === 0
              ? `
                <div class="empty-state">
                  <div class="empty-state-icon">${icon('clock')}</div>
                  <h3>Không có bản ghi nhật ký phù hợp</h3>
                  <p>Thử thay đổi từ khóa hoặc bộ lọc hành động.</p>
                </div>
              `
              : `
                <div class="table-wrap">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Thời gian</th>
                        <th>Người thực hiện</th>
                        <th>Vai trò</th>
                        <th>Hành động</th>
                        <th>Đối tượng</th>
                        <th>Mô tả chi tiết</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${logs
                        .map(
                          (log) => `
                            <tr>
                              <td class="text-sm">${escapeHtml(formatDateTime(log.thoiGian))}</td>
                              <td class="font-medium">${escapeHtml(log.tenNguoiThucHien)}</td>
                              <td class="text-xs text-muted">${escapeHtml(getRoleLabel(log.vaiTro))}</td>
                              <td><span class="badge badge-neutral font-mono">${escapeHtml(log.hanhDong)}</span></td>
                              <td class="font-mono text-sm">${escapeHtml(log.doiTuong)}</td>
                              <td class="text-sm">${escapeHtml(log.moTa)}</td>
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

  function render() {
    const currentPending = getPendingApprovalCount();

    container.innerHTML = `
      <div class="flex-col gap-5">
        <div class="page-header">
          <div>
            <h1>Quản trị Tài khoản, Phê duyệt Ngoại lệ & Nhật ký</h1>
            <p class="page-subtitle">Kiểm soát tài khoản nhân sự, phê duyệt các ngoại lệ phát sinh tại quầy và truy vết toàn bộ lịch sử thao tác.</p>
          </div>
        </div>

        <div class="tabs-bar" role="tablist" aria-label="Chức năng quản trị">
          <button type="button" role="tab" class="tab-btn ${state.activeTab === 'approvals' ? 'active' : ''}"
            data-tab="approvals" aria-selected="${state.activeTab === 'approvals'}">
            <span>Phê duyệt ngoại lệ</span>
            ${currentPending > 0 ? `<span class="badge badge-danger ml-2">${currentPending}</span>` : ''}
          </button>
          <button type="button" role="tab" class="tab-btn ${state.activeTab === 'accounts' ? 'active' : ''}"
            data-tab="accounts" aria-selected="${state.activeTab === 'accounts'}">
            Quản lý tài khoản
          </button>
          <button type="button" role="tab" class="tab-btn ${state.activeTab === 'audit' ? 'active' : ''}"
            data-tab="audit" aria-selected="${state.activeTab === 'audit'}">
            Nhật ký thao tác
          </button>
        </div>

        <div id="admin-tab-content">
          ${
            state.activeTab === 'approvals'
              ? renderApprovalsTab()
              : state.activeTab === 'accounts'
                ? renderAccountsTab()
                : renderAuditTab()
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

    if (state.activeTab === 'approvals') {
      const statusSel = container.querySelector('#req-filter-status');
      const typeSel = container.querySelector('#req-filter-type');
      if (statusSel) {
        statusSel.addEventListener('change', (e) => {
          state.filterReqStatus = e.target.value;
          render();
        });
      }
      if (typeSel) {
        typeSel.addEventListener('change', (e) => {
          state.filterReqType = e.target.value;
          render();
        });
      }

      container.querySelectorAll('[data-approve-req]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const reqId = btn.dataset.approveReq;
          const { confirmed, value } = await showConfirmModal({
            title: 'Xác nhận phê duyệt ngoại lệ',
            message:
              'Đồng ý duyệt sẽ tự động cập nhật dữ liệu liên thông (chốt đơn/trừ tồn/cộng nợ hoặc hủy hóa đơn/hoàn kho/giảm nợ).',
            confirmText: 'Đồng ý duyệt',
            variant: 'success',
            optionalInput: true,
            inputLabel: 'Ghi chú phê duyệt (không bắt buộc)',
            inputPlaceholder: 'VD: Đồng ý áp dụng ưu đãi cho khách thân thiết',
          });
          if (!confirmed) return;

          const res = approveRequest(reqId, value);
          if (!res.ok) {
            showToast(res.error, 'danger');
            return;
          }
          showToast(`Đã phê duyệt yêu cầu ${res.data.request.maYeuCau} thành công.`, 'success');
          render();
        });
      });

      container.querySelectorAll('[data-reject-req]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const reqId = btn.dataset.rejectReq;
          const { confirmed, value } = await showConfirmModal({
            title: 'Từ chối yêu cầu ngoại lệ',
            message: 'Yêu cầu bị từ chối sẽ không làm thay đổi tồn kho hay công nợ.',
            confirmText: 'Xác nhận từ chối',
            variant: 'danger',
            requireInput: true,
            inputLabel: 'Lý do từ chối',
            inputPlaceholder: 'Nhập lý do từ chối bắt buộc...',
          });
          if (!confirmed) return;

          const res = rejectRequest(reqId, value);
          if (!res.ok) {
            showToast(res.error, 'danger');
            return;
          }
          showToast(`Đã từ chối yêu cầu ${res.data.maYeuCau}.`, 'info');
          render();
        });
      });
    }

    if (state.activeTab === 'accounts') {
      const addBtn = container.querySelector('#btn-add-account');
      if (addBtn) {
        addBtn.addEventListener('click', () => openAccountModal(null));
      }

      const accounts = getAccountList();
      container.querySelectorAll('[data-edit-acc]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const acc = accounts.find((a) => a.taiKhoanId === btn.dataset.editAcc);
          if (acc) openAccountModal(acc);
        });
      });

      container.querySelectorAll('[data-toggle-lock]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const acc = accounts.find((a) => a.taiKhoanId === btn.dataset.toggleLock);
          if (!acc) return;
          const isLocked = acc.trangThai === 'LOCKED';
          const { confirmed } = await showConfirmModal({
            title: isLocked ? 'Mở khóa tài khoản' : 'Khóa tài khoản nhân viên',
            message: isLocked
              ? `Mở khóa tài khoản "${acc.tenDangNhap}" (${acc.hoTen}) để cho phép đăng nhập lại?`
              : `Khóa tài khoản "${acc.tenDangNhap}" (${acc.hoTen})? Tài khoản bị khóa sẽ không thể đăng nhập hệ thống.`,
            confirmText: isLocked ? 'Mở khóa' : 'Khóa tài khoản',
            variant: isLocked ? 'primary' : 'danger',
          });
          if (!confirmed) return;

          const res = toggleAccountLock(acc.taiKhoanId);
          if (!res.ok) {
            showToast(res.error, 'danger');
            return;
          }
          showToast(
            res.data.trangThai === 'LOCKED'
              ? `Đã khóa tài khoản ${res.data.tenDangNhap}.`
              : `Đã mở khóa tài khoản ${res.data.tenDangNhap}.`,
            'success'
          );
          render();
        });
      });

      container.querySelectorAll('[data-reset-pw]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const acc = accounts.find((a) => a.taiKhoanId === btn.dataset.resetPw);
          if (!acc) return;
          const { confirmed } = await showConfirmModal({
            title: 'Đặt lại mật khẩu',
            message: `Đặt lại mật khẩu của tài khoản "${acc.tenDangNhap}" (${acc.hoTen}) về mật khẩu mặc định "123456"?`,
            confirmText: 'Đặt lại mật khẩu',
            variant: 'warning',
          });
          if (!confirmed) return;

          const res = resetPassword(acc.taiKhoanId, '123456');
          if (!res.ok) {
            showToast(res.error, 'danger');
            return;
          }
          showToast(`Đã đặt lại mật khẩu cho "${res.data.tenDangNhap}" về "123456".`, 'success');
          render();
        });
      });
    }

    if (state.activeTab === 'audit') {
      const searchEl = container.querySelector('#audit-search');
      const actionEl = container.querySelector('#audit-action-filter');
      if (searchEl) {
        searchEl.addEventListener('input', (e) => {
          state.filterAuditKeyword = e.target.value;
          render();
          const nextSearch = container.querySelector('#audit-search');
          if (nextSearch) {
            nextSearch.focus();
            nextSearch.setSelectionRange(state.filterAuditKeyword.length, state.filterAuditKeyword.length);
          }
        });
      }
      if (actionEl) {
        actionEl.addEventListener('change', (e) => {
          state.filterAuditAction = e.target.value;
          render();
        });
      }
    }
  }

  render();
  return null;
}
