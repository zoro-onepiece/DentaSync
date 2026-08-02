import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import DashboardLayout from './layouts/DashboardLayout.jsx';
import { ROLES, homeFor } from './lib/roles.js';

// Public
import Landing from './pages/Landing.jsx';
import Login from './pages/auth/Login.jsx';
import Signup from './pages/auth/Signup.jsx';
import GuestBooking from './pages/GuestBooking.jsx';
import BranchLocator from './pages/BranchLocator.jsx';

// Admin
import AdminOverview from './pages/admin/AdminOverview.jsx';
import SuperAdminDashboard from './pages/admin/SuperAdminDashboard.jsx';
import AdminBranches from './pages/admin/AdminBranches.jsx';
import AdminStaff from './pages/admin/AdminStaff.jsx';
import AdminSettings from './pages/admin/AdminSettings.jsx';

// Doctor
import DoctorSchedule from './pages/doctor/DoctorSchedule.jsx';
import DoctorQueue from './pages/doctor/DoctorQueue.jsx';
import DoctorAvailability from './pages/doctor/DoctorAvailability.jsx';

// Reception
import ReceptionQueue from './pages/reception/ReceptionQueue.jsx';
import ReceptionRegister from './pages/reception/ReceptionRegister.jsx';
import ReceptionBilling from './pages/reception/ReceptionBilling.jsx';
import ReceptionRequests from './pages/reception/ReceptionRequests.jsx';

// Patient portal
import PortalHome from './pages/portal/PortalHome.jsx';
import PortalAppointments from './pages/portal/PortalAppointments.jsx';
import PortalInvoices from './pages/portal/PortalInvoices.jsx';

const STAFF = [ROLES.SUPER_ADMIN, ROLES.CLINIC_ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST];
const ADMIN = [ROLES.SUPER_ADMIN, ROLES.CLINIC_ADMIN];

/**
 * /dashboard is shared by all staff roles; which tool opens first depends on
 * the job. Patients never reach here (see PatientHome / ProtectedRoute).
 */
function DashboardHome() {
  const { user } = useAuth();
  switch (user?.role) {
    case ROLES.SUPER_ADMIN:
      return <Navigate to="/superadmin-dashboard" replace />;
    case ROLES.CLINIC_ADMIN:
      return <Navigate to="/dashboard/overview" replace />;
    case ROLES.DOCTOR:
      return <DoctorSchedule />;
    case ROLES.RECEPTIONIST:
      return <ReceptionQueue />;
    default:
      return <Navigate to={homeFor(user?.role)} replace />;
  }
}

/** Today's patient queue — the doctor's and the front desk's differ. */
function QueuePage() {
  const { user } = useAuth();
  return user?.role === ROLES.RECEPTIONIST ? <ReceptionQueue /> : <DoctorQueue />;
}

export default function App() {
  return (
    <Routes>
      {/* Public site */}
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/book" element={<GuestBooking />} />
      <Route path="/branches" element={<BranchLocator />} />

      {/* Authenticated app shell (pathless layout route) */}
      <Route
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        {/* Staff */}
        <Route path="/dashboard" element={<ProtectedRoute roles={STAFF}><DashboardHome /></ProtectedRoute>} />
        <Route path="/superadmin-dashboard" element={<ProtectedRoute roles={[ROLES.SUPER_ADMIN]}><SuperAdminDashboard /></ProtectedRoute>} />
        <Route path="/dashboard/overview" element={<ProtectedRoute roles={ADMIN}><AdminOverview /></ProtectedRoute>} />
        <Route path="/dashboard/queue" element={<ProtectedRoute roles={[ROLES.DOCTOR, ROLES.RECEPTIONIST]}><QueuePage /></ProtectedRoute>} />
        <Route path="/dashboard/schedule" element={<ProtectedRoute roles={[ROLES.DOCTOR]}><DoctorSchedule /></ProtectedRoute>} />
        <Route path="/dashboard/availability" element={<ProtectedRoute roles={[ROLES.DOCTOR]}><DoctorAvailability /></ProtectedRoute>} />
        <Route path="/dashboard/requests" element={<ProtectedRoute roles={[ROLES.CLINIC_ADMIN, ROLES.RECEPTIONIST]}><ReceptionRequests /></ProtectedRoute>} />
        <Route path="/dashboard/branches" element={<ProtectedRoute roles={ADMIN}><AdminBranches /></ProtectedRoute>} />
        <Route path="/dashboard/staff" element={<ProtectedRoute roles={ADMIN}><AdminStaff /></ProtectedRoute>} />
        <Route path="/dashboard/settings" element={<ProtectedRoute roles={ADMIN}><AdminSettings /></ProtectedRoute>} />
        <Route path="/dashboard/register" element={<ProtectedRoute roles={[ROLES.RECEPTIONIST]}><ReceptionRegister /></ProtectedRoute>} />
        <Route path="/dashboard/billing" element={<ProtectedRoute roles={[ROLES.CLINIC_ADMIN, ROLES.RECEPTIONIST]}><ReceptionBilling /></ProtectedRoute>} />

        {/* Patient portal */}
        <Route path="/my-care" element={<ProtectedRoute roles={[ROLES.PATIENT]}><PortalHome /></ProtectedRoute>} />
        <Route path="/my-appointments" element={<ProtectedRoute roles={[ROLES.PATIENT]}><PortalAppointments /></ProtectedRoute>} />
        <Route path="/my-invoices" element={<ProtectedRoute roles={[ROLES.PATIENT]}><PortalInvoices /></ProtectedRoute>} />
      </Route>

      {/* Legacy /app/* links → the role's new home */}
      <Route path="/app/*" element={<RoleHomeRedirect />} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function RoleHomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={homeFor(user?.role)} replace />;
}
