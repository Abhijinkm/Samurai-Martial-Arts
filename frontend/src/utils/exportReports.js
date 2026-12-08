import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

export const exportReportToPDF = ({ title, subtitle, columns, rows, filename }) => {
  const doc = new jsPDF({ orientation: columns.length > 6 ? 'landscape' : 'portrait' });

  // Header Banner
  doc.setFillColor(12, 12, 15);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 30, 'F');

  doc.setTextColor(212, 175, 55);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('SAMURAI MARTIAL ARTS ACADEMY', 14, 13);

  doc.setTextColor(220, 220, 220);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Abu Dhabi, United Arab Emirates | Management Report', 14, 20);
  doc.text(`Generated: ${new Date().toLocaleString()}`, doc.internal.pageSize.getWidth() - 14, 20, {
    align: 'right',
  });

  doc.setTextColor(20, 20, 25);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(title, 14, 41);

  if (subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(90, 90, 100);
    doc.text(subtitle, 14, 48);
  }

  autoTable(doc, {
    startY: subtitle ? 54 : 48,
    head: [columns],
    body: rows,
    theme: 'grid',
    styles: {
      fontSize: 8.5,
      cellPadding: 3,
      textColor: [25, 25, 30],
    },
    headStyles: {
      fillColor: [23, 23, 29],
      textColor: [212, 175, 55],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 248, 250],
    },
  });

  doc.save(`${filename}.pdf`);
};

export const exportReportToExcel = ({ sheetName, data, filename }) => {
  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, `${filename}.xlsx`);
};

export const exportFullAccountsWorkbook = (wbData, month) => {
  const workbook = XLSX.utils.book_new();
  const s = wbData.summary || {};

  // 1. Summary Dashboard
  const summaryRows = [
    ['SAMURAI MARTIAL ARTS ACADEMY'],
    ['FINANCIAL ACCOUNTS, COACH SALARIES & PETTY CASH SUMMARY | Abu Dhabi, United Arab Emirates'],
    [`Month: ${month} | Currency: AED | Separate Petty Cash Account Included`],
    [],
    ['MAIN ACADEMY OPERATING ACCOUNT', 'Amount (AED)', 'PETTY CASH ACCOUNT (SEPARATE ACCOUNT)', 'Amount (AED)'],
    ['Total Daily Income', s.totalDailyIncome || 0, 'Petty Cash Opening Balance', s.pettyOpeningBalance || 0],
    ['Total Coach Salaries', s.totalCoachSalaries || 0, 'Total Cash In / Replenishments', s.pettyCashIn || 0],
    ['General Daily Expenses', s.generalDailyExpenses || 0, 'Total Petty Cash Spent (Cash Out)', s.pettyCashOut || 0],
    ['Cleaning Expenses', s.totalCleaning || 0, 'Current Petty Cash Closing Balance', s.pettyClosingBalance || 0],
    ['Maintenance Expenses', s.totalMaintenance || 0, 'Coach Salaries Paid', s.coachSalariesPaid || 0],
    ['Total Operating Outflows', s.totalOperatingOutflows || 0, 'Coach Salaries Pending', s.coachSalariesPending || 0],
    ['Net Operating Profit / (Loss)', s.netProfit || 0, '', ''],
  ];
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet(summaryRows),
    'Summary Dashboard'
  );

  // 2. Coach / Staff Salaries
  const salRows = [
    ['SAMURAI MARTIAL ARTS ACADEMY'],
    ['STAFF / COACH SALARIES REGISTER | Abu Dhabi, United Arab Emirates'],
    [],
    ['Row', 'Staff Name', 'Month', 'Monthly Salary (AED)', 'Advances (AED)', 'Paid Salary (AED)', 'Pending Salary (AED)', 'Payment Method', 'Payment Date', 'Status', 'Notes'],
    ...(wbData.staffSalaries || []).map((r, i) => [
      i + 1,
      r.staffName,
      r.month,
      r.monthlySalary || 0,
      r.advances || 0,
      r.paidAmount || 0,
      r.pendingSalary || 0,
      r.paymentMethod || 'Cash',
      r.paymentDate || '',
      r.status,
      r.notes || '',
    ]),
  ];
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(salRows), 'Coach Salaries');

  // 3. Daily Income
  const incRows = [
    ['SAMURAI MARTIAL ARTS ACADEMY'],
    ['DAILY INCOME REGISTER | Abu Dhabi, United Arab Emirates'],
    [],
    ['Date', 'Receipt / Ref #', 'Student / Payer Name', 'Income Category / Style', 'Payment Method', 'Description / Notes', 'Amount (AED)'],
    ...(wbData.dailyIncome || []).map((r) => [
      r.dateKey,
      r.voucherNo || '-',
      r.partyName || '-',
      r.category || '-',
      r.paymentSource || 'Cash',
      r.description || '',
      r.amount || 0,
    ]),
    ['TOTAL DAILY INCOME (AED)', '', '', '', '', '', s.totalDailyIncome || 0],
  ];
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(incRows), 'Daily Income');

  // 4. Daily Expenses
  const expRows = [
    ['SAMURAI MARTIAL ARTS ACADEMY'],
    ['DAILY EXPENSES REGISTER (MAIN ACCOUNT) | Abu Dhabi, United Arab Emirates'],
    [],
    ['Date', 'Voucher / Inv #', 'Vendor / Payee', 'Expense Category', 'Payment Source', 'Description / Notes', 'Amount (AED)'],
    ...(wbData.dailyExpenses || []).map((r) => [
      r.dateKey,
      r.voucherNo || '-',
      r.partyName || '-',
      r.category || '-',
      r.paymentSource || 'Main Cash',
      r.description || '',
      r.amount || 0,
    ]),
    ['TOTAL DAILY EXPENSES (AED)', '', '', '', '', '', s.generalDailyExpenses || 0],
  ];
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(expRows), 'Daily Expenses');

  // 5. Cleaning & Maintenance
  const cmRows = [
    ['SAMURAI MARTIAL ARTS ACADEMY'],
    ['CLEANING & MAINTENANCE LOG | Abu Dhabi, United Arab Emirates'],
    [],
    ['Date', 'Type', 'Area / Equipment', 'Vendor / Staff', 'Invoice / Ref #', 'Status', 'Next Due Date', 'Cost (AED)'],
    ...(wbData.cleaningMaintenance || []).map((r) => [
      r.dateKey,
      r.subType || r.category,
      r.description || '',
      r.partyName || '',
      r.voucherNo || '',
      r.status || 'Completed',
      r.nextDueDate || '',
      r.amount || 0,
    ]),
    ['COMBINED CLEANING & MAINTENANCE TOTAL (AED)', '', '', '', '', '', '', s.totalCM || 0],
  ];
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet(cmRows),
    'Cleaning & Maintenance'
  );

  // 6. Petty Cash Account
  const pcRows = [
    ['SAMURAI MARTIAL ARTS ACADEMY'],
    ['PETTY CASH ACCOUNT (SEPARATE ACCOUNT) | Abu Dhabi, United Arab Emirates'],
    [],
    ['OPENING PETTY CASH BALANCE (BROUGHT FORWARD)', '', '', '', '', '', '', s.pettyOpeningBalance || 0],
    ['Date', 'Voucher #', 'Petty Cash Category', 'Paid To / Source', 'Description', 'Cash In / Top-Up (AED)', 'Cash Out / Expense (AED)', 'Running Balance (AED)'],
    ...(wbData.pettyCash || []).map((r) => [
      r.dateKey,
      r.voucherNo || '',
      r.category || '',
      r.partyName || '',
      r.description || '',
      r.cashIn || 0,
      r.amount || 0,
      r.runningBalance || 0,
    ]),
    ['PETTY CASH TOTALS & CLOSING BALANCE (AED)', '', '', '', '', s.pettyCashIn || 0, s.pettyCashOut || 0, s.pettyClosingBalance || 0],
  ];
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(pcRows), 'Petty Cash Account');

  XLSX.writeFile(workbook, `Samurai_Academy_Accounts_${month}.xlsx`);
};

export const downloadReceiptPDF = (receipt) => {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(12, 12, 15);
  doc.rect(0, 0, pageWidth, 40, 'F');

  doc.setTextColor(212, 175, 55);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('SAMURAI MARTIAL ARTS ACADEMY', 16, 16);

  doc.setTextColor(225, 225, 230);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Abu Dhabi, United Arab Emirates', 16, 24);
  doc.text('Official Fee Payment Receipt', 16, 31);

  doc.setTextColor(212, 175, 55);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`RECEIPT #${receipt.receiptNumber}`, pageWidth - 16, 20, { align: 'right' });

  doc.setTextColor(20, 20, 25);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Student Information', 16, 54);

  doc.setFont('helvetica', 'normal');
  const student = receipt.student || {};
  const linesLeft = [
    `Student Name: ${receipt.studentName || student.studentName || '-'}`,
    `Student ID: ${receipt.studentId || student.studentId || '-'}`,
    `Style: ${student.martialArtsStyle || '-'}`,
  ];
  linesLeft.forEach((line, idx) => doc.text(line, 16, 62 + idx * 6.5));

  doc.setFont('helvetica', 'bold');
  doc.text('Payment Details', 118, 54);
  doc.setFont('helvetica', 'normal');
  const payDate = receipt.paymentDate
    ? new Date(receipt.paymentDate).toLocaleDateString('en-GB')
    : '-';
  const linesRight = [
    `Payment Date: ${payDate}`,
    `Method: ${receipt.paymentMethod || 'Cash'}`,
    `Package: ${receipt.feePaymentType}`,
    `Status: ${receipt.status || 'Paid'}`,
  ];
  linesRight.forEach((line, idx) => doc.text(line, 118, 62 + idx * 6.5));

  const tableRows = [];
  if (receipt.feePaymentType !== 'Attendance Count Package') {
    tableRows.push([
      `${receipt.feePaymentType} (${receipt.billingMonth || 'Subscription'})`,
      receipt.nextDueDate
        ? `Next Due: ${new Date(receipt.nextDueDate).toLocaleDateString('en-GB')}`
        : 'Subscription Cycle',
      `AED ${Number(receipt.amount).toFixed(2)}`,
    ]);
  } else {
    tableRows.push([
      'Attendance Count Package',
      `${receipt.attendedClassesCount || 0} class(es) × AED ${Number(
        receipt.pricePerClass || 0
      ).toFixed(2)}`,
      `AED ${Number(receipt.amount).toFixed(2)}`,
    ]);
  }

  autoTable(doc, {
    startY: 96,
    head: [['Description', 'Details', 'Amount']],
    body: tableRows,
    theme: 'grid',
    headStyles: { fillColor: [23, 23, 29], textColor: [212, 175, 55] },
  });

  const finalY = doc.lastAutoTable.finalY + 14;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(`Total Paid: AED ${Number(receipt.amount).toFixed(2)}`, pageWidth - 16, finalY, {
    align: 'right',
  });

  if (receipt.notes) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(90, 90, 100);
    doc.text(`Notes: ${receipt.notes}`, 16, finalY + 10);
  }

  doc.setFontSize(9);
  doc.setTextColor(120, 120, 130);
  doc.text(
    'Thank you for training with Samurai Martial Arts Academy, Abu Dhabi.',
    pageWidth / 2,
    278,
    { align: 'center' }
  );

  doc.save(`${receipt.receiptNumber}.pdf`);
};
