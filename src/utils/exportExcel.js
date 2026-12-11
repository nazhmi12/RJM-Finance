// Builds branded Excel (.xlsx) reports for CV Rizky Jaya Mandiri.
// ExcelJS is large, so it is loaded only when the user exports.

const COMPANY = 'CV RIZKY JAYA MANDIRI';
const APP = 'RJM Finance';
const LOGO_URL = '/brand/rjm-logo.png';

const C = {
  green: 'FF244E3A',
  greenSoft: 'FFEAF4ED',
  greenText: 'FF2F7D55',
  red: 'FFC2543E',
  redSoft: 'FFFBEFEB',
  orange: 'FFE98B47',
  orangeSoft: 'FFFBF0E5',
  purpleSoft: 'FFF1EDF8',
  purpleText: 'FF6E58A0',
  cream: 'FFF8F6F0',
  line: 'FFE6E2D8',
  text: 'FF2B2E28',
  muted: 'FF8A8C83',
  white: 'FFFFFFFF',
};

const DATE_ID = '[$-421]dd mmm yyyy';
const RUPIAH = '"Rp" #,##0;[Red]-"Rp" #,##0;"Rp" 0';
const FONT = 'Calibri';

const fill = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const thin = (argb = C.line) => ({ style: 'thin', color: { argb } });

function toDate(value) {
  if (!value) return null;
  const [y, m, d] = String(value).slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function dateText(value) {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(
    new Date(`${value}T00:00:00`)
  );
}

function printedAt() {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());
}

async function loadLogo() {
  try {
    const res = await fetch(LOGO_URL);
    if (!res.ok) return null;
    return await res.arrayBuffer();
  } catch {
    return null;
  }
}

function setWidths(ws, widths) {
  widths.forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });
}

// Dark green band with logo, company name, report title and period.
function addHeader(ws, wb, logoId, { title, period, lastCol, textCol = 3, indent = 0 }) {
  const bandRows = [1, 2, 3, 4, 5];
  bandRows.forEach((r) => {
    ws.getRow(r).height = r === 1 || r === 5 ? 10 : 22;
    for (let c = 1; c <= lastCol; c += 1) ws.getCell(r, c).fill = fill(C.green);
  });

  if (logoId != null) {
    ws.addImage(logoId, { tl: { col: 0.25, row: 1.05 }, ext: { width: 84, height: 84 }, editAs: 'oneCell' });
  }

  ws.mergeCells(2, textCol, 2, lastCol);
  ws.mergeCells(3, textCol, 3, lastCol);
  ws.mergeCells(4, textCol, 4, lastCol);

  const company = ws.getCell(2, textCol);
  company.value = COMPANY;
  company.font = { name: FONT, size: 16, bold: true, color: { argb: C.white } };
  company.alignment = { vertical: 'middle', indent };

  const titleCell = ws.getCell(3, textCol);
  titleCell.value = {
    richText: [
      { text: `${title}  `, font: { name: FONT, size: 12, bold: true, color: { argb: 'FFF2AD70' } } },
      { text: `·  ${APP}`, font: { name: FONT, size: 11, color: { argb: 'FFC6D2C8' } } },
    ],
  };
  titleCell.alignment = { vertical: 'middle', indent };

  const periodCell = ws.getCell(4, textCol);
  periodCell.value = `${period}   ·   Dicetak ${printedAt()}`;
  periodCell.font = { name: FONT, size: 10, color: { argb: 'FFC6D2C8' } };
  periodCell.alignment = { vertical: 'middle', indent };

  ws.getRow(6).height = 14;
  return 7;
}

// A row of summary "cards": label on top, big value below.
function addSummaryCards(ws, startRow, cards) {
  const labelRow = ws.getRow(startRow);
  const valueRow = ws.getRow(startRow + 1);
  const noteRow = ws.getRow(startRow + 2);
  labelRow.height = 20;
  valueRow.height = 28;
  noteRow.height = 18;

  cards.forEach((card) => {
    const [from, to] = card.cols;
    [startRow, startRow + 1, startRow + 2].forEach((r) => {
      if (to > from) ws.mergeCells(r, from, r, to);
      for (let c = from; c <= to; c += 1) {
        const cell = ws.getCell(r, c);
        cell.fill = fill(card.bg);
        cell.border = {
          left: c === from ? { style: 'medium', color: { argb: card.accent } } : undefined,
          top: r === startRow ? thin(card.bg) : undefined,
          bottom: r === startRow + 2 ? thin(card.bg) : undefined,
        };
      }
    });

    const label = ws.getCell(startRow, from);
    label.value = card.label.toUpperCase();
    label.font = { name: FONT, size: 9, bold: true, color: { argb: C.muted } };
    label.alignment = { vertical: 'bottom', indent: 1 };

    const value = ws.getCell(startRow + 1, from);
    value.value = card.value;
    value.numFmt = card.numFmt || RUPIAH;
    value.font = { name: FONT, size: 15, bold: true, color: { argb: card.accent } };
    value.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    const note = ws.getCell(startRow + 2, from);
    note.value = card.note || '';
    note.font = { name: FONT, size: 9, italic: true, color: { argb: C.muted } };
    note.alignment = { vertical: 'top', indent: 1 };
  });

  return startRow + 4;
}

function addSectionTitle(ws, row, text, sub, lastCol) {
  ws.mergeCells(row, 1, row, lastCol);
  const cell = ws.getCell(row, 1);
  cell.value = {
    richText: [
      { text, font: { name: FONT, size: 12, bold: true, color: { argb: C.text } } },
      ...(sub ? [{ text: `   ${sub}`, font: { name: FONT, size: 9, color: { argb: C.muted } } }] : []),
    ],
  };
  cell.alignment = { vertical: 'middle' };
  cell.border = { bottom: { style: 'medium', color: { argb: C.green } } };
  ws.getRow(row).height = 22;
  return row + 1;
}

function styleHeaderRow(ws, row, lastCol, alignRightFrom) {
  const r = ws.getRow(row);
  r.height = 22;
  for (let c = 1; c <= lastCol; c += 1) {
    const cell = ws.getCell(row, c);
    cell.fill = fill(C.green);
    cell.font = { name: FONT, size: 10, bold: true, color: { argb: C.white } };
    cell.alignment = {
      vertical: 'middle',
      horizontal: c >= alignRightFrom ? 'left' : c === 1 ? 'left' : 'left',
      indent: 1,
    };
    cell.border = { bottom: thin(C.green) };
  }
}

function styleBodyRow(ws, row, lastCol, index, alignRightFrom) {
  ws.getRow(row).height = 18;
  for (let c = 1; c <= lastCol; c += 1) {
    const cell = ws.getCell(row, c);
    if (index % 2 === 1) cell.fill = fill(C.cream);
    cell.font = { name: FONT, size: 10, color: { argb: C.text }, ...(cell.font || {}) };
    cell.alignment = {
      vertical: 'middle',
      horizontal: c >= alignRightFrom ? 'right' : c === 1 ? 'center' : 'left',
      indent: c >= alignRightFrom ? 1 : 0,
      wrapText: false,
    };
    cell.border = { bottom: thin() };
  }
}

function styleTotalRow(ws, row, lastCol) {
  ws.getRow(row).height = 22;
  for (let c = 1; c <= lastCol; c += 1) {
    const cell = ws.getCell(row, c);
    cell.fill = fill(C.greenSoft);
    cell.font = { name: FONT, size: 11, bold: true, color: { argb: C.green } };
    cell.border = { top: { style: 'medium', color: { argb: C.green } }, bottom: thin(C.green) };
    if (!cell.alignment) cell.alignment = { vertical: 'middle' };
  }
}

function addFooterNote(ws, row, lastCol) {
  ws.mergeCells(row, 1, row, lastCol);
  const cell = ws.getCell(row, 1);
  cell.value = `Dokumen ini dibuat otomatis oleh ${APP} untuk ${COMPANY}.`;
  cell.font = { name: FONT, size: 8, italic: true, color: { argb: C.muted } };
  cell.alignment = { horizontal: 'center' };
}

function setupPage(ws, lastCol, printTitleRow) {
  ws.pageSetup = {
    paperSize: 9, // A4
    orientation: 'landscape',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    horizontalCentered: true,
    margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.6, header: 0.2, footer: 0.3 },
    printTitlesRow: printTitleRow ? `${printTitleRow}:${printTitleRow}` : undefined,
  };
  ws.headerFooter = {
    oddFooter: `&L&8${COMPANY}&C&8Halaman &P dari &N&R&8${APP}`,
  };
  ws.views = [{ showGridLines: false }];
  ws.properties.defaultRowHeight = 18;
  return lastCol;
}

// Transaction table. Split income/expense columns when both types are present.
function addTransactionTable(ws, startRow, transactions, { split, lastCol }) {
  const headers = split
    ? ['No', 'Tanggal', 'Jenis', 'Kategori', 'Keterangan', 'Metode', 'Uang Masuk', 'Uang Keluar']
    : ['No', 'Tanggal', 'Kategori', 'Keterangan', 'Metode', 'Nominal'];
  const moneyFrom = split ? 7 : 6;

  const headerRow = startRow;
  headers.forEach((h, i) => {
    ws.getCell(headerRow, i + 1).value = h;
  });
  styleHeaderRow(ws, headerRow, lastCol, moneyFrom);

  const sorted = [...transactions].sort((a, b) =>
    String(a.transaction_date).localeCompare(String(b.transaction_date))
  );

  let row = headerRow + 1;
  if (!sorted.length) {
    ws.mergeCells(row, 1, row, lastCol);
    const cell = ws.getCell(row, 1);
    cell.value = 'Belum ada transaksi pada periode ini.';
    cell.font = { name: FONT, size: 10, italic: true, color: { argb: C.muted } };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(row).height = 26;
    return { nextRow: row + 2, headerRow };
  }

  sorted.forEach((t, i) => {
    const isIncome = t.type === 'income';
    const values = split
      ? [
          i + 1,
          toDate(t.transaction_date),
          isIncome ? 'Uang Masuk' : 'Uang Keluar',
          t.category || '-',
          t.description || '-',
          t.payment_method || 'Tunai',
          isIncome ? Number(t.amount) : null,
          isIncome ? null : Number(t.amount),
        ]
      : [
          i + 1,
          toDate(t.transaction_date),
          t.category || '-',
          t.description || '-',
          t.payment_method || 'Tunai',
          Number(t.amount),
        ];
    values.forEach((v, c) => {
      ws.getCell(row, c + 1).value = v;
    });
    styleBodyRow(ws, row, lastCol, i, moneyFrom);
    ws.getCell(row, 2).numFmt = DATE_ID;
    ws.getCell(row, 1).font = { name: FONT, size: 9, color: { argb: C.muted } };
    for (let c = moneyFrom; c <= lastCol; c += 1) ws.getCell(row, c).numFmt = RUPIAH;

    if (split) {
      const typeCell = ws.getCell(row, 3);
      typeCell.font = { name: FONT, size: 10, bold: true, color: { argb: isIncome ? C.greenText : C.red } };
      ws.getCell(row, 7).font = { name: FONT, size: 10, color: { argb: C.greenText } };
      ws.getCell(row, 8).font = { name: FONT, size: 10, color: { argb: C.red } };
    }
    row += 1;
  });

  const first = headerRow + 1;
  const last = row - 1;
  ws.mergeCells(row, 1, row, moneyFrom - 1);
  const label = ws.getCell(row, 1);
  label.value = `Total (${sorted.length} transaksi)`;
  const sumOf = (pred) => sorted.filter(pred).reduce((s, t) => s + Number(t.amount), 0);
  const results = split
    ? [sumOf((t) => t.type === 'income'), sumOf((t) => t.type !== 'income')]
    : [sumOf(() => true)];
  for (let c = moneyFrom; c <= lastCol; c += 1) {
    const col = ws.getColumn(c).letter;
    const cell = ws.getCell(row, c);
    cell.value = { formula: `SUM(${col}${first}:${col}${last})`, result: results[c - moneyFrom] };
    cell.numFmt = RUPIAH;
  }
  styleTotalRow(ws, row, lastCol);
  label.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };
  for (let c = moneyFrom; c <= lastCol; c += 1) {
    ws.getCell(row, c).alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };
  }

  ws.autoFilter = { from: { row: headerRow, column: 1 }, to: { row: last, column: lastCol } };
  return { nextRow: row + 2, headerRow };
}

function categoryRows(transactions, type) {
  const map = new Map();
  transactions
    .filter((t) => t.type === type)
    .forEach((t) => map.set(t.category || 'Lainnya', (map.get(t.category || 'Lainnya') || 0) + Number(t.amount)));
  const total = [...map.values()].reduce((s, v) => s + v, 0);
  return [...map.entries()]
    .map(([category, amount]) => ({ category, amount, pct: total ? amount / total : 0 }))
    .sort((a, b) => b.amount - a.amount);
}

function addCategoryTable(ws, startRow, title, items, accent, soft) {
  let row = addSectionTitle(ws, startRow, title, null, 4);
  ['No', 'Kategori', 'Jumlah', 'Porsi'].forEach((h, i) => {
    ws.getCell(row, i + 1).value = h;
  });
  styleHeaderRow(ws, row, 4, 3);
  for (let c = 1; c <= 4; c += 1) ws.getCell(row, c).fill = fill(accent);
  row += 1;

  if (!items.length) {
    ws.mergeCells(row, 1, row, 4);
    const cell = ws.getCell(row, 1);
    cell.value = 'Tidak ada data pada periode ini.';
    cell.font = { name: FONT, size: 10, italic: true, color: { argb: C.muted } };
    cell.alignment = { horizontal: 'center' };
    return row + 2;
  }

  const first = row;
  items.forEach((item, i) => {
    ws.getCell(row, 1).value = i + 1;
    ws.getCell(row, 2).value = item.category;
    ws.getCell(row, 3).value = item.amount;
    ws.getCell(row, 4).value = item.pct;
    styleBodyRow(ws, row, 4, i, 3);
    ws.getCell(row, 3).numFmt = RUPIAH;
    ws.getCell(row, 4).numFmt = '0%';
    row += 1;
  });

  // In-cell data bars make the share column read like the progress bars in the app.
  ws.addConditionalFormatting({
    ref: `D${first}:D${row - 1}`,
    rules: [{ type: 'dataBar', minLength: 0, maxLength: 100, cfvo: [{ type: 'num', value: 0 }, { type: 'num', value: 1 }], color: { argb: accent }, gradient: false }],
  });

  ws.mergeCells(row, 1, row, 2);
  ws.getCell(row, 1).value = 'Total';
  ws.getCell(row, 3).value = {
    formula: `SUM(C${first}:C${row - 1})`,
    result: items.reduce((sum, item) => sum + item.amount, 0),
  };
  ws.getCell(row, 3).numFmt = RUPIAH;
  ws.getCell(row, 4).value = 1;
  ws.getCell(row, 4).numFmt = '0%';
  styleTotalRow(ws, row, 4);
  for (let c = 1; c <= 4; c += 1) {
    ws.getCell(row, c).fill = fill(soft);
    ws.getCell(row, c).font = { name: FONT, size: 11, bold: true, color: { argb: accent } };
    ws.getCell(row, c).border = { top: { style: 'medium', color: { argb: accent } } };
  }
  ws.getCell(row, 1).alignment = { horizontal: 'right', indent: 1, vertical: 'middle' };
  ws.getCell(row, 3).alignment = { horizontal: 'right', indent: 1, vertical: 'middle' };
  ws.getCell(row, 4).alignment = { horizontal: 'right', indent: 1, vertical: 'middle' };
  return row + 3;
}

async function newWorkbook() {
  const [{ default: ExcelJS }, logo] = await Promise.all([
    import('exceljs/dist/exceljs.min.js'),
    loadLogo(),
  ]);
  const wb = new ExcelJS.Workbook();
  wb.creator = APP;
  wb.company = COMPANY;
  wb.created = new Date();
  const logoId = logo ? wb.addImage({ buffer: logo, extension: 'png' }) : null;
  return { wb, logoId };
}

async function download(wb, filename) {
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Full financial report: summary cards, all transactions, and a per-category sheet. */
export async function exportFinancialReport({ transactions, outstanding, periodLabel, filename }) {
  const { wb, logoId } = await newWorkbook();
  const income = transactions.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0);
  const expense = transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0);
  const countIn = transactions.filter((t) => t.type === 'income').length;
  const countOut = transactions.length - countIn;

  const lastCol = 8;
  const ws = wb.addWorksheet('Laporan Keuangan', { properties: { tabColor: { argb: C.green } } });
  setWidths(ws, [8, 15, 15, 28, 36, 13, 20, 20]);
  let row = addHeader(ws, wb, logoId, { title: 'LAPORAN KEUANGAN', period: periodLabel, lastCol });

  row = addSummaryCards(
    ws,
    row,
    [
      { cols: [1, 3], label: 'Uang masuk', value: income, note: `${countIn} transaksi`, accent: C.greenText, bg: C.greenSoft },
      { cols: [4, 4], label: 'Uang keluar', value: expense, note: `${countOut} transaksi`, accent: C.red, bg: C.redSoft },
      { cols: [5, 5], label: 'Saldo bersih', value: income - expense, note: 'Masuk dikurangi keluar', accent: 'FFB8642A', bg: C.orangeSoft },
      { cols: [6, 8], label: 'Sisa piutang', value: outstanding, note: 'Di luar arus kas', accent: C.purpleText, bg: C.purpleSoft },
    ]
  );

  row = addSectionTitle(ws, row, 'Rincian Transaksi', 'diurutkan dari tanggal terlama', lastCol);
  const { nextRow, headerRow } = addTransactionTable(ws, row, transactions, { split: true, lastCol });
  addFooterNote(ws, nextRow, lastCol);
  setupPage(ws, lastCol, headerRow);

  const wc = wb.addWorksheet('Per Kategori', { properties: { tabColor: { argb: C.orange } } });
  setWidths(wc, [6, 40, 20, 30]);
  // Narrow sheet: start the header text in column B, indented past the logo.
  let crow = addHeader(wc, wb, logoId, {
    title: 'RINGKASAN PER KATEGORI',
    period: periodLabel,
    lastCol: 4,
    textCol: 2,
    indent: 6,
  });
  crow = addCategoryTable(wc, crow, 'Pemasukan per kategori', categoryRows(transactions, 'income'), C.greenText, C.greenSoft);
  crow = addCategoryTable(wc, crow, 'Pengeluaran per kategori', categoryRows(transactions, 'expense'), C.red, C.redSoft);
  addFooterNote(wc, crow, 4);
  setupPage(wc, 4);
  wc.pageSetup.orientation = 'portrait';

  await download(wb, filename);
}

/** Single-type export from the Uang Masuk / Uang Keluar pages. */
export async function exportTransactionList({ transactions, type, filterLabel, filename }) {
  const { wb, logoId } = await newWorkbook();
  const isIncome = type === 'income';
  const total = transactions.reduce((s, t) => s + Number(t.amount), 0);
  const lastCol = 6;
  const title = isIncome ? 'DAFTAR UANG MASUK' : 'DAFTAR UANG KELUAR';

  const ws = wb.addWorksheet(isIncome ? 'Uang Masuk' : 'Uang Keluar', {
    properties: { tabColor: { argb: isIncome ? C.greenText : C.red } },
  });
  setWidths(ws, [8, 15, 26, 40, 13, 22]);
  let row = addHeader(ws, wb, logoId, { title, period: filterLabel, lastCol });

  const dates = transactions.map((t) => t.transaction_date).filter(Boolean).sort();
  row = addSummaryCards(
    ws,
    row,
    [
      {
        cols: [1, 3],
        label: isIncome ? 'Total uang masuk' : 'Total uang keluar',
        value: total,
        note: `${transactions.length} transaksi`,
        accent: isIncome ? C.greenText : C.red,
        bg: isIncome ? C.greenSoft : C.redSoft,
      },
      {
        cols: [4, 6],
        label: 'Rata-rata per transaksi',
        value: transactions.length ? Math.round(total / transactions.length) : 0,
        note: dates.length ? `${dateText(dates[0])} s.d. ${dateText(dates[dates.length - 1])}` : 'Tidak ada data',
        accent: 'FFB8642A',
        bg: C.orangeSoft,
      },
    ]
  );

  row = addSectionTitle(ws, row, 'Rincian Transaksi', 'diurutkan dari tanggal terlama', lastCol);
  const { nextRow, headerRow } = addTransactionTable(ws, row, transactions, { split: false, lastCol });
  addFooterNote(ws, nextRow, lastCol);
  setupPage(ws, lastCol, headerRow);
  ws.pageSetup.orientation = 'portrait';

  await download(wb, filename);
}
