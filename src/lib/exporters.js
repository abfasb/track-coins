import { formatDateLong } from './format';

const csvCell = (value) => {
  const s = String(value ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function download(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportCSV({ month, expenses, catMap, startingSalary }) {
  const header = ['Date', 'Item', 'Category', 'Amount (PHP)'];
  const rows = [...expenses]
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
    .map((e) => [
      new Date(e.createdAt || Date.now()).toISOString().slice(0, 10),
      csvCell(e.title),
      csvCell(catMap[e.categoryId]?.name || 'Uncategorized'),
      Number(e.amount || 0).toFixed(2),
    ]);

  const total = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const footer = [
    [],
    ['', '', 'Starting salary', Number(startingSalary || 0).toFixed(2)],
    ['', '', 'Total deducted', total.toFixed(2)],
    ['', '', 'Remaining', (Number(startingSalary || 0) - total).toFixed(2)],
  ];

  const csv = [header, ...rows, ...footer].map((r) => r.join(',')).join('\n');
  download(`peso-ledger-${month}.csv`, `\uFEFF${csv}`, 'text/csv;charset=utf-8;');
}

export function exportJSON({ month, expenses, categories, monthRecord }) {
  const payload = {
    exportedAt: new Date().toISOString(),
    month,
    monthRecord,
    categories,
    expenses: expenses.map((e) => ({
      ...e,
      date: formatDateLong(e.createdAt),
    })),
  };
  download(
    `peso-ledger-${month}.json`,
    JSON.stringify(payload, null, 2),
    'application/json',
  );
}