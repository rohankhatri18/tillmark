import {useEffect, useState} from 'react';
import {BillingCounter} from './components/BillingCounter';
import {CatalogManager} from './components/CatalogManager';
import {SalesHistory} from './components/SalesHistory';
import {Sidebar} from './components/Sidebar';
import {StoreSettingsView} from './components/StoreSettingsView';
import {
  DEFAULT_CATALOG_ITEMS,
  DEFAULT_SALES_HISTORY,
  DEFAULT_STORE_SETTINGS,
} from './data/defaults';
import {
  BillLineItem,
  CatalogItem,
  DiscountType,
  PaymentMethod,
  SaleRecord,
  StoreSettings,
  WorkspaceTab,
} from './types/billing';
import {calculateBillTotals} from './utils/formatters';

const STORAGE_KEYS = {
  catalog: 'tillmark_catalog_v1',
  sales: 'tillmark_sales_v1',
  settings: 'tillmark_settings_v1',
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('counter');
  const [catalog, setCatalog] = useState<CatalogItem[]>(() =>
    loadFromStorage(STORAGE_KEYS.catalog, DEFAULT_CATALOG_ITEMS),
  );
  const [sales, setSales] = useState<SaleRecord[]>(() =>
    loadFromStorage(STORAGE_KEYS.sales, DEFAULT_SALES_HISTORY),
  );
  const [settings, setSettings] = useState<StoreSettings>(() =>
    loadFromStorage(STORAGE_KEYS.settings, DEFAULT_STORE_SETTINGS),
  );
  const [lineItems, setLineItems] = useState<BillLineItem[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.catalog, JSON.stringify(catalog));
    } catch {
      // Ignore storage quota errors
    }
  }, [catalog]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.sales, JSON.stringify(sales));
    } catch {
      // Ignore storage quota errors
    }
  }, [sales]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  const notify = (message: string) => {
    setToastMessage(message);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
    }, 3000);
  };

  const handleCompleteSale = (saleData: {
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
  }): SaleRecord => {
    const totals = calculateBillTotals(
      saleData.items,
      saleData.discountType,
      saleData.discountValue,
      saleData.taxRate,
    );

    const receiptNumber = `${settings.receiptPrefix}${settings.nextReceiptNumber}`;
    const newSale: SaleRecord = {
      id: `sale-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      receiptNumber,
      createdAt: new Date().toISOString(),
      customerName: saleData.customerName,
      customerPhone: saleData.customerPhone,
      items: saleData.items.map((item) => ({...item})),
      subtotal: totals.subtotal,
      discountType: saleData.discountType,
      discountValue: saleData.discountValue,
      discountAmount: totals.discountAmount,
      taxRate: saleData.taxRate,
      taxAmount: totals.taxAmount,
      total: totals.grandTotal,
      paymentMethod: saleData.paymentMethod,
      amountTendered: saleData.amountTendered,
      changeDue: saleData.changeDue,
      notes: saleData.notes,
      status: 'Paid',
      cashierName: settings.cashierName,
    };

    setSales((prev) => [newSale, ...prev]);
    setSettings((prev) => ({
      ...prev,
      nextReceiptNumber: prev.nextReceiptNumber + 1,
    }));

    return newSale;
  };

  const handleVoidSale = (saleId: string) => {
    setSales((prev) =>
      prev.map((sale) => (sale.id === saleId ? {...sale, status: 'Voided'} : sale)),
    );
    notify('Receipt marked as Voided.');
  };

  const handleDuplicateToBill = (sale: SaleRecord) => {
    const clonedItems: BillLineItem[] = sale.items.map((item) => ({
      ...item,
      id: `li-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    }));
    setLineItems(clonedItems);
    setActiveTab('counter');
    notify(`Loaded items from ${sale.receiptNumber} into Billing Counter.`);
  };

  const handleSaveCatalogItem = (item: CatalogItem) => {
    setCatalog((prev) => {
      const exists = prev.some((existing) => existing.id === item.id);
      if (exists) {
        return prev.map((existing) => (existing.id === item.id ? item : existing));
      }
      return [item, ...prev];
    });
    notify(`Saved "${item.name}" to catalog.`);
  };

  const handleDeleteCatalogItem = (id: string) => {
    setCatalog((prev) => prev.filter((item) => item.id !== id));
    notify('Product removed from catalog.');
  };

  const handleResetCatalog = () => {
    setCatalog(DEFAULT_CATALOG_ITEMS);
    notify('Sample product catalog restored.');
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        settings={settings}
        salesCount={sales.length}
        catalogCount={catalog.length}
        billItemCount={lineItems.length}
      />

      <main className="flex-1 min-w-0">
        {activeTab === 'counter' && (
          <BillingCounter
            catalog={catalog}
            settings={settings}
            lineItems={lineItems}
            setLineItems={setLineItems}
            onCompleteSale={handleCompleteSale}
            onNotify={notify}
            onPrintReceipt={handlePrint}
          />
        )}

        {activeTab === 'history' && (
          <SalesHistory
            sales={sales}
            settings={settings}
            onVoidSale={handleVoidSale}
            onDuplicateToBill={handleDuplicateToBill}
            onPrintSale={handlePrint}
            onGoToCounter={() => setActiveTab('counter')}
            onNotify={notify}
          />
        )}

        {activeTab === 'catalog' && (
          <CatalogManager
            catalog={catalog}
            settings={settings}
            onSaveItem={handleSaveCatalogItem}
            onDeleteItem={handleDeleteCatalogItem}
            onResetDefaults={handleResetCatalog}
            onNotify={notify}
          />
        )}

        {activeTab === 'settings' && (
          <StoreSettingsView
            settings={settings}
            onSaveSettings={setSettings}
            onNotify={notify}
          />
        )}
      </main>

      {/* Non-blocking Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 right-5 z-50 px-4 py-2.5 bg-slate-900 text-white text-xs font-medium rounded-lg shadow-md border border-slate-700"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
