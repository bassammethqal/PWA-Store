import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { useLocale } from '../contexts/LocaleContext';
import { BottomNav } from '../components/BottomNav';
import { Footer } from '../components/Footer';
import { StoreHeader } from '../components/StoreHeader';
import { StoreSidebar } from '../components/StoreSidebar';

export const StoreLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useLocale();
  const [offline, setOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const onOffline = () => setOffline(true);
    const onOnline = () => setOffline(false);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  return (
    <div className="relative min-h-dvh overflow-x-clip bg-[#F5F7FB] text-slate-900 dark:bg-[#090E1C] dark:text-slate-50">
      {/* Subtle architectural drafting grid & soft ambient radiance behind glass surfaces */}
      <div className="bg-store-grid pointer-events-none fixed inset-0 opacity-75" />
      <div className="pointer-events-none fixed top-16 start-4 h-80 w-80 rounded-full bg-[#38BDF8]/25 blur-[100px] dark:bg-[#2563EB]/25" />
      <div className="pointer-events-none fixed bottom-20 start-10 h-64 w-64 rounded-full bg-[#2563EB]/18 blur-[110px] dark:bg-[#38BDF8]/18" />
      <div className="pointer-events-none fixed top-1/3 end-1/6 h-80 w-80 rounded-full bg-[#FACC15]/12 blur-[120px] dark:bg-[#38BDF8]/10" />

      <div className="relative z-10">
        <StoreHeader />

        {offline && (
          <div className="bg-amber-500/15 px-4 py-2 text-center text-xs font-bold text-amber-800 backdrop-blur-xs dark:text-amber-300">
            <WifiOff className="me-1.5 inline h-3.5 w-3.5" />
            <span>{t.status.offlineBanner}</span>
          </div>
        )}

        <div className="mx-auto flex w-full max-w-7xl">
          <StoreSidebar />
          <main className="min-w-0 flex-1 overflow-x-hidden px-3.5 pt-4 pb-24 sm:px-6 sm:pt-6 lg:pb-12">
            {children}
            <Footer />
          </main>
        </div>

        <BottomNav />
      </div>
    </div>
  );
};
