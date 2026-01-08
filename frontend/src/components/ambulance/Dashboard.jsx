import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../supabase';

const AmbulanceDashboard = () => {
  const [emergencyRequests, setEmergencyRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  
  const driver = JSON.parse(localStorage.getItem('user') || '{}');

  useEffect(() => {
    if (!driver.role || driver.role !== 'ambulance') {
      alert('Access denied. Ambulance login required.');
      navigate('/', { replace: true });
      return;
    }
    
    fetchEmergencies();
    const interval = setInterval(fetchEmergencies, 3000);
    return () => clearInterval(interval);
  }, []);

  const fetchEmergencies = async () => {
    try {
      const { data, error } = await supabase
        .from('emergency_requests')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (error) console.error('Fetch error:', error);
      setEmergencyRequests(data || []);
      setLoading(false);
    } catch (error) {
      console.error('Error:', error);
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.clear();
    navigate('/', { replace: true });
  };

  const getGoogleMapsUrl = (location) => {
    if (!location) return '#';
    
    const gpsMatch = location.match(/GPS:\s*(-?\d+\.?\d*),\s*(-?\d+\.?\d*)/);
    if (gpsMatch) {
      return `https://www.google.com/maps?q=${gpsMatch[1]},${gpsMatch[2]}`;
    }
    
    if (location.includes('google.com/maps')) {
      return location.match(/https:\/\/www\.google\.com\/maps[^\s]*/)?.[0] || '#';
    }
    
    return '#';
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-red-50 to-orange-100 p-8">
        <div className="text-center">
          <div className="w-24 h-24 border-4 border-orange-200 border-t-orange-500 rounded-full animate-spin mx-auto mb-8"></div>
          <h2 className="text-3xl font-bold text-gray-800 mb-4">
            Loading Bookings...
          </h2>
          <p className="text-xl text-gray-600">{driver.name || 'Driver'}</p>
        </div>
      </div>
    );
  }

  const activeEmergencies = emergencyRequests.filter(r => r.status !== 'completed');

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-50 via-orange-50 to-yellow-50 p-4 md:p-8">
      <div className="max-w-6xl mx-auto">

        {/* HEADER */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-12 gap-6">
          <div className="flex items-center gap-4 bg-gradient-to-r from-red-600 to-orange-600 text-white px-8 py-5 rounded-3xl shadow-2xl">
            <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center text-2xl font-bold">
              INFO
            </div>
            <div>
              <h1 className="text-3xl lg:text-4xl font-black">{driver.name}</h1>
              <p className="text-xl opacity-95">
                {driver.vehicle || 'Ambulance'} | Total Bookings: {emergencyRequests.length} | Active: {activeEmergencies.length}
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
              className="px-8 py-4 bg-gray-600 hover:bg-gray-700 text-white font-bold rounded-2xl shadow-lg transition-all text-lg"
            >
              Logout
            </button>
          </div>
        </div>

        {/* BOOKINGS */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {emergencyRequests.map((request) => (
            <div key={request.id} className="bg-white/95 backdrop-blur-sm rounded-3xl shadow-2xl p-6 border hover:shadow-3xl transition-all hover:-translate-y-1">
              
              <div className="flex items-start justify-between mb-6">
                <div>
                  <h3 className="text-xl font-bold text-gray-900">
                    Booking #{request.id?.slice(-4)}
                  </h3>
                  <p className="text-sm text-gray-600">
                    {new Date(request.created_at).toLocaleString()}
                  </p>
                </div>
                <span className={`px-4 py-2 rounded-xl font-bold text-sm ${
                  request.status === 'completed'
                    ? 'bg-green-200 text-green-800'
                    : request.status === 'accepted'
                    ? 'bg-emerald-200 text-emerald-800'
                    : 'bg-yellow-200 text-yellow-800'
                }`}>
                  {request.status?.toUpperCase() || 'PENDING'}
                </span>
              </div>

              <div className="space-y-4 mb-6">
                <div className="p-4 bg-red-50 rounded-2xl">
                  <p className="font-bold text-sm text-gray-600 mb-2">Phone Number</p>
                  <a
                    href={`tel:${request.phone}`}
                    className="text-xl font-bold text-red-600"
                  >
                    {request.phone || 'N/A'}
                  </a>
                </div>

                <div className="p-4 bg-blue-50 rounded-2xl">
                  <p className="font-bold text-sm text-gray-600 mb-2">Location</p>
                  <p className="text-blue-600 font-mono text-sm break-words">
                    {request.location?.slice(0, 60)}...
                  </p>
                  <a
                    href={getGoogleMapsUrl(request.location)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block mt-2 px-4 py-2 bg-blue-600 text-white font-bold rounded-xl text-sm"
                  >
                    Open in Google Maps
                  </a>
                </div>

                {request.assigned_driver && (
                  <div className="p-4 bg-emerald-50 rounded-2xl border-l-4 border-emerald-400">
                    <p className="font-bold text-sm text-gray-600 mb-2">Assigned Driver</p>
                    <p className="text-lg font-bold text-emerald-800">{request.assigned_driver}</p>
                    <p className="text-sm text-emerald-700">{request.assigned_vehicle}</p>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t-2 border-gray-200">
                <p className="text-sm text-gray-500">
                  <span className="font-semibold">Updated:</span>{' '}
                  {new Date(request.updated_at || request.created_at).toLocaleString()}
                </p>
              </div>

            </div>
          ))}
        </div>

        {emergencyRequests.length === 0 && (
          <div className="text-center py-20 mt-12">
            <h3 className="text-3xl font-bold text-gray-600 mb-4">
              No Bookings Yet
            </h3>
            <p className="text-xl text-gray-500">
              Emergency bookings will appear here
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default AmbulanceDashboard;
