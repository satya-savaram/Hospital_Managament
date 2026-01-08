import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../supabase';

const AssistantDoctorDashboard = () => {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [showAssignmentModal, setShowAssignmentModal] = useState(false);
  const [patientName, setPatientName] = useState('');
  const [roomNo, setRoomNo] = useState('');
  const navigate = useNavigate();

  const assistant = JSON.parse(localStorage.getItem('user') || '{}');

  useEffect(() => {
    if (!assistant.role || assistant.role !== 'assistant') {
      alert('Access denied. Assistant Doctor login required.');
      navigate('/login', { replace: true });
      return;
    }
    
    fetchDoctors();
  }, [navigate]);

  const fetchDoctors = async () => {
    try {
      const { data, error } = await supabase
        .from('doctors')
        .select('*')
        .order('name');
      
      if (error) throw error;
      setDoctors(data || []);
    } catch (error) {
      console.error('Error fetching doctors:', error);
      alert('Failed to load doctors');
    } finally {
      setLoading(false);
    }
  };

  const handleDoctorClick = (doctor) => {
    setSelectedDoctor(doctor);
    setShowAssignmentModal(true);
  };

  const handleAssignmentComplete = async () => {
    if (!patientName.trim() || !roomNo.trim()) {
      alert('Please enter patient name and room number');
      return;
    }

    try {
      const { error } = await supabase
        .from('doctors_assignments')
        .insert([{
          doctor_id: selectedDoctor.id,
          patient_name: patientName.trim(),
          room_no: roomNo.trim(),
          created_at: new Date().toISOString()
        }]);

      if (error) throw error;

      alert(`Patient "${patientName}" assigned to Dr. ${selectedDoctor.name} (Room: ${roomNo})`);
      
      setPatientName('');
      setRoomNo('');
      setShowAssignmentModal(false);
      setSelectedDoctor(null);
      fetchDoctors();
    } catch (error) {
      console.error('Assignment error:', error);
      alert('Failed to save assignment');
    }
  };

  const logout = () => {
    localStorage.clear();
    navigate('/login', { replace: true });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-8">
        <div className="text-center">
          <div className="w-24 h-24 border-4 border-blue-200 border-t-blue-500 rounded-full animate-spin mx-auto mb-8"></div>
          <h2 className="text-3xl font-bold text-gray-800 mb-4">
            Loading Assistant Dashboard...
          </h2>
          <p className="text-xl text-gray-600">
            {assistant.full_name || assistant.name || 'Assistant'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-4 md:p-8">
      <div className="max-w-6xl mx-auto">

        {/* HEADER */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-12 gap-6">
          <div className="flex items-center gap-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-8 py-5 rounded-3xl shadow-2xl">
            <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center text-2xl font-bold">
              AD
            </div>
            <div>
              <h1 className="text-3xl lg:text-4xl font-black">
                {assistant.full_name || assistant.name || 'Assistant Doctor'}
              </h1>
              <p className="text-xl opacity-95">
                Assistant Doctor | Doctors: {doctors.length}
              </p>
            </div>
          </div>
          
          <div className="flex flex-col sm:flex-row gap-3">
            <button 
              onClick={() => navigate('/')}
              className="px-8 py-4 bg-white/80 backdrop-blur-sm rounded-2xl font-bold text-gray-800 hover:bg-white hover:shadow-xl transition-all border border-gray-200 text-lg"
            >
              Home
            </button>
            <button 
              onClick={logout}
              className="px-8 py-4 bg-gradient-to-r from-red-500 to-pink-600 hover:from-red-600 hover:to-pink-700 text-white font-bold rounded-2xl shadow-lg hover:shadow-xl transition-all text-lg"
            >
              Logout
            </button>
          </div>
        </div>

        {/* DOCTORS GRID */}
        <div className="bg-white/95 backdrop-blur-sm rounded-3xl shadow-2xl p-8 border border-blue-200 mb-8">
          <h2 className="text-3xl font-bold text-gray-900 mb-8 flex items-center gap-4">
            Available Doctors ({doctors.length})
            <button 
              onClick={fetchDoctors} 
              className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-xl font-medium transition-all ml-auto shadow-md hover:shadow-lg"
            >
              Refresh
            </button>
          </h2>

          {doctors.length === 0 ? (
            <div className="text-center py-20">
              <h3 className="text-2xl font-bold text-gray-600 mb-4">
                No Doctors Available
              </h3>
              <p className="text-xl text-gray-500">
                Contact Admin to add doctors first
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {doctors.map((doctor) => (
                <div 
                  key={doctor.id}
                  onClick={() => handleDoctorClick(doctor)}
                  className="group bg-gradient-to-br from-blue-50 to-indigo-50 p-8 rounded-3xl border-4 border-blue-200 cursor-pointer hover:shadow-2xl hover:-translate-y-2 hover:border-blue-400 transition-all"
                >
                  <div className="flex items-start justify-between mb-6">
                    <div className="w-16 h-16 bg-gradient-to-r from-blue-500 to-indigo-500 rounded-2xl flex items-center justify-center text-white font-bold text-xl shadow-xl">
                      {doctor.name?.split(' ').map(n => n[0]).join('').slice(0,2).toUpperCase() || 'DR'}
                    </div>
                    <span className="px-3 py-1 bg-emerald-200 text-emerald-800 text-sm font-bold rounded-full">
                      Available
                    </span>
                  </div>
                  
                  <h3 className="text-2xl font-black text-gray-900 mb-3">
                    {doctor.name || 'Dr. Unknown'}
                  </h3>
                  
                  <p className="text-blue-600 font-semibold text-lg mb-4 px-3 py-2 bg-blue-100 rounded-xl inline-block">
                    {doctor.specialty || 'General'}
                  </p>
                  
                  <div className="space-y-2 text-sm mb-6 text-gray-700">
                    <p>Email: <span className="font-mono">{doctor.email}</span></p>
                    {doctor.phone && (
                      <p>Phone: <span className="font-mono">{doctor.phone}</span></p>
                    )}
                  </div>
                  
                  <div className="flex items-center gap-3 pt-4 border-t-2 border-blue-200">
                    <span className="text-sm font-bold text-gray-600">
                      Assign Patient
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ASSIGNMENT MODAL */}
        {showAssignmentModal && selectedDoctor && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl border-4 border-indigo-200">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-2xl font-bold text-gray-900">
                    Assign Patient
                  </h3>
                  <p className="text-blue-600 font-semibold">
                    Dr. {selectedDoctor.name}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setShowAssignmentModal(false);
                    setSelectedDoctor(null);
                  }}
                  className="text-2xl text-gray-500 hover:text-gray-700"
                >
                  X
                </button>
              </div>

              <div className="space-y-6">
                <div>
                  <label className="block text-lg font-bold text-gray-900 mb-3">
                    Patient Name
                  </label>
                  <input
                    type="text"
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    className="w-full p-4 border-2 border-gray-200 rounded-2xl"
                  />
                </div>

                <div>
                  <label className="block text-lg font-bold text-gray-900 mb-3">
                    Room No
                  </label>
                  <input
                    type="text"
                    value={roomNo}
                    onChange={(e) => setRoomNo(e.target.value)}
                    className="w-full p-4 border-2 border-gray-200 rounded-2xl"
                  />
                </div>

                <div className="flex gap-3 pt-4">
                  <button
                    onClick={handleAssignmentComplete}
                    disabled={!patientName.trim() || !roomNo.trim()}
                    className="flex-1 bg-green-600 text-white font-bold py-4 rounded-2xl"
                  >
                    Assign
                  </button>
                  <button
                    onClick={() => {
                      setShowAssignmentModal(false);
                      setSelectedDoctor(null);
                    }}
                    className="px-8 py-4 bg-gray-200 text-gray-800 font-bold rounded-2xl"
                  >
                    Cancel
                  </button>
                </div>
              </div>

            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default AssistantDoctorDashboard;
