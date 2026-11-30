import React, {useState} from 'react';
import {Save} from 'lucide-react';
import {StoreSettings} from '../types/billing';
import {ReceiptPreview} from './ReceiptPreview';

interface StoreSettingsViewProps {
  settings: StoreSettings;
  onSaveSettings: (next: StoreSettings) => void;
  onNotify: (message: string) => void;
}

const CURRENCY_OPTIONS = [
  {label: 'USD ($)', value: '$'},
  {label: 'EUR (€)', value: '€'},
  {label: 'GBP (£)', value: '£'},
  {label: 'INR (₹)', value: '₹'},
  {label: 'CAD (CA$)', value: 'CA$'},
  {label: 'AUD (A$)', value: 'A$'},
  {label: 'JPY (¥)', value: '¥'},
];

const SAMPLE_PREVIEW_ITEMS = [
  {
    id: 'sample-1',
    sku: 'PAN-201',
    name: 'Country Sourdough Loaf',
    unitPrice: 7.5,
    quantity: 1,
    unit: 'loaf',
    taxable: false,
  },
  {
    id: 'sample-2',
    sku: 'BEV-101',
    name: 'Cold Brew Coffee Bottle',
    unitPrice: 4.5,
    quantity: 2,
    unit: 'btl',
    taxable: true,
  },
];

export const StoreSettingsView: React.FC<StoreSettingsViewProps> = ({
  settings,
  onSaveSettings,
  onNotify,
}) => {
  const [form, setForm] = useState<StoreSettings>(settings);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      ...form,
      storeName: form.storeName.trim() || 'My Retail Store',
      defaultTaxRate: Math.max(0, Number(form.defaultTaxRate) || 0),
      nextReceiptNumber: Math.max(1, Math.floor(Number(form.nextReceiptNumber) || 1)),
    });
    onNotify('Store & receipt settings saved.');
  };

  const sampleTax = Math.round(9.0 * (form.defaultTaxRate / 100) * 100) / 100;

  return (
    <div className="flex flex-col h-full">
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-950 tracking-tight">
            Store & Receipt Settings
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Customize business header, tax defaults, currency, and receipt numbering
          </p>
        </div>
      </div>

      <div className="p-6 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-5"
        >
          <div className="space-y-4">
            <h2 className="font-display text-sm font-semibold text-slate-900 pb-2 border-b border-slate-100">
              Business Identity
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Store Name
                </label>
                <input
                  type="text"
                  required
                  value={form.storeName}
                  onChange={(e) => setForm({...form, storeName: e.target.value})}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-sky-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tagline / Store Type
                </label>
                <input
                  type="text"
                  value={form.tagline}
                  onChange={(e) => setForm({...form, tagline: e.target.value})}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-sky-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Street Address
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({...form, address: e.target.value})}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-sky-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({...form, phone: e.target.value})}
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-sky-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Email / Website
                </label>
                <input
                  type="text"
                  value={form.email}
                  onChange={(e) => setForm({...form, email: e.target.value})}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-sky-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tax ID / GSTIN
                </label>
                <input
                  type="text"
                  value={form.taxId}
                  onChange={(e) => setForm({...form, taxId: e.target.value})}
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-sky-600"
                />
              </div>
            </div>
          </div>

          <div className="space-y-4 pt-2">
            <h2 className="font-display text-sm font-semibold text-slate-900 pb-2 border-b border-slate-100">
              Billing & Receipt Configuration
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Currency
                </label>
                <select
                  value={form.currencySymbol}
                  onChange={(e) => setForm({...form, currencySymbol: e.target.value})}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-sky-600"
                >
                  {CURRENCY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Default Tax (%)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={form.defaultTaxRate}
                  onChange={(e) =>
                    setForm({...form, defaultTaxRate: parseFloat(e.target.value) || 0})
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-sky-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Receipt Prefix
                </label>
                <input
                  type="text"
                  value={form.receiptPrefix}
                  onChange={(e) => setForm({...form, receiptPrefix: e.target.value})}
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-sky-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Next Number
                </label>
                <input
                  type="number"
                  min="1"
                  value={form.nextReceiptNumber}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      nextReceiptNumber: parseInt(e.target.value, 10) || 1,
                    })
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-sky-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Cashier / Register Name
                </label>
                <input
                  type="text"
                  value={form.cashierName}
                  onChange={(e) => setForm({...form, cashierName: e.target.value})}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-sky-600"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Receipt Footer Note
                </label>
                <input
                  type="text"
                  value={form.footerNote}
                  onChange={(e) => setForm({...form, footerNote: e.target.value})}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-sky-600"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-sky-700 rounded-lg hover:bg-sky-800 transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>Save Settings</span>
            </button>
          </div>
        </form>

        <div className="xl:col-span-5 space-y-3">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Receipt Header & Footer Preview
          </h2>
          <div className="max-w-[360px]">
            <ReceiptPreview
              receiptNumber={`${form.receiptPrefix}${form.nextReceiptNumber}`}
              createdAt={new Date().toISOString()}
              customerName="Sample Customer"
              items={SAMPLE_PREVIEW_ITEMS}
              subtotal={16.5}
              discountAmount={0}
              taxRate={form.defaultTaxRate}
              taxAmount={sampleTax}
              total={16.5 + sampleTax}
              paymentMethod="Card"
              cashierName={form.cashierName}
              settings={form}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
