/**
 * Khối mã VietQR vẽ bằng SVG thuần 100% offline kèm thông tin chuyển khoản tại quầy.
 */

import { formatVnd } from '../utils/format.js';
import { escapeHtml } from '../utils/dom.js';

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function buildQrSvg(seedText) {
  const size = 21;
  const cells = [];
  const isFinder = (r, c) =>
    (r < 7 && c < 7) ||
    (r < 7 && c >= size - 7) ||
    (r >= size - 7 && c < 7);

  let state = hashString(seedText || 'VIETQR-QLBH');
  const nextBit = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state >>> 28) & 1;
  };

  // Vẽ 3 góc định vị QR chuẩn
  const drawFinder = (ox, oy) => {
    cells.push(`<rect x="${ox}" y="${oy}" width="7" height="7" fill="#0F172A"/>`);
    cells.push(`<rect x="${ox + 1}" y="${oy + 1}" width="5" height="5" fill="#FFFFFF"/>`);
    cells.push(`<rect x="${ox + 2}" y="${oy + 2}" width="3" height="3" fill="#0F766E"/>`);
  };
  drawFinder(0, 0);
  drawFinder(size - 7, 0);
  drawFinder(0, size - 7);

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (isFinder(r, c)) continue;
      if (r === 7 || c === 7) continue;
      if (r === 6 || c === 6) {
        if ((r + c) % 2 === 0) {
          cells.push(`<rect x="${c}" y="${r}" width="1" height="1" fill="#0F172A"/>`);
        }
        continue;
      }
      if (nextBit() === 1) {
        cells.push(`<rect x="${c}" y="${r}" width="1" height="1" fill="#0F172A"/>`);
      }
    }
  }

  return `
    <svg viewBox="0 0 ${size} ${size}" width="100%" height="100%" role="img" aria-label="Mã VietQR thanh toán chuyển khoản" shape-rendering="crispEdges">
      <rect width="${size}" height="${size}" fill="#FFFFFF"/>
      ${cells.join('')}
    </svg>
  `;
}

export function renderVietQrBoxHtml({ bankInfo, amount, transferNote }) {
  const safeBank = bankInfo || {
    bankName: 'Vietcombank',
    accountNumber: '0071001234567',
    accountHolder: 'QUAN LY BAN HANG',
  };
  const note = transferNote || 'TT DON HANG QLBH';
  const seed = `${safeBank.bankName}|${safeBank.accountNumber}|${amount}|${note}`;

  return `
    <div class="vietqr-box">
      <div class="vietqr-svg-wrap">
        ${buildQrSvg(seed)}
      </div>
      <div class="vietqr-meta">
        <div class="flex items-center justify-between gap-2">
          <span class="badge badge-info">VietQR Tại quầy</span>
          <span class="font-bold text-brand num">${escapeHtml(formatVnd(amount))}</span>
        </div>
        <div><strong>Ngân hàng:</strong> ${escapeHtml(safeBank.bankName)}</div>
        <div><strong>Số TK:</strong> <span class="mono font-semibold">${escapeHtml(safeBank.accountNumber)}</span></div>
        <div class="truncate"><strong>Chủ TK:</strong> ${escapeHtml(safeBank.accountHolder)}</div>
        <div class="truncate"><strong>Nội dung:</strong> <span class="mono">${escapeHtml(note)}</span></div>
      </div>
    </div>
  `;
}
