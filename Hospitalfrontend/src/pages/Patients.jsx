import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { 
  Search, 
  Filter, 
  Eye, 
  Edit, 
  MessageSquare,
  AlertTriangle,
  CheckCircle,
  Users,
  Plus,
  Download,
  BarChart3
} from 'lucide-react'
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts'
import { patientsAPI } from '../lib/api'
import toast from 'react-hot-toast'

const Patients = () => {
  const [patients, setPatients] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterRisk, setFilterRisk] = useState('all')
  const [showCharts, setShowCharts] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    fetchPatients()
  }, [])

  const fetchPatients = async () => {
    try {
      const response = await patientsAPI.getAll()
      setPatients(response.data || [])
    } catch (error) {
      toast.error('Failed to load patients')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (patient) => {
    const ok = window.confirm(`Delete patient "${patient.name}"? This cannot be undone.`)
    if (!ok) return
    try {
      await patientsAPI.delete(patient.id)
      setPatients(prev => prev.filter(p => p.id !== patient.id))
      toast.success('Patient deleted')
    } catch (error) {
      toast.error('Failed to delete patient')
    }
  }

  const filteredPatients = patients.filter(patient => {
    const matchesSearch = patient.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         patient.email?.toLowerCase().includes(searchTerm.toLowerCase())
    
    const matchesRisk = filterRisk === 'all' || 
                       (filterRisk === 'high' && patient.readmitted) ||
                       (filterRisk === 'low' && !patient.readmitted)
    
    return matchesSearch && matchesRisk
  })

  const getRiskBadge = (readmitted) => {
    if (readmitted) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
          <AlertTriangle className="w-3 h-3 mr-1" />
          High Risk
        </span>
      )
    }
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
        <CheckCircle className="w-3 h-3 mr-1" />
        Low Risk
      </span>
    )
  }

  const getReadmissionProbability = (probability) => {
    if (!probability) return 'N/A'
    return `${(probability * 100).toFixed(1)}%`
  }

  const downloadCSV = () => {
    try {
      // Prepare CSV headers
      const headers = [
        'Name',
        'Age',
        'Gender',
        'Email',
        'Phone',
        'BMI',
        'Cholesterol',
        'Blood Pressure',
        'Diabetes',
        'Hypertension',
        'Medication Count',
        'Length of Stay',
        'Discharge Destination',
        'Risk Level',
        'Readmission Probability (%)',
        'Created At'
      ]

      // Convert patients to CSV rows
      const csvRows = patients.map(patient => [
        patient.name || '',
        patient.age || '',
        patient.gender || '',
        patient.email || '',
        patient.phonenumber || '',
        patient.bmi || '',
        patient.cholesterol || '',
        patient.blood_pressure || '',
        patient.diabetes || '',
        patient.hypertension || '',
        patient.medication_count || '',
        patient.length_of_stay || '',
        patient.discharge_destination || '',
        patient.readmitted ? 'High Risk' : 'Low Risk',
        patient.readmission_probability ? (patient.readmission_probability * 100).toFixed(2) : '',
        patient.created_at ? new Date(patient.created_at).toLocaleString() : ''
      ])

      // Create CSV content
      const csvContent = [
        headers.join(','),
        ...csvRows.map(row => 
          row.map(cell => {
            // Escape quotes and wrap in quotes if contains comma
            const escaped = String(cell).replace(/"/g, '""')
            return escaped.includes(',') ? `"${escaped}"` : escaped
          }).join(',')
        )
      ].join('\n')

      // Create blob and download
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
      const link = document.createElement('a')
      const url = URL.createObjectURL(blob)
      link.setAttribute('href', url)
      link.setAttribute('download', `patients_data_${new Date().toISOString().split('T')[0]}.csv`)
      link.style.visibility = 'hidden'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      
      toast.success('Patient data downloaded successfully!')
    } catch (error) {
      console.error('Download failed:', error)
      toast.error('Failed to download patient data')
    }
  }

  // Prepare chart data
  const getRiskDistributionData = () => {
    const highRisk = patients.filter(p => p.readmitted).length
    const lowRisk = patients.filter(p => !p.readmitted).length
    return [
      { name: 'High Risk', value: highRisk },
      { name: 'Low Risk', value: lowRisk }
    ]
  }

  const getAgeGroupData = () => {
    const ageGroups = {
      '0-18': 0,
      '19-40': 0,
      '41-60': 0,
      '61-80': 0,
      '80+': 0
    }
    
    patients.forEach(patient => {
      const age = parseInt(patient.age) || 0
      if (age <= 18) ageGroups['0-18']++
      else if (age <= 40) ageGroups['19-40']++
      else if (age <= 60) ageGroups['41-60']++
      else if (age <= 80) ageGroups['61-80']++
      else ageGroups['80+']++
    })

    return Object.entries(ageGroups).map(([group, count]) => ({
      ageGroup: group,
      patients: count
    }))
  }

  const getGenderDistributionData = () => {
    const genderCount = {}
    patients.forEach(patient => {
      const gender = patient.gender || 'Unknown'
      genderCount[gender] = (genderCount[gender] || 0) + 1
    })

    return Object.entries(genderCount).map(([gender, count]) => ({
      gender,
      patients: count
    }))
  }

  const getBMIChartData = () => {
    const bmiCategories = {
      'Underweight': 0,
      'Normal': 0,
      'Overweight': 0,
      'Obese': 0
    }
    
    patients.forEach(patient => {
      const bmi = parseFloat(patient.bmi) || 0
      if (bmi < 18.5) bmiCategories['Underweight']++
      else if (bmi < 25) bmiCategories['Normal']++
      else if (bmi < 30) bmiCategories['Overweight']++
      else bmiCategories['Obese']++
    })

    return Object.entries(bmiCategories).map(([category, count]) => ({
      category,
      patients: count
    }))
  }

  const COLORS = ['#EF4444', '#10B981', '#3B82F6', '#F59E0B']

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-secondary-200 rounded w-1/4 mb-4"></div>
          <div className="h-12 bg-secondary-200 rounded mb-6"></div>
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-20 bg-secondary-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-secondary-900">Patients</h1>
          <p className="text-secondary-600">Manage your patient list and monitor readmission risks</p>
        </div>
        <div className="flex items-center gap-2 mt-4 sm:mt-0">
          <button
            onClick={() => setShowCharts(!showCharts)}
            className="btn-primary inline-flex items-center"
          >
            <BarChart3 className="w-4 h-4 mr-2" />
            {showCharts ? 'Hide Charts' : 'View Charts'}
          </button>
          <button
            onClick={downloadCSV}
            className="btn-primary inline-flex items-center bg-green-600 hover:bg-green-700"
          >
            <Download className="w-4 h-4 mr-2" />
            Download CSV
          </button>
          <Link
            to="/patients/add"
            className="btn-primary inline-flex items-center"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Patient
          </Link>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="card">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-secondary-400" />
            <input
              type="text"
              placeholder="Search patients by name or email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="input-field pl-10"
            />
          </div>
          <div className="flex items-center space-x-2">
            <Filter className="w-5 h-5 text-secondary-400" />
            <select
              value={filterRisk}
              onChange={(e) => setFilterRisk(e.target.value)}
              className="input-field w-auto"
            >
              <option value="all">All Patients</option>
              <option value="high">High Risk Only</option>
              <option value="low">Low Risk Only</option>
            </select>
          </div>
        </div>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card">
          <div className="flex items-center">
            <div className="p-3 bg-blue-500 rounded-lg">
              <Users className="w-6 h-6 text-white" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-secondary-600">Total Patients</p>
              <p className="text-2xl font-semibold text-secondary-900">{patients.length}</p>
            </div>
          </div>
        </div>
        <div className="card">
          <div className="flex items-center">
            <div className="p-3 bg-red-500 rounded-lg">
              <AlertTriangle className="w-6 h-6 text-white" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-secondary-600">High Risk</p>
              <p className="text-2xl font-semibold text-secondary-900">
                {patients.filter(p => p.readmitted).length}
              </p>
            </div>
          </div>
        </div>
        <div className="card">
          <div className="flex items-center">
            <div className="p-3 bg-green-500 rounded-lg">
              <CheckCircle className="w-6 h-6 text-white" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-secondary-600">Low Risk</p>
              <p className="text-2xl font-semibold text-secondary-900">
                {patients.filter(p => !p.readmitted).length}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Graphical Visualizations */}
      {showCharts && patients.length > 0 && (
        <div className="space-y-6">
          <div>
            <h2 className="text-xl font-semibold text-secondary-900 mb-4">Patient Analytics Dashboard</h2>
            <p className="text-secondary-600 mb-6">Visual insights into your patient population</p>
          </div>

          {/* Charts Row 1 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Risk Distribution Pie Chart */}
            <div className="card">
              <h3 className="text-lg font-semibold text-secondary-900 mb-4">Risk Level Distribution</h3>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={getRiskDistributionData()}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, value }) => `${name}: ${value}`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    <Cell fill="#EF4444" />
                    <Cell fill="#10B981" />
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>

            {/* Age Group Bar Chart */}
            <div className="card">
              <h3 className="text-lg font-semibold text-secondary-900 mb-4">Patient Distribution by Age Group</h3>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={getAgeGroupData()}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="ageGroup" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="patients" fill="#3B82F6" name="Patients" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Charts Row 2 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Gender Distribution */}
            <div className="card">
              <h3 className="text-lg font-semibold text-secondary-900 mb-4">Gender Distribution</h3>
              {getGenderDistributionData().length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={getGenderDistributionData()}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ gender, patients }) => `${gender}: ${patients}`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="patients"
                    >
                      {getGenderDistributionData().map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-64 text-secondary-500">
                  No gender data available
                </div>
              )}
            </div>

            {/* BMI Categories */}
            <div className="card">
              <h3 className="text-lg font-semibold text-secondary-900 mb-4">BMI Categories</h3>
              {getBMIChartData().some(cat => cat.patients > 0) ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={getBMIChartData()}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="category" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="patients" fill="#F59E0B" name="Patients" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-64 text-secondary-500">
                  No BMI data available
                </div>
              )}
            </div>
          </div>

          {/* Key Insights */}
          <div className="card">
            <h3 className="text-lg font-semibold text-secondary-900 mb-4">Key Insights</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-blue-50 p-4 rounded-lg">
                <p className="text-sm text-secondary-600 mb-1">Average Age</p>
                <p className="text-2xl font-bold text-blue-600">
                  {patients.length > 0 
                    ? Math.round(patients.reduce((sum, p) => sum + (parseFloat(p.age) || 0), 0) / patients.length) 
                    : 'N/A'}
                </p>
              </div>
              <div className="bg-red-50 p-4 rounded-lg">
                <p className="text-sm text-secondary-600 mb-1">High Risk Percentage</p>
                <p className="text-2xl font-bold text-red-600">
                  {patients.length > 0 
                    ? ((patients.filter(p => p.readmitted).length / patients.length) * 100).toFixed(1) 
                    : '0'}%
                </p>
              </div>
              <div className="bg-orange-50 p-4 rounded-lg">
                <p className="text-sm text-secondary-600 mb-1">Avg Readmission Probability</p>
                <p className="text-2xl font-bold text-orange-600">
                  {patients.length > 0 
                    ? (patients.reduce((sum, p) => sum + (parseFloat(p.readmission_probability) || 0), 0) / patients.length * 100).toFixed(1) 
                    : '0'}%
                </p>
              </div>
              <div className="bg-green-50 p-4 rounded-lg">
                <p className="text-sm text-secondary-600 mb-1">Low Risk Percentage</p>
                <p className="text-2xl font-bold text-green-600">
                  {patients.length > 0 
                    ? ((patients.filter(p => !p.readmitted).length / patients.length) * 100).toFixed(1) 
                    : '0'}%
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Patients List */}
      <div className="card">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-secondary-200">
            <thead className="bg-secondary-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                  Patient
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                  Age/Gender
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                  Risk Level
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                  Probability
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-secondary-200">
              {filteredPatients.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-6 py-12 text-center text-secondary-500">
                    {searchTerm || filterRisk !== 'all' ? 'No patients match your search criteria' : 'No patients found'}
                  </td>
                </tr>
              ) : (
                filteredPatients.map((patient) => (
                  <tr key={patient.id} className="hover:bg-secondary-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-secondary-900">{patient.name}</div>
                        <div className="text-sm text-secondary-500">{patient.email}</div>
                        <div className="text-sm text-secondary-500">{patient.phonenumber}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-secondary-900">{patient.age} years</div>
                      <div className="text-sm text-secondary-500">{patient.gender}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {getRiskBadge(patient.readmitted)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-900">
                      {getReadmissionProbability(patient.readmission_probability)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex space-x-2">
                        <Link
                          to={`/patients/${patient.id}`}
                          className="text-primary-600 hover:text-primary-900 p-1 rounded hover:bg-primary-50"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        <Link
                          to={`/patients/${patient.id}/edit`}
                          className="text-secondary-600 hover:text-secondary-900 p-1 rounded hover:bg-secondary-50"
                          title="Edit Patient"
                        >
                          <Edit className="w-4 h-4" />
                        </Link>
                        <button
                          onClick={() => navigate(`/patients/${patient.id}?showMessage=true`)}
                          className="text-green-600 hover:text-green-900 p-1 rounded hover:bg-green-50"
                          title="Send Message"
                        >
                          <MessageSquare className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(patient)}
                          className="text-red-600 hover:text-red-900 p-1 rounded hover:bg-red-50"
                          title="Delete Patient"
                        >
                          {/* simple trash can emoji to avoid adding new icon */}
                          🗑️
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export default Patients
