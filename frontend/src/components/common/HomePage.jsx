import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

// Supabase credentials
const supabaseUrl = 'https://ntszhkbizpbljzjjuzxp.supabase.co';
const supabaseKey = 'YOUR_ANON_KEY';
const supabase = createClient(supabaseUrl, supabaseKey);

const HomePage = () => {
  const [showEmergencyModal, setShowEmergencyModal] = useState(false);
  const [emergencyData, setEmergencyData] = useState({
    phone: '',
    location: ''
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const user = localStorage.getItem('user');

    if (token && user) {
      const parsedUser = JSON.parse(user);
      const rolePath = {
        admin: '/admin',
        doctor: '/doctor',
        patient: '/patient',
        lab: '/lab',
        pharmacy: '/pharmacy'
      }[parsedUser.role];

      if (rolePath) window.location.href = rolePath;
    }
  }, []);

  const getCurrentLocation = () => {
    if (!navigator.geolocation) {
      setEmergencyData(prev => ({
        ...prev,
        location: 'Geolocation not supported'
      }));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      position => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        const locationUrl = `https://www.google.com/maps?q=${lat},${lng}`;

        setEmergencyData(prev => ({
          ...prev,
          location: `GPS: ${lat.toFixed(6)}, ${lng.toFixed(6)} | ${locationUrl}`
        }));
      },
      () => {
        setEmergencyData(prev => ({
          ...prev,
          location: 'Location access denied'
        }));
      }
    );
  };

  const handleEmergencySubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { data, error } = await supabase
        .from('emergency_requests')
        .insert({
          phone: emergencyData.phone || 'Not provided',
          location: emergencyData.location || 'No GPS data'
        });

      if (error) throw error;

      alert('Emergency request submitted successfully');

      setShowEmergencyModal(false);
      setEmergencyData({ phone: '', location: '' });
    } catch (error) {
      alert(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="min-h-screen flex flex-col items-center justify-center px-4 py-12 bg-gradient-to-br from-blue-50 to-indigo-100">

        {/* Emergency Button */}
        <div className="fixed top-6 right-6 z-50">
          <button
            onClick={() => {
              setShowEmergencyModal(true);
              getCurrentLocation();
            }}
            className="bg-gradient-to-r from-red-600 to-orange-600 text-white px-6 py-4 rounded-3xl font-bold shadow-2xl hover:from-red-700 hover:to-orange-700 transition-all"
          >
            Emergency
          </button>
        </div>

        {/* Header */}
        <div className="text-center mb-16 pt-24">
          <h1 className="text-5xl font-bold text-gray-800 mb-6">
            Hospital Management
          </h1>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            Complete digital solution for hospital operations
          </p>
        </div>

        {/* Main Cards */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl w-full mb-20">

          <Link to="/register" className="block p-8 bg-white rounded-3xl shadow-xl hover:shadow-2xl transition-all">
            <h3 className="text-2xl font-bold text-center mb-3">Patient</h3>
            <p className="text-gray-600 text-center mb-6">
              Register new account or login
            </p>
            <div className="text-center font-semibold text-green-600">
              Register / Login
            </div>
          </Link>

          <Link to="/login" className="block p-8 bg-gradient-to-br from-blue-600 to-purple-700 text-white rounded-3xl shadow-xl hover:shadow-2xl transition-all">
            <h3 className="text-2xl font-bold text-center mb-3">Login</h3>
            <p className="text-center opacity-90 mb-6">
              Admin, Doctor, Lab, Pharmacy
            </p>
            <div className="text-center font-semibold">
              Select Role and Login
            </div>
          </Link>

        </div>

        {/* Quick Credentials */}
        <div className="bg-white p-8 rounded-3xl shadow-2xl max-w-2xl w-full">
          <h3 className="text-2xl font-bold text-center mb-6">
            Quick Login Credentials
          </h3>

          <div className="grid md:grid-cols-2 gap-4 text-sm">
            <div>
              <p><strong>Admin:</strong> admin123@gmail.com / admin@123</p>
              <p><strong>Lab:</strong> lab@hospital.com / Lab@123</p>
            </div>
            <div>
              <p><strong>Pharmacy:</strong> pharmacy@hospital.com / Pharmacy@123</p>
              <p><strong>Doctors:</strong> Created by Admin</p>
            </div>
          </div>
        </div>
      </div>

      {/* Emergency Modal */}
      {showEmergencyModal && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl max-w-md w-full">
            <div className="bg-red-600 text-white p-6 rounded-t-3xl flex justify-between">
              <h2 className="text-2xl font-bold">Emergency Ambulance</h2>
              <button onClick={() => setShowEmergencyModal(false)}>X</button>
            </div>

            <form onSubmit={handleEmergencySubmit} className="p-6 space-y-4">
              <input
                type="tel"
                placeholder="Phone number (optional)"
                value={emergencyData.phone}
                onChange={e => setEmergencyData(prev => ({ ...prev, phone: e.target.value }))}
                className="w-full p-3 border rounded-xl"
              />

              <input
                type="text"
                value={emergencyData.location}
                readOnly
                placeholder="GPS location"
                className="w-full p-3 border rounded-xl bg-gray-100"
              />

              <button
                type="button"
                onClick={getCurrentLocation}
                className="w-full p-3 bg-blue-500 text-white rounded-xl"
              >
                Get Current Location
              </button>

              <button
                type="submit"
                disabled={loading}
                className="w-full p-4 bg-red-600 text-white font-bold rounded-xl"
              >
                {loading ? 'Sending...' : 'Send Emergency'}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default HomePage;
