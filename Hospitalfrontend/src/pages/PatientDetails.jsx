import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { 
  ArrowLeft, 
  Edit, 
  MessageSquare, 
  Phone, 
  Mail, 
  MapPin, 
  Calendar,
  Scale,
  Activity,
  Pill,
  Clock,
  Home,
  AlertTriangle,
  CheckCircle,
  User,
  Download,
  BarChart3,
  Heart,
  Droplet
} from 'lucide-react'
import { 
  RadarChart, 
  PolarGrid, 
  PolarAngleAxis, 
  PolarRadiusAxis, 
  Radar, 
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts'
import { patientsAPI } from '../lib/api'
import toast from 'react-hot-toast'

const PatientDetails = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const [patient, setPatient] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showMessageForm, setShowMessageForm] = useState(false)
  const [message, setMessage] = useState('')
  const [sendingMessage, setSendingMessage] = useState(false)
  const [messages, setMessages] = useState([])
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [showCharts, setShowCharts] = useState(false)

  // 🔑 Ref for message form
  const messageFormRef = useRef(null)

  useEffect(() => {
    fetchPatientDetails()
  }, [id])

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    if (params.get('showMessage') === 'true') {
      setShowMessageForm(true)
    }
  }, [location.search])

  useEffect(() => {
    fetchMessages()
  }, [id])

  // 🔑 Auto-scroll to form when opened
  useEffect(() => {
    if (showMessageForm && messageFormRef.current) {
      messageFormRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [showMessageForm])

  const fetchPatientDetails = async () => {
    try {
      const response = await patientsAPI.getById(id)
      setPatient(response.data)
    } catch (error) {
      toast.error('Failed to load patient details')
      navigate('/patients')
    } finally {
      setLoading(false)
    }
  }

  const fetchMessages = async () => {
    try {
      setLoadingMessages(true)
      const response = await patientsAPI.getMessages(id)
      setMessages(response.data || [])
    } catch (error) {
      // silent fail, optional toast
    } finally {
      setLoadingMessages(false)
    }
  }

  const handleDelete = async () => {
    const ok = window.confirm(`Delete patient \"${patient?.name}\"? This cannot be undone.`)
    if (!ok) return
    try {
      await patientsAPI.delete(id)
      toast.success('Patient deleted')
      navigate('/patients')
    } catch (error) {
      toast.error('Failed to delete patient')
    }
  }

  const handleSendMessage = async (e) => {
    e.preventDefault()
    if (!message.trim()) return

    setSendingMessage(true)
    try {
      await patientsAPI.sendMessage(id, { message })
      toast.success('Message sent successfully!')
      setMessage('')
      setShowMessageForm(false)
      fetchMessages()
    } catch (error) {
      toast.error('Failed to send message')
    } finally {
      setSendingMessage(false)
    }
  }

  const getRiskBadge = (readmitted) => {
    if (readmitted) {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-red-100 text-red-800">
          <AlertTriangle className="w-4 h-4 mr-2" />
          High Risk of Readmission
        </span>
      )
    }
    return (
      <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-800">
        <CheckCircle className="w-4 h-4 mr-2" />
        Low Risk of Readmission
      </span>
    )
  }

  const getReadmissionProbability = (probability) => {
    if (!probability) return 'N/A'
    return `${(probability * 100).toFixed(1)}%`
  }

  const downloadPatientData = () => {
    try {
      if (!patient) return

      // Prepare CSV headers
      const headers = [
        'Field',
        'Value',
        'Category'
      ]

      // Create CSV rows from patient data
      const csvRows = [
        ['PATIENT DEMOGRAPHICS', '', ''],
        ['Full Name', patient.name || '', 'Demographics'],
        ['Age', patient.age || '', 'Demographics'],
        ['Gender', patient.gender || '', 'Demographics'],
        ['Email', patient.email || '', 'Contact'],
        ['Phone', patient.phonenumber || '', 'Contact'],
        ['Address', patient.address || '', 'Contact'],
        ['', '', ''],
        ['CLINICAL MEASUREMENTS', '', ''],
        ['BMI', patient.bmi || '', 'Vitals'],
        ['Cholesterol', patient.cholesterol || '', 'Vitals'],
        ['Blood Pressure', patient.blood_pressure || '', 'Vitals'],
        ['', '', ''],
        ['MEDICAL CONDITIONS', '', ''],
        ['Diabetes', patient.diabetes || '', 'Conditions'],
        ['Hypertension', patient.hypertension || '', 'Conditions'],
        ['', '', ''],
        ['TREATMENT DETAILS', '', ''],
        ['Medication Count', patient.medication_count || '', 'Treatment'],
        ['Length of Stay', `${patient.length_of_stay} days` || '', 'Treatment'],
        ['Discharge Destination', patient.discharge_destination || '', 'Treatment'],
        ['', '', ''],
        ['RISK ASSESSMENT', '', ''],
        ['Readmission Risk', patient.readmitted ? 'High Risk' : 'Low Risk', 'Risk'],
        ['Readmission Probability', patient.readmission_probability ? `${(patient.readmission_probability * 100).toFixed(2)}%` : '', 'Risk'],
        ['Record Created', patient.created_at ? new Date(patient.created_at).toLocaleString() : '', 'Metadata']
      ]

      // Create CSV content
      const csvContent = [
        headers.join(','),
        ...csvRows.map(row => 
          row.map(cell => {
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
      const safeName = (patient.name || 'patient').replace(/[^a-z0-9]/gi, '_').toLowerCase()
      link.setAttribute('download', `${safeName}_data_${new Date().toISOString().split('T')[0]}.csv`)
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

  // Generate health metrics data for radar chart
  const getHealthMetricsData = () => {
    if (!patient) return []
    
    // Normalize values to 0-100 scale for visualization
    const bmiNormalized = Math.min((parseFloat(patient.bmi) || 0) / 40 * 100, 100)
    const cholesterolNormalized = Math.min((parseFloat(patient.cholesterol) || 0) / 300 * 100, 100)
    const bpMatch = patient.blood_pressure?.match(/(\d+)\/(\d+)/)
    const systolic = bpMatch ? parseInt(bpMatch[1]) : 120
    const diastolic = bpMatch ? parseInt(bpMatch[2]) : 80
    const bpNormalized = Math.min((systolic / 180 + diastolic / 120) / 2 * 100, 100)
    const medicationsNormalized = Math.min((parseFloat(patient.medication_count) || 0) / 10 * 100, 100)
    const stayNormalized = Math.min((parseFloat(patient.length_of_stay) || 0) / 30 * 100, 100)
    const riskNormalized = patient.readmission_probability ? patient.readmission_probability * 100 : 0

    return [
      { metric: 'BMI', value: Math.round(bmiNormalized), fullMark: 100 },
      { metric: 'Cholesterol', value: Math.round(cholesterolNormalized), fullMark: 100 },
      { metric: 'Blood Pressure', value: Math.round(bpNormalized), fullMark: 100 },
      { metric: 'Medications', value: Math.round(medicationsNormalized), fullMark: 100 },
      { metric: 'Hospital Stay', value: Math.round(stayNormalized), fullMark: 100 },
      { metric: 'Risk Level', value: Math.round(riskNormalized), fullMark: 100 }
    ]
  }

  // Generate comparison bar chart data
  const getComparisonData = () => {
    if (!patient) return []
    
    const bmi = parseFloat(patient.bmi) || 0
    const cholesterol = parseFloat(patient.cholesterol) || 0
    const bpMatch = patient.blood_pressure?.match(/(\d+)\/(\d+)/)
    const systolic = bpMatch ? parseInt(bpMatch[1]) : 0
    
    return [
      { name: 'BMI', value: bmi, normal: 25 },
      { name: 'Cholesterol', value: cholesterol, normal: 200 },
      { name: 'Systolic BP', value: systolic, normal: 120 }
    ]
  }

  // Calculate BMI category
  const getBMICategory = (bmi) => {
    if (!bmi) return 'Unknown'
    if (bmi < 18.5) return 'Underweight'
    if (bmi < 25) return 'Normal'
    if (bmi < 30) return 'Overweight'
    return 'Obese'
  }

  // Calculate blood pressure category
  const getBPCategory = (bp) => {
    if (!bp) return 'Unknown'
    const match = bp.match(/(\d+)\/(\d+)/)
    if (!match) return 'Unknown'
    const sys = parseInt(match[1])
    const dia = parseInt(match[2])
    
    if (sys < 120 && dia < 80) return 'Normal'
    if (sys < 130 && dia < 80) return 'Elevated'
    if (sys < 140 || dia >= 90) return 'Hypertension Stage 1+'
    return 'Hypertension Stage 2+'
  }

  const renderMessages = () => {
    if (loadingMessages) {
      return (
        <div className="space-y-2">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-12 bg-secondary-100 rounded animate-pulse"></div>
          ))}
        </div>
      )
    }
    if (!messages || messages.length === 0) {
      return <p className="text-sm text-secondary-500">No messages yet.</p>
    }
    return (
      <div className="space-y-3">
        {messages.map((m) => (
          <div key={m.id || m.created_at} className="p-3 bg-secondary-50 rounded border border-secondary-100">
            <div className="text-sm text-secondary-900">{m.message}</div>
            <div className="text-xs text-secondary-500 mt-1">
              {m.created_at ? new Date(m.created_at).toLocaleString() : ''}
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (loading) {
    return (
      <div className="animate-pulse space-y-6">
        <div className="h-8 bg-secondary-200 rounded w-1/4"></div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div className="h-32 bg-secondary-200 rounded"></div>
            <div className="h-64 bg-secondary-200 rounded"></div>
          </div>
          <div className="space-y-4">
            <div className="h-32 bg-secondary-200 rounded"></div>
            <div className="h-48 bg-secondary-200 rounded"></div>
          </div>
        </div>
      </div>
    )
  }

  if (!patient) {
    return (
      <div className="text-center py-12">
        <p className="text-secondary-500">Patient not found</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <button
            onClick={() => navigate('/patients')}
            className="p-2 text-secondary-400 hover:text-secondary-600 hover:bg-secondary-100 rounded-lg"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-secondary-900">{patient.name}</h1>
            <p className="text-secondary-600">Patient Details & Risk Assessment</p>
          </div>
        </div>
        <div className="flex space-x-3">
          <button
            onClick={() => setShowCharts(!showCharts)}
            className="btn-primary inline-flex items-center bg-purple-600 hover:bg-purple-700"
          >
            <BarChart3 className="w-4 h-4 mr-2" />
            {showCharts ? 'Hide Charts' : 'View Analytics'}
          </button>
          <button
            onClick={downloadPatientData}
            className="btn-primary inline-flex items-center bg-green-600 hover:bg-green-700"
          >
            <Download className="w-4 h-4 mr-2" />
            Download Data
          </button>
          <button
            onClick={() => navigate(`/patients/${id}/edit`)}
            className="btn-secondary inline-flex items-center"
          >
            <Edit className="w-4 h-4 mr-2" />
            Edit
          </button>
          <button
            onClick={handleDelete}
            className="btn-secondary inline-flex items-center"
          >
            🗑️ Delete
          </button>
          <button
            onClick={() => setShowMessageForm(true)}
            className="btn-primary inline-flex items-center"
          >
            <MessageSquare className="w-4 h-4 mr-2" />
            Send Message
          </button>
        </div>
      </div>

      {/* Graphical Visualizations */}
      {showCharts && (
        <div className="space-y-6">
          <div>
            <h2 className="text-xl font-semibold text-secondary-900 mb-2">Patient Health Analytics</h2>
            <p className="text-secondary-600">Comprehensive visual analysis of health metrics</p>
          </div>

          {/* Charts Row 1 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Health Metrics Radar Chart */}
            <div className="card">
              <h3 className="text-lg font-semibold text-secondary-900 mb-4 flex items-center">
                <Activity className="w-5 h-5 mr-2 text-blue-500" />
                Overall Health Profile
              </h3>
              <ResponsiveContainer width="100%" height={350}>
                <RadarChart cx="50%" cy="50%" outerRadius="80%" data={getHealthMetricsData()}>
                  <PolarGrid stroke="#e5e7eb" />
                  <PolarAngleAxis dataKey="metric" tick={{ fill: '#6b7280', fontSize: 12 }} />
                  <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: '#9ca3af', fontSize: 10 }} />
                  <Radar
                    name="Patient Values"
                    dataKey="value"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    fill="#3b82f6"
                    fillOpacity={0.5}
                  />
                  <Tooltip />
                  <Legend />
                </RadarChart>
              </ResponsiveContainer>
              <div className="mt-4 p-3 bg-blue-50 rounded-lg">
                <p className="text-sm text-secondary-700">
                  <strong>Note:</strong> This radar chart shows normalized health metrics on a 0-100 scale for easy comparison.
                </p>
              </div>
            </div>

            {/* Clinical Measurements vs Normal */}
            <div className="card">
              <h3 className="text-lg font-semibold text-secondary-900 mb-4 flex items-center">
                <Heart className="w-5 h-5 mr-2 text-red-500" />
                Clinical Measurements vs Normal Range
              </h3>
              <ResponsiveContainer width="100%" height={350}>
                <BarChart data={getComparisonData()}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="name" tick={{ fill: '#6b7280', fontSize: 12 }} />
                  <YAxis tick={{ fill: '#9ca3af', fontSize: 10 }} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'white', 
                      border: '1px solid #e5e7eb',
                      borderRadius: '8px'
                    }}
                  />
                  <Legend />
                  <Bar dataKey="value" fill="#ef4444" name="Patient Value" />
                  <Bar dataKey="normal" fill="#10b981" name="Normal Range" />
                </BarChart>
              </ResponsiveContainer>
              <div className="mt-4 p-3 bg-red-50 rounded-lg">
                <p className="text-sm text-secondary-700">
                  <strong>Red bars</strong> show patient measurements vs <strong>green bars</strong> showing normal reference ranges.
                </p>
              </div>
            </div>
          </div>

          {/* Health Insights Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* BMI Analysis */}
            <div className={`card border-l-4 ${
              getBMICategory(parseFloat(patient.bmi)).includes('Normal') 
                ? 'border-green-500 bg-green-50' 
                : 'border-orange-500 bg-orange-50'
            }`}>
              <div className="flex items-center justify-between mb-2">
                <Scale className="w-6 h-6 text-secondary-600" />
                <span className="text-xs font-medium text-secondary-600">BMI Analysis</span>
              </div>
              <p className="text-2xl font-bold text-secondary-900 mb-1">
                {patient.bmi || 'N/A'}
              </p>
              <p className={`text-sm font-medium ${
                getBMICategory(parseFloat(patient.bmi)).includes('Normal') 
                  ? 'text-green-700' 
                  : 'text-orange-700'
              }`}>
                {getBMICategory(parseFloat(patient.bmi))}
              </p>
            </div>

            {/* Blood Pressure Analysis */}
            <div className={`card border-l-4 ${
              getBPCategory(patient.blood_pressure).includes('Normal') 
                ? 'border-green-500 bg-green-50' 
                : 'border-red-500 bg-red-50'
            }`}>
              <div className="flex items-center justify-between mb-2">
                <Droplet className="w-6 h-6 text-secondary-600" />
                <span className="text-xs font-medium text-secondary-600">Blood Pressure</span>
              </div>
              <p className="text-2xl font-bold text-secondary-900 mb-1">
                {patient.blood_pressure || 'N/A'}
              </p>
              <p className={`text-sm font-medium ${
                getBPCategory(patient.blood_pressure).includes('Normal') 
                  ? 'text-green-700' 
                  : 'text-red-700'
              }`}>
                {getBPCategory(patient.blood_pressure)}
              </p>
            </div>

            {/* Cholesterol Analysis */}
            <div className={`card border-l-4 ${
              (parseFloat(patient.cholesterol) || 0) <= 200 
                ? 'border-green-500 bg-green-50' 
                : 'border-orange-500 bg-orange-50'
            }`}>
              <div className="flex items-center justify-between mb-2">
                <Activity className="w-6 h-6 text-secondary-600" />
                <span className="text-xs font-medium text-secondary-600">Cholesterol</span>
              </div>
              <p className="text-2xl font-bold text-secondary-900 mb-1">
                {patient.cholesterol || 'N/A'} mg/dL
              </p>
              <p className={`text-sm font-medium ${
                (parseFloat(patient.cholesterol) || 0) <= 200 
                  ? 'text-green-700' 
                  : 'text-orange-700'
              }`}>
                {(parseFloat(patient.cholesterol) || 0) <= 200 ? 'Normal' : 'Elevated'}
              </p>
            </div>

            {/* Risk Assessment */}
            <div className={`card border-l-4 ${
              !patient.readmitted 
                ? 'border-green-500 bg-green-50' 
                : 'border-red-500 bg-red-50'
            }`}>
              <div className="flex items-center justify-between mb-2">
                <AlertTriangle className="w-6 h-6 text-secondary-600" />
                <span className="text-xs font-medium text-secondary-600">Readmission Risk</span>
              </div>
              <p className="text-2xl font-bold text-secondary-900 mb-1">
                {getReadmissionProbability(patient.readmission_probability)}
              </p>
              <p className={`text-sm font-medium ${
                !patient.readmitted 
                  ? 'text-green-700' 
                  : 'text-red-700'
              }`}>
                {!patient.readmitted ? 'Low Risk' : 'High Risk'}
              </p>
            </div>
          </div>

          {/* Detailed Health Summary */}
          <div className="card">
            <h3 className="text-lg font-semibold text-secondary-900 mb-4">Detailed Health Summary</h3>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-secondary-200">
                <thead className="bg-secondary-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">Metric</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">Value</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">Normal Range</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">Status</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-secondary-200">
                  <tr>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-secondary-900">BMI</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-900">{patient.bmi}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-600">18.5 - 24.9</td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        getBMICategory(parseFloat(patient.bmi)).includes('Normal') 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-orange-100 text-orange-800'
                      }`}>
                        {getBMICategory(parseFloat(patient.bmi))}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-secondary-900">Cholesterol</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-900">{patient.cholesterol} mg/dL</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-600">&lt; 200 mg/dL</td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        (parseFloat(patient.cholesterol) || 0) <= 200 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-orange-100 text-orange-800'
                      }`}>
                        {(parseFloat(patient.cholesterol) || 0) <= 200 ? 'Normal' : 'Elevated'}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-secondary-900">Blood Pressure</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-900">{patient.blood_pressure}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-600">&lt; 120/80 mmHg</td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        getBPCategory(patient.blood_pressure).includes('Normal') 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {getBPCategory(patient.blood_pressure)}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-secondary-900">Medications</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-900">{patient.medication_count}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-600">Varies by condition</td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        (parseFloat(patient.medication_count) || 0) >= 5 
                          ? 'bg-red-100 text-red-800' 
                          : 'bg-green-100 text-green-800'
                      }`}>
                        {(parseFloat(patient.medication_count) || 0) >= 5 ? 'Polypharmacy Risk' : 'Normal'}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-secondary-900">Hospital Stay</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-900">{patient.length_of_stay} days</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-600">Average: 4-6 days</td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        (parseFloat(patient.length_of_stay) || 0) > 14 
                          ? 'bg-orange-100 text-orange-800' 
                          : 'bg-green-100 text-green-800'
                      }`}>
                        {(parseFloat(patient.length_of_stay) || 0) > 14 ? 'Extended Stay' : 'Normal'}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Risk Assessment Banner */}
      <div className={`card border-l-4 ${
        patient.readmitted ? 'border-red-500 bg-red-50' : 'border-green-500 bg-green-50'
      }`}>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-secondary-900 mb-2">
              Readmission Risk Assessment
            </h2>
            <div className="flex items-center space-x-4">
              {getRiskBadge(patient.readmitted)}
              <div className="text-sm text-secondary-600">
                Probability: <span className="font-medium">{getReadmissionProbability(patient.readmission_probability)}</span>
              </div>
            </div>
          </div>
          <div className="text-right">
            <p className="text-sm text-secondary-600">Last Updated</p>
            <p className="text-sm font-medium text-secondary-900">
              {new Date(patient.created_at).toLocaleDateString()}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Patient Information */}
        <div className="lg:col-span-2 space-y-6">
          {/* Basic Information */}
          <div className="card">
            <h3 className="text-lg font-semibold text-secondary-900 mb-4">Basic Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="flex items-center space-x-3">
                <User className="w-5 h-5 text-secondary-400" />
                <div>
                  <p className="text-sm text-secondary-600">Full Name</p>
                  <p className="font-medium text-secondary-900">{patient.name}</p>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <Calendar className="w-5 h-5 text-secondary-400" />
                <div>
                  <p className="text-sm text-secondary-600">Age</p>
                  <p className="font-medium text-secondary-900">{patient.age} years</p>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <div className="w-5 h-5 text-secondary-400">👤</div>
                <div>
                  <p className="text-sm text-secondary-600">Gender</p>
                  <p className="font-medium text-secondary-900">{patient.gender}</p>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <Phone className="w-5 h-5 text-secondary-400" />
                <div>
                  <p className="text-sm text-secondary-600">Phone</p>
                  <p className="font-medium text-secondary-900">{patient.phonenumber}</p>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <Mail className="w-5 h-5 text-secondary-400" />
                <div>
                  <p className="text-sm text-secondary-600">Email</p>
                  <p className="font-medium text-secondary-900">{patient.email}</p>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <MapPin className="w-5 h-5 text-secondary-400" />
                <div>
                  <p className="text-sm text-secondary-600">Address</p>
                  <p className="font-medium text-secondary-900">{patient.address || 'Not provided'}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Medical Information */}
          <div className="card">
            <h3 className="text-lg font-semibold text-secondary-900 mb-4">Medical Information</h3>
            <div className="grid grid-cols-1 md-grid-cols-2 gap-6 md:grid-cols-2">
              <div className="flex items-center space-x-3">
                <Scale className="w-5 h-5 text-secondary-400" />
                <div>
                  <p className="text-sm text-secondary-600">BMI</p>
                  <p className="font-medium text-secondary-900">{patient.bmi}</p>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <Activity className="w-5 h-5 text-secondary-400" />
                <div>
                  <p className="text-sm text-secondary-600">Cholesterol</p>
                  <p className="font-medium text-secondary-900">{patient.cholesterol}</p>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <div className="w-5 h-5 text-secondary-400">🩺</div>
                <div>
                  <p className="text-sm text-secondary-600">Blood Pressure</p>
                  <p className="font-medium text-secondary-900">{patient.blood_pressure}</p>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <Pill className="w-5 h-5 text-secondary-400" />
                <div>
                  <p className="text-sm text-secondary-600">Medications</p>
                  <p className="font-medium text-secondary-900">{patient.medication_count}</p>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <Clock className="w-5 h-5 text-secondary-400" />
                <div>
                  <p className="text-sm text-secondary-600">Length of Stay</p>
                  <p className="font-medium text-secondary-900">{patient.length_of_stay} days</p>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <Home className="w-5 h-5 text-secondary-400" />
                <div>
                  <p className="text-sm text-secondary-600">Discharge To</p>
                  <p className="font-medium text-secondary-900">{patient.discharge_destination}</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
              <div>
                <p className="text-sm text-secondary-600 mb-2">Diabetes</p>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                  patient.diabetes === 'Yes' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
                }`}>
                  {patient.diabetes}
                </span>
              </div>
              <div>
                <p className="text-sm text-secondary-600 mb-2">Hypertension</p>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                  patient.hypertension === 'Yes' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
                }`}>
                  {patient.hypertension}
                </span>
              </div>
            </div>
          </div>

          {/* Messages */}
          <div className="card">
            <h3 className="text-lg font-semibold text-secondary-900 mb-4">Previous Messages</h3>
            {renderMessages()}
          </div>

          {/* Message Form */}
          {showMessageForm && (
            <div className="card" ref={messageFormRef}>
              <h3 className="text-lg font-semibold text-secondary-900 mb-4">Send Follow-up Message</h3>
              <form onSubmit={handleSendMessage} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-secondary-700 mb-2">
                    Message
                  </label>
                  <textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="input-field"
                    rows="4"
                    placeholder="Enter your follow-up message..."
                    required
                  />
                </div>
                <div className="flex justify-end space-x-3">
                  <button
                    type="button"
                    onClick={() => setShowMessageForm(false)}
                    className="btn-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={sendingMessage || !message.trim()}
                    className="btn-primary"
                  >
                    {sendingMessage ? 'Sending...' : 'Send Message'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Quick Actions */}
          <div className="card">
            <h3 className="text-lg font-semibold text-secondary-900 mb-4">Quick Actions</h3>
            <div className="space-y-3">
              <button
                onClick={() => navigate(`/patients/${id}/edit`)}
                className="w-full btn-secondary text-left"
              >
                <Edit className="w-4 h-4 mr-2 inline" />
                Edit Patient
              </button>
              <button
                onClick={() => setShowMessageForm(true)}
                className="w-full btn-primary text-left"
              >
                <MessageSquare className="w-4 h-4 mr-2 inline" />
                Send Follow-up
              </button>
              <button
                onClick={handleDelete}
                className="w-full btn-secondary text-left"
              >
                🗑️ Delete Patient
              </button>
            </div>
          </div>

         {/* Contact Information */}
<div className="card">
  <h3 className="text-lg font-semibold text-secondary-900 mb-4">Contact</h3>
  <div className="space-y-3">
    <div className="flex items-center space-x-3">
      <Phone className="w-4 h-4 text-secondary-400" />
      <span className="text-sm text-secondary-900">{patient.phonenumber}</span>
    </div>
    <div className="flex items-center space-x-3">
      <Mail className="w-4 h-4 text-secondary-400" />
      <span className="text-sm text-secondary-900">{patient.email}</span>
    </div>
  </div>
</div>  
</div> 
</div>  
</div>  

);  // closes return

}; // closes PatientDetails component

export default PatientDetails;