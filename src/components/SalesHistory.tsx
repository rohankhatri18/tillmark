import React, {useMemo, useState} from 'react';
import {
  Ban,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Printer,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {PaymentMethod, SaleRecord, SaleStatus, StoreSettings} from '../types/billing';
import {
  exportSalesToCsv,
  formatDateTime,
  formatMoney,
  generatePlainTextReceipt,
} from '../utils/formatters';
import {ReceiptPreview} from './ReceiptPreview';

interface SalesHistoryProps {
  sales: SaleRecord[];
  settings: StoreSettings;
  onVoidSale: (saleId: string) => void;
  onDuplicateToBill: (sale: SaleRecord) => void;
  onPrintSale: (sale: SaleRecord) => void;
  onGoToCounter: () => void;
  onNotify: (message: string) => void;
}

export const SalesHistory: React.FC<SalesHistoryProps> = ({
  sales,
  settings,
  onVoidSale,
  onDuplicateToBill,
  onPrintSale,
  onGoToCounter,
  onNotify,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | SaleStatus>('All');
  const [paymentFilter, setPaymentFilter] = useState<'All' | PaymentMethod>('All');
  const [selectedSaleId, setSelectedSaleId] = useState<string | null>(
    sales[0]?.id ?? null,
  );
  const [confirmVoidId, setConfirmVoidId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const cur = settings.currencySymbol;

  const summary = useMemo(() => {
    const paidSales = sales.filter((s) => s.status === 'Paid');
    const revenue = paidSales.reduce((sum, s) => sum + s.total, 0);
    const taxCollected = paidSales.reduce((sum, s) => sum + s.taxAmount, 0);
    const avgTicket = paidSales.length > 0 ? revenue / paidSales.length : 0;
    return {
      revenue,
      paidCount: paidSales.length,
      avgTicket,
      taxCollected,
    };
  }, [sales]);

  const filteredSales = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sales.filter((sale) => {
      if (statusFilter !== 'All' && sale.status !== statusFilter) return false;
      if (paymentFilter !== 'All' && sale.paymentMethod !== paymentFilter) return false;
      if (!q) return true;
      const itemMatch = sale.items.some(
        (i) => i.name.toLowerCase().includes(q) || i.sku.toLowerCase().includes(q),
      );
      return (
        sale.receiptNumber.toLowerCase().includes(q) ||
        sale.customerName.toLowerCase().includes(q) ||
        sale.customerPhone.toLowerCase().includes(q) ||
        itemMatch
      );
    });
  }, [sales, searchQuery, statusFilter, paymentFilter]);

  const selectedSale = useMemo(
    () => sales.find((s) => s.id === selectedSaleId) ?? null,
    [sales, selectedSaleId],
  );

  const handleExportCsv = () => {
    if (sales.length === 0) {
      onNotify('No sales records to export.');
      return;
    }
    const csv = exportSalesToCsv(filteredSales, cur);
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sales-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Exported ${filteredSales.length} receipts to CSV.`);
  };

  const handleCopyText = async (sale: SaleRecord) => {
    const text = generatePlainTextReceipt(sale, settings);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(sale.id);
      onNotify(`Receipt ${sale.receiptNumber} copied to clipboard.`);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      onNotify('Could not access clipboard.');
    }
  };

  const handleDownloadTxt = (sale: SaleRecord) => {
    const text = generatePlainTextReceipt(sale, settings);
    const blob = new Blob([text], {type: 'text/plain;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sale.receiptNumber}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Top Header */}
      <div className="no-print bg-white border-b border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-950 tracking-tight">
            Sales History
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Recorded transactions and issued itemized receipts
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredSales.length === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
        >
          <FileSpreadsheet className="w-4 h-4 text-slate-500" />
          <span>Export CSV</span>
        </button>
      </div>

      <div className="p-6 space-y-5">
        {/* 4-Column KPI Strip */}
        <div className="no-print grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Net Paid Revenue</p>
            <p className="font-mono text-xl font-bold text-slate-950 tabular-nums mt-1">
              {formatMoney(summary.revenue, cur)}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Paid Receipts</p>
            <p className="font-mono text-xl font-bold text-slate-950 tabular-nums mt-1">
              {summary.paidCount}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Average Ticket</p>
            <p className="font-mono text-xl font-bold text-slate-950 tabular-nums mt-1">
              {formatMoney(summary.avgTicket, cur)}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Tax Collected</p>
            <p className="font-mono text-xl font-bold text-slate-950 tabular-nums mt-1">
              {formatMoney(summary.taxCollected, cur)}
            </p>
          </div>
        </div>

        {/* Ledger + Inspector Split */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Sales Table */}
          <div className="no-print xl:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden">
            {/* Search & Filters */}
            <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search receipt #, customer, or item..."
                  className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-sky-600"
                />
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                <div className="flex items-center p-1 bg-slate-100 rounded-lg">
                  {(['All', 'Paid', 'Voided'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setStatusFilter(status)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        statusFilter === status
                          ? 'bg-white text-slate-950 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>

                <select
                  value={paymentFilter}
                  onChange={(e) =>
                    setPaymentFilter(e.target.value as 'All' | PaymentMethod)
                  }
                  aria-label="Filter by payment method"
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-sky-600"
                >
                  <option value="All">All Payments</option>
                  <option value="Cash">Cash</option>
                  <option value="Card">Card</option>
                  <option value="Digital / QR">Digital / QR</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </select>
              </div>
            </div>

            {filteredSales.length === 0 ? (
              <div className="py-14 px-6 text-center space-y-3">
                <p className="text-sm font-medium text-slate-800">
                  {sales.length === 0
                    ? 'No sales recorded yet'
                    : 'No receipts match your current filters'}
                </p>
                <p className="text-xs text-slate-500">
                  {sales.length === 0
                    ? 'Completed transactions from the Billing Counter will appear here.'
                    : 'Try clearing your search query or switching filters.'}
                </p>
                {sales.length === 0 && (
                  <button
                    type="button"
                    onClick={onGoToCounter}
                    className="px-4 py-2 text-xs font-medium text-white bg-sky-700 rounded-lg hover:bg-sky-800 transition-colors"
                  >
                    Record First Sale
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      <th className="py-2.5 px-4">Receipt #</th>
                      <th className="py-2.5 px-4">Date & Time</th>
                      <th className="py-2.5 px-4">Customer</th>
                      <th className="py-2.5 px-4">Payment</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredSales.map((sale) => {
                      const isSelected = selectedSale?.id === sale.id;
                      const itemCount = sale.items.reduce((sum, i) => sum + i.quantity, 0);
                      return (
                        <tr
                          key={sale.id}
                          onClick={() => {
                            setSelectedSaleId(sale.id);
                            setConfirmVoidId(null);
                          }}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-sky-50/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-2.5 px-4 font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {sale.receiptNumber}
                          </td>
                          <td className="py-2.5 px-4 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            {formatDateTime(sale.createdAt)}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="text-xs font-medium text-slate-900 truncate max-w-[160px]">
                              {sale.customerName || 'Walk-in Customer'}
                            </div>
                            <div className="text-[11px] text-slate-500 tabular-nums">
                              {Number.isInteger(itemCount) ? itemCount : itemCount.toFixed(1)}{' '}
                              {itemCount === 1 ? 'item' : 'items'}
                            </div>
                          </td>
                          <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                            {sale.paymentMethod}
                          </td>
                          <td className="py-2.5 px-4 text-xs font-medium whitespace-nowrap">
                            {sale.status === 'Paid' ? (
                              <span className="text-emerald-700">Paid</span>
                            ) : (
                              <span className="text-red-700">Voided</span>
                            )}
                          </td>
                          <td
                            className={`py-2.5 px-4 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                              sale.status === 'Voided'
                                ? 'text-slate-400 line-through'
                                : 'text-slate-950'
                            }`}
                          >
                            {formatMoney(sale.total, cur)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Receipt Inspector */}
          <div className="xl:col-span-4 space-y-3">
            {selectedSale ? (
              <>
                <div className="no-print bg-white border border-slate-200 rounded-lg p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-sm font-semibold text-slate-900">
                        {selectedSale.receiptNumber}
                      </h2>
                      <p className="text-xs text-slate-500">
                        {selectedSale.status} · {selectedSale.paymentMethod}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedSaleId(null)}
                      aria-label="Close receipt inspector"
                      className="xl:hidden p-1 text-slate-400 hover:text-slate-700"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onPrintSale(selectedSale)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyText(selectedSale)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      {copiedId === selectedSale.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedId === selectedSale.id ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadTxt(selectedSale)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>.txt</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateToBill(selectedSale)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-sky-700 bg-sky-50 border border-sky-200 rounded-md hover:bg-sky-100 transition-colors whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reorder</span>
                    </button>

                    {selectedSale.status === 'Paid' && (
                      <>
                        {confirmVoidId === selectedSale.id ? (
                          <div className="w-full pt-2 mt-1 border-t border-slate-200 flex items-center justify-between gap-2">
                            <span className="text-xs text-red-700 font-medium">
                              Void this receipt?
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  onVoidSale(selectedSale.id);
                                  setConfirmVoidId(null);
                                }}
                                className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700"
                              >
                                Confirm Void
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmVoidId(null)}
                                className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmVoidId(selectedSale.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-md hover:bg-red-50 transition-colors whitespace-nowrap shrink-0"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            <span>Void</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className="print-only-container max-w-[360px] mx-auto xl:max-w-none">
                  <ReceiptPreview
                    receiptNumber={selectedSale.receiptNumber}
                    createdAt={selectedSale.createdAt}
                    customerName={selectedSale.customerName}
                    customerPhone={selectedSale.customerPhone}
                    items={selectedSale.items}
                    subtotal={selectedSale.subtotal}
                    discountAmount={selectedSale.discountAmount}
                    discountLabel={
                      selectedSale.discountAmount > 0
                        ? selectedSale.discountType === 'percent'
                          ? `${selectedSale.discountValue}%`
                          : 'Fixed'
                        : undefined
                    }
                    taxRate={selectedSale.taxRate}
                    taxAmount={selectedSale.taxAmount}
                    total={selectedSale.total}
                    paymentMethod={selectedSale.paymentMethod}
                    amountTendered={selectedSale.amountTendered}
                    changeDue={selectedSale.changeDue}
                    notes={selectedSale.notes}
                    status={selectedSale.status}
                    cashierName={selectedSale.cashierName}
                    settings={settings}
                  />
                </div>
              </>
            ) : (
              <div className="no-print bg-white border border-slate-200 rounded-lg p-8 text-center text-xs text-slate-500">
                Select any receipt row from the ledger to inspect, reprint, or copy it.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
