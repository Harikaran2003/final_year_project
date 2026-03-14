import { useState, useEffect } from 'react'
import { CheckCircle2, XCircle, Clock, Users, UserCheck, Trash2, AlertTriangle, TrendingUp, Activity } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../services/api'
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'

const Admin = () => {
  const [pendingDoctors, setPendingDoctors] = useState([])
  const [allDoctors, setAllDoctors] = useState([])
  const [loading, setLoading] = useState(false)
  const [approving, setApproving] = useState({})
  const [removing, setRemoving] = useState(null)
  const [analyticsData, setAnalyticsData] = useState(null)

  useEffect(() => {
    loadPendingDoctors()
    loadAllDoctors()
    loadAnalyticsData()
  }, [])

  const loadPendingDoctors = async () => {
    try {
      setLoading(true)
      const response = await api.get('/admin/pending-doctors/')
      if (response.data && response.data.pending_doctors) {
        setPendingDoctors(response.data.pending_doctors)
      }
    } catch (error) {
      console.error('Error loading pending doctors:', error)
      toast.error(error.response?.data?.error || 'Failed to load pending doctors')
    } finally {
      setLoading(false)
    }
  }

  const loadAllDoctors = async () => {
    try {
      const response = await api.get('/admin/doctors/')
      if (response.data && response.data.doctors) {
        setAllDoctors(response.data.doctors)
      }
    } catch (error) {
      console.error('Error loading all doctors:', error)
    }
  }

  const loadAnalyticsData = async () => {
    try {
      // Use comprehensive analytics endpoint
      const response = await api.get('/admin/analytics/comprehensive/')
      const data = response.data
      
      // Prepare chart data from comprehensive analytics
      const specializationData = (data.doctor_performance || []).map(doc => ({
        name: doc.doctor_name,
        patients: doc.total_patients,
        highRisk: doc.high_risk_patients,
        revenue: doc.revenue,
        successRate: doc.success_rate
      }))
      
      const riskDistributionData = [
        { name: 'High Risk', value: data.risk_distribution?.high_risk || 0, color: '#ef4444' },
        { name: 'Medium Risk', value: data.risk_distribution?.medium_risk || 0, color: '#f59e0b' },
        { name: 'Low Risk', value: data.risk_distribution?.low_risk || 0, color: '#22c55e' }
      ]
      
      const readmissionTrendData = [
        { name: 'Readmitted', count: data.overview?.readmitted_patients || 0 },
        { name: 'Not Readmitted', count: data.overview?.not_readmitted_patients || 0 }
      ]
      
      // Monthly trend data
      const monthlyTrendData = (data.patient_trend || []).map(item => ({
        month: item.month,
        patients: item.patients
      }))
      
      const monthlyRevenueData = (data.revenue_trend || []).map(item => ({
        month: item.month,
        revenue: item.revenue
      }))
      
      setAnalyticsData({
        overview: data.overview,
        riskDistributionData,
        specializationData,
        readmissionTrendData,
        monthlyTrendData,
        monthlyRevenueData,
        doctorPerformance: data.doctor_performance || []
      })
    } catch (error) {
      console.error('Error loading analytics data:', error)
      toast.error('Failed to load analytics data')
    }
  }

  const approveDoctor = async (doctorId) => {
    try {
      setApproving({ ...approving, [doctorId]: true })
      const response = await api.post(`/admin/doctors/${doctorId}/approve/`)
      
      if (response.data) {
        toast.success(`Doctor ${response.data.doctor?.name || 'approved'} successfully!`)
        // Reload both lists
        await loadPendingDoctors()
        await loadAllDoctors()
      }
    } catch (error) {
      console.error('Error approving doctor:', error)
      toast.error(error.response?.data?.error || 'Failed to approve doctor')
    } finally {
      setApproving({ ...approving, [doctorId]: false })
    }
  }

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A'
    const date = new Date(dateString)
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const removeDoctor = async (doctorId, doctorName) => {
    if (!window.confirm(`Are you sure you want to remove Dr. ${doctorName}? This action cannot be undone and the doctor will no longer be able to login.`)) {
      return
    }
    
    try {
      setRemoving(doctorId)
      const response = await api.delete(`/admin/doctors/${doctorId}/remove/`)
      
      if (response.data) {
        toast.success(`Doctor ${doctorName} has been removed successfully`)
        // Reload both lists
        await loadPendingDoctors()
        await loadAllDoctors()
        await loadAnalyticsData()
      }
    } catch (error) {
      console.error('Error removing doctor:', error)
      toast.error(error.response?.data?.error || 'Failed to remove doctor')
    } finally {
      setRemoving(null)
    }
  }

  const approvedCount = allDoctors.filter(d => d.is_approved).length
  const pendingCount = pendingDoctors.length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow p-6">
        <h1 className="text-3xl font-bold text-secondary-900 mb-2">Admin Dashboard</h1>
        <p className="text-secondary-600">Manage doctor approvals, system analytics, and hospital readmission tracking</p>
      </div>

      {/* Analytics Charts Section */}
      {analyticsData && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Risk Distribution Pie Chart */}
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold text-secondary-900 mb-4 flex items-center">
                <AlertTriangle className="w-5 h-5 mr-2 text-warning-600" />
                Patient Risk Distribution
              </h3>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={analyticsData.riskDistributionData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, value }) => `${name}: ${value}`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {analyticsData.riskDistributionData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="mt-4 grid grid-cols-2 gap-4">
                <div className="text-center">
                  <p className="text-2xl font-bold text-red-600">{analyticsData.highRiskPatients}</p>
                  <p className="text-sm text-secondary-600">High Risk</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-green-600">{analyticsData.totalPatients - analyticsData.highRiskPatients}</p>
                  <p className="text-sm text-secondary-600">Low Risk</p>
                </div>
              </div>
            </div>

            {/* Readmission Trend Bar Chart */}
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold text-secondary-900 mb-4 flex items-center">
                <TrendingUp className="w-5 h-5 mr-2 text-primary-600" />
                Readmission Overview
              </h3>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={analyticsData.readmissionTrendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="count" fill="#3b82f6" />
                </BarChart>
              </ResponsiveContainer>
              <div className="mt-4 text-center">
                <p className="text-sm text-secondary-600">
                  Total Readmitted: <span className="font-bold text-secondary-900">{analyticsData.readmittedPatients}</span>
                </p>
              </div>
            </div>
          </div>

          {/* Doctor Performance Chart */}
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold text-secondary-900 mb-4 flex items-center">
              <Activity className="w-5 h-5 mr-2 text-success-600" />
              Doctor Patient Distribution
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={analyticsData.specializationData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="patients" fill="#3b82f6" name="Total Patients" />
                <Bar dataKey="highRisk" fill="#ef4444" name="High Risk Patients" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Monthly Revenue Trend */}
          {analyticsData.monthlyRevenueData && analyticsData.monthlyRevenueData.length > 0 && (
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold text-secondary-900 mb-4 flex items-center">
                <TrendingUp className="w-5 h-5 mr-2 text-green-600" />
                Monthly Revenue Trend
              </h3>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={analyticsData.monthlyRevenueData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis 
                    tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`}
                  />
                  <Tooltip 
                    formatter={(value) => [`$${value.toLocaleString()}`, 'Revenue']}
                    labelFormatter={(label) => `Month: ${label}`}
                  />
                  <Legend />
                  <Line type="monotone" dataKey="revenue" stroke="#22c55e" strokeWidth={3} name="Revenue ($)" activeDot={{ r: 8 }} />
                </LineChart>
              </ResponsiveContainer>
              <div className="mt-4 grid grid-cols-3 gap-4">
                <div className="text-center p-4 bg-green-50 rounded-lg">
                  <p className="text-sm text-secondary-600">Average Monthly Revenue</p>
                  <p className="text-2xl font-bold text-green-600">
                    ${Math.round(analyticsData.monthlyRevenueData.reduce((sum, item) => sum + item.revenue, 0) / analyticsData.monthlyRevenueData.length).toLocaleString()}
                  </p>
                </div>
                <div className="text-center p-4 bg-blue-50 rounded-lg">
                  <p className="text-sm text-secondary-600">Highest Month</p>
                  <p className="text-2xl font-bold text-blue-600">
                    ${Math.max(...analyticsData.monthlyRevenueData.map(item => item.revenue)).toLocaleString()}
                  </p>
                </div>
                <div className="text-center p-4 bg-purple-50 rounded-lg">
                  <p className="text-sm text-secondary-600">Growth Indicator</p>
                  <p className="text-2xl font-bold text-success-600">↑ Positive</p>
                </div>
              </div>
            </div>
          )}

          {/* Monthly Patient Admission Trend */}
          {analyticsData.monthlyTrendData && analyticsData.monthlyTrendData.length > 0 && (
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold text-secondary-900 mb-4 flex items-center">
                <Users className="w-5 h-5 mr-2 text-blue-600" />
                Monthly Patient Admissions
              </h3>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={analyticsData.monthlyTrendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="patients" fill="#3b82f6" name="Admissions" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {analyticsData?.overview && (
          <>
            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-secondary-600">Total Patients</p>
                  <p className="text-3xl font-bold text-primary-600 mt-2">{analyticsData.overview.total_patients}</p>
                </div>
                <div className="p-3 bg-primary-100 rounded-full">
                  <Users className="w-8 h-8 text-primary-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-secondary-600">Success Rate</p>
                  <p className="text-3xl font-bold text-success-600 mt-2">{analyticsData.overview.success_rate}%</p>
                  <p className="text-xs text-success-600 mt-1">↑ Lower readmission = Better care</p>
                </div>
                <div className="p-3 bg-success-100 rounded-full">
                  <CheckCircle2 className="w-8 h-8 text-success-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-secondary-600">Readmission Rate</p>
                  <p className="text-3xl font-bold text-warning-600 mt-2">{analyticsData.overview.readmission_rate}%</p>
                  <p className="text-xs text-secondary-500 mt-1">Target: &lt; 10%</p>
                </div>
                <div className="p-3 bg-warning-100 rounded-full">
                  <TrendingUp className="w-8 h-8 text-warning-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-secondary-600">Total Revenue</p>
                  <p className="text-3xl font-bold text-success-600 mt-2">${analyticsData.overview.total_revenue.toLocaleString()}</p>
                  <p className="text-xs text-secondary-500 mt-1">Avg: ${analyticsData.overview.avg_treatment_cost}</p>
                </div>
                <div className="p-3 bg-green-100 rounded-full">
                  <Activity className="w-8 h-8 text-green-600" />
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Pending Doctors Section */}
      <div className="bg-white rounded-lg shadow">
        <div className="p-6 border-b border-secondary-200">
          <h2 className="text-2xl font-bold text-secondary-900 flex items-center">
            <Clock className="w-6 h-6 mr-2 text-warning-600" />
            Pending Doctor Approvals
          </h2>
          <p className="text-secondary-600 mt-1">Review and approve doctor accounts</p>
        </div>

        {loading ? (
          <div className="p-6 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto"></div>
            <p className="text-secondary-600 mt-2">Loading pending doctors...</p>
          </div>
        ) : pendingDoctors.length === 0 ? (
          <div className="p-6 text-center">
            <UserCheck className="w-12 h-12 text-secondary-400 mx-auto mb-2" />
            <p className="text-secondary-600">No pending doctor approvals</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-secondary-200">
              <thead className="bg-secondary-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                    Doctor Info
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                    Email
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                    Specialization
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                    Registered
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-secondary-500 uppercase tracking-wider">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-secondary-200">
                {pendingDoctors.map((doctor) => (
                  <tr key={doctor.id} className="hover:bg-secondary-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="flex-shrink-0 h-10 w-10 bg-primary-100 rounded-full flex items-center justify-center">
                          <UserCheck className="w-6 h-6 text-primary-600" />
                        </div>
                        <div className="ml-4">
                          <div className="text-sm font-medium text-secondary-900">
                            {doctor.full_name || 'N/A'}
                          </div>
                          <div className="text-sm text-secondary-500">
                            ID: {doctor.id.substring(0, 8)}...
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-secondary-900">{doctor.email || 'N/A'}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-secondary-900">{doctor.specialization || 'N/A'}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-secondary-500">{formatDate(doctor.created_at)}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <button
                        onClick={() => approveDoctor(doctor.id)}
                        disabled={approving[doctor.id]}
                        className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-success-600 hover:bg-success-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-success-500 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {approving[doctor.id] ? (
                          <>
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                            Approving...
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-4 h-4 mr-2" />
                            Approve
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* All Doctors Section */}
      <div className="bg-white rounded-lg shadow">
        <div className="p-6 border-b border-secondary-200">
          <h2 className="text-2xl font-bold text-secondary-900 flex items-center">
            <Users className="w-6 h-6 mr-2 text-primary-600" />
            All Doctors
          </h2>
          <p className="text-secondary-600 mt-1">Complete list of all registered doctors</p>
        </div>

        {allDoctors.length === 0 ? (
          <div className="p-6 text-center">
            <Users className="w-12 h-12 text-secondary-400 mx-auto mb-2" />
            <p className="text-secondary-600">No doctors registered yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-secondary-200">
              <thead className="bg-secondary-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                    Doctor Info
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                    Email
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                    Specialization
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                    Registered
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-secondary-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-secondary-200">
                {allDoctors.map((doctor) => (
                  <tr key={doctor.id} className="hover:bg-secondary-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="flex-shrink-0 h-10 w-10 bg-primary-100 rounded-full flex items-center justify-center">
                          <UserCheck className="w-6 h-6 text-primary-600" />
                        </div>
                        <div className="ml-4">
                          <div className="text-sm font-medium text-secondary-900">
                            {doctor.full_name || 'N/A'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-secondary-900">{doctor.email || 'N/A'}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-secondary-900">{doctor.specialization || 'N/A'}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {doctor.is_approved ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-success-100 text-success-800">
                          <CheckCircle2 className="w-4 h-4 mr-1" />
                          Approved
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-warning-100 text-warning-800">
                          <Clock className="w-4 h-4 mr-1" />
                          Pending
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-secondary-500">{formatDate(doctor.created_at)}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <button
                        onClick={() => removeDoctor(doctor.id, doctor.full_name || 'Unknown')}
                        disabled={removing === doctor.id}
                        className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50 disabled:cursor-not-allowed ml-2"
                      >
                        {removing === doctor.id ? (
                          <>
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                            Removing...
                          </>
                        ) : (
                          <>
                            <Trash2 className="w-4 h-4 mr-2" />
                            Remove
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Doctor Performance Metrics Table */}
      {analyticsData?.doctorPerformance && analyticsData.doctorPerformance.length > 0 && (
        <div className="bg-white rounded-lg shadow">
          <div className="p-6 border-b border-secondary-200">
            <h2 className="text-2xl font-bold text-secondary-900 flex items-center">
              <Activity className="w-6 h-6 mr-2 text-success-600" />
              Doctor Performance & Revenue Metrics
            </h2>
            <p className="text-secondary-600 mt-1">Track doctor success rates and revenue generation</p>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-secondary-200">
              <thead className="bg-secondary-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                    Doctor
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                    Total Patients
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                    High Risk Patients
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                    Readmitted Patients
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                    Success Rate
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                    Revenue Generated
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-secondary-200">
                {analyticsData.doctorPerformance.map((doc, index) => (
                  <tr key={index} className="hover:bg-secondary-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-secondary-900">{doc.doctor_name}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-secondary-900">{doc.total_patients}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                        {doc.high_risk_patients}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${doc.readmitted_patients > 0 ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800'}`}>
                        {doc.readmitted_patients}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <span className={`text-sm font-bold ${doc.success_rate >= 90 ? 'text-green-600' : doc.success_rate >= 70 ? 'text-yellow-600' : 'text-red-600'}`}>
                          {doc.success_rate}%
                        </span>
                        {doc.success_rate >= 90 && (
                          <CheckCircle2 className="w-4 h-4 text-green-600 ml-2" />
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-bold text-green-600">${doc.revenue.toLocaleString()}</div>
                      <div className="text-xs text-secondary-500">Avg: ${Math.round(doc.revenue / doc.total_patients).toLocaleString()}/patient</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

export default Admin
