import React from 'react';
import {Package, Receipt, Settings, ShoppingBag} from 'lucide-react';
import {StoreSettings, WorkspaceTab} from '../types/billing';

interface SidebarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  settings: StoreSettings;
  salesCount: number;
  catalogCount: number;
  billItemCount: number;
}

const NAV_ITEMS: {id: WorkspaceTab; label: string; icon: React.ComponentType<{className?: string}>}[] = [
  {id: 'counter', label: 'Billing Counter', icon: ShoppingBag},
  {id: 'history', label: 'Sales History', icon: Receipt},
  {id: 'catalog', label: 'Product Catalog', icon: Package},
  {id: 'settings', label: 'Store Settings', icon: Settings},
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  settings,
  salesCount,
  catalogCount,
  billItemCount,
}) => {
  return (
    <>
      {/* Desktop Left Sidebar (240px) */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 bg-white border-r border-slate-200 min-h-screen">
        <div className="px-5 py-5 border-b border-slate-200">
          <div className="font-display text-lg font-bold tracking-tight text-slate-950 truncate">
            Tillmark
          </div>
          <p className="text-xs text-slate-500 mt-0.5 truncate">{settings.storeName}</p>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Workspace navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const countText =
              item.id === 'counter' && billItemCount > 0
                ? String(billItemCount)
                : item.id === 'history'
                  ? String(salesCount)
                  : item.id === 'catalog'
                    ? String(catalogCount)
                    : null;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                  <span>{item.label}</span>
                </span>
                {countText !== null && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      isActive ? 'text-slate-300' : 'text-slate-400'
                    }`}
                  >
                    {countText}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="px-5 py-4 border-t border-slate-200 text-xs text-slate-500 space-y-1">
          <div className="flex items-center justify-between">
            <span>Next Receipt</span>
            <span className="font-mono font-medium text-slate-800 tabular-nums">
              {settings.receiptPrefix}
              {settings.nextReceiptNumber}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Default Tax</span>
            <span className="font-mono font-medium text-slate-800 tabular-nums">
              {settings.defaultTaxRate}%
            </span>
          </div>
        </div>
      </aside>

      {/* Mobile / Tablet Compact Top Bar */}
      <header className="no-print lg:hidden sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="flex items-center justify-between px-4 py-2.5">
          <span className="font-display text-base font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0">
            Tillmark
          </span>
          <span className="text-xs text-slate-500 truncate max-w-[180px]">
            {settings.storeName}
          </span>
        </div>
        <nav
          className="flex items-center gap-1 px-3 pb-2 overflow-x-auto"
          aria-label="Mobile workspace navigation"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>
    </>
  );
};
