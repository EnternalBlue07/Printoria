import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { CatalogSection } from './components/CatalogSection';
import { HowItWorksSection } from './components/HowItWorksSection';
import { AboutSection } from './components/AboutSection';
import { ContactSection } from './components/ContactSection';
import { CustomPrintingStudio } from './components/CustomPrintingStudio';
import { OrderTrackingPage } from './components/OrderTrackingPage';
import { AccountPage } from './components/AccountPage';
import { AdminDashboard } from './components/AdminDashboard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { AuthModal } from './components/AuthModal';
import { SearchOverlay } from './components/SearchOverlay';
import { WhatsAppFloatingButton } from './components/WhatsAppFloatingButton';
import { Footer } from './components/Footer';

const ToastRack: React.FC = () => {
  const { toasts } = useApp();
  return (
    <div className="pointer-events-none fixed bottom-6 left-6 z-50 flex flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto rounded-2xl border px-4 py-3 text-xs font-semibold shadow-2xl backdrop-blur-xl ${
            t.tone === 'success'
              ? 'border-emerald-500/40 bg-[#191B20]/95 text-emerald-300'
              : t.tone === 'error'
              ? 'border-red-500/40 bg-[#191B20]/95 text-red-300'
              : 'border-white/15 bg-[#191B20]/95 text-[#F6F5F2]'
          }`}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
};

const MainRouter: React.FC = () => {
  const { page, selectedProduct, setSelectedProduct } = useApp();

  return (
    <div className="flex min-h-screen flex-col bg-[#101114] text-[#F6F5F2]">
      <Navbar />

      <main className="flex-1">
        {page === 'home' && (
          <>
            <HeroSection />
            <CatalogSection onOpenDetail={setSelectedProduct} />
            <HowItWorksSection />
            <AboutSection />
            <ContactSection />
          </>
        )}

        {page === 'explore' && (
          <CatalogSection
            title="Explore the Possibilities."
            subtitle="Discover our complete 3D printed collection across all 10 studio categories."
            onOpenDetail={setSelectedProduct}
          />
        )}

        {page === 'shop' && (
          <CatalogSection
            title="Ready to Buy."
            subtitle="Precision-crafted studio editions in stock and ready for immediate dispatch."
            onlyReadyToBuy
            onOpenDetail={setSelectedProduct}
          />
        )}

        {page === 'custom-printing' && <CustomPrintingStudio />}
        {page === 'track' && <OrderTrackingPage />}
        {page === 'account' && <AccountPage />}
        {page === 'admin' && <AdminDashboard />}
        {page === 'about' && (
          <>
            <AboutSection />
            <HowItWorksSection />
          </>
        )}
        {page === 'contact' && <ContactSection />}
      </main>

      <Footer />
      <WhatsAppFloatingButton />
      <ProductDetailModal product={selectedProduct} onClose={() => setSelectedProduct(null)} />
      <CartDrawer />
      <CheckoutModal />
      <AuthModal />
      <SearchOverlay />
      <ToastRack />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainRouter />
    </AppProvider>
  );
}
