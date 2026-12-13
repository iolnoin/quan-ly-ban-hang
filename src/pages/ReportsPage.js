/**
 * Màn hình 6: Báo cáo Doanh thu, Tồn kho & Công nợ (Chỉ Quản lý).
 * Bao gồm: Bộ lọc thời gian (Hôm nay / 7 ngày qua / Tháng này), 4 thẻ KPI,
 * Biểu đồ cột doanh thu theo ngày, Top mặt hàng bán chạy, Bảng tồn kho thấp & Công nợ cần thu.
 */

import { getDashboardReport } from '../services/adminService.js';
import { escapeHtml } from '../utils/dom.js';
import { formatVnd } from '../utils/format.js';
import { icon } from '../utils/icons.js';

function formatShortVnd(amount) {
  if (!amount) return '0';
  if (amount >= 1000000) {
    const m = amount / 1000000;
    return `${m % 1 === 0 ? m.toFixed(0) : m.toFixed(1).replace('.', ',')}tr`;
  }
  if (amount >= 1000) {
    return `${Math.round(amount / 1000)}k`;
  }
  return String(amount);
}

export function renderReportsPage(container, { onNavigate }) {
  const state = {
    range: '7_DAYS', // 'TODAY' | '7_DAYS' | 'THIS_MONTH'
  };

  function render() {
    const report = getDashboardReport(state.range);
    const { kpi, revenueByDay, topProducts, lowStockProducts, topDebtors } = report;

    const maxRevenue = Math.max(...revenueByDay.map((d) => d.doanhThu), 1);
    const maxProductRev = Math.max(...topProducts.map((p) => p.doanhThu), 1);

    // Hiển thị tối đa 14 cột gần nhất cho biểu đồ tháng này để không chật
    const chartDays = revenueByDay.length > 14 ? revenueByDay.slice(-14) : revenueByDay;

    container.innerHTML = `
      <div class="flex-col gap-5">
        <div class="page-header">
          <div>
            <h1>Báo cáo Doanh thu, Tồn kho & Công nợ</h1>
            <p class="page-subtitle">Số liệu tổng hợp thời gian thực từ toàn bộ hóa đơn, kho hàng và công nợ khách quen.</p>
          </div>
          <div class="segmented-control" role="group" aria-label="Bộ lọc thời gian báo cáo">
            <button type="button" class="segmented-btn ${state.range === 'TODAY' ? 'active' : ''}" data-range="TODAY">
              Hôm nay
            </button>
            <button type="button" class="segmented-btn ${state.range === '7_DAYS' ? 'active' : ''}" data-range="7_DAYS">
              7 ngày qua
            </button>
            <button type="button" class="segmented-btn ${state.range === 'THIS_MONTH' ? 'active' : ''}" data-range="THIS_MONTH">
              Tháng này
            </button>
          </div>
        </div>

        <!-- 4 Thẻ KPI Tổng quan -->
        <div class="kpi-grid">
          <div class="kpi-card">
            <div class="kpi-label">Doanh thu thuần</div>
            <div class="kpi-value text-primary num">${escapeHtml(formatVnd(kpi.doanhThuThuan))}</div>
            <div class="kpi-sub">Loại trừ các hóa đơn đã hủy</div>
          </div>

          <div class="kpi-card">
            <div class="kpi-label">Đơn hàng thành công</div>
            <div class="kpi-value num">${kpi.soDonThanhCong}</div>
            <div class="kpi-sub">
              Chờ duyệt: <strong>${kpi.soYeuCauChoDuyet}</strong> · Đã hủy: <strong>${kpi.soDonDaHuy}</strong>
            </div>
          </div>

          <div class="kpi-card">
            <div class="kpi-label">Cảnh báo tồn kho thấp</div>
            <div class="kpi-value num ${kpi.soMatHangTonThap > 0 ? 'text-warning' : 'text-success'}">
              ${kpi.soMatHangTonThap} / ${kpi.tongSoMatHang}
            </div>
            <div class="kpi-sub">Mặt hàng dưới hoặc bằng mức tồn tối thiểu</div>
          </div>

          <div class="kpi-card">
            <div class="kpi-label">Tổng công nợ phải thu</div>
            <div class="kpi-value num ${kpi.tongCongNoPhaiThu > 0 ? 'text-danger' : 'text-success'}">
              ${escapeHtml(formatVnd(kpi.tongCongNoPhaiThu))}
            </div>
            <div class="kpi-sub">${kpi.soKhachConNo} khách quen đang có dư nợ</div>
          </div>
        </div>

        <!-- Hàng 2: Biểu đồ doanh thu & Top mặt hàng bán chạy -->
        <div class="report-main-grid">
          <div class="card">
            <div class="card-header">
              <div>
                <h2>Biểu đồ doanh thu theo ngày</h2>
                <p class="text-xs text-muted">Đơn vị: VNĐ (chỉ tính hóa đơn hoàn thành)</p>
              </div>
            </div>
            <div class="card-body">
              ${
                chartDays.every((d) => d.doanhThu === 0)
                  ? `
                    <div class="empty-state">
                      <div class="empty-state-icon">${icon('chart')}</div>
                      <h3>Chưa có doanh thu trong khoảng thời gian này</h3>
                      <p>Doanh thu sẽ tự động cập nhật ngay khi có hóa đơn chốt thành công tại quầy POS.</p>
                    </div>
                  `
                  : `
                    <div class="bar-chart" role="img" aria-label="Biểu đồ cột doanh thu theo ngày">
                      ${chartDays
                        .map((d) => {
                          const heightPct = d.doanhThu > 0 ? Math.max(8, Math.round((d.doanhThu / maxRevenue) * 100)) : 2;
                          return `
                            <div class="bar-col" title="${escapeHtml(d.label)}: ${escapeHtml(formatVnd(d.doanhThu))} (${d.soDon} đơn)">
                              <div class="bar-value">${escapeHtml(formatShortVnd(d.doanhThu))}</div>
                              <div class="bar-fill" style="height: ${heightPct}%;"></div>
                              <div class="bar-label">${escapeHtml(d.label)}</div>
                            </div>
                          `;
                        })
                        .join('')}
                    </div>
                  `
              }
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h2>Mặt hàng bán chạy</h2>
                <p class="text-xs text-muted">Xếp hạng theo doanh thu trong kỳ</p>
              </div>
            </div>
            <div class="card-body">
              ${
                topProducts.length === 0
                  ? `
                    <div class="empty-state">
                      <p class="text-muted">Chưa có dữ liệu bán hàng trong kỳ đã chọn.</p>
                    </div>
                  `
                  : `
                    <div class="rank-list">
                      ${topProducts
                        .slice(0, 6)
                        .map((item, idx) => {
                          const pct = Math.max(8, Math.round((item.doanhThu / maxProductRev) * 100));
                          return `
                            <div class="rank-item">
                              <div class="flex items-center justify-between gap-2">
                                <div class="flex items-center gap-2">
                                  <span class="rank-badge ${idx < 3 ? 'rank-badge--top' : ''}">${idx + 1}</span>
                                  <div>
                                    <div class="font-medium text-sm">${escapeHtml(item.tenHang)}</div>
                                    <div class="text-xs text-muted">Đã bán: ${item.soLuongBan} ${escapeHtml(item.donViTinh)}</div>
                                  </div>
                                </div>
                                <div class="num font-semibold text-sm text-primary">${escapeHtml(formatVnd(item.doanhThu))}</div>
                              </div>
                              <div class="rank-bar-track">
                                <div class="rank-bar-fill" style="width: ${pct}%"></div>
                              </div>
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

        <!-- Hàng 3: Cảnh báo tồn kho thấp & Công nợ cần thu -->
        <div class="report-bottom-grid">
          <div class="card">
            <div class="card-header">
              <div>
                <h2>Hàng dưới mức tồn tối thiểu (${lowStockProducts.length})</h2>
                <p class="text-xs text-muted">Cần ưu tiên lập phiếu nhập kho bổ sung</p>
              </div>
              <button type="button" id="btn-go-import" class="btn btn-secondary btn-sm">
                <span>Nhập hàng ngay</span> ${icon('arrowRight')}
              </button>
            </div>
            <div class="card-body">
              ${
                lowStockProducts.length === 0
                  ? `
                    <div class="alert alert-success">
                      <span class="alert-icon">${icon('checkCircle')}</span>
                      <div class="alert-body text-sm">Tồn kho đang ở mức an toàn. Không có mặt hàng nào dưới mức tối thiểu.</div>
                    </div>
                  `
                  : `
                    <div class="table-wrap">
                      <table class="data-table">
                        <thead>
                          <tr>
                            <th>Mặt hàng</th>
                            <th class="num">Tồn hiện tại</th>
                            <th class="num">Tối thiểu</th>
                            <th>Trạng thái</th>
                          </tr>
                        </thead>
                        <tbody>
                          ${lowStockProducts
                            .map(
                              (p) => `
                                <tr>
                                  <td>
                                    <div class="font-medium">${escapeHtml(p.tenHang)}</div>
                                    <div class="text-xs text-muted font-mono">${escapeHtml(p.maHang)} · ${escapeHtml(p.donViTinh)}</div>
                                  </td>
                                  <td class="num font-bold text-danger">${p.tonHienTai}</td>
                                  <td class="num text-muted">${p.tonToiThieu}</td>
                                  <td>
                                    ${
                                      p.mucDoTon === 'HET_HANG'
                                        ? '<span class="badge badge-danger">Hết hàng</span>'
                                        : '<span class="badge badge-warning">Sắp hết hàng</span>'
                                    }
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
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h2>Công nợ cần thu (${topDebtors.length})</h2>
                <p class="text-xs text-muted">Sắp xếp theo tổng nợ hiện tại giảm dần</p>
              </div>
              <button type="button" id="btn-go-customers" class="btn btn-secondary btn-sm">
                <span>Thu nợ</span> ${icon('arrowRight')}
              </button>
            </div>
            <div class="card-body">
              ${
                topDebtors.length === 0
                  ? `
                    <div class="alert alert-success">
                      <span class="alert-icon">${icon('checkCircle')}</span>
                      <div class="alert-body text-sm">Không có công nợ quá hạn cần thu.</div>
                    </div>
                  `
                  : `
                    <div class="table-wrap">
                      <table class="data-table">
                        <thead>
                          <tr>
                            <th>Khách hàng</th>
                            <th class="num">Tổng nợ</th>
                            <th class="num">Hạn mức</th>
                            <th class="text-right">Thao tác</th>
                          </tr>
                        </thead>
                        <tbody>
                          ${topDebtors
                            .map(
                              (c) => `
                                <tr>
                                  <td>
                                    <div class="font-medium">${escapeHtml(c.hoTen)}</div>
                                    <div class="text-xs text-muted font-mono">${escapeHtml(c.maKhachHang)} · ${escapeHtml(c.soDienThoai)}</div>
                                  </td>
                                  <td class="num font-bold text-danger">${escapeHtml(formatVnd(c.tongNoHienTai))}</td>
                                  <td class="num text-muted">${escapeHtml(formatVnd(c.hanMucNo))}</td>
                                  <td class="text-right">
                                    <button type="button" class="btn btn-ghost btn-sm text-primary"
                                      data-collect-customer="${escapeHtml(c.id)}">
                                      Thu nợ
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
            </div>
          </div>
        </div>
      </div>
    `;

    bindEvents();
  }

  function bindEvents() {
    container.querySelectorAll('[data-range]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.range = btn.dataset.range;
        render();
      });
    });

    const goImport = container.querySelector('#btn-go-import');
    if (goImport) {
      goImport.addEventListener('click', () => onNavigate('#/inventory?tab=import'));
    }

    const goCustomers = container.querySelector('#btn-go-customers');
    if (goCustomers) {
      goCustomers.addEventListener('click', () => onNavigate('#/customers'));
    }

    container.querySelectorAll('[data-collect-customer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onNavigate(`#/customers?customerId=${encodeURIComponent(btn.dataset.collectCustomer)}`);
      });
    });
  }

  render();
  return null;
}
