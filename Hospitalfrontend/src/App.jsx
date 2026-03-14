import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './contexts/AuthContext'
import Layout from './components/Layout'
import Login from './pages/Login'
import Signup from './pages/Signup'
import Dashboard from './pages/Dashboard'
import Patients from './pages/Patients'
import AddPatient from './pages/AddPatient'
import PatientDetails from './pages/PatientDetails'
import EditPatient from './pages/EditPatient'
import ManagementDashboard from './pages/ManagementDashboard'
import ManagementDoctors from './pages/ManagementDoctors'
import Analytics from './pages/Analytics'
import Admin from './pages/Admin'
import DoctorProfile from './pages/DoctorProfile'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import TestConnection from './components/TestConnection'
import SessionTest from './components/SessionTest'
import TokenVerification from './components/TokenVerification'
import LoginResponseTest from './components/LoginResponseTest'
import TokenFlowTest from './components/TokenFlowTest'
import RoleRoute from './components/RoleRoute'

function App() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  const loginRedirect = () => {
    const role = user?.role
    const email = user?.email
    const is_approved = user?.is_approved !== undefined ? user.is_approved : false
    
    // admin2026@gmail.com bypasses approval check
    if (email === 'admin2026@gmail.com') return '/admin'
    
    if (role === 'admin' || role === 'management') return '/admin'
    if (role === 'doctor' && is_approved) return '/dashboard'
    return '/dashboard' // Fallback to dashboard, RoleRoute will handle redirect if needed
  }

  const isUnapprovedDoctor = user?.role === 'doctor' && !user?.is_approved && user?.email !== 'admin2026@gmail.com'

  return (
    <Routes>
      {/* Default root: show login when not authenticated or unapproved; otherwise redirect to dashboard */}
      <Route path="/" element={(!user || isUnapprovedDoctor) ? <Login /> : <Navigate to={loginRedirect()} />} />

      {/* Public routes */}
      <Route path="/login" element={(!user || isUnapprovedDoctor) ? <Login /> : <Navigate to={loginRedirect()} />} />
      <Route path="/signup" element={!user ? <Signup /> : <Navigate to={loginRedirect()} />} />
      <Route path="/forgot-password" element={!user ? <ForgotPassword /> : <Navigate to="/login" />} />
      <Route path="/reset-password" element={!user ? <ResetPassword /> : <Navigate to={loginRedirect()} />} />
      <Route path="/test" element={<TestConnection />} />
      <Route path="/session-test" element={<SessionTest />} />
      <Route path="/token-verification" element={<TokenVerification />} />
      <Route path="/login-test" element={<LoginResponseTest />} />
      <Route path="/token-flow-test" element={<TokenFlowTest />} />

      {/* Authenticated routes under Layout */}
      <Route element={user ? <Layout /> : <Navigate to="/login" />}>
        {/* Doctor routes */}
        <Route path="/dashboard" element={
          <RoleRoute allowedRoles={["doctor", "patient"]}><Dashboard /></RoleRoute>
        } />
        <Route path="/profile" element={
          <RoleRoute allowedRoles={["doctor", "patient"]}><DoctorProfile /></RoleRoute>
        } />
        <Route path="/patients" element={
          <RoleRoute allowedRoles={["doctor"]}><Patients /></RoleRoute>
        } />
        <Route path="/patients/add" element={
          <RoleRoute allowedRoles={["doctor"]}><AddPatient /></RoleRoute>
        } />
        <Route path="/patients/:id" element={
          <RoleRoute allowedRoles={["doctor"]}><PatientDetails /></RoleRoute>
        } />
        <Route path="/patients/:id/edit" element={
          <RoleRoute allowedRoles={["doctor"]}><EditPatient /></RoleRoute>
        } />

        {/* Admin routes */}
        <Route path="/admin" element={
          <RoleRoute allowedRoles={["admin", "management"]}><Admin /></RoleRoute>
        } />

        {/* Management routes */}
        <Route path="/management/dashboard" element={
          <RoleRoute allowedRoles={["management"]}><ManagementDashboard /></RoleRoute>
        } />
        <Route path="/management/analytics" element={
          <RoleRoute allowedRoles={["management"]}><Analytics /></RoleRoute>
        } />
        <Route path="/management/doctors" element={
          <RoleRoute allowedRoles={["management"]}><ManagementDoctors /></RoleRoute>
        } />
      </Route>
    </Routes>
  )
}

export default App
