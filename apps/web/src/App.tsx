import { Route, Routes } from 'react-router-dom';
import { ToastProvider } from '@estore/ui';
import { AuthProvider } from './store/AuthProvider';
import { CartProvider } from './store/CartProvider';
import { ThemeProvider } from './store/ThemeProvider';
import { UIProvider } from './store/UIProvider';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { RequireAuth } from './components/common/RequireAuth';
import { RootLayout } from './layouts/RootLayout';
import { LandingPage } from './pages/LandingPage';
import { ExplorePage } from './pages/ExplorePage';
import { ProductPage } from './pages/ProductPage';
import { SearchPage } from './pages/SearchPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { PaymentPage } from './pages/PaymentPage';
import { PaymentResultPage } from './pages/PaymentResultPage';
import { OrdersPage } from './pages/OrdersPage';
import { OrderPage } from './pages/OrderPage';
import { AccountPage } from './pages/AccountPage';
import { SettingsPage } from './pages/SettingsPage';
import { FaqPage } from './pages/FaqPage';
import { ContactPage } from './pages/ContactPage';
import { AuthPage } from './pages/AuthPage';
import { NotFoundPage } from './pages/NotFoundPage';

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <ThemeProvider>
            <CartProvider>
              <UIProvider>
                <Routes>
                  {/* The auth screen is intentionally outside the store shell. */}
                  <Route path="/auth" element={<AuthPage />} />

                  <Route element={<RootLayout />}>
                    <Route index element={<LandingPage />} />
                    <Route path="explore" element={<ExplorePage />} />
                    <Route path="product/:slug" element={<ProductPage />} />
                    <Route path="search" element={<SearchPage />} />
                    <Route path="faq" element={<FaqPage />} />
                    <Route path="contact" element={<ContactPage />} />
                    <Route path="settings" element={<SettingsPage />} />
                    <Route path="cart" element={<CartPage />} />

                    <Route
                      path="checkout"
                      element={
                        <RequireAuth>
                          <CheckoutPage />
                        </RequireAuth>
                      }
                    />
                    <Route
                      path="checkout/pay/:orderId"
                      element={
                        <RequireAuth>
                          <PaymentPage />
                        </RequireAuth>
                      }
                    />
                    <Route
                      path="payment/result"
                      element={
                        <RequireAuth>
                          <PaymentResultPage />
                        </RequireAuth>
                      }
                    />
                    <Route
                      path="orders"
                      element={
                        <RequireAuth>
                          <OrdersPage />
                        </RequireAuth>
                      }
                    />
                    <Route
                      path="orders/:orderId"
                      element={
                        <RequireAuth>
                          <OrderPage />
                        </RequireAuth>
                      }
                    />
                    <Route
                      path="account"
                      element={
                        <RequireAuth>
                          <AccountPage />
                        </RequireAuth>
                      }
                    />

                    <Route path="*" element={<NotFoundPage />} />
                  </Route>
                </Routes>
              </UIProvider>
            </CartProvider>
          </ThemeProvider>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
