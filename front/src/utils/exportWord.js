function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function downloadWordDoc(filename, title, subtitle, headers, rows) {
  const rtlHeaders = [...headers].reverse();
  const rtlRows = rows.map((row) => [...row].reverse());

  const headerCells = rtlHeaders
    .map(
      (h) =>
        `<th style="border:1px solid #334155;background-color:#f1f5f9;color:#0f172a;padding:8px 10px;text-align:right;font-weight:bold;">${escapeHtml(h)}</th>`
    )
    .join('');

  const bodyRows = rtlRows
    .map(
      (row) =>
        `<tr>${row
          .map(
            (cell) =>
              `<td style="border:1px solid #475569;padding:7px 10px;text-align:right;color:#1e293b;">${escapeHtml(cell)}</td>`
          )
          .join('')}</tr>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    body {
      font-family: "Tahoma", "Arial", sans-serif;
      direction: rtl;
      text-align: center;
      color: #0f172a;
      margin: 24px;
    }
    h1 {
      font-size: 18pt;
      margin: 0 auto 6px auto;
      text-align: center;
    }
    p.subtitle {
      font-size: 10pt;
      color: #475569;
      margin: 0 auto 18px auto;
      text-align: center;
    }
    table {
      width: 92%;
      margin: 0 auto;
      direction: rtl;
      border-collapse: collapse;
      border: 1.5px solid #334155;
      font-size: 10.5pt;
    }
    th, td {
      border: 1px solid #475569;
      padding: 7px 10px;
      text-align: right;
    }
  </style>
</head>
<body dir="rtl">
  <h1 align="center" dir="rtl">${escapeHtml(title)}</h1>
  ${subtitle ? `<p class="subtitle" align="center" dir="rtl">${escapeHtml(subtitle)}</p>` : ''}
  <table align="center" dir="rtl" border="1" cellspacing="0" cellpadding="6">
    <thead>
      <tr>${headerCells}</tr>
    </thead>
    <tbody>
      ${bodyRows || `<tr><td colspan="${rtlHeaders.length}" style="border:1px solid #475569;padding:10px;text-align:center;">لا توجد بيانات</td></tr>`}
    </tbody>
  </table>
</body>
</html>`;

  const blob = new Blob(['\ufeff', html], {
    type: 'application/msword;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}