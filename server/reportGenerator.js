const PDFDocument = require('pdfkit');

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const formatCurrency = (val) => `$${Number(val || 0).toFixed(2)}`;

/**
 * Computes monthly revenue metrics strictly from real MongoDB Order and FreeDeliverySub records
 * for a single calendar month (1-12) and year.
 */
function calculateMonthlyReportMetrics({ orders = [], freeDeliverySubs = [], year, month }) {
  const startDate = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const endDate = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0));
  const monthName = MONTH_NAMES[month - 1];

  const inMonth = (dt) => {
    if (!dt) return false;
    const d = new Date(dt);
    return !Number.isNaN(d.getTime()) && d >= startDate && d < endDate;
  };

  const monthOrders = orders.filter(o => inMonth(o.date || o.createdAt));
  const monthSubs = freeDeliverySubs.filter(s => inMonth(s.paymentDate || s.createdAt));

  let cancelledOrders = 0;
  let completedOrders = 0;
  let activePaidOrders = 0;
  let excludedUnpaidOrFailed = 0;
  let legacyMissingPaymentFields = 0;

  let stripeRevenue = 0;
  let stripePaidCount = 0;
  let codRevenue = 0;
  let codPaidCount = 0;

  let confirmedRefunds = 0;
  let pendingRefunds = 0;
  let activeOrderRefundDeductions = 0;

  let totalProductsSold = 0;
  const productBreakdownMap = {};
  const ledgerRows = [];

  for (const ord of monthOrders) {
    const amount = Number(ord.total) || 0;
    const isCancelled = ord.status === 'Cancelled';
    const rawMethod = String(ord.paymentMethod || '').trim();
    const rawPayStatus = String(ord.paymentStatus || '').trim();
    const hasMissingPaymentMetadata = !rawMethod && !rawPayStatus && !ord.stripePaymentId;
    if (hasMissingPaymentMetadata) {
      legacyMissingPaymentFields += 1;
    }

    const isStripe = Boolean(ord.stripePaymentId) || /stripe|card|online/i.test(rawMethod);
    const isCod = !isStripe && /cash|cod/i.test(rawMethod);
    // Legacy orders created before OrderSchema persisted paymentMethod/paymentStatus match Admin Dashboard behavior (Online Card / Paid)
    const isOnlineOrLegacy = isStripe || (!isCod && hasMissingPaymentMetadata);

    const isFailed =
      ['Failed', 'Declined', 'Voided'].includes(rawPayStatus) ||
      String(ord.stripeGatewayStatus || '').toLowerCase() === 'failed';
    const hasConfirmedRefund = ord.refundStatus === 'Refunded' || rawPayStatus === 'Refunded';
    const hasPendingRefund = ord.refundStatus === 'Pending';
    const refundAmt = hasConfirmedRefund ? (Number(ord.refundAmount) || amount) : 0;

    if (hasConfirmedRefund) {
      confirmedRefunds += refundAmt;
    } else if (hasPendingRefund) {
      pendingRefunds += Number(ord.refundAmount) || amount;
    }

    const channelLabel = isCod ? 'COD' : 'Stripe';

    if (isCancelled) {
      cancelledOrders += 1;
      ledgerRows.push({
        id: ord.id,
        date: ord.date || ord.createdAt,
        customer: ord.customerName || ord.customerEmail || 'Customer',
        method: channelLabel,
        status: 'Cancelled',
        refundText: hasConfirmedRefund ? `-${formatCurrency(refundAmt)}` : hasPendingRefund ? 'Pending' : '-',
        amount: 0,
        includedInRevenue: false
      });
      continue;
    }

    if (isFailed) {
      excludedUnpaidOrFailed += 1;
      continue;
    }

    // Paid eligibility:
    // - Stripe / Online / Legacy orders count when Paid (or Refunded non-cancelled) or when legacy paymentStatus is absent (and not Unpaid/Pending/Failed)
    // - Explicit COD orders count once paymentStatus === 'Paid' OR status === 'Delivered' (unless explicitly Unpaid/Pending/Failed)
    const isUnpaidExplicit = ['Unpaid', 'Pending'].includes(rawPayStatus);
    const isValidPaidOrder = isOnlineOrLegacy
      ? (!isUnpaidExplicit && (!rawPayStatus || rawPayStatus === 'Paid' || rawPayStatus === 'Refunded'))
      : isCod
      ? (!isUnpaidExplicit && (rawPayStatus === 'Paid' || ord.status === 'Delivered'))
      : (rawPayStatus === 'Paid');

    if (!isValidPaidOrder) {
      excludedUnpaidOrFailed += 1;
      continue;
    }

    activePaidOrders += 1;
    if (ord.status === 'Delivered') {
      completedOrders += 1;
    }

    if (hasConfirmedRefund) {
      activeOrderRefundDeductions += refundAmt;
    }

    if (isCod) {
      codRevenue += amount;
      codPaidCount += 1;
    } else {
      stripeRevenue += amount;
      stripePaidCount += 1;
    }

    if (Array.isArray(ord.items)) {
      for (const item of ord.items) {
        const qty = Number(item.quantity) || 1;
        const pName = String(item.productName || item.name || '').trim() || 'Specialty Coffee';
        const lineRev = (Number(item.price) || 0) * qty;
        totalProductsSold += qty;
        if (!productBreakdownMap[pName]) {
          productBreakdownMap[pName] = { name: pName, units: 0, revenue: 0 };
        }
        productBreakdownMap[pName].units += qty;
        productBreakdownMap[pName].revenue += lineRev;
      }
    }

    ledgerRows.push({
      id: ord.id,
      date: ord.date || ord.createdAt,
      customer: ord.customerName || ord.customerEmail || 'Customer',
      method: channelLabel,
      status: ord.status || 'Processing',
      refundText: hasConfirmedRefund ? `-${formatCurrency(refundAmt)}` : '-',
      amount,
      includedInRevenue: true
    });
  }

  if (legacyMissingPaymentFields > 0) {
    console.warn(`[MonthlyReport] ${monthName} ${year}: ${legacyMissingPaymentFields} legacy order(s) had missing paymentMethod/paymentStatus fields and defaulted to Online/Paid matching Admin Orders view.`);
  }
  console.log(`[MonthlyReport] ${monthName} ${year}: totalInMonth=${monthOrders.length}, activePaid=${activePaidOrders}, completed=${completedOrders}, cancelled=${cancelledOrders}, excludedUnpaidOrFailed=${excludedUnpaidOrFailed}, productsSold=${totalProductsSold}`);

  // Include paid Free Delivery subscriptions in the selected month
  const paidMonthSubs = monthSubs.filter(s => s.paymentStatus === 'Paid');
  const subscriptionRevenue = paidMonthSubs.reduce((sum, s) => sum + (Number(s.amountPaid) || 0), 0);

  const grossOrdersRevenue = stripeRevenue + codRevenue;
  const totalRevenue = parseFloat((grossOrdersRevenue + subscriptionRevenue).toFixed(2));
  const netRevenue = parseFloat(Math.max(0, totalRevenue - activeOrderRefundDeductions).toFixed(2));

  const topProducts = Object.values(productBreakdownMap)
    .sort((a, b) => b.units - a.units)
    .slice(0, 10);

  return {
    year,
    month,
    monthName,
    filename: `Brewly_Monthly_Revenue_Report_${monthName}_${year}.pdf`,
    summary: {
      totalRevenue,
      grossOrdersRevenue: parseFloat(grossOrdersRevenue.toFixed(2)),
      subscriptionRevenue: parseFloat(subscriptionRevenue.toFixed(2)),
      confirmedRefunds: parseFloat(confirmedRefunds.toFixed(2)),
      pendingRefunds: parseFloat(pendingRefunds.toFixed(2)),
      netRevenue,
      completedOrders,
      activePaidOrders,
      cancelledOrders,
      excludedUnpaidOrFailed,
      totalProductsSold,
      paidSubscriptionsCount: paidMonthSubs.length
    },
    paymentBreakdown: {
      stripe: {
        count: stripePaidCount,
        revenue: parseFloat(stripeRevenue.toFixed(2))
      },
      cod: {
        count: codPaidCount,
        revenue: parseFloat(codRevenue.toFixed(2))
      },
      subscriptions: {
        count: paidMonthSubs.length,
        revenue: parseFloat(subscriptionRevenue.toFixed(2))
      }
    },
    topProducts,
    ledgerRows: ledgerRows.sort((a, b) => new Date(b.date) - new Date(a.date))
  };
}

/**
 * Renders the Monthly Revenue Report data into a branded PDF Buffer using PDFKit.
 */
function buildMonthlyRevenuePdfBuffer(report, generatedBy = 'Admin') {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40, bufferPages: true });
    const chunks = [];

    doc.on('data', chunk => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const COLORS = {
      espresso: '#1C1310',
      forest: '#2D3E35',
      gold: '#D99B26',
      cream: '#F7F4EE',
      creamDark: '#EFE9DC',
      border: '#D6CEBF',
      muted: '#6E625D',
      danger: '#B91C1C'
    };

    const pageWidth = doc.page.width - 80; // 40px margins

    // 1. Header Banner
    doc.rect(0, 0, doc.page.width, 96).fill(COLORS.espresso);
    doc.fillColor(COLORS.gold).font('Helvetica-Bold').fontSize(9)
      .text('BREWLY & CO. ROASTERY SUITE', 40, 22, { characterSpacing: 1.5 });
    doc.fillColor(COLORS.cream).font('Helvetica-Bold').fontSize(22)
      .text(`Monthly Revenue Report — ${report.monthName} ${report.year}`, 40, 38);
    doc.fillColor('#D6CEBF').font('Helvetica').fontSize(9)
      .text(`Generated: ${new Date().toUTCString()}  |  Authorized Admin: ${generatedBy}`, 40, 68);

    let y = 114;

    // 2. Executive KPI Grid (3 columns x 2 rows)
    doc.fillColor(COLORS.espresso).font('Helvetica-Bold').fontSize(12).text('Executive Financial Summary', 40, y);
    y += 18;

    const kpis = [
      { label: 'TOTAL REVENUE', value: formatCurrency(report.summary.totalRevenue), sub: 'Paid orders & subscriptions', accent: COLORS.forest },
      { label: 'CONFIRMED REFUNDS', value: formatCurrency(report.summary.confirmedRefunds), sub: `Pending: ${formatCurrency(report.summary.pendingRefunds)}`, accent: COLORS.danger },
      { label: 'NET REVENUE', value: formatCurrency(report.summary.netRevenue), sub: 'After confirmed refunds', accent: COLORS.espresso },
      { label: 'COMPLETED ORDERS', value: String(report.summary.completedOrders), sub: `${report.summary.activePaidOrders} total paid orders`, accent: COLORS.forest },
      { label: 'CANCELLED ORDERS', value: String(report.summary.cancelledOrders), sub: `${report.summary.excludedUnpaidOrFailed} unpaid/failed excluded`, accent: COLORS.danger },
      { label: 'TOTAL PRODUCTS SOLD', value: `${report.summary.totalProductsSold} bags`, sub: `${report.summary.paidSubscriptionsCount} paid delivery plans`, accent: COLORS.gold }
    ];

    const colGap = 10;
    const cardW = (pageWidth - colGap * 2) / 3;
    const cardH = 58;

    kpis.forEach((kpi, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const x = 40 + col * (cardW + colGap);
      const cy = y + row * (cardH + 10);

      doc.roundedRect(x, cy, cardW, cardH, 6).fillAndStroke(COLORS.cream, COLORS.border);
      doc.fillColor(COLORS.muted).font('Helvetica-Bold').fontSize(7.5).text(kpi.label, x + 10, cy + 9);
      doc.fillColor(kpi.accent).font('Helvetica-Bold').fontSize(15).text(kpi.value, x + 10, cy + 22);
      doc.fillColor(COLORS.muted).font('Helvetica').fontSize(7.5).text(kpi.sub, x + 10, cy + 42, { width: cardW - 20 });
    });

    y += cardH * 2 + 28;

    // 3. Payment Method Breakdown Table (Stripe vs COD vs Subscriptions)
    doc.fillColor(COLORS.espresso).font('Helvetica-Bold').fontSize(12).text('Payment Method Breakdown', 40, y);
    y += 16;

    const drawTableRow = (cols, widths, rowY, isHeader = false, shade = false) => {
      if (isHeader) {
        doc.rect(40, rowY, pageWidth, 22).fill(COLORS.forest);
        doc.fillColor(COLORS.cream).font('Helvetica-Bold').fontSize(8.5);
      } else {
        doc.rect(40, rowY, pageWidth, 20).fill(shade ? COLORS.cream : '#FFFFFF');
        doc.rect(40, rowY, pageWidth, 20).stroke(COLORS.border);
        doc.fillColor(COLORS.espresso).font('Helvetica').fontSize(8.5);
      }
      let cx = 48;
      cols.forEach((text, i) => {
        const align = i === cols.length - 1 ? 'right' : 'left';
        doc.text(String(text), cx, rowY + (isHeader ? 7 : 6), { width: widths[i] - 12, align, ellipsis: true });
        cx += widths[i];
      });
    };

    const payWidths = [pageWidth * 0.44, pageWidth * 0.28, pageWidth * 0.28];
    drawTableRow(['Payment Channel', 'Paid Transactions', 'Revenue'], payWidths, y, true);
    y += 22;
    drawTableRow(['Stripe Online Checkout', report.paymentBreakdown.stripe.count, formatCurrency(report.paymentBreakdown.stripe.revenue)], payWidths, y, false, true);
    y += 20;
    drawTableRow(['Cash on Delivery (COD — Delivered/Paid)', report.paymentBreakdown.cod.count, formatCurrency(report.paymentBreakdown.cod.revenue)], payWidths, y, false, false);
    y += 20;
    drawTableRow(['Free Delivery Subscriptions (Paid)', report.paymentBreakdown.subscriptions.count, formatCurrency(report.paymentBreakdown.subscriptions.revenue)], payWidths, y, false, true);
    y += 26;

    doc.fillColor(COLORS.muted).font('Helvetica').fontSize(8).text(
      '* Policy Note: Cancelled, unpaid, and failed transactions are excluded from Total Revenue & Products Sold. Confirmed refunds on cancelled orders are reflected in Confirmed Refunds; any confirmed refunds on non-cancelled orders are deducted from Net Revenue.',
      40,
      y,
      { width: pageWidth }
    );
    y += 30;

    // 4. Products Sold Breakdown
    doc.fillColor(COLORS.espresso).font('Helvetica-Bold').fontSize(12).text(`Products Sold — ${report.monthName} ${report.year}`, 40, y);
    y += 16;

    const prodWidths = [pageWidth * 0.52, pageWidth * 0.22, pageWidth * 0.26];
    drawTableRow(['Coffee Product', 'Units Sold', 'Item Revenue'], prodWidths, y, true);
    y += 22;

    if (report.topProducts.length === 0) {
      drawTableRow(['No paid product sales recorded for this month.', '0', '$0.00'], prodWidths, y, false, true);
      y += 20;
    } else {
      report.topProducts.forEach((p, idx) => {
        if (y > doc.page.height - 90) {
          doc.addPage();
          y = 44;
          drawTableRow(['Coffee Product', 'Units Sold', 'Item Revenue'], prodWidths, y, true);
          y += 22;
        }
        drawTableRow([p.name, `${p.units} bags`, formatCurrency(p.revenue)], prodWidths, y, false, idx % 2 === 0);
        y += 20;
      });
    }

    y += 18;

    // 5. Monthly Order Ledger
    if (y > doc.page.height - 120) {
      doc.addPage();
      y = 44;
    }
    doc.fillColor(COLORS.espresso).font('Helvetica-Bold').fontSize(12).text(`Order Ledger (${report.ledgerRows.length} records)`, 40, y);
    y += 16;

    const ordWidths = [pageWidth * 0.16, pageWidth * 0.16, pageWidth * 0.24, pageWidth * 0.12, pageWidth * 0.16, pageWidth * 0.16];
    drawTableRow(['Order ID', 'Date', 'Customer', 'Method', 'Status / Refund', 'Revenue'], ordWidths, y, true);
    y += 22;

    if (report.ledgerRows.length === 0) {
      drawTableRow(['-', '-', 'No orders in this month', '-', '-', '$0.00'], ordWidths, y, false, true);
    } else {
      report.ledgerRows.forEach((row, idx) => {
        if (y > doc.page.height - 65) {
          doc.addPage();
          y = 44;
          drawTableRow(['Order ID', 'Date', 'Customer', 'Method', 'Status / Refund', 'Revenue'], ordWidths, y, true);
          y += 22;
        }
        const dateStr = new Date(row.date).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
        const statusCell = row.refundText !== '-' ? `${row.status} (${row.refundText})` : row.status;
        drawTableRow(
          [row.id, dateStr, row.customer, row.method, statusCell, formatCurrency(row.amount)],
          ordWidths,
          y,
          false,
          idx % 2 === 0
        );
        y += 20;
      });
    }

    // Page Footers
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      doc.fillColor(COLORS.muted).font('Helvetica').fontSize(8)
        .text(
          `Brewly & Co. Specialty Coffee • Confidential Monthly Revenue Report (${report.monthName} ${report.year}) • Page ${i + 1} of ${range.count}`,
          40,
          doc.page.height - 30,
          { width: pageWidth, align: 'center' }
        );
    }

    doc.end();
  });
}

module.exports = {
  MONTH_NAMES,
  calculateMonthlyReportMetrics,
  buildMonthlyRevenuePdfBuffer
};
