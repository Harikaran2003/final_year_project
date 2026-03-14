import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { Eye, EyeOff, Mail, Lock } from 'lucide-react'
import toast from 'react-hot-toast'
import AuthIllustration from '../components/AuthIllustration'

const Login = () => {
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  })
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  
  const { signIn, user } = useAuth()
  const navigate = useNavigate()

  // Handle case where user is already logged in but unapproved
  useEffect(() => {
    if (user && user.role === 'doctor' && !user.is_approved) {
      toast.error('Your account is pending admin approval. Please wait for approval.', {
        id: 'pending-approval-toast' // Prevent duplicate toasts
      })
    }
  }, [user])

  

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      const { data, error } = await signIn(formData.email, formData.password)
      
      if (error) {
        // Handle different types of errors from Django backend
        if (error.error) {
          toast.error(error.error)
        } else if (error.message) {
          toast.error(error.message)
        } else if (typeof error === 'string') {
          toast.error(error)
        } else {
          toast.error('Login failed. Please check your credentials.')
        }
        return
      }

      // Get user data from localStorage (updated by authService)
      const userDataRaw = localStorage.getItem('userData')
      const userData = userDataRaw ? JSON.parse(userDataRaw) : null
      const role = userData?.role || 'doctor'
      let is_approved = userData?.is_approved !== undefined ? userData.is_approved : false
      
      // Admins are always approved - bypass approval check
      if (role === 'admin' || role === 'management') {
        is_approved = true
      }

      // Routing logic based on role and approval status
      if (userData?.email === 'admin2026@gmail.com') {
        toast.success('Login successful!')
        navigate('/admin')
        return
      }

      if (role === 'admin' || role === 'management') {
        // Admin or management routes to admin dashboard (always approved)
        toast.success('Login successful!')
        navigate('/admin')
      } else if (role === 'doctor' && is_approved) {
        // Approved doctor routes to doctor dashboard
        toast.success('Login successful!')
        navigate('/dashboard')
      } else if (role === 'doctor' && !is_approved) {
        // Unapproved doctor sees pending approval message
        toast.error('Your account is pending admin approval. Please wait for approval.')
        // Don't navigate, stay on login page to show the error
      } else {
        // Default fallback
        toast.success('Login successful!')
        navigate('/dashboard')
      }
    } catch (error) {
      console.error('Login error:', error)
      toast.error('An unexpected error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex bg-secondary-50">
      {/* Left side - Illustration */}
      <div className="hidden lg:flex lg:w-1/2 lg:items-center lg:justify-center p-8">
        <div className="w-full max-w-md h-96">
          <AuthIllustration type="login" />
        </div>
      </div>
      
      {/* Right side - Login Form */}
      <div className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full space-y-8">
        <div>
          <div className="mx-auto h-12 w-12 bg-primary-600 rounded-full flex items-center justify-center">
            <svg className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          </div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-secondary-900">
            Sign in to your account
          </h2>
          <p className="mt-2 text-center text-sm text-secondary-600">
            Or{' '}
            <Link to="/signup" className="font-medium text-primary-600 hover:text-primary-500">
              create a new account
            </Link>
          </p>
        </div>
        
        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-secondary-700">
                Email address
              </label>
              <div className="mt-1 relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-secondary-400" />
                </div>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={formData.email}
                  onChange={handleChange}
                  className="input-field pl-10"
                  placeholder="Enter your email"
                />
              </div>
            </div>
            
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-secondary-700">
                Password
              </label>
              <div className="mt-1 relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-secondary-400" />
                </div>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={formData.password}
                  onChange={handleChange}
                  className="input-field pl-10 pr-10"
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  className="absolute inset-y-0 right-0 pr-3 flex items-center"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5 text-secondary-400" />
                  ) : (
                    <Eye className="h-5 w-5 text-secondary-400" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div className="text-sm">
              <Link to="/forgot-password" className="font-medium text-primary-600 hover:text-primary-500">
                Forgot your password?
              </Link>
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full flex justify-center py-3"
            >
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </div>
        </form>
        </div>
      </div>
    </div>
  )
}

export default Login