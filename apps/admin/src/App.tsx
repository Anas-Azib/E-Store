import { Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '@estore/ui';
import { AdminAuthProvider } from './store/AdminAuthProvider';
import { AdminThemeProvider } from './store/AdminThemeProvider';
import { ErrorBoundary } from './components/ErrorBoundary';
import { RequireAdmin } from './components/RequireAdmin';
import { AdminLayout } from './layouts/AdminLayout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { ProductsPage } from './pages/ProductsPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { DigitalProductsPage } from './pages/DigitalProductsPage';
import { DigitalKeysPage } from './pages/DigitalKeysPage';
import { OrdersPage } from './pages/OrdersPage';
import { OrderDetailPage } from './pages/OrderDetailPage';
import { CustomersPage } from './pages/CustomersPage';
import { ActivityPage } from './pages/ActivityPage';
import { SettingsPage } from './pages/SettingsPage';

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AdminThemeProvider>
          <AdminAuthProvider>
            <Routes>
              <Route path="/login" element={<LoginPage />} />

              <Route
                element={
                  <RequireAdmin>
                    <AdminLayout />
                  </RequireAdmin>
                }
              >
                <Route index element={<DashboardPage />} />
                <Route path="products" element={<ProductsPage />} />
                <Route path="categories" element={<CategoriesPage />} />
                <Route path="digital" element={<DigitalProductsPage />} />
                <Route path="keys" element={<DigitalKeysPage />} />
                <Route path="orders" element={<OrdersPage />} />
                <Route path="orders/:orderId" element={<OrderDetailPage />} />
                <Route path="customers" element={<CustomersPage />} />
                <Route path="activity" element={<ActivityPage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </AdminAuthProvider>
        </AdminThemeProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
