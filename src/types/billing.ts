export type PaymentMethod = 'Cash' | 'Card' | 'Digital / QR' | 'Bank Transfer';

export type DiscountType = 'percent' | 'fixed';

export type SaleStatus = 'Paid' | 'Voided';

export type WorkspaceTab = 'counter' | 'history' | 'catalog' | 'settings';

export interface CatalogItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  price: number;
  unit: string;
  taxable: boolean;
}

export interface BillLineItem {
  id: string;
  catalogId?: string;
  sku: string;
  name: string;
  unitPrice: number;
  quantity: number;
  unit: string;
  taxable: boolean;
}

export interface StoreSettings {
  storeName: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  taxId: string;
  currencySymbol: string;
  defaultTaxRate: number;
  receiptPrefix: string;
  nextReceiptNumber: number;
  footerNote: string;
  cashierName: string;
}

export interface BillTotals {
  subtotal: number;
  discountAmount: number;
  taxableSubtotal: number;
  taxAmount: number;
  grandTotal: number;
}

export interface SaleRecord {
  id: string;
  receiptNumber: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  items: BillLineItem[];
  subtotal: number;
  discountType: DiscountType;
  discountValue: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  paymentMethod: PaymentMethod;
  amountTendered?: number;
  changeDue?: number;
  notes: string;
  status: SaleStatus;
  cashierName: string;
}
