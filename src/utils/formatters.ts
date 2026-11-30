import {
  BillLineItem,
  BillTotals,
  DiscountType,
  SaleRecord,
  StoreSettings,
} from '../types/billing';

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatMoney(amount: number, currencySymbol = '$'): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const formatted = Math.abs(safeAmount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return safeAmount < 0 ? `-${currencySymbol}${formatted}` : `${currencySymbol}${formatted}`;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function calculateBillTotals(
  items: BillLineItem[],
  discountType: DiscountType,
  discountValue: number,
  taxRate: number,
): BillTotals {
  const subtotal = roundCurrency(
    items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
  );

  const safeDiscountVal = Math.max(0, Number.isFinite(discountValue) ? discountValue : 0);
  let discountAmount = 0;
  if (subtotal > 0) {
    if (discountType === 'percent') {
      const clampedPct = Math.min(100, safeDiscountVal);
      discountAmount = roundCurrency((subtotal * clampedPct) / 100);
    } else {
      discountAmount = roundCurrency(Math.min(subtotal, safeDiscountVal));
    }
  }

  const rawTaxableSubtotal = items.reduce(
    (sum, item) => (item.taxable ? sum + item.unitPrice * item.quantity : sum),
    0,
  );

  // Proportionally allocate discount across taxable vs non-taxable items
  const discountRatio = subtotal > 0 ? (subtotal - discountAmount) / subtotal : 1;
  const taxableSubtotal = roundCurrency(rawTaxableSubtotal * discountRatio);
  const safeTaxRate = Math.max(0, Number.isFinite(taxRate) ? taxRate : 0);
  const taxAmount = roundCurrency((taxableSubtotal * safeTaxRate) / 100);
  const grandTotal = roundCurrency(subtotal - discountAmount + taxAmount);

  return {
    subtotal,
    discountAmount,
    taxableSubtotal,
    taxAmount,
    grandTotal,
  };
}

function padRight(text: string, width: number): string {
  if (text.length >= width) return text.slice(0, width);
  return text + ' '.repeat(width - text.length);
}

function padLeft(text: string, width: number): string {
  if (text.length >= width) return text.slice(0, width);
  return ' '.repeat(width - text.length) + text;
}

function centerText(text: string, width = 42): string {
  if (text.length >= width) return text;
  const left = Math.floor((width - text.length) / 2);
  return ' '.repeat(left) + text;
}

export function generatePlainTextReceipt(
  sale: {
    receiptNumber: string;
    createdAt: string;
    customerName: string;
    customerPhone?: string;
    items: BillLineItem[];
    subtotal: number;
    discountAmount: number;
    taxRate: number;
    taxAmount: number;
    total: number;
    paymentMethod: string;
    amountTendered?: number;
    changeDue?: number;
    cashierName: string;
    status?: string;
  },
  settings: StoreSettings,
): string {
  const W = 42;
  const divider = '-'.repeat(W);
  const thickDivider = '='.repeat(W);
  const cur = settings.currencySymbol;

  const lines: string[] = [];
  lines.push(centerText(settings.storeName.toUpperCase(), W));
  if (settings.tagline) lines.push(centerText(settings.tagline, W));
  if (settings.address) lines.push(centerText(settings.address, W));
  if (settings.phone) lines.push(centerText(`Tel: ${settings.phone}`, W));
  if (settings.taxId) lines.push(centerText(`Tax ID: ${settings.taxId}`, W));
  lines.push(thickDivider);

  if (sale.status === 'Voided') {
    lines.push(centerText('*** VOIDED RECEIPT ***', W));
    lines.push(divider);
  }

  lines.push(`Receipt : ${sale.receiptNumber}`);
  lines.push(`Date    : ${formatDateTime(sale.createdAt)}`);
  lines.push(`Cashier : ${sale.cashierName || settings.cashierName}`);
  lines.push(`Customer: ${sale.customerName || 'Walk-in Customer'}`);
  if (sale.customerPhone) {
    lines.push(`Phone   : ${sale.customerPhone}`);
  }
  lines.push(divider);
  lines.push(`${padRight('ITEM', 22)}${padLeft('QTY', 5)}${padLeft('AMOUNT', 15)}`);
  lines.push(divider);

  for (const item of sale.items) {
    const lineTotal = roundCurrency(item.unitPrice * item.quantity);
    const nameStr = item.name.length > 21 ? `${item.name.slice(0, 19)}..` : item.name;
    const qtyStr = Number.isInteger(item.quantity)
      ? `${item.quantity}`
      : item.quantity.toFixed(2);
    const amtStr = formatMoney(lineTotal, cur);
    lines.push(`${padRight(nameStr, 22)}${padLeft(qtyStr, 5)}${padLeft(amtStr, 15)}`);
    lines.push(
      `  @ ${formatMoney(item.unitPrice, cur)} / ${item.unit}${item.taxable ? ' (T)' : ''}`,
    );
  }

  lines.push(divider);
  lines.push(`${padRight('Subtotal', 24)}${padLeft(formatMoney(sale.subtotal, cur), 18)}`);
  if (sale.discountAmount > 0) {
    lines.push(
      `${padRight('Discount', 24)}${padLeft('-' + formatMoney(sale.discountAmount, cur), 18)}`,
    );
  }
  lines.push(
    `${padRight(`Tax (${sale.taxRate}%)`, 24)}${padLeft(formatMoney(sale.taxAmount, cur), 18)}`,
  );
  lines.push(thickDivider);
  lines.push(`${padRight('TOTAL', 20)}${padLeft(formatMoney(sale.total, cur), 22)}`);
  lines.push(divider);
  lines.push(`${padRight('Payment Method', 24)}${padLeft(sale.paymentMethod, 18)}`);
  if (sale.paymentMethod === 'Cash' && sale.amountTendered !== undefined) {
    lines.push(
      `${padRight('Cash Tendered', 24)}${padLeft(formatMoney(sale.amountTendered, cur), 18)}`,
    );
    lines.push(
      `${padRight('Change Due', 24)}${padLeft(formatMoney(sale.changeDue ?? 0, cur), 18)}`,
    );
  }

  if (settings.footerNote) {
    lines.push(divider);
    lines.push(settings.footerNote);
  }
  lines.push(thickDivider);
  return lines.join('\n');
}

export function exportSalesToCsv(sales: SaleRecord[], currencySymbol: string): string {
  const headers = [
    'Receipt Number',
    'Date & Time',
    'Status',
    'Customer',
    'Phone',
    'Items Count',
    'Payment Method',
    `Subtotal (${currencySymbol})`,
    `Discount (${currencySymbol})`,
    `Tax (${currencySymbol})`,
    `Total (${currencySymbol})`,
    'Cashier',
    'Notes',
  ];

  const escapeCsv = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = sales.map((s) => [
    s.receiptNumber,
    formatDateTime(s.createdAt),
    s.status,
    s.customerName || 'Walk-in Customer',
    s.customerPhone || '',
    s.items.reduce((sum, i) => sum + i.quantity, 0),
    s.paymentMethod,
    s.subtotal.toFixed(2),
    s.discountAmount.toFixed(2),
    s.taxAmount.toFixed(2),
    s.total.toFixed(2),
    s.cashierName,
    s.notes,
  ]);

  return [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join(
    '\n',
  );
}
