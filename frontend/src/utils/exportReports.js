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
