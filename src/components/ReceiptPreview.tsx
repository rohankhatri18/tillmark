import React from 'react';
import {BillLineItem, PaymentMethod, SaleStatus, StoreSettings} from '../types/billing';
import {formatDateTime, formatMoney, roundCurrency} from '../utils/formatters';

interface ReceiptPreviewProps {
  receiptNumber: string;
  createdAt: string;
  customerName: string;
  customerPhone?: string;
  items: BillLineItem[];
  subtotal: number;
  discountAmount: number;
  discountLabel?: string;
  taxRate: number;
  taxAmount: number;
  total: number;
  paymentMethod: PaymentMethod;
  amountTendered?: number;
  changeDue?: number;
  notes?: string;
  status?: SaleStatus;
  cashierName?: string;
  settings: StoreSettings;
  isDraft?: boolean;
}

export const ReceiptPreview: React.FC<ReceiptPreviewProps> = ({
  receiptNumber,
  createdAt,
  customerName,
  customerPhone,
  items,
  subtotal,
  discountAmount,
  discountLabel,
  taxRate,
  taxAmount,
  total,
  paymentMethod,
  amountTendered,
  changeDue,
  notes,
  status = 'Paid',
  cashierName,
  settings,
  isDraft = false,
}) => {
  const cur = settings.currencySymbol;
  const totalUnits = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden print:border-none print:shadow-none print:rounded-none">
      {/* Subtle top perforated paper edge */}
      <div
        className="h-2 w-full border-b border-dashed border-slate-200 bg-slate-50/70 print:hidden"
        aria-hidden="true"
      />

      <div className="px-5 py-6 font-mono text-[12px] leading-relaxed text-slate-800 print:px-2 print:py-2 print:text-black">
        {/* Store Header */}
        <div className="text-center pb-4 border-b border-dashed border-slate-300">
          <h3 className="text-[15px] font-semibold tracking-tight text-slate-950 uppercase">
            {settings.storeName || 'Retail Store'}
          </h3>
          {settings.tagline && (
            <p className="text-[11px] text-slate-600 mt-0.5">{settings.tagline}</p>
          )}
          {settings.address && (
            <p className="text-[11px] text-slate-500 mt-1">{settings.address}</p>
          )}
          <div className="flex flex-wrap items-center justify-center gap-x-2 text-[11px] text-slate-500 mt-0.5">
            {settings.phone && <span>{settings.phone}</span>}
            {settings.phone && settings.email && <span aria-hidden="true">·</span>}
            {settings.email && <span>{settings.email}</span>}
          </div>
          {settings.taxId && (
            <p className="text-[11px] text-slate-500 mt-0.5">Tax ID: {settings.taxId}</p>
          )}
        </div>

        {/* Status / Draft Notice */}
        {status === 'Voided' && (
          <div className="my-3 py-1.5 border-y border-red-300 bg-red-50 text-center text-red-700 font-semibold tracking-wider uppercase text-[11px]">
            VOIDED RECEIPT
          </div>
        )}
        {isDraft && status !== 'Voided' && (
          <div className="my-2.5 py-1 border-y border-dashed border-slate-300 text-center text-slate-500 text-[11px] tracking-wide uppercase">
            Draft Preview — Not Yet Issued
          </div>
        )}

        {/* Receipt Metadata */}
        <div className="py-3 border-b border-dashed border-slate-300 space-y-1 text-[11px]">
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Receipt #</span>
            <span className="font-semibold text-slate-900 tabular-nums">{receiptNumber}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Date</span>
            <span className="text-slate-800 tabular-nums">{formatDateTime(createdAt)}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Cashier</span>
            <span className="text-slate-800">{cashierName || settings.cashierName}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Customer</span>
            <span className="text-slate-800 text-right truncate max-w-[180px]">
              {customerName.trim() || 'Walk-in Customer'}
            </span>
          </div>
          {customerPhone && customerPhone.trim() && (
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Phone</span>
              <span className="text-slate-800 tabular-nums">{customerPhone.trim()}</span>
            </div>
          )}
        </div>

        {/* Itemized Lines */}
        <div className="py-3 border-b border-dashed border-slate-300">
          <div className="flex justify-between text-[11px] font-semibold text-slate-500 pb-1.5 border-b border-slate-200 uppercase tracking-wider">
            <span>Item</span>
            <span>Amount</span>
          </div>

          {items.length === 0 ? (
            <div className="py-6 text-center text-slate-400 text-[11px]">
              Add items from catalog or quick entry to generate receipt lines.
            </div>
          ) : (
            <div className="divide-y divide-dotted divide-slate-200">
              {items.map((item) => {
                const lineTotal = roundCurrency(item.unitPrice * item.quantity);
                const qtyLabel = Number.isInteger(item.quantity)
                  ? item.quantity
                  : item.quantity.toFixed(2);
                return (
                  <div key={item.id} className="py-2">
                    <div className="flex justify-between items-start gap-2">
                      <span className="font-medium text-slate-900 leading-snug">
                        {item.name}
                      </span>
                      <span className="font-medium text-slate-900 tabular-nums shrink-0">
                        {formatMoney(lineTotal, cur)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[11px] text-slate-500 mt-0.5 tabular-nums">
                      <span>
                        {qtyLabel} {item.unit} × {formatMoney(item.unitPrice, cur)}
                        {item.sku ? ` · ${item.sku}` : ''}
                      </span>
                      <span>{item.taxable ? 'Taxable' : 'Exempt'}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Totals Breakdown */}
        <div className="py-3 border-b border-dashed border-slate-300 space-y-1.5 text-[12px]">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal ({Number.isInteger(totalUnits) ? totalUnits : totalUnits.toFixed(2)} items)</span>
            <span className="tabular-nums text-slate-900">{formatMoney(subtotal, cur)}</span>
          </div>

          {discountAmount > 0 && (
            <div className="flex justify-between text-slate-600">
              <span>Discount{discountLabel ? ` (${discountLabel})` : ''}</span>
              <span className="tabular-nums text-slate-900">
                -{formatMoney(discountAmount, cur)}
              </span>
            </div>
          )}

          <div className="flex justify-between text-slate-600">
            <span>Tax ({taxRate}%)</span>
            <span className="tabular-nums text-slate-900">{formatMoney(taxAmount, cur)}</span>
          </div>

          <div className="pt-2 mt-2 border-t border-slate-300 flex justify-between items-baseline text-[15px] font-semibold text-slate-950">
            <span>Total</span>
            <span className="tabular-nums">{formatMoney(total, cur)}</span>
          </div>
        </div>

        {/* Payment Details */}
        <div className="py-3 border-b border-dashed border-slate-300 space-y-1 text-[11px]">
          <div className="flex justify-between">
            <span className="text-slate-500">Payment Method</span>
            <span className="font-medium text-slate-900">{paymentMethod}</span>
          </div>
          {paymentMethod === 'Cash' && amountTendered !== undefined && amountTendered > 0 && (
            <>
              <div className="flex justify-between">
                <span className="text-slate-500">Cash Tendered</span>
                <span className="tabular-nums text-slate-900">
                  {formatMoney(amountTendered, cur)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Change Due</span>
                <span className="tabular-nums font-semibold text-slate-900">
                  {formatMoney(Math.max(0, changeDue ?? 0), cur)}
                </span>
              </div>
            </>
          )}
          {notes && notes.trim() && (
            <div className="pt-1.5 text-slate-600">
              <span className="text-slate-500">Note: </span>
              <span>{notes.trim()}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-4 text-center space-y-1.5">
          {settings.footerNote && (
            <p className="text-[11px] text-slate-600 leading-relaxed">{settings.footerNote}</p>
          )}
          <p className="text-[10px] text-slate-400 tracking-wider uppercase pt-1">
            {receiptNumber}
          </p>
        </div>
      </div>

      <div
        className="h-2 w-full border-t border-dashed border-slate-200 bg-slate-50/70 print:hidden"
        aria-hidden="true"
      />
    </div>
  );
};
