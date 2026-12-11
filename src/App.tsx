import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ROLE_HOME_PATH } from './demo/demoUsers';
import MainLayout from './components/MainLayout';
import UsersPage from './pages/UsersPage';
import AddUser from './pages/AddUser';
import InventoryPage from './pages/InventoryPage';
import AddProduct from './pages/AddProduct';
import ProductsPage from './pages/ProductsPage';
import MovementsPage from './pages/MovementsPage';
import TransferPage from './pages/TransferPage';
import SalesPage from './pages/SalePage';
import AddWarehouse from './pages/AddWarehouse';
import WarehousesPage from './pages/WarehousesPage';
import CriticalStockPage from './pages/CriticalStockPage';

// Chart.js solo se descarga al entrar al Dashboard (carga inicial más liviana en móvil)
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));

function RouteFallback() {
  return (
    <div className="flex items-center justify-center py-24">
      <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

/** Entrada directa al sistema: cada rol aterriza en su pantalla principal. */
function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={ROLE_HOME_PATH[user?.role ?? 'ADMIN']} replace />;
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Demo sin login: la raíz entra directo al sistema */}
          <Route path="/" element={<HomeRedirect />} />

          {/* RUTAS PROTEGIDAS ENVUELTAS EN MAINLAYOUT */}
          <Route element={<MainLayout />}>
            
            {/* --- ADMIN --- */}
            <Route path="/users" element={
                <UsersPage />
            } />
            <Route path="/users/add" element={
                <AddUser />
            } />
            <Route path="/users/edit" element={
                <AddUser />
            } />

            <Route path="/inventory" element={
                <InventoryPage />
            } />

            <Route path="/products/add" element={
                <AddProduct />
            } />

            <Route path="/products" element={
                <ProductsPage />
            } />

            <Route path="/products/view/:id" element={
                <AddProduct />
            } />

            <Route path="/products/edit/:id" element={
                <AddProduct />
            } />

            <Route path="/movements" element={
                <MovementsPage />
            } />

            <Route path="/transfers" element={
                <TransferPage />
            } />

            <Route path="/sales" element={
                <SalesPage />
            } />

            <Route path="/warehouses" element={
                <WarehousesPage />
            } />

            <Route path="/warehouses/add" element={
                <AddWarehouse />
            } />

            <Route
              path="/critical-stock"
              element={
                  <CriticalStockPage />

              }
            />

            <Route
              path="/dashboard"
              element={
                  <Suspense fallback={<RouteFallback />}>
                    <DashboardPage />
                  </Suspense>

              }
            />

            <Route
              path="/reports"
              element={
                  <Suspense fallback={<RouteFallback />}>
                    <ReportsPage />
                  </Suspense>

              }
            />

          </Route>

          {/* Cualquier ruta desconocida vuelve al inicio del rol activo */}
          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;