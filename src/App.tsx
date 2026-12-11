import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout, RequireAuth, RequireRole } from './components/Layout';
import { ToastProvider } from './components/Toast';
import { currentUser } from './db/queries';
import { useDb } from './db/store';
import { AccountPage, ProfilePage } from './pages/Account';
import { LoginPage, RegisterPage } from './pages/Auth';
import { BookPage, CartPage, DoctorListPage, HomePage } from './pages/Booking';
import { DoctorHome } from './pages/DoctorHome';
import { MedicalFilePage } from './pages/MedicalFile';
import { NotifyPage, OrdersPage } from './pages/Orders';
import { AdminDashboard } from './pages/admin/Dashboard';
import { DoctorsPage } from './pages/admin/Doctors';
import { SchedulePage } from './pages/admin/Schedule';
import { ServicesPage } from './pages/admin/Services';
import { CategoriesPage, RoomsPage, TimeWorkDetailsPage, TimeWorksPage } from './pages/admin/SimpleCrud';

/** Each role lands on its own home: booking for patients, today's schedule for doctors, dashboard for admins. */
function RoleHome() {
  const role = currentUser(useDb())!.role;
  if (role === 'Admin') return <AdminDashboard />;
  if (role === 'Doctor') return <DoctorHome />;
  return <HomePage />;
}

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route element={<RequireAuth />}>
            <Route element={<Layout />}>
              <Route index element={<RoleHome />} />
              <Route path="orders" element={<OrdersPage />} />
              <Route path="notify" element={<NotifyPage />} />
              <Route path="account" element={<AccountPage />} />
              <Route path="account/profile" element={<ProfilePage />} />
              <Route element={<RequireRole roles={['User', 'Doctor']} />}>
                <Route path="doctors" element={<DoctorListPage />} />
              </Route>
              <Route element={<RequireRole roles={['User']} />}>
                <Route path="account/file" element={<MedicalFilePage />} />
                <Route path="book/:doctorId" element={<BookPage />} />
                <Route path="cart" element={<CartPage />} />
              </Route>
              <Route path="admin" element={<RequireRole roles={['Admin']} />}>
                <Route path="schedule" element={<SchedulePage />} />
                <Route path="doctors" element={<DoctorsPage />} />
                <Route path="services" element={<ServicesPage />} />
                <Route path="categories" element={<CategoriesPage />} />
                <Route path="rooms" element={<RoomsPage />} />
                <Route path="time-works" element={<TimeWorksPage />} />
                <Route path="time-work-details" element={<TimeWorkDetailsPage />} />
              </Route>
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}
