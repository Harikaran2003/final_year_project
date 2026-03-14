import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { 
  Users, 
  Plus, 
  AlertTriangle, 
  TrendingUp, 
  Activity,
  Calendar,
  Phone,
  User,
  Mail,
  Stethoscope,
  Shield
} from 'lucide-react'
import { analyticsAPI, doctorAPI } from '../lib/api'
import toast from 'react-hot-toast'

const Dashboard = () => {
  const [stats, setStats] = useState({
    totalPatients: 0,
    highRiskPatients: 0,
    readmissionRate: 0,
    avgReadmissionRisk: 0,
    recentPatients: []
  })
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [recent, setRecent] = useState([])
  const [retryCount, setRetryCount] = useState(0)
  const [hasError, setHasError] = useState(false)
  const hasFetched = useRef(false)

  useEffect(() => {
    const token = localStorage.getItem('access_token')
    if (!token || hasFetched.current) return
    hasFetched.current = true
    fetchDashboardData()
    // load recent activity from sessionStorage once
    try {
      const raw = sessionStorage.getItem('navHistory')
      const arr = raw ? JSON.parse(raw) : []
      setRecent(arr.reverse().slice(0, 6))
    } catch (e) {}
  }, [])

  // Retry mechanism for failed loads
  useEffect(() => {
    if (retryCount > 0 && retryCount <= 3 && !hasFetched.current) {
      const timer = setTimeout(() => {
        fetchDashboardData()
      }, 2000 * retryCount) // Exponential backoff
      return () => clearTimeout(timer)
    }
  }, [retryCount])

  // Optional: If you want to refetch after login in another tab, you can re-enable storage listener

  const fetchDashboardData = async () => {
    try {
      setLoading(true)
      
      // Load all data in parallel with proper error handling
      const promises = [
        // Total patients
        analyticsAPI.getTotalPatients().then(r => r.data).catch(err => {
          console.warn('Failed to fetch total patients:', err)
          return { total_patients: 0 }
        }),
        
        // High risk stats
        analyticsAPI.getHighRisk().then(r => r.data).catch(err => {
          console.warn('Failed to fetch high risk stats:', err)
          return { high_risk_count: 0, patients: [] }
        }),
        
        // Readmission rate
        analyticsAPI.getReadmissionRate().then(r => r.data).catch(err => {
          console.warn('Failed to fetch readmission rate:', err)
          return { readmission_rate_percent: 0, total_patients: 0, readmitted_count: 0 }
        }),
        
        // Doctor stats
        analyticsAPI.getStats().then(r => r.data).catch(err => {
          console.warn('Failed to fetch doctor stats:', err)
          return { avg_readmission_probability: 0, total_patients: 0, high_risk_count: 0 }
        }),
        
        // Doctor profile
        doctorAPI.getProfile().then(r => r.data).catch(err => {
          console.warn('Failed to fetch doctor profile:', err)
          return null
        })
      ]

      const [totalRes, highRiskRes, readmissionRes, doctorStatsRes, profileData] = await Promise.all(promises)

      // Validate and sanitize data
      const totalPatients = parseInt(totalRes?.total_patients) || 0
      const highRiskPatients = parseInt(highRiskRes?.high_risk_count) || parseInt(doctorStatsRes?.high_risk_count) || 0
      const readmissionRate = parseFloat(readmissionRes?.readmission_rate_percent) || 0
      const avgReadmissionRisk = parseFloat(doctorStatsRes?.avg_readmission_probability) || 0

      setStats({
        totalPatients,
        highRiskPatients,
        readmissionRate,
        avgReadmissionRisk,
        recentPatients: []
      })

      if (profileData) {
        setProfile(profileData)
      }
      
      // Reset retry count on success
      setRetryCount(0)
      hasFetched.current = true
      setHasError(false)
    } catch (error) {
      console.error('Dashboard data fetch error:', error)
      setHasError(true)
      
      // Increment retry count for automatic retry
      setRetryCount(prev => prev + 1)
      
      // Don't show toast for every error - some endpoints might fail gracefully
      if (error?.response?.status === 401) {
        toast.error('Session expired. Please login again.')
      } else if (error?.message && !error.message.includes('Network')) {
        toast.error('Failed to load some dashboard data')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleRetry = () => {
    setRetryCount(1)
    hasFetched.current = false
    fetchDashboardData()
  }

  const StatCard = ({ title, value, icon: Icon, color, description }) => (
    <div className="card">
      <div className="flex items-center">
        <div className={`p-3 rounded-lg ${color}`}>
          <Icon className="w-6 h-6 text-white" />
        </div>
        <div className="ml-4">
          <p className="text-sm font-medium text-secondary-600">{title}</p>
          <p className="text-2xl font-semibold text-secondary-900">{value}</p>
          {description && (
            <p className="text-sm text-secondary-500">{description}</p>
          )}
        </div>
      </div>
    </div>
  )

  const QuickActionCard = ({ title, description, icon: Icon, href, color }) => (
    <Link to={href} className="card hover:shadow-lg transition-shadow duration-200">
      <div className="flex items-center">
        <div className={`p-3 rounded-lg ${color}`}>
          <Icon className="w-6 h-6 text-white" />
        </div>
        <div className="ml-4">
          <h3 className="text-lg font-medium text-secondary-900">{title}</h3>
          <p className="text-sm text-secondary-600">{description}</p>
        </div>
      </div>
    </Link>
  )

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-secondary-200 rounded w-1/4 mb-4"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-24 bg-secondary-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (hasError && retryCount >= 3) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="max-w-md w-full p-6 bg-white rounded-lg shadow-md text-center">
          <AlertTriangle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-secondary-900 mb-2">Unable to Load Dashboard</h2>
          <p className="text-secondary-600 mb-6">
            We're having trouble loading your dashboard data. This could be due to network issues or server problems.
          </p>
          <button
            onClick={handleRetry}
            className="btn-primary inline-flex items-center"
          >
            <Activity className="w-4 h-4 mr-2" />
            Try Again
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Welcome Header with Doctor Profile */}
      <div className="card bg-gradient-to-r from-blue-500 to-blue-600 text-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="p-4 bg-white/20 rounded-full">
              <User className="w-12 h-12 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">Welcome back, {profile?.name || 'Doctor'}!</h1>
              <p className="text-blue-100 mt-1">
                {profile?.specialization ? `${profile.specialization} Specialist` : 'Medical Professional'}
              </p>
              {profile?.email && (
                <p className="text-sm text-blue-100 mt-1 flex items-center">
                  <Mail className="w-4 h-4 mr-1" />
                  {profile.email}
                </p>
              )}
            </div>
          </div>
          <div className="hidden md:block">
            <div className="text-right">
              <p className="text-sm text-blue-100 mb-1">Today's Date</p>
              <p className="text-lg font-semibold">
                {new Date().toLocaleDateString('en-US', { 
                  weekday: 'long', 
                  year: 'numeric', 
                  month: 'long', 
                  day: 'numeric' 
                })}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Detailed Profile Card */}
      {loading ? (
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center">
              <div className="w-5 h-5 bg-secondary-200 rounded mr-2 animate-pulse"></div>
              <div className="h-5 bg-secondary-200 rounded w-48 animate-pulse"></div>
            </div>
            <div className="h-6 bg-secondary-200 rounded w-16 animate-pulse"></div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-20 bg-secondary-200 rounded-lg animate-pulse"></div>
            ))}
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-secondary-900 flex items-center">
              <User className="w-5 h-5 mr-2 text-blue-500" />
              Your Professional Profile
            </h3>
            <span className="px-3 py-1 bg-green-100 text-green-800 text-xs font-medium rounded-full">
              Active
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 bg-secondary-50 rounded-lg">
              <p className="text-xs text-secondary-500 uppercase font-medium mb-1">Full Name</p>
              <p className="text-base font-semibold text-secondary-900">{profile?.name || 'Not provided'}</p>
            </div>
            <div className="p-4 bg-secondary-50 rounded-lg">
              <p className="text-xs text-secondary-500 uppercase font-medium mb-1">Specialization</p>
              <p className="text-base font-semibold text-secondary-900">{profile?.specialization || 'Not specified'}</p>
            </div>
            <div className="p-4 bg-secondary-50 rounded-lg">
              <p className="text-xs text-secondary-500 uppercase font-medium mb-1">Email Address</p>
              <p className="text-base font-semibold text-secondary-900">{profile?.email || 'Not available'}</p>
            </div>
            <div className="p-4 bg-secondary-50 rounded-lg">
              <p className="text-xs text-secondary-500 uppercase font-medium mb-1">Role</p>
              <p className="text-base font-semibold text-secondary-900">{profile?.role || 'Doctor'}</p>
            </div>
          </div>
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Patients"
          value={stats.totalPatients}
          icon={Users}
          color="bg-blue-500"
          description="All registered patients"
        />
        <StatCard
          title="High Risk"
          value={stats.highRiskPatients}
          icon={AlertTriangle}
          color="bg-red-500"
          description="Patients at risk of readmission"
        />
        <StatCard
          title="Readmission Rate"
          value={`${stats.readmissionRate}%`
          }
          icon={TrendingUp}
          color="bg-orange-500"
          description="Current readmission percentage"
        />
        <StatCard
          title="Avg Risk Score"
          value={`${(stats.avgReadmissionRisk * 100).toFixed(1)}%`}
          icon={Activity}
          color="bg-green-500"
          description="Average readmission probability"
        />
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-lg font-semibold text-secondary-900 mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <QuickActionCard
            title="Add New Patient"
            description="Register a new patient and get readmission prediction"
            icon={Plus}
            href="/patients/add"
            color="bg-primary-500"
          />
          <QuickActionCard
            title="View All Patients"
            description="Browse and manage your patient list"
            icon={Users}
            href="/patients"
            color="bg-blue-500"
          />
        </div>
      </div>

      {/* Recent Activity */}
      <div className="card">
        <h3 className="text-lg font-semibold text-secondary-900 mb-4">Recent Activity</h3>
        {recent.length === 0 ? (
          <p className="text-sm text-secondary-500">No recent activity</p>
        ) : (
          <RecentList items={recent} />
        )}
      </div>
    </div>
  )
}

// Helper: render recent list without showing raw endpoints
const RecentList = ({ items }) => {
  const toLabel = (p) => {
    if (!p || typeof p !== 'string') return null
    if (p.startsWith('http') || p.startsWith('/api')) return null
    if (p === '/' || p.startsWith('/dashboard')) return 'Dashboard'
    if (p.startsWith('/patients/add')) return 'Add Patient'
    if (p.startsWith('/patients/')) return 'Patient'
    if (p === '/patients') return 'Patients'
    if (p.startsWith('/management/dashboard')) return 'Management Dashboard'
    if (p.startsWith('/management/analytics')) return 'Management Analytics'
    if (p.startsWith('/management/doctors')) return 'Doctors'
    if (p.startsWith('/login')) return 'Login'
    if (p.startsWith('/signup')) return 'Signup'
    return p.replaceAll('/', ' ').trim() || 'App'
  }

  const labels = items
    .map(toLabel)
    .filter(Boolean)
    .filter((v, i, a) => a.indexOf(v) === i) // unique
    .slice(0, 6)

  if (labels.length === 0) {
    return <p className="text-sm text-secondary-500">No recent activity</p>
  }

  return (
    <div className="space-y-2">
      {labels.map((label, idx) => (
        <div key={idx} className="flex items-center space-x-3 p-2 bg-secondary-50 rounded">
          <div className="w-2 h-2 bg-primary-500 rounded-full"></div>
          <div className="text-sm text-secondary-800 flex-1 truncate">{label}</div>
        </div>
      ))}
    </div>
  )
}

export default Dashboard
