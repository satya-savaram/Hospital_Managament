import { useState, useEffect } from 'react';
import { supabase } from '../../supabase';
import { Link } from 'react-router-dom';

const LabDashboard = () => {
  const [labRequests, setLabRequests] = useState([]);
  const [labInfo, setLabInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ pending: 0, completed: 0 });
  
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  useEffect(() => {
    initLabUser();
    
    const channel = supabase.channel('lab_requests');
    channel
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'lab_requests' },
        (payload) => {
          console.log('🔥 NEW LAB REQUEST:', payload);
          if (labInfo?.name) {
            fetchLabRequests(labInfo.name);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [labInfo?.name]);

  const initLabUser = async () => {
    try {
      console.log('🔍 User from localStorage:', user);
      
      if (!user.name) {
        alert('❌ No lab session! Login again.');
        setLoading(false);
        return;
      }

      const { data: lab, error: labError } = await supabase
        .from('labs')
        .select('id, name, available_tests')
        .eq('name', user.name)
        .single();
      
      if (labError || !lab) {
        console.error('Lab not found:', labError);
        alert(`❌ Lab "${user.name}" not found!`);
        setLoading(false);
        return;
      }

      console.log('✅ LAB FOUND:', lab.id, lab.name);
      
      setLabInfo({
        id: lab.id,
        name: lab.name,
        labs: lab,
        lab_id: lab.id
      });
      
      fetchLabRequests(lab.name);
      setLoading(false);
      
    } catch (error) {
      console.error('Lab init error:', error);
      alert('❌ Lab session failed!');
      setLoading(false);
    }
  };

  // ✅ FIXED: Separate queries to avoid RLS JOIN issues
  const fetchLabRequests = async (labName) => {
    try {
      console.log('🔍 Fetching lab requests for:', labName);
      
      // Step 1: Get raw lab requests
      const { data: requests, error: reqError } = await supabase
        .from('lab_requests')
        .select(`
          id, patient_queue_id, patient_id, doctor_id, lab_name, 
          tests_ordered, status, created_at, completed_at
        `)
        .eq('lab_name', labName)
        .in('status', ['pending', 'in_progress', 'completed'])
        .order('created_at', { ascending: false });
      
      if (reqError) {
        console.error('Requests error:', reqError);
        return;
      }

      console.log('📋 Raw requests:', requests?.length || 0);

      // Step 2: Get patients separately
      const patientIds = requests?.map(r => r.patient_id).filter(Boolean) || [];
      const { data: patients } = await supabase
        .from('patients')
        .select('id, name, phone, age')
        .in('id', patientIds);

      // Step 3: Get doctors separately
      const doctorIds = requests?.map(r => r.doctor_id).filter(Boolean) || [];
      const { data: doctors } = await supabase
        .from('doctors')
        .select('id, name')
        .in('id', doctorIds);

      // Step 4: Get queue positions
      const queueIds = requests?.map(r => r.patient_queue_id).filter(Boolean) || [];
      const { data: queues } = await supabase
        .from('patient_queue')
        .select('id, position, status, slot_type')
        .in('id', queueIds);

      // Step 5: Combine ALL data
      const enrichedRequests = requests?.map(request => ({
        ...request,
        patients: patients?.find(p => p.id === request.patient_id),
        doctors: doctors?.find(d => d.id === request.doctor_id),
        patient_queue: queues?.find(q => q.id === request.patient_queue_id)
      })) || [];

      console.log('✅ Enriched requests with patients/doctors:', enrichedRequests.length);
      
      setLabRequests(enrichedRequests);
      setStats({
        pending: enrichedRequests.filter(r => r.status === 'pending').length,
        completed: enrichedRequests.filter(r => r.status === 'completed').length
      });
      
    } catch (error) {
      console.error('Fetch requests error:', error);
    }
  };

  const updateLabStatus = async (requestId, newStatus) => {
    try {
      const { error } = await supabase
        .from('lab_requests')
        .update({ 
          status: newStatus,
          completed_at: newStatus === 'completed' ? new Date().toISOString() : null
        })
        .eq('id', requestId);
      
      if (!error) {
        if (newStatus === 'completed') {
          const request = labRequests.find(r => r.id === requestId);
          if (request?.patient_queue_id) {
            await supabase
              .from('patient_queue')
              .update({ status: 'waiting' })
              .eq('id', request.patient_queue_id);
          }
        }
        
        fetchLabRequests(labInfo.name);
        alert(`✅ Status updated to ${newStatus.toUpperCase()}`);
      }
    } catch (error) {
      console.error('Update error:', error);
      alert('❌ Update failed!');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    window.location.href = '/';
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 to-teal-100">
        <div className="text-center">
          <div className="w-20 h-20 border-4 border-emerald-200 border-t-emerald-500 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-2xl text-gray-600">Loading Lab Dashboard...</p>
        </div>
      </div>
    );
  }

  if (!labInfo) {
    return (
      <div className="p-8 max-w-4xl mx-auto text-center">
        <h1 className="text-4xl font-bold text-red-600 mb-4">❌ Lab Session Expired</h1>
        <Link to="/" className="inline-block bg-gradient-to-r from-emerald-600 to-teal-600 text-white px-8 py-4 rounded-2xl font-bold text-xl shadow-xl">
          🔄 Login Again
        </Link>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-7xl mx-auto bg-gradient-to-br from-emerald-50 to-teal-100 min-h-screen">
      {/* Header */}
      <div className="text-center mb-12">
        <div className="flex justify-between items-center mb-6">
          <Link to="/" className="text-gray-500 hover:text-gray-700">← Back to Login</Link>
          <button onClick={handleLogout} className="bg-red-500 hover:bg-red-600 text-white px-6 py-2 rounded-xl font-bold shadow-lg">
            🚪 Logout
          </button>
        </div>
        
        <div className="inline-flex items-center bg-gradient-to-r from-emerald-600 to-teal-600 text-white px-12 py-6 rounded-3xl shadow-2xl mb-6">
          <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center mr-6 text-3xl">🧪</div>
          <div>
            <h1 className="text-4xl font-bold">Lab Dashboard</h1>
            <p className="text-2xl opacity-90">{labInfo.name}</p>
            <p className="text-xl">ID: {labInfo.lab_id}</p>
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white p-8 rounded-3xl shadow-xl text-center">
            <p className="text-4xl font-bold text-emerald-600">{stats.pending}</p>
            <p className="text-xl text-gray-600">Pending Tests</p>
          </div>
          <div className="bg-white p-8 rounded-3xl shadow-xl text-center">
            <p className="text-4xl font-bold text-blue-600">{stats.completed}</p>
            <p className="text-xl text-gray-600">Completed Today</p>
          </div>
          <div className="bg-white p-8 rounded-3xl shadow-xl text-center">
            <p className="text-4xl font-bold text-purple-600">{labInfo.labs?.available_tests?.length || 0}</p>
            <p className="text-xl text-gray-600">Available Tests</p>
          </div>
        </div>
      </div>

      {/* Lab Requests */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-8">
        {labRequests.map((request) => (
          <div key={request.id} className={`p-8 rounded-3xl shadow-2xl border-4 transition-all hover:shadow-3xl ${
            request.status === 'pending' ? 'bg-gradient-to-r from-yellow-50 to-orange-50 border-yellow-300' :
            request.status === 'in_progress' ? 'bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-300' :
            'bg-gradient-to-r from-emerald-50 to-teal-50 border-emerald-300'
          }`}>
            <div className="flex items-start justify-between mb-6 pb-4 border-b border-gray-200">
              <div className="flex items-center space-x-4">
                <div className="w-16 h-16 bg-gradient-to-r from-emerald-500 to-teal-600 rounded-2xl flex items-center justify-center text-white font-bold text-2xl shadow-lg">
                  🧪
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-gray-900">
                    {request.patients?.name || 'Unknown Patient'}
                  </h3>
                  <p className="text-lg text-gray-600">
                    Dr. {request.doctors?.name || 'Unknown Doctor'} | 
                    #{request.patient_queue?.position || 'N/A'}
                  </p>
                </div>
              </div>
              <span className={`px-6 py-3 rounded-2xl font-bold text-lg shadow-lg ${
                request.status === 'pending' ? 'bg-yellow-200 text-yellow-800' :
                request.status === 'in_progress' ? 'bg-blue-200 text-blue-800' :
                'bg-emerald-200 text-emerald-800'
              }`}>
                {request.status.toUpperCase()}
              </span>
            </div>

            {/* ✅ TESTS LIST - NOW WORKS */}
            <div className="space-y-3 mb-8">
              <p className="font-bold text-xl text-gray-800 mb-4">
                📋 Ordered Tests ({request.tests_ordered?.length || 0}):
              </p>
              {request.tests_ordered && request.tests_ordered.length > 0 ? (
                request.tests_ordered.map((test, index) => (
                  <div key={index} className="flex items-center p-4 bg-white rounded-2xl shadow-sm border hover:border-emerald-300">
                    <div className="w-3 h-3 bg-emerald-500 rounded-full mr-4 flex-shrink-0"></div>
                    <span className="font-semibold text-lg text-gray-900 flex-1">{test}</span>
                    <span className="text-xs bg-gray-100 px-3 py-1 rounded-full font-mono">
                      {labInfo.labs?.available_tests?.includes(test) ? '✅ Available' : '⚠️ Custom'}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-gray-500 italic p-4 bg-gray-50 rounded-2xl">No tests ordered</p>
              )}
            </div>

            {/* Status Buttons */}
            <div className="space-y-3">
              {request.status === 'pending' && (
                <button
                  onClick={() => updateLabStatus(request.id, 'in_progress')}
                  className="w-full p-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold rounded-2xl shadow-xl hover:shadow-2xl text-lg"
                >
                  🔄 Start Processing
                </button>
              )}
              {(request.status === 'pending' || request.status === 'in_progress') && (
                <button
                  onClick={() => updateLabStatus(request.id, 'completed')}
                  className="w-full p-4 bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold rounded-2xl shadow-xl hover:shadow-2xl text-lg"
                >
                  ✅ Mark Completed
                </button>
              )}
              {request.status === 'completed' && (
                <div className="text-center p-6 bg-emerald-100 rounded-2xl">
                  <span className="text-2xl font-bold text-emerald-800">✅ COMPLETED</span>
                  <p className="text-sm text-emerald-700 mt-2">
                    {new Date(request.completed_at).toLocaleString()}
                  </p>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {labRequests.length === 0 && (
        <div className="text-center py-24 col-span-full">
          <div className="w-32 h-32 bg-gradient-to-r from-emerald-400 to-teal-500 rounded-3xl flex items-center justify-center mx-auto mb-8 text-5xl shadow-2xl">
            🧪
          </div>
          <h3 className="text-3xl font-bold text-gray-600 mb-4">No pending tests</h3>
          <p className="text-xl text-gray-500 mb-8">{labInfo.name} is ready for tests!</p>
        </div>
      )}
    </div>
  );
};

export default LabDashboard;
