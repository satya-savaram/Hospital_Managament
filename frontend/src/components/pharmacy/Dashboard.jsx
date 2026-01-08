import { useState, useEffect } from 'react';
import { supabase } from '../../supabase';

const PharmacyDashboard = () => {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  useEffect(() => {
    fetchRequests();
    const interval = setInterval(fetchRequests, 5000);
    return () => clearInterval(interval);
  }, []);

  const fetchRequests = async () => {
    const { data } = await supabase
      .from('pharmacy_requests')
      .select('*')
      .eq('status', 'pending')
      .order('created_at', { ascending: false });
    setRequests(data || []);
    setLoading(false);
  };

  const completePrescription = async (id) => {
    if (confirm('Issue medicine?')) {
      await supabase.from('pharmacy_requests').update({ status: 'completed' }).eq('id', id);
      fetchRequests();
      alert('✅ Medicine issued!');
    }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;

  return (
    <div className="min-h-screen p-8 bg-gradient-to-br from-orange-50 to-red-100">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-12">
          <h1 className="text-5xl font-bold text-orange-600 mb-4">💊 Pharmacy Dashboard</h1>
          <p className="text-2xl text-gray-700">Welcome, {user.name}</p>
          <p className="text-xl text-orange-600 mt-2">{requests.length} pending ↻ Live</p>
        </div>

        <div className="grid gap-6">
          {requests.map(request => (
            <div key={request.id} className="bg-white p-8 rounded-3xl shadow-2xl border-4 border-orange-200">
              <h3 className="text-3xl font-bold text-orange-800 mb-6">{request.medicine}</h3>
              <div className="grid md:grid-cols-2 gap-6 mb-8">
                <div>
                  <p className="text-xl font-semibold">Patient ID: {request.patient_id}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-gray-500">Requested: {new Date(request.created_at).toLocaleString()}</p>
                </div>
              </div>
              <button
                onClick={() => completePrescription(request.id)}
                className="w-full bg-emerald-500 text-white py-4 px-8 rounded-2xl font-bold text-xl hover:bg-emerald-600 shadow-xl"
              >
                ✅ ISSUE MEDICINE
              </button>
            </div>
          ))}
          {requests.length === 0 && (
            <div className="text-center py-20 bg-white rounded-3xl shadow-2xl">
              <span className="text-6xl mb-6 block">💊</span>
              <p className="text-3xl text-gray-500">No pending prescriptions</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PharmacyDashboard;
