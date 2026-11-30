import React, {useMemo, useState} from 'react';
import {
  Check,
  Copy,
  Download,
  Minus,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  BillLineItem,
  CatalogItem,
  DiscountType,
  PaymentMethod,
  SaleRecord,
  StoreSettings,
} from '../types/billing';
import {
  calculateBillTotals,
  formatMoney,
  generatePlainTextReceipt,
  roundCurrency,
} from '../utils/formatters';
import {ReceiptPreview} from './ReceiptPreview';

interface BillingCounterProps {
  catalog: CatalogItem[];
  settings: StoreSettings;
  lineItems: BillLineItem[];
  setLineItems: React.Dispatch<React.SetStateAction<BillLineItem[]>>;
  onCompleteSale: (saleData: {
    customerName: string;
    customerPhone: string;
    items: BillLineItem[];
    discountType: DiscountType;
    discountValue: number;
    taxRate: number;
    paymentMethod: PaymentMethod;
    amountTendered?: number;
    changeDue?: number;
    notes: string;
  }) => SaleRecord;
  onNotify: (message: string) => void;
  onPrintReceipt: (sale: SaleRecord | null) => void;
}

const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'Card', 'Digital / QR', 'Bank Transfer'];

export const BillingCounter: React.FC<BillingCounterProps> = ({
  catalog,
  settings,
  lineItems,
  setLineItems,
  onCompleteSale,
  onNotify,
  onPrintReceipt,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [showCustomForm, setShowCustomForm] = useState(false);

  // Custom ad-hoc item fields
  const [customName, setCustomName] = useState('');
  const [customPrice, setCustomPrice] = useState('');
  const [customQty, setCustomQty] = useState('1');
  const [customUnit, setCustomUnit] = useState('ea');
  const [customTaxable, setCustomTaxable] = useState(true);

  // Bill metadata & checkout fields
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [discountType, setDiscountType] = useState<DiscountType>('percent');
  const [discountInput, setDiscountInput] = useState('');
  const [taxRateInput, setTaxRateInput] = useState<string>(String(settings.defaultTaxRate));
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [tenderedInput, setTenderedInput] = useState('');
  const [notes, setNotes] = useState('');

  // Mobile/tablet pane toggle (< xl)
  const [mobilePane, setMobilePane] = useState<'bill' | 'receipt'>('bill');

  // Recently completed receipt banner state
  const [lastIssuedSale, setLastIssuedSale] = useState<SaleRecord | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const cur = settings.currencySymbol;

  const categories = useMemo(() => {
    const unique = Array.from(new Set(catalog.map((item) => item.category))).sort();
    return ['All', ...unique];
  }, [catalog]);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.filter((item) => {
      const matchesCat = selectedCategory === 'All' || item.category === selectedCategory;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [catalog, searchQuery, selectedCategory]);

  const quantityByCatalogId = useMemo(() => {
    const map = new Map<string, number>();
    for (const li of lineItems) {
      if (li.catalogId) {
        map.set(li.catalogId, (map.get(li.catalogId) ?? 0) + li.quantity);
      }
    }
    return map;
  }, [lineItems]);

  const parsedDiscount = Math.max(0, parseFloat(discountInput) || 0);
  const parsedTaxRate =
    taxRateInput.trim() === ''
      ? settings.defaultTaxRate
      : Math.max(0, parseFloat(taxRateInput) || 0);

  const totals = useMemo(
    () => calculateBillTotals(lineItems, discountType, parsedDiscount, parsedTaxRate),
    [lineItems, discountType, parsedDiscount, parsedTaxRate],
  );

  const parsedTendered = Math.max(0, parseFloat(tenderedInput) || 0);
  const changeDue =
    paymentMethod === 'Cash' && parsedTendered > 0
      ? roundCurrency(parsedTendered - totals.grandTotal)
      : 0;

  const quickCashOptions = useMemo(() => {
    const total = totals.grandTotal;
    if (total <= 0) return [];
    const nextTen = Math.ceil(total / 10) * 10;
    const nextTwenty = Math.ceil(total / 20) * 20;
    const nextFifty = Math.ceil(total / 50) * 50;
    const values = Array.from(new Set([total, nextTen, nextTwenty, nextFifty, 100])).filter(
      (v) => v >= total,
    );
    return values.slice(0, 4);
  }, [totals.grandTotal]);

  const addCatalogItemToBill = (item: CatalogItem) => {
    if (lastIssuedSale) {
      setLastIssuedSale(null);
    }
    setLineItems((prev) => {
      const existing = prev.find((li) => li.catalogId === item.id);
      if (existing) {
        return prev.map((li) =>
          li.id === existing.id ? {...li, quantity: roundCurrency(li.quantity + 1)} : li,
        );
      }
      return [
        ...prev,
        {
          id: `li-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          catalogId: item.id,
          sku: item.sku,
          name: item.name,
          unitPrice: item.price,
          quantity: 1,
          unit: item.unit,
          taxable: item.taxable,
        },
      ];
    });
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && filteredCatalog.length > 0 && searchQuery.trim()) {
      e.preventDefault();
      addCatalogItemToBill(filteredCatalog[0]);
      setSearchQuery('');
    }
  };

  const handleAddCustomItem = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = customName.trim();
    const price = parseFloat(customPrice);
    const qty = parseFloat(customQty);

    if (!trimmedName || Number.isNaN(price) || price < 0 || Number.isNaN(qty) || qty <= 0) {
      onNotify('Enter a valid item name, price, and quantity.');
      return;
    }

    if (lastIssuedSale) {
      setLastIssuedSale(null);
    }

    setLineItems((prev) => [
      ...prev,
      {
        id: `li-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sku: 'CUSTOM',
        name: trimmedName,
        unitPrice: roundCurrency(price),
        quantity: roundCurrency(qty),
        unit: customUnit.trim() || 'ea',
        taxable: customTaxable,
      },
    ]);

    setCustomName('');
    setCustomPrice('');
    setCustomQty('1');
    setShowCustomForm(false);
  };

  const updateLineQuantity = (id: string, nextQty: number) => {
    if (nextQty <= 0) {
      setLineItems((prev) => prev.filter((li) => li.id !== id));
      return;
    }
    setLineItems((prev) =>
      prev.map((li) => (li.id === id ? {...li, quantity: roundCurrency(nextQty)} : li)),
    );
  };

  const updateLinePrice = (id: string, nextPrice: number) => {
    if (Number.isNaN(nextPrice) || nextPrice < 0) return;
    setLineItems((prev) =>
      prev.map((li) => (li.id === id ? {...li, unitPrice: roundCurrency(nextPrice)} : li)),
    );
  };

  const toggleLineTaxable = (id: string) => {
    setLineItems((prev) =>
      prev.map((li) => (li.id === id ? {...li, taxable: !li.taxable} : li)),
    );
  };

  const resetBill = () => {
    setLineItems([]);
    setCustomerName('');
    setCustomerPhone('');
    setDiscountInput('');
    setTaxRateInput(String(settings.defaultTaxRate));
    setTenderedInput('');
    setNotes('');
  };

  const handleCheckout = () => {
    if (lineItems.length === 0) {
      onNotify('Add at least one item before issuing a receipt.');
      return;
    }
    if (paymentMethod === 'Cash' && parsedTendered > 0 && parsedTendered < totals.grandTotal) {
      onNotify('Cash tendered cannot be less than the bill total.');
      return;
    }

    const issued = onCompleteSale({
      customerName: customerName.trim() || 'Walk-in Customer',
      customerPhone: customerPhone.trim(),
      items: lineItems,
      discountType,
      discountValue: parsedDiscount,
      taxRate: parsedTaxRate,
      paymentMethod,
      amountTendered:
        paymentMethod === 'Cash'
          ? parsedTendered > 0
            ? parsedTendered
            : totals.grandTotal
          : undefined,
      changeDue:
        paymentMethod === 'Cash'
          ? parsedTendered > 0
            ? Math.max(0, changeDue)
            : 0
          : undefined,
      notes: notes.trim(),
    });

    setLastIssuedSale(issued);
    resetBill();
    onNotify(`Receipt ${issued.receiptNumber} issued.`);
  };

  const activeReceiptProps = lastIssuedSale
    ? {
        receiptNumber: lastIssuedSale.receiptNumber,
        createdAt: lastIssuedSale.createdAt,
        customerName: lastIssuedSale.customerName,
        customerPhone: lastIssuedSale.customerPhone,
        items: lastIssuedSale.items,
        subtotal: lastIssuedSale.subtotal,
        discountAmount: lastIssuedSale.discountAmount,
        discountLabel:
          lastIssuedSale.discountAmount > 0
            ? lastIssuedSale.discountType === 'percent'
              ? `${lastIssuedSale.discountValue}%`
              : 'Fixed'
            : undefined,
        taxRate: lastIssuedSale.taxRate,
        taxAmount: lastIssuedSale.taxAmount,
        total: lastIssuedSale.total,
        paymentMethod: lastIssuedSale.paymentMethod,
        amountTendered: lastIssuedSale.amountTendered,
        changeDue: lastIssuedSale.changeDue,
        notes: lastIssuedSale.notes,
        status: lastIssuedSale.status,
        cashierName: lastIssuedSale.cashierName,
        isDraft: false,
      }
    : {
        receiptNumber: `${settings.receiptPrefix}${settings.nextReceiptNumber}`,
        createdAt: new Date().toISOString(),
        customerName: customerName.trim() || 'Walk-in Customer',
        customerPhone: customerPhone.trim(),
        items: lineItems,
        subtotal: totals.subtotal,
        discountAmount: totals.discountAmount,
        discountLabel:
          totals.discountAmount > 0
            ? discountType === 'percent'
              ? `${parsedDiscount}%`
              : 'Fixed'
            : undefined,
        taxRate: parsedTaxRate,
        taxAmount: totals.taxAmount,
        total: totals.grandTotal,
        paymentMethod,
        amountTendered: paymentMethod === 'Cash' && parsedTendered > 0 ? parsedTendered : undefined,
        changeDue: paymentMethod === 'Cash' && parsedTendered > 0 ? Math.max(0, changeDue) : undefined,
        notes,
        status: 'Paid' as const,
        cashierName: settings.cashierName,
        isDraft: true,
      };

  const handleCopyPlainText = async () => {
    const text = generatePlainTextReceipt(activeReceiptProps, settings);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(activeReceiptProps.receiptNumber);
      onNotify('Itemized receipt copied to clipboard.');
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      onNotify('Could not access clipboard.');
    }
  };

  const handleDownloadTxt = () => {
    const text = generatePlainTextReceipt(activeReceiptProps, settings);
    const blob = new Blob([text], {type: 'text/plain;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeReceiptProps.receiptNumber}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Contextual Top Header */}
      <div className="no-print bg-white border-b border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-950 tracking-tight">
            Billing Counter
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Next receipt <span className="font-mono text-slate-700">{settings.receiptPrefix}{settings.nextReceiptNumber}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            Tax rate <span className="font-mono text-slate-700">{parsedTaxRate}%</span>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Mobile/Tablet Bill vs Receipt Switch */}
          <div className="xl:hidden flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setMobilePane('bill')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mobilePane === 'bill'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bill ({lineItems.length})
            </button>
            <button
              type="button"
              onClick={() => setMobilePane('receipt')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mobilePane === 'receipt'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Receipt Preview
            </button>
          </div>

          {lineItems.length > 0 && (
            <button
              type="button"
              onClick={resetBill}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear Bill</span>
            </button>
          )}
        </div>
      </div>

      {/* Issued Receipt Confirmation Bar */}
      {lastIssuedSale && (
        <div className="no-print mx-6 mt-4 p-4 bg-emerald-50 border border-emerald-200 rounded-lg flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Check className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-emerald-950">
                Sale Recorded · {lastIssuedSale.receiptNumber}
              </p>
              <p className="text-xs text-emerald-800 tabular-nums">
                {formatMoney(lastIssuedSale.total, cur)} paid via {lastIssuedSale.paymentMethod}
                {lastIssuedSale.changeDue !== undefined && lastIssuedSale.changeDue > 0
                  ? ` · Change due: ${formatMoney(lastIssuedSale.changeDue, cur)}`
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onPrintReceipt(lastIssuedSale)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Receipt</span>
            </button>
            <button
              type="button"
              onClick={handleCopyPlainText}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-900 bg-white border border-emerald-200 rounded-lg hover:bg-emerald-100/60 transition-colors whitespace-nowrap shrink-0"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copiedId === lastIssuedSale.receiptNumber ? 'Copied' : 'Copy Text'}</span>
            </button>
            <button
              type="button"
              onClick={() => setLastIssuedSale(null)}
              className="px-3 py-2 text-xs font-medium text-emerald-800 hover:text-emerald-950 whitespace-nowrap shrink-0"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main 3-Column Counter Workspace */}
      <div className="flex-1 p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Column 1: Catalog & Quick Item Entry */}
        <section
          className={`no-print lg:col-span-6 xl:col-span-5 bg-white border border-slate-200 rounded-lg p-4 space-y-4 ${
            mobilePane === 'receipt' ? 'hidden xl:block' : ''
          }`}
          aria-label="Product catalog and quick entry"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Item Lookup & Quick Entry
            </h2>
            <button
              type="button"
              onClick={() => setShowCustomForm((prev) => !prev)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-sky-700 bg-sky-50 border border-sky-200 rounded-md hover:bg-sky-100 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showCustomForm ? 'Close Custom' : 'Custom Item'}</span>
            </button>
          </div>

          {/* Inline Custom Item Form */}
          {showCustomForm && (
            <form
              onSubmit={handleAddCustomItem}
              className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-6">
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Item Name
                  </label>
                  <input
                    type="text"
                    required
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="e.g. Custom Gift Hamper"
                    className="w-full px-2.5 py-1.5 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:border-sky-600"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Price ({cur})
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={customPrice}
                    onChange={(e) => setCustomPrice(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-md focus:outline-none focus:border-sky-600"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Qty
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={customQty}
                    onChange={(e) => setCustomQty(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-md focus:outline-none focus:border-sky-600"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1.5">
                    <label className="text-[11px] text-slate-600">Unit:</label>
                    <input
                      type="text"
                      value={customUnit}
                      onChange={(e) => setCustomUnit(e.target.value)}
                      className="w-16 px-2 py-1 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-sky-600"
                    />
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={customTaxable}
                      onChange={(e) => setCustomTaxable(e.target.checked)}
                      className="rounded border-slate-300 text-sky-700 focus:ring-sky-600"
                    />
                    <span>Taxable</span>
                  </label>
                </div>

                <button
                  type="submit"
                  className="px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  Add to Bill
                </button>
              </div>
            </form>
          )}

          {/* Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search by item name or SKU (Enter to add)..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-sky-600"
            />
          </div>

          {/* Category Filter Tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* Catalog Items List */}
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg max-h-[540px] overflow-y-auto">
            {filteredCatalog.length === 0 ? (
              <div className="py-10 px-4 text-center text-sm text-slate-500">
                No matching items in catalog. Use <span className="font-medium text-slate-700">Custom Item</span> above to bill ad-hoc items.
              </div>
            ) : (
              filteredCatalog.map((item) => {
                const inBillQty = quantityByCatalogId.get(item.id) ?? 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => addCatalogItemToBill(item)}
                    className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 active:bg-slate-100 transition-colors flex items-center justify-between gap-3 group focus-visible:outline-2 focus-visible:outline-sky-600"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-slate-900 truncate">
                          {item.name}
                        </span>
                        {inBillQty > 0 && (
                          <span className="font-mono text-[11px] font-semibold text-sky-700 tabular-nums shrink-0">
                            ×{Number.isInteger(inBillQty) ? inBillQty : inBillQty.toFixed(2)} in bill
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                        <span className="font-mono">{item.sku}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>per {item.unit}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.taxable ? 'Taxable' : 'Tax exempt'}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {formatMoney(item.price, cur)}
                      </span>
                      <span className="w-7 h-7 rounded-md border border-slate-200 bg-white group-hover:border-sky-600 group-hover:text-sky-700 flex items-center justify-center text-slate-500 transition-colors">
                        <Plus className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Column 2: Active Bill & Checkout Controls */}
        <section
          className={`no-print lg:col-span-6 xl:col-span-4 bg-white border border-slate-200 rounded-lg p-4 space-y-4 ${
            mobilePane === 'receipt' ? 'hidden xl:block' : ''
          }`}
          aria-label="Current bill editor and payment"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Current Bill
            </h2>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {lineItems.length} {lineItems.length === 1 ? 'line' : 'lines'}
            </span>
          </div>

          {/* Line Items List */}
          {lineItems.length === 0 ? (
            <div className="py-10 px-4 border border-dashed border-slate-200 rounded-lg text-center space-y-1.5">
              <p className="text-sm font-medium text-slate-700">No items on this bill yet</p>
              <p className="text-xs text-slate-500">
                Click any product from the catalog or add a custom item to start billing.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg max-h-[300px] overflow-y-auto">
              {lineItems.map((li) => {
                const lineTotal = roundCurrency(li.unitPrice * li.quantity);
                return (
                  <div key={li.id} className="px-3 py-2.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 leading-snug truncate">
                          {li.name}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500">
                          <span className="font-mono">{li.sku}</span>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => toggleLineTaxable(li.id)}
                            className="hover:text-slate-900 underline decoration-dotted"
                          >
                            {li.taxable ? 'Taxable' : 'Exempt'}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                          {formatMoney(lineTotal, cur)}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateLineQuantity(li.id, 0)}
                          aria-label={`Remove ${li.name}`}
                          className="p-1 text-slate-400 hover:text-red-600 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center border border-slate-200 rounded-md bg-slate-50">
                        <button
                          type="button"
                          onClick={() => updateLineQuantity(li.id, li.quantity - 1)}
                          aria-label={`Decrease quantity for ${li.name}`}
                          className="w-7 h-7 flex items-center justify-center text-slate-600 hover:bg-slate-100 rounded-l-md"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          value={li.quantity}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            if (!Number.isNaN(val)) updateLineQuantity(li.id, val);
                          }}
                          aria-label={`Quantity for ${li.name}`}
                          className="w-12 text-center text-xs font-mono tabular-nums bg-white py-1 border-x border-slate-200 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => updateLineQuantity(li.id, li.quantity + 1)}
                          aria-label={`Increase quantity for ${li.name}`}
                          className="w-7 h-7 flex items-center justify-center text-slate-600 hover:bg-slate-100 rounded-r-md"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <div className="flex items-center gap-1 text-xs text-slate-500">
                        <span>@</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={li.unitPrice}
                          onChange={(e) => updateLinePrice(li.id, parseFloat(e.target.value))}
                          aria-label={`Unit price for ${li.name}`}
                          className="w-20 px-2 py-1 text-right font-mono text-xs tabular-nums bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-sky-600"
                        />
                        <span>/{li.unit}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Customer Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Customer Name (optional)
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Walk-in Customer"
                className="w-full px-2.5 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-sky-600"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Phone (optional)
              </label>
              <input
                type="text"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="(555) 000-0000"
                className="w-full px-2.5 py-1.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-sky-600"
              />
            </div>
          </div>

          {/* Discount & Tax Rate */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Discount
              </label>
              <div className="flex">
                <div className="flex border border-slate-200 border-r-0 rounded-l-md overflow-hidden bg-slate-100">
                  <button
                    type="button"
                    onClick={() => setDiscountType('percent')}
                    className={`px-2 py-1.5 text-xs font-mono font-medium ${
                      discountType === 'percent'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    %
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiscountType('fixed')}
                    className={`px-2 py-1.5 text-xs font-mono font-medium ${
                      discountType === 'fixed'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cur}
                  </button>
                </div>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  placeholder="0"
                  className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-r-md focus:bg-white focus:outline-none focus:border-sky-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Tax Rate (%)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={taxRateInput}
                onChange={(e) => setTaxRateInput(e.target.value)}
                className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-sky-600"
              />
            </div>
          </div>

          {/* Payment Method */}
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1.5">
              Payment Method
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg">
              {PAYMENT_METHODS.map((method) => {
                const active = paymentMethod === method;
                return (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate ${
                      active
                        ? 'bg-white text-slate-950 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {method}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Cash Tendered & Change Calculator */}
          {paymentMethod === 'Cash' && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-slate-700">Cash Tendered</label>
                <div className="relative w-32">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-500">
                    {cur}
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={tenderedInput}
                    onChange={(e) => setTenderedInput(e.target.value)}
                    placeholder={totals.grandTotal.toFixed(2)}
                    className="w-full pl-6 pr-2.5 py-1 text-right text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-md focus:outline-none focus:border-sky-600"
                  />
                </div>
              </div>

              {quickCashOptions.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {quickCashOptions.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setTenderedInput(amt.toFixed(2))}
                      className="px-2 py-1 text-[11px] font-mono tabular-nums bg-white border border-slate-200 rounded hover:border-sky-600 hover:text-sky-700 transition-colors"
                    >
                      {amt === totals.grandTotal ? 'Exact' : formatMoney(amt, cur)}
                    </button>
                  ))}
                </div>
              )}

              {parsedTendered > 0 && (
                <div className="flex items-center justify-between pt-1.5 border-t border-slate-200 text-xs">
                  <span className="text-slate-600">
                    {changeDue < 0 ? 'Balance Short' : 'Change Due'}
                  </span>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      changeDue < 0 ? 'text-red-600' : 'text-emerald-700'
                    }`}
                  >
                    {formatMoney(Math.abs(changeDue), cur)}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Optional Note */}
          <div>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Receipt note (optional, e.g. Bag fee waived)"
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-sky-600"
            />
          </div>

          {/* Totals Summary & Primary CTA */}
          <div className="pt-3 border-t border-slate-200 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums text-slate-900">
                {formatMoney(totals.subtotal, cur)}
              </span>
            </div>
            {totals.discountAmount > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Discount</span>
                <span className="font-mono tabular-nums text-slate-900">
                  -{formatMoney(totals.discountAmount, cur)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>Tax ({parsedTaxRate}%)</span>
              <span className="font-mono tabular-nums text-slate-900">
                {formatMoney(totals.taxAmount, cur)}
              </span>
            </div>
            <div className="flex justify-between items-baseline pt-2 border-t border-slate-200">
              <span className="text-sm font-semibold text-slate-950">Grand Total</span>
              <span className="font-mono text-xl font-bold text-slate-950 tabular-nums">
                {formatMoney(totals.grandTotal, cur)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCheckout}
            disabled={lineItems.length === 0}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:bg-slate-200 disabled:text-slate-400 rounded-lg transition-colors whitespace-nowrap"
          >
            Complete Sale & Issue Receipt
          </button>
        </section>

        {/* Column 3: Live Receipt Paper Preview */}
        <aside
          className={`xl:col-span-3 space-y-3 print:block ${
            mobilePane === 'bill' ? 'hidden xl:block' : 'lg:col-span-12'
          }`}
          aria-label="Live receipt preview"
        >
          <div className="no-print flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              {lastIssuedSale ? 'Issued Receipt' : 'Live Receipt Preview'}
            </h2>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyPlainText}
                disabled={activeReceiptProps.items.length === 0}
                title="Copy plain-text receipt"
                className="p-1.5 text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 transition-colors"
              >
                {copiedId === activeReceiptProps.receiptNumber ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadTxt}
                disabled={activeReceiptProps.items.length === 0}
                title="Download .txt receipt"
                className="p-1.5 text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onPrintReceipt(lastIssuedSale)}
                disabled={activeReceiptProps.items.length === 0}
                title="Print receipt"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
            </div>
          </div>

          <div className="print-only-container max-w-[360px] mx-auto xl:max-w-none">
            <ReceiptPreview {...activeReceiptProps} settings={settings} />
          </div>
        </aside>
      </div>
    </div>
  );
};
