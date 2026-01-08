import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../supabase';

const Login = () => {
  const [formData, setFormData] = useState({ username: '', password: '', role: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [labNames, setLabNames] = useState([]); 
  const [fetchingLabs, setFetchingLabs] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchLabNames = async () => {
      try {
        const { data, error } = await supabase
          .from('labs')
          .select('name')
          .order('name', { ascending: true });
        
        if (error) throw error;
        setLabNames(data || []);
      } catch (error) {
        console.error('Error fetching labs:', error);
        setLabNames([]); 
      } finally {
        setFetchingLabs(false);
      }
    };

    fetchLabNames();
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      let userData = null;

      if (formData.role === 'admin' && formData.username === 'admin@hospital.com' && formData.password === 'admin123') {
        userData = { role: 'admin', name: 'Hospital Admin', email: 'admin@hospital.com', id: 'admin-001' };
      } else if (formData.role === 'doctor') {
        const { data } = await supabase
          .from('doctors')
          .select('*')
          .eq('email', formData.username.toLowerCase().trim())
          .eq('password', formData.password)
          .single();
        if (data) userData = { role: 'doctor', ...data };
      } else if (formData.role === 'assistant') {
        const { data } = await supabase
          .from('assistant_doctor')
          .select('*')
          .eq('email', formData.username.toLowerCase().trim())
          .eq('password', formData.password)
          .single();
        if (data) userData = { role: 'assistant', ...data, full_name: data.full_name || data.name };
      } 
      // ✅ FIXED: Lab login - STATIC PASSWORD "lab123" ONLY
      else if (formData.role === 'lab') {
        // Check if lab name exists in database
        const { data: labData, error: labError } = await supabase
          .from('labs')
          .select('*')
          .eq('name', formData.username.trim())
          .single();
        
        // ✅ lab123 password ONLY - No database password check
        if (labData && !labError && formData.password === 'lab123') {
          userData = { 
            role: 'lab', 
            name: labData.name,
            username: labData.name,
            email: `${labData.name.toLowerCase().replace(/\s+/g, '')}@lab.com`,
            id: labData.id,
            lab_id: labData.id
          };
        } else if (formData.password !== 'lab123') {
          throw new Error('❌ Lab password must be "lab123" only!');
        } else {
          throw new Error(`❌ Lab "${formData.username}" not found!`);
        }
      } 
      else if (formData.role === 'pharmacy' && formData.username === 'pharmacy@hospital.com' && formData.password === 'pharma123') {
        userData = { role: 'pharmacy', name: 'Pharmacy Tech', email: 'pharmacy@hospital.com', id: 'pharma-001' };
      } else if (formData.role === 'patient') {
        const { data } = await supabase
          .from('patients')
          .select('*')
          .eq('email', formData.username.toLowerCase().trim())
          .eq('password', formData.password)
          .single();
        if (data) userData = { role: 'patient', ...data };
      } else if (formData.role === 'ambulance') {
        const demoDrivers = [
          { username: 'driver1@hospital.com', password: 'driver123', name: 'Ravi Kumar', vehicle: 'Ambulance A1', id: 'driver-001' },
          { username: 'driver2@hospital.com', password: 'driver123', name: 'Priya Sharma', vehicle: 'Ambulance A2', id: 'driver-002' },
          { username: 'driver3@hospital.com', password: 'driver123', name: 'Amit Patel', vehicle: 'Ambulance A3', id: 'driver-003' }
        ];
        const validDriver = demoDrivers.find(
          driver => driver.username === formData.username && driver.password === formData.password
        );
        if (validDriver) userData = { role: 'ambulance', ...validDriver };
      }

      if (!userData) throw new Error('Invalid credentials for selected role');

      localStorage.setItem('token', `${formData.role}-token-${Date.now()}`);
      localStorage.setItem('user', JSON.stringify(userData));
      
      alert(`✅ Welcome ${userData.name}`);
      
      const routes = {
        admin: '/admin',
        doctor: '/doctor',
        assistant: '/assistant-dashboard',
        lab: '/lab',
        pharmacy: '/pharmacy',
        patient: '/patient',
        ambulance: '/ambulance'
      };
      navigate(routes[userData.role], { replace: true });

    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500">
      <div className="max-w-md w-full bg-white/95 backdrop-blur-xl rounded-3xl p-10 shadow-2xl border border-white/50">
        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-6 py-4 rounded-2xl mb-8 text-center font-semibold animate-pulse">
            {error}
          </div>
        )}
        
        <div className="text-center mb-10">
          <div className="w-24 h-24 bg-gradient-to-r from-indigo-500 to-purple-600 mx-auto rounded-3xl flex items-center justify-center shadow-2xl mb-6">
            <span className="text-4xl">🔐</span>
          </div>
          <h2 className="text-4xl font-bold text-gray-900 mb-3">Hospital Login</h2>
          <p className="text-xl text-gray-600">Select your role below</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-6">
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-3">Role *</label>
            <select
              value={formData.role}
              onChange={(e) => setFormData({ ...formData, role: e.target.value })}
              className="w-full p-5 border-2 border-gray-200 rounded-2xl focus:ring-4 focus:ring-indigo-200 focus:border-indigo-500 text-lg font-semibold"
              required
              disabled={loading}
            >
              <option value="">Select Role</option>
              <option value="admin">Admin</option>
              <option value="doctor">Doctor</option>
              <option value="assistant">Assistant Doctor</option>
              <option value="lab">Lab</option>
              <option value="pharmacy">Pharmacy</option>
              <option value="patient">Patient</option>
              <option value="ambulance">Ambulance Driver</option>
            </select>
          </div>

          {/* ✅ LAB SECTION - IMPROVED */}
          {formData.role === 'lab' && (
            <div className="bg-gradient-to-r from-emerald-50 to-teal-50 border-4 border-emerald-300 rounded-3xl p-6 mb-6 shadow-xl animate-pulse">
              <div className="flex items-center gap-3 mb-4">
                <span className="text-2xl">🧪</span>
                <h3 className="text-2xl font-bold text-emerald-900">Lab Login</h3>
              </div>
              
              {fetchingLabs ? (
                <div className="flex items-center justify-center py-8">
                  <div className="w-8 h-8 border-2 border-emerald-200 border-t-emerald-500 rounded-full animate-spin"></div>
                  <span className="ml-3 text-emerald-600 font-semibold">Loading labs...</span>
                </div>
              ) : labNames.length === 0 ? (
                <div className="text-center py-8 text-emerald-600">
                  <p className="text-lg font-bold mb-2">No labs found</p>
                  <p className="text-sm">Ask Admin to add labs to database</p>
                </div>
              ) : (
                <>
                  <div className="bg-white/80 p-4 rounded-2xl border-2 border-emerald-200 mb-4">
                    <p className="font-bold text-emerald-800 mb-2 text-lg">🔑 Password: <code className="bg-emerald-200 px-3 py-1 rounded-xl font-bold text-emerald-900">lab123</code></p>
                    <p className="text-sm text-emerald-700">Use EXACT lab name from list below</p>
                  </div>
                  
                  <div className="max-h-40 overflow-y-auto bg-white/50 rounded-2xl p-4 border-2 border-emerald-200">
                    {labNames.map((lab, index) => (
                      <div key={index} className="flex items-center justify-between p-3 bg-gradient-to-r from-emerald-100 to-teal-100 rounded-xl mb-2 hover:shadow-md transition-all hover:bg-emerald-200">
                        <span className="font-semibold text-emerald-800">{lab.name}</span>
                        <span className="text-xs bg-emerald-200 text-emerald-800 px-2 py-1 rounded-full font-bold">lab123</span>
                      </div>
                    ))}
                  </div>
                  
                  <p className="text-xs text-emerald-600 mt-3 text-center font-medium">
                    Total: {labNames.length} labs • Password: lab123
                  </p>
                </>
              )}
            </div>
          )}

          {formData.role === 'admin' && (
            <div className="bg-gradient-to-r from-emerald-50 to-green-50 border-2 border-emerald-200 rounded-2xl p-5 mb-6 shadow-sm">
              <p className="font-bold text-emerald-800 mb-2">Admin Credentials</p>
              <code className="bg-emerald-100 text-emerald-800 px-4 py-2 rounded-xl block">admin@hospital.com / admin123</code>
            </div>
          )}

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-3">
              {formData.role === 'lab' ? 'Lab Name (exact from list)' : 'Username/Email'}
            </label>
            <input
              type="text"
              placeholder={
                formData.role === 'lab' ? (labNames[0]?.name || 'Apollo Diagnostics') :
                formData.role === 'ambulance' ? 'driver1@hospital.com' :
                formData.role === 'assistant' ? 'assistant@hospital.com' :
                formData.role === 'doctor' ? 'doctor@hospital.com' :
                'your@email.com'
              }
              value={formData.username}
              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
              className="w-full p-5 border-2 border-gray-200 rounded-2xl focus:ring-4 focus:ring-indigo-200 focus:border-indigo-500 text-lg shadow-sm"
              required
              disabled={loading}
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-3">Password</label>
            <input
              type="password"
              placeholder={
                formData.role === 'lab' ? 'lab123' :
                formData.role === 'ambulance' ? 'driver123' :
                formData.role === 'admin' ? 'admin123' :
                formData.role === 'pharmacy' ? 'pharma123' :
                'Enter your password'
              }
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="w-full p-5 border-2 border-gray-200 rounded-2xl focus:ring-4 focus:ring-indigo-200 focus:border-indigo-500 text-lg shadow-sm"
              required
              disabled={loading}
            />
          </div>

          <button
            type="submit"
            disabled={!formData.role || loading}
            className={`w-full py-5 px-8 rounded-3xl font-bold text-xl shadow-2xl transition-all text-white flex items-center justify-center space-x-3 ${
              !formData.role || loading
                ? 'bg-gray-400 cursor-not-allowed'
                : 'bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 hover:shadow-3xl hover:-translate-y-1'
            }`}
          >
            {loading ? (
              <>
                <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                <span>Logging in...</span>
              </>
            ) : (
              `Login as ${formData.role ? formData.role.toUpperCase() : 'User'}`
            )}
          </button>
        </form>

        <div className="text-center pt-8 border-t border-gray-200 text-sm mt-8">
          <p className="text-gray-600 font-semibold mb-2">
            🧪 Lab: Use EXACT name from list + password: <code className="bg-gray-200 px-2 py-1 rounded font-bold">lab123</code>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
