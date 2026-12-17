import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { getCategoryStatsByDateRange } from '../database/queries';
import type {
  AccountWithGroup,
  BalanceSummary,
  MonthlyBreakdownItem,
} from '../types/finance';
import { formatIDR } from './currency';
import { formatFullDate, INDONESIAN_MONTHS, toDateStr } from './date';

export interface ClosingReportPayload {
  year: number;
  monthsData: readonly MonthlyBreakdownItem[];
  totalIncome: number;
  totalExpense: number;
  netCashflow: number;
  avgMonthlyExpense: number;
  savingsRate: number;
  accounts: readonly AccountWithGroup[];
  balanceSummary: BalanceSummary;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function buildClosingReportHtml(
  payload: ClosingReportPayload
): Promise<string> {
  const {
    year,
    monthsData,
    totalIncome,
    totalExpense,
    netCashflow,
    avgMonthlyExpense,
    savingsRate,
    accounts,
    balanceSummary,
  } = payload;

  const expenseCategories = await getCategoryStatsByDateRange(
    `${year}-01-01`,
    `${year}-12-31`,
    'expense'
  ).catch(() => []);

  const printedDate = formatFullDate(toDateStr(new Date()));
  const isSurplus = netCashflow >= 0;

  // Urutkan Januari -> Desember agar rapi dibaca di laporan cetak
  const orderedMonths = [...monthsData].sort(
    (a, b) => a.monthIndex - b.monthIndex
  );

  const monthRowsHtml = orderedMonths
    .map((m) => {
      const monthName = INDONESIAN_MONTHS[m.monthIndex] ?? m.monthStr;
      const netColor =
        m.netCashflow > 0 ? '#2E7D5B' : m.netCashflow < 0 ? '#C0564B' : '#5C6B64';
      return `
        <tr>
          <td>${escapeHtml(monthName)}</td>
          <td class="num income">${escapeHtml(formatIDR(m.totalIncome))}</td>
          <td class="num expense">${escapeHtml(formatIDR(m.totalExpense))}</td>
          <td class="num" style="color:${netColor};font-weight:600;">${escapeHtml(
            formatIDR(m.netCashflow, { showSign: true })
          )}</td>
        </tr>
      `;
    })
    .join('');

  const categoryRowsHtml =
    expenseCategories.length > 0
      ? expenseCategories
          .slice(0, 15)
          .map(
            (cat) => `
          <tr>
            <td>${escapeHtml(cat.categoryName)}</td>
            <td class="num">${cat.transactionCount}</td>
            <td class="num">${cat.percentage.toFixed(1).replace('.', ',')}%</td>
            <td class="num expense">${escapeHtml(formatIDR(cat.totalAmount))}</td>
          </tr>
        `
          )
          .join('')
      : `<tr><td colspan="4" class="empty">Belum ada pengeluaran tercatat di tahun ${year}.</td></tr>`;

  const accountRowsHtml =
    accounts.length > 0
      ? accounts
          .map(
            (acc) => `
          <tr>
            <td>${escapeHtml(acc.name)}</td>
            <td>${escapeHtml(acc.group_name)}</td>
            <td class="num" style="color:${acc.balance < 0 ? '#C0564B' : '#1C2622'};">
              ${escapeHtml(formatIDR(acc.balance))}
            </td>
          </tr>
        `
          )
          .join('')
      : `<tr><td colspan="3" class="empty">Belum ada aset aktif.</td></tr>`;

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Rekap Tutup Buku ${year} - Nalra</title>
  <style>
    @page { margin: 18mm 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #1C2622;
      margin: 0;
      padding: 0;
      font-size: 12px;
      line-height: 1.45;
    }
    .header {
      background: #2B463C;
      color: #F8F5EE;
      padding: 18px 20px;
      border-radius: 10px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
    }
    .brand { font-size: 20px; font-weight: 700; letter-spacing: 2px; }
    .tagline { font-size: 11px; opacity: 0.85; margin-top: 2px; }
    .meta { text-align: right; font-size: 11px; opacity: 0.9; }
    .summary-grid {
      display: flex;
      gap: 10px;
      margin-bottom: 16px;
    }
    .summary-box {
      flex: 1;
      border: 1px solid #E2DDD2;
      background: #F8F5EE;
      border-radius: 8px;
      padding: 10px 12px;
    }
    .summary-label { font-size: 10px; color: #5C6B64; text-transform: uppercase; letter-spacing: 0.4px; }
    .summary-val { font-size: 14px; font-weight: 700; margin-top: 4px; font-variant-numeric: tabular-nums; }
    .income { color: #2E7D5B; }
    .expense { color: #C0564B; }
    .note-bar {
      background: #EFECE4;
      border-radius: 8px;
      padding: 10px 12px;
      margin-bottom: 18px;
      font-size: 11px;
      color: #1C2622;
    }
    h2 {
      font-size: 13px;
      color: #2B463C;
      margin: 16px 0 8px 0;
      border-bottom: 2px solid #2B463C;
      padding-bottom: 4px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 14px;
    }
    th, td {
      padding: 7px 8px;
      border-bottom: 1px solid #E2DDD2;
      text-align: left;
    }
    th {
      background: #F8F5EE;
      color: #5C6B64;
      font-size: 11px;
      font-weight: 700;
    }
    td.num, th.num {
      text-align: right;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    tr.total-row td {
      border-top: 2px solid #2B463C;
      border-bottom: none;
      font-weight: 700;
      background: #F8F5EE;
    }
    .empty {
      text-align: center;
      color: #5C6B64;
      padding: 14px;
    }
    .footer {
      margin-top: 18px;
      text-align: center;
      font-size: 10px;
      color: #5C6B64;
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">nalra</div>
      <div class="tagline">Rekap Tutup Buku Tahun ${year}</div>
    </div>
    <div class="meta">
      <div>Dicetak: ${escapeHtml(printedDate)}</div>
      <div>Status: ${isSurplus ? 'Surplus' : 'Defisit'}</div>
    </div>
  </div>

  <div class="summary-grid">
    <div class="summary-box">
      <div class="summary-label">Total Uang Masuk</div>
      <div class="summary-val income">${escapeHtml(formatIDR(totalIncome, { showSign: true }))}</div>
    </div>
    <div class="summary-box">
      <div class="summary-label">Total Uang Keluar</div>
      <div class="summary-val expense">-${escapeHtml(formatIDR(totalExpense))}</div>
    </div>
    <div class="summary-box">
      <div class="summary-label">Sisa Uang (Net)</div>
      <div class="summary-val ${isSurplus ? 'income' : 'expense'}">${escapeHtml(
        formatIDR(netCashflow, { showSign: true })
      )}</div>
    </div>
  </div>

  <div class="note-bar">
    Rata-rata pengeluaran: <strong>${escapeHtml(formatIDR(avgMonthlyExpense))} / bulan</strong>
    &nbsp;•&nbsp; Rasio sisa: <strong>${savingsRate}%</strong>
    &nbsp;•&nbsp; Aset Bersih saat ini: <strong>${escapeHtml(
      formatIDR(balanceSummary.netWorth)
    )}</strong>
  </div>

  <h2>Rincian Arus Kas Bulanan (${year})</h2>
  <table>
    <thead>
      <tr>
        <th>Bulan</th>
        <th class="num">Uang Masuk</th>
        <th class="num">Uang Keluar</th>
        <th class="num">Selisih</th>
      </tr>
    </thead>
    <tbody>
      ${monthRowsHtml}
      <tr class="total-row">
        <td>Total ${year}</td>
        <td class="num income">${escapeHtml(formatIDR(totalIncome))}</td>
        <td class="num expense">${escapeHtml(formatIDR(totalExpense))}</td>
        <td class="num ${isSurplus ? 'income' : 'expense'}">${escapeHtml(
          formatIDR(netCashflow, { showSign: true })
        )}</td>
      </tr>
    </tbody>
  </table>

  <h2>Pengeluaran per Kategori (${year})</h2>
  <table>
    <thead>
      <tr>
        <th>Kategori</th>
        <th class="num">Transaksi</th>
        <th class="num">Porsi</th>
        <th class="num">Total</th>
      </tr>
    </thead>
    <tbody>
      ${categoryRowsHtml}
    </tbody>
  </table>

  <h2>Posisi Aset & Saldo Saat Ini</h2>
  <table>
    <thead>
      <tr>
        <th>Nama Aset</th>
        <th>Jenis</th>
        <th class="num">Saldo</th>
      </tr>
    </thead>
    <tbody>
      ${accountRowsHtml}
      <tr class="total-row">
        <td colspan="2">Total Aset Bersih (Aset ${escapeHtml(
          formatIDR(balanceSummary.totalAssets)
        )} − Utang ${escapeHtml(formatIDR(balanceSummary.totalLiabilities))})</td>
        <td class="num">${escapeHtml(formatIDR(balanceSummary.netWorth))}</td>
      </tr>
    </tbody>
  </table>

  <div class="footer">
    Dibuat secara lokal &amp; offline oleh Nalra • Uang punya arah.
  </div>
</body>
</html>`;
}

export async function printClosingReport(
  payload: ClosingReportPayload
): Promise<void> {
  const html = await buildClosingReportHtml(payload);
  await Print.printAsync({ html });
}

export async function shareClosingReportPdf(
  payload: ClosingReportPayload
): Promise<void> {
  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('Fitur berbagi file tidak tersedia di perangkat ini.');
  }

  const html = await buildClosingReportHtml(payload);
  const result = await Print.printToFileAsync({ html, base64: true });

  const fileName = `nalra-tutup-buku-${payload.year}.pdf`;
  const destFile = new File(Paths.cache, fileName);
  if (destFile.exists) {
    destFile.delete();
  }

  let shareUri = result.uri;
  if (result.base64) {
    destFile.create({ overwrite: true });
    await destFile.write(result.base64, { encoding: 'base64' });
    shareUri = destFile.uri;
  } else if (result.uri) {
    try {
      const sourceFile = new File(result.uri);
      await sourceFile.copy(destFile);
      shareUri = destFile.uri;
    } catch {
      shareUri = result.uri;
    }
  }

  await Sharing.shareAsync(shareUri, {
    mimeType: 'application/pdf',
    dialogTitle: `Rekap Tutup Buku ${payload.year}`,
    UTI: 'com.adobe.pdf',
  });
}
