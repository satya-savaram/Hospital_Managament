import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../supabase';

const PatientQueue = () => {
  const [queue, setQueue] = useState([]);
  const [labs, setLabs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [doctorId, setDoctorId] = useState(null);
  const [now, setNow] = useState(Date.now());
  
  // LAB MODAL STATES
  const [showLabModal, setShowLabModal] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [selectedTests, setSelectedTests] = useState({});

  const user = JSON.parse(localStorage.getItem('user') || '{}');

  // INIT DOCTOR + FETCH LABS
  useEffect(() => {
    const initDoctor = async () => {
      const { data: doctor } = await supabase
        .from('doctors')
        .select('id')
        .eq('email', user.email)
        .single();
      setDoctorId(doctor?.id);
      setLoading(false);
    };
    initDoctor();
    fetchLabs();
  }, []);

  // FETCH ALL LABS
  const fetchLabs = async () => {
    const { data } = await supabase.from('labs').select('*');
    setLabs(data || []);
  };

  // LIVE QUEUE
  const fetchQueue = async () => {
    if (!doctorId) return;
    const { data } = await supabase
      .from('patient_queue')
      .select('*, patients(name)')
      .eq('doctor_id', doctorId)
      .in('status', [
        'waiting',
        'called',
        'emergency',
        'lab_pending',
        'completed_15min'
      ])
      .order('position');
    setQueue(data || []);
  };

  useEffect(() => {
    fetchQueue();
    const interval = setInterval(() => {
      setNow(Date.now());
      fetchQueue();
    }, 1000);
    return () => clearInterval(interval);
  }, [doctorId, now]);

  // OPEN LAB MODAL
  const openLabModal = (patient) => {
    setSelectedPatient(patient);
    setSelectedTests({});
    setShowLabModal(true);
  };

  // LAB REQUEST
  const submitLabRequest = async () => {
    const allSelectedTests = [];

    Object.keys(selectedTests).forEach(labId => {
      selectedTests[labId]?.forEach(test => allSelectedTests.push(test));
    });

    if (allSelectedTests.length === 0) {
      alert('Select at least one test');
      return;
    }

    await supabase
      .from('patient_queue')
      .update({ status: 'lab_pending' })
      .eq('id', selectedPatient.id);

    await supabase.from('lab_requests').insert([{
      patient_queue_id: selectedPatient.id,
      patient_id: selectedPatient.patient_id,
      doctor_id: doctorId,
      tests_ordered: allSelectedTests,
      status: 'pending'
    }]);

    alert(`${allSelectedTests.length} tests sent to lab`);
    setShowLabModal(false);
    fetchQueue();
  };

  // TOGGLE TEST
  const toggleTest = (labId, test) => {
    setSelectedTests(prev => {
      const labTests = prev[labId] || [];
      const newLabTests = labTests.includes(test)
        ? labTests.filter(t => t !== test)
        : [...labTests, test];
      
      return { ...prev, [labId]: newLabTests };
    });
  };

  if (loading) return <div className="p-8">Loading...</div>;

  return (
    <div className="p-8 max-w-6xl mx-auto">
      {/* HEADER */}
      <div className="flex justify-between items-center mb-12">
        <div>
          <h1 className="text-4xl font-bold text-gray-900">Patient Queue</h1>
          <p className="text-xl text-gray-600 mt-2">
            Live • {labs.length} labs available
          </p>
        </div>
        <Link
          to="/doctor"
          className="px-8 py-3 bg-indigo-600 text-white font-bold rounded-2xl"
        >
          Back to Dashboard
        </Link>
      </div>

      {/* QUEUE TABLE */}
      <div className="bg-white rounded-3xl shadow-xl overflow-hidden mb-8">
        <table className="w-full">
          <thead className="bg-gradient-to-r from-indigo-600 to-purple-700 text-white">
            <tr>
              <th className="px-8 py-6">#</th>
              <th className="px-8 py-6">Patient</th>
              <th className="px-8 py-6">Status</th>
              <th className="px-8 py-6">Actions</th>
            </tr>
          </thead>
          <tbody>
            {queue.map((patient) => (
              <tr key={patient.id} className="border-t hover:bg-gray-50">
                <td className="px-8 py-6 font-bold text-2xl text-indigo-600">
                  {patient.position || queue.indexOf(patient) + 1}
                </td>
                <td className="px-8 py-6 font-bold">
                  {patient.patients?.name}
                </td>
                <td className="px-8 py-6">
                  <span
                    className={`px-4 py-2 rounded-full text-sm font-bold ${
                      patient.status === 'lab_pending'
                        ? 'bg-purple-100 text-purple-800'
                        : patient.status === 'emergency'
                        ? 'bg-red-100 text-red-800'
                        : 'bg-gray-100 text-gray-800'
                    }`}
                  >
                    {patient.status.toUpperCase()}
                  </span>
                </td>
                <td className="px-8 py-6">
                  <div className="flex gap-2">
                    <button
                      onClick={() => openLabModal(patient)}
                      className="px-4 py-2 bg-purple-500 hover:bg-purple-600 text-white font-bold rounded-xl shadow-md transition-all"
                      disabled={patient.status === 'lab_pending'}
                    >
                      Lab
                    </button>
                    <button className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl">
                      Complete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* LAB SELECTION MODAL */}
      {showLabModal && selectedPatient && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 p-8 z-10">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-3xl font-bold text-gray-900 mb-1">
                    Lab Tests for {selectedPatient.patients?.name}
                  </h2>
                  <p className="text-xl text-gray-600">
                    Queue #{selectedPatient.position || 1}
                  </p>
                </div>
                <button
                  onClick={() => setShowLabModal(false)}
                  className="text-3xl font-bold text-gray-500 hover:text-gray-700"
                >
                  X
                </button>
              </div>
              <div className="mt-4 flex gap-4 text-sm">
                <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full font-medium">
                  {Object.values(selectedTests).flat().length} tests selected
                </span>
                <button
                  onClick={submitLabRequest}
                  className="px-6 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl"
                >
                  Send to Lab
                </button>
              </div>
            </div>

            <div className="p-8 space-y-6 pb-20">
              {labs.map((lab) => (
                <div
                  key={lab.id}
                  className="border-2 border-purple-100 rounded-3xl p-6 bg-gradient-to-r from-purple-50 to-indigo-50"
                >
                  <h3 className="text-2xl font-bold text-gray-900 mb-4">
                    {lab.name}
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {lab.available_tests.map((test, index) => (
                      <label
                        key={`${lab.id}-${index}`}
                        className="flex items-center p-4 bg-white rounded-xl cursor-pointer border"
                      >
                        <input
                          type="checkbox"
                          checked={
                            selectedTests[lab.id]?.includes(test) || false
                          }
                          onChange={() => toggleTest(lab.id, test)}
                          className="mr-4"
                        />
                        {test}
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PatientQueue;
