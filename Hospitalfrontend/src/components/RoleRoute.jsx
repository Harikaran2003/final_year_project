import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

const RoleRoute = ({ allowedRoles, children, redirectTo = '/login' }) => {
  const { user, isAuthenticated } = useAuth()
  const location = useLocation()

  if (!isAuthenticated()) {
    return <Navigate to={redirectTo} state={{ from: location }} replace />
  }

  const role = user?.role
  const email = user?.email
  const is_approved = user?.is_approved !== undefined ? user.is_approved : false
  
  // admin2026@gmail.com bypasses approval check
  if (email === 'admin2026@gmail.com') {
    return children
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    // Redirect to appropriate dashboard based on role
    if (role === 'admin' || role === 'management') {
      return <Navigate to="/admin" replace />
    } else if (role === 'doctor' && is_approved) {
      return <Navigate to="/dashboard" replace />
    }
    return <Navigate to="/login" replace />
  }
  
  // For doctor routes, also check approval status
  if (role === 'doctor' && allowedRoles.includes('doctor') && !is_approved) {
    return <Navigate to="/login" replace />
  }

  return children
}

export default RoleRoute
