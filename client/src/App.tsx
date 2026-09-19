import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { useSocketToasts } from '@/services/useSocketToasts';
import ToastContainer from '@/components/ui/ToastContainer';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import Login from '@/components/auth/Login';
import MesasPage from '@/pages/MesasPage';
import ComanderoPage from '@/pages/ComanderoPage';
import KdsPage from '@/pages/KdsPage';
import CajaPage from '@/pages/CajaPage';

function AppContent() {
  const { initAuth } = useAuthStore();
  useSocketToasts(); // Escuchar eventos y desplegar toasts en vivo

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  return (
    <>
      <ToastContainer />
      <Routes>
        {/* Ruta pública */}
        <Route path="/login" element={<Login />} />

        {/* Rutas protegidas por rol */}
        <Route
          path="/mesas"
          element={
            <ProtectedRoute allowedRoles={['mesero', 'administrador', 'cajero']}>
              <MesasPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/comanda/:mesaId"
          element={
            <ProtectedRoute allowedRoles={['mesero', 'administrador']}>
              <ComanderoPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/cocina"
          element={
            <ProtectedRoute allowedRoles={['cocinero', 'administrador']}>
              <KdsPage areaOverride="cocina" />
            </ProtectedRoute>
          }
        />

        <Route
          path="/bar"
          element={
            <ProtectedRoute allowedRoles={['barman', 'administrador']}>
              <KdsPage areaOverride="bar" />
            </ProtectedRoute>
          }
        />

        <Route
          path="/caja"
          element={
            <ProtectedRoute allowedRoles={['cajero', 'administrador']}>
              <CajaPage />
            </ProtectedRoute>
          }
        />

        {/* Redirección por defecto */}
        <Route path="/" element={<Navigate to="/mesas" replace />} />
        <Route path="*" element={<Navigate to="/mesas" replace />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
