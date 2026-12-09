import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  ClipboardList,
  Coffee,
  LayoutDashboard,
  Lock,
  LogOut,
  MessageCircle,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  ShieldAlert,
  Wallet,
  X,
} from 'lucide-react';
import { CAFE_CONFIG } from '../../config/cafeConfig';
import {
  checkDeveloperLicense,
  NirvanaState,
  syncFromClientSheet,
} from '../../services/dataStore';
import { ReceiptPayload, checkPrintBridgeHealth, printKitchenKOT, printKitchenServiceSlip, sendTestUsbPrint } from '../../services/printService';
import { getLocalDateKey } from '../../utils/format';
import { DeveloperFooter } from '../common/DeveloperFooter';
import { NirvanaLogo } from '../common/NirvanaLogo';
import { AdminDashboardTab } from './AdminDashboardTab';
import { BillingTab } from './BillingTab';
import { CustomerOrderPosTab } from './CustomerOrderPosTab';
import { ExpensesTab } from './ExpensesTab';
import { ProductsTab } from './ProductsTab';
import { ReportsTab } from './ReportsTab';
import { TablesQrTab } from './TablesQrTab';
import { ThermalReceiptPreview } from './ThermalReceiptPreview';

type AdminTabId =
  | 'dashboard'
  | 'billing'
  | 'customer-order'
  | 'expenses'
  | 'products'
  | 'tables-qr'
  | 'reports';

interface AdminPortalProps {
  state: NirvanaState;
  onRefreshState: () => void;
}

const MENU_ITEMS: Array<{ id: AdminTabId; label: string; icon: React.ReactNode }> = [
  {
    id: 'dashboard',
    label: 'Admin Dashboard',
    icon: <LayoutDashboard className="h-4 w-4 shrink-0" />,
  },
  {
    id: 'billing',
    label: 'Billing',
    icon: <Receipt className="h-4 w-4 shrink-0" />,
  },
  {
    id: 'customer-order',
    label: 'Customer Order',
    icon: <ClipboardList className="h-4 w-4 shrink-0" />,
  },
  {
    id: 'expenses',
    label: 'Expenses',
    icon: <Wallet className="h-4 w-4 shrink-0" />,
  },
  {
    id: 'products',
    label: 'Products',
    icon: <Coffee className="h-4 w-4 shrink-0" />,
  },
  {
    id: 'tables-qr',
    label: 'Tables & QR Codes',
    icon: <QrCode className="h-4 w-4 shrink-0" />,
  },
  {
    id: 'reports',
    label: 'Reports',
    icon: <BarChart3 className="h-4 w-4 shrink-0" />,
  },
];

export const AdminPortal: React.FC<AdminPortalProps> = ({ state, onRefreshState }) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(
    () => sessionStorage.getItem('nirvana_admin_auth') === 'true'
  );
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [activeTab, setActiveTab] = useState<AdminTabId>('dashboard');
  const [bridgeOnline, setBridgeOnline] = useState(false);
  const [fallbackReceipt, setFallbackReceipt] = useState<ReceiptPayload | null>(null);
  const [showPrinterPanel, setShowPrinterPanel] = useState(false);
  const [testPrintStatus, setTestPrintStatus] = useState<string | null>(null);
  const [syncingNow, setSyncingNow] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;

    const getPrintedSet = (key: string): Set<string> => {
      try {
        return new Set(JSON.parse(localStorage.getItem(key) || '[]'));
      } catch {
        return new Set();
      }
    };
    const savePrintedSet = (key: string, set: Set<string>) => {
      localStorage.setItem(key, JSON.stringify(Array.from(set).slice(-300)));
    };

    const poll = async () => {
      const health = await checkPrintBridgeHealth();
      setBridgeOnline(health.online);

      await checkDeveloperLicense();
      const synced = await syncFromClientSheet();
      if (synced) {
        onRefreshState();

        // Auto-print Kitchen KOT & Service slips on the Cafe Laptop when remote customer orders arrive
        if (health.online) {
          const printedOrders = getPrintedSet('nirvana_printed_kot_ids');
          let ordersChanged = false;
          for (const ord of synced.orders || []) {
            if (ord.status === 'pending' && ord.source === 'qr' && !printedOrders.has(ord.id)) {
              printedOrders.add(ord.id);
              ordersChanged = true;
              void printKitchenKOT(ord);
            }
          }
          if (ordersChanged) savePrintedSet('nirvana_printed_kot_ids', printedOrders);

          const printedServices = getPrintedSet('nirvana_printed_srv_ids');
          const todayKey = getLocalDateKey();
          let srvChanged = false;
          for (const srv of synced.serviceRequests || []) {
            const isToday = getLocalDateKey(new Date(srv.createdAt)) === todayKey;
            if (isToday && !srv.acknowledged && !printedServices.has(srv.id)) {
              printedServices.add(srv.id);
              srvChanged = true;
              void printKitchenServiceSlip(srv.tableNumber, srv.type);
            }
          }
          if (srvChanged) savePrintedSet('nirvana_printed_srv_ids', printedServices);
        }
      }
    };

    void poll();
    const id = setInterval(poll, 6000);
    return () => clearInterval(id);
  }, [isAuthenticated, onRefreshState]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      loginId.trim() === CAFE_CONFIG.adminAuth.loginId &&
      password === CAFE_CONFIG.adminAuth.password
    ) {
      sessionStorage.setItem('nirvana_admin_auth', 'true');
      setIsAuthenticated(true);
      setLoginError('');
    } else {
      setLoginError('Invalid Login ID or Password.');
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem('nirvana_admin_auth');
    setIsAuthenticated(false);
    setPassword('');
  };

  const handleFallbackPrint = (receipt: ReceiptPayload) => {
    setFallbackReceipt(receipt);
    setTimeout(() => {
      window.print();
    }, 250);
  };

  const handleManualRefreshSync = async () => {
    setSyncingNow(true);
    await checkDeveloperLicense();
    await syncFromClientSheet();
    const health = await checkPrintBridgeHealth();
    setBridgeOnline(health.online);
    onRefreshState();
    setSyncingNow(false);
  };

  const handleTestUsbPrinter = async () => {
    setTestPrintStatus('Sending test print to USB THERMAL...');
    const res = await sendTestUsbPrint();
    setTestPrintStatus(res.message);
  };

  if (state.license.status === 'suspended') {
    return (
      <div className="min-h-screen flex flex-col justify-between p-6 max-w-lg mx-auto">
        <div />
        <div className="glass-panel rounded-[32px] p-8 text-center space-y-4">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <div className="flex justify-center">
            <NirvanaLogo size="md" />
          </div>
          <h2 className="font-display font-bold text-xl text-[#1C1B29]">
            Admin Access Suspended
          </h2>
          <p className="text-sm text-[#4D4B63]">
            {state.license.message ||
              'License status is currently paused by the developer. Please contact Pratik Solanke to reactivate access.'}
          </p>
        </div>
        <DeveloperFooter compact />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex flex-col justify-between p-4 sm:p-6 max-w-md mx-auto">
        <div />
        <form
          onSubmit={handleLogin}
          className="glass-panel rounded-[32px] p-7 sm:p-8 space-y-5 shadow-2xl"
        >
          <div className="text-center space-y-2">
            <div className="flex justify-center">
              <NirvanaLogo size="lg" />
            </div>
            <h1 className="font-display font-extrabold text-2xl text-[#1C1B29] pt-2">
              Admin Portal Login
            </h1>
            <p className="text-xs text-[#7B7894]">
              Authorized Cafe Nirvana Management Access
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#4D4B63] block mb-1">
                Login ID
              </label>
              <input
                type="text"
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                placeholder="Enter Admin ID"
                className="w-full px-4 py-3 rounded-2xl bg-white border border-[#E9E8F8] text-sm font-mono-num focus:outline-none focus:border-[#8DB9F0]"
                required
              />
            </div>

            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#4D4B63] block mb-1">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter Password"
                className="w-full px-4 py-3 rounded-2xl bg-white border border-[#E9E8F8] text-sm focus:outline-none focus:border-[#8DB9F0]"
                required
              />
            </div>
          </div>

          {loginError && (
            <p className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
              {loginError}
            </p>
          )}

          <button
            type="submit"
            className="w-full py-3.5 rounded-full bg-gradient-to-r from-[#1C1B29] to-[#34324A] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg hover:shadow-xl transition-all cursor-pointer"
          >
            <Lock className="h-4 w-4" />
            <span>Sign In to Admin Portal</span>
          </button>
        </form>
        <DeveloperFooter compact />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Bar: Left Official Logo + CAFE NIRVANA, Right Admin Active + Bridge Status */}
      <header className="sticky top-0 z-30 px-4 sm:px-6 pt-3 pb-2">
        <div className="glass-pill rounded-full px-5 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <NirvanaLogo size="sm" />
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setShowPrinterPanel(true)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition-colors ${
                bridgeOnline
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
              }`}
              title="Thermal Printer Status & Test Print"
            >
              <Printer className="h-3.5 w-3.5 shrink-0" />
              <span>{bridgeOnline ? 'THERMAL Bridge Ready' : 'Start Print Bridge'}</span>
            </button>

            <span
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold ${
                state.license.status === 'warning'
                  ? 'bg-amber-100 text-amber-900'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full animate-pulse ${
                  state.license.status === 'warning' ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
              />
              <span>
                {state.license.status === 'warning' ? 'License Warning' : 'Admin Active'}
              </span>
            </span>

            <button
              type="button"
              onClick={handleManualRefreshSync}
              disabled={syncingNow}
              className="p-2 rounded-full bg-[#E9E8F8] hover:bg-[#8DB9F0]/35 text-[#1C1B29] cursor-pointer transition-colors disabled:opacity-60"
              title="Refresh & Sync Orders"
            >
              <RefreshCw className={`h-4 w-4 ${syncingNow ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="p-2 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer transition-colors"
              title="Logout"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Developer License Warning Banner (when status === 'warning') */}
      {state.license.status === 'warning' && (
        <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 pt-2">
          <div className="rounded-2xl bg-gradient-to-r from-amber-50 via-orange-50 to-amber-100 border border-amber-300 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-2.5 text-amber-950">
              <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
              <div className="text-xs">
                <p className="font-extrabold uppercase tracking-wider text-amber-800">
                  License Warning Notice
                </p>
                <p className="font-semibold">
                  {state.license.message ||
                    state.license.warningMessage ||
                    'Please contact developer Pratik Solanke regarding your license.'}
                </p>
              </div>
            </div>
            <a
              href={CAFE_CONFIG.developer.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#1FA952] text-white text-xs font-bold shadow-xs hover:opacity-95"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>Contact Developer</span>
            </a>
          </div>
        </div>
      )}

      {/* Main Workspace: Fixed-Width Left Sidebar (260px) + Fluid Content */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-4 flex flex-col lg:flex-row gap-5">
        {/* Left Navigation Menu */}
        <aside className="lg:w-64 shrink-0">
          <nav className="glass-panel rounded-[28px] p-2.5 flex lg:flex-col gap-1.5 overflow-x-auto no-scrollbar lg:sticky lg:top-20">
            {MENU_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`shrink-0 lg:w-full px-3 py-2.5 rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-3 transition-all cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-[#4A78D0] to-[#6596EB] text-white shadow-[0_10px_24px_-8px_rgba(74,120,208,0.55)]'
                      : 'text-[#3D4260] hover:bg-white/90 hover:text-[#1C1B29]'
                  }`}
                >
                  <span
                    className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-[#E9E8F8] text-[#4E7FD9]'
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Right Active Section */}
        <main className="flex-1 min-w-0 space-y-6">
          {activeTab === 'dashboard' && (
            <AdminDashboardTab state={state} onRefreshState={onRefreshState} />
          )}
          {activeTab === 'billing' && (
            <BillingTab
              state={state}
              onRefreshState={onRefreshState}
              onFallbackPrint={handleFallbackPrint}
            />
          )}
          {activeTab === 'customer-order' && (
            <CustomerOrderPosTab
              state={state}
              onRefreshState={onRefreshState}
              onFallbackPrint={handleFallbackPrint}
            />
          )}
          {activeTab === 'expenses' && (
            <ExpensesTab state={state} onRefreshState={onRefreshState} />
          )}
          {activeTab === 'products' && (
            <ProductsTab state={state} onRefreshState={onRefreshState} />
          )}
          {activeTab === 'tables-qr' && (
            <TablesQrTab state={state} onRefreshState={onRefreshState} />
          )}
          {activeTab === 'reports' && <ReportsTab state={state} />}

          <DeveloperFooter compact />
        </main>
      </div>

      {/* Safe Read-Only Thermal Printer Status & Test Modal (No Backend/License URLs Exposed) */}
      {showPrinterPanel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1B29]/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-[30px] bg-[#F6F5FC] border border-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-extrabold text-lg text-[#1C1B29]">
                Thermal Printer Diagnostics
              </h3>
              <button
                type="button"
                onClick={() => setShowPrinterPanel(false)}
                className="p-1.5 rounded-full bg-[#E9E8F8] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="rounded-2xl bg-white border border-[#E9E8F8] p-3.5 flex items-center justify-between">
                <div>
                  <p className="font-bold text-[#1C1B29]">Counter Receipt Printer (USB)</p>
                  <p className="text-[#7B7894]">Share: {CAFE_CONFIG.printers.billingPrinterShareName}</p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full font-bold ${
                    bridgeOnline
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {bridgeOnline ? 'Bridge Online' : 'Bridge Offline'}
                </span>
              </div>

              <div className="rounded-2xl bg-white border border-[#E9E8F8] p-3.5 flex items-center justify-between">
                <div>
                  <p className="font-bold text-[#1C1B29]">Kitchen Printer (LAN)</p>
                  <p className="text-[#7B7894]">
                    {CAFE_CONFIG.printers.kitchenPrinterModel} • {CAFE_CONFIG.printers.kitchenPrinterIp}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#E9E8F8] text-[#313B66] font-bold">
                  Auto KOT
                </span>
              </div>
            </div>

            {!bridgeOnline && (
              <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-2xl p-3">
                Double-click <strong>print-bridge/start-print-bridge.bat</strong> on the cafe billing laptop to enable silent thermal printing.
              </p>
            )}

            {testPrintStatus && (
              <p className="text-xs font-semibold text-[#4D4B63] bg-white rounded-xl px-3.5 py-2 border border-[#E9E8F8]">
                {testPrintStatus}
              </p>
            )}

            <button
              type="button"
              onClick={handleTestUsbPrinter}
              className="w-full py-3 rounded-full bg-gradient-to-r from-[#4A78D0] to-[#6596EB] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-md cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>Test USB THERMAL Print</span>
            </button>
          </div>
        </div>
      )}

      {/* Hidden 80mm Receipt Print Area */}
      <ThermalReceiptPreview receipt={fallbackReceipt} />
    </div>
  );
};
