function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function downloadCsv(filename, headers, rows) {
  const safeFilename = String(filename || 'report.csv').replace(/\.csv$/i, '.xls');
  const rtlHeaders = [...headers].reverse();
  const rtlRows = rows.map((row) => [...row].reverse());

  const reportTitle = safeFilename
    .replace(/-\d{4}-\d{2}-\d{2}\.xls$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim() || 'تقرير المنظومة';

  const headerCells = rtlHeaders
    .map(
      (h) =>
        `<th style="border:1px solid #334155;background-color:#e2e8f0;color:#0f172a;padding:8px 10px;text-align:right;font-weight:bold;">${escapeHtml(h)}</th>`
    )
    .join('');

  const bodyRows = rtlRows
    .map(
      (row) =>
        `<tr>${row
          .map(
            (cell) =>
              `<td style="border:1px solid #475569;padding:7px 10px;text-align:right;color:#0f172a;">${escapeHtml(cell)}</td>`
          )
          .join('')}</tr>`
    )
    .join('');

  const excelHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office"
xmlns:x="urn:schemas-microsoft-com:office:excel"
xmlns="http://www.w3.org/TR/REC-html40"
dir="rtl">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=utf-8" />
  <style>
    body {
      font-family: "Tahoma", "Arial", sans-serif;
      direction: rtl;
      text-align: center;
    }
    h2.sheet-title {
      font-size: 15pt;
      font-weight: bold;
      text-align: center;
      margin: 12px auto;
    }
    table {
      margin: 0 auto;
      direction: rtl;
      border-collapse: collapse;
      border: 1.5px solid #334155;
      font-family: "Tahoma", "Arial", sans-serif;
      font-size: 11pt;
    }
    th, td {
      border: 1px solid #475569;
      padding: 7px 10px;
      text-align: right;
    }
  </style>
</head>
<body dir="rtl">
  <h2 class="sheet-title" align="center" dir="rtl">${escapeHtml(reportTitle)}</h2>
  <table align="center" dir="rtl" border="1" cellspacing="0" cellpadding="6">
    <thead>
      <tr>${headerCells}</tr>
    </thead>
    <tbody>
      ${bodyRows}
    </tbody>
  </table>
</body>
</html>`;

  const blob = new Blob(['\ufeff', excelHtml], {
    type: 'application/vnd.ms-excel;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeFilename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}