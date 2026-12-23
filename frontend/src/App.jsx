import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Home from './pages/Home.jsx';
import Vehicles from './pages/Vehicles.jsx';
import VehicleDetail from './pages/VehicleDetail.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import MyBids from './pages/MyBids.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import PostVehiclePage from './pages/PostVehiclePage.jsx';
import PageLoader from './components/PageLoader.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

export default function App() {
  return (
    <div className="ps-app-shell">
      <PageLoader />
      <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/vehicles" element={<Vehicles />} />
        <Route path="/vehicles/:id" element={<VehicleDetail />} />
        <Route path="*" element={<NotFoundPage />} />
        <Route
          path="/my-bids"
          element={
            <ProtectedRoute roles={['user']} redirectTo="/login">
              <MyBids />
            </ProtectedRoute>
          }
        />
      </Route>

      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route path="/admin-1/login" element={<Navigate to="/login" replace />} />
      <Route path="/admin-2/login" element={<Navigate to="/login" replace />} />
      <Route path="/admin/login" element={<Navigate to="/login" replace />} />
      <Route
        path="/admin-1/dashboard"
        element={
          <ProtectedRoute roles={['admin1']}>
            <AdminDashboard slot={1} />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin-2/dashboard"
        element={
          <ProtectedRoute roles={['admin2']}>
            <AdminDashboard slot={2} />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin-1/banners"
        element={
          <ProtectedRoute roles={['admin1']}>
            <AdminDashboard slot={1} initialTab="banners" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin-2/banners"
        element={
          <ProtectedRoute roles={['admin2']}>
            <AdminDashboard slot={2} initialTab="banners" />
          </ProtectedRoute>
        }
      />
      <Route path="/admin-1/vehicles/new" element={<ProtectedRoute roles={['admin1']}><PostVehiclePage /></ProtectedRoute>} />
      <Route path="/admin-1/vehicles/:id/edit" element={<ProtectedRoute roles={['admin1']}><PostVehiclePage /></ProtectedRoute>} />
      <Route path="/admin-2/vehicles/new" element={<ProtectedRoute roles={['admin2']}><PostVehiclePage /></ProtectedRoute>} />
      <Route path="/admin-2/vehicles/:id/edit" element={<ProtectedRoute roles={['admin2']}><PostVehiclePage /></ProtectedRoute>} />
      <Route path="/admin-1" element={<Navigate to="/admin-1/dashboard" replace />} />
      <Route path="/admin-2" element={<Navigate to="/admin-2/dashboard" replace />} />
      </Routes>
    </div>
  );
}
