import { useState, useEffect } from 'react';
import { supabase } from '../../supabase';

const PatientDashboard = () => {
  const [doctors, setDoctors] = useState([]);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [doctorSlots, setDoctorSlots] = useState([]);
  const [patientQueue, setPatientQueue] = useState([]);
  const [myPosition, setMyPosition] = useState(null);
  const [loading, setLoading] = useState(true);

  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const patientId = user.id;

  useEffect(() => {
    fetchAllDoctors();
    const interval = setInterval(fetchMyQueue, 10000);
    return () => clearInterval(interval);
  }, []);

  const fetchAllDoctors = async () => {
    const { data } = await supabase.from('doctors').select('*').order('name');
    setDoctors(data || []);
    setLoading(false);
  };

  const selectDoctor = async (doctor) => {
    setSelectedDoctor(doctor);
    setDoctorSlots([]);
    const today = new Date().toISOString().split('T')[0];

    const { data } = await supabase
      .from('doctor_schedules')
      .select('*')
      .eq('doctor_id', doctor.id)
      .eq('date', today)
      .eq('is_available', true);

    setDoctorSlots(data || []);
  };

  const bookAppointment = async (slot) => {
    try {
      const { data: existing } = await supabase
        .from('patient_queue')
        .select('*')
        .eq('patient_id', patientId)
        .in('status', ['waiting', 'lab_pending', 'completed_15min'])
        .maybeSingle();

      if (existing) {
        alert('Already in queue for this doctor!');
        return;
      }

      const { data: currentQueue } = await supabase
        .from('patient_queue')
        .select('*')
        .eq('doctor_id', selectedDoctor.id)
        .in('status', ['waiting', 'lab_pending', 'completed_15min']);

      const position = (currentQueue?.length || 0) + 1;
      const waitMinutes = (position - 1) * 15;
      const appointmentTime = new Date(Date.now() + waitMinutes * 60000);

      const { error } = await supabase
        .from('patient_queue')
        .insert([
          {
            patient_id: patientId,
            doctor_id: selectedDoctor.id,
            slot_type: slot.slot_type,
            status: 'waiting',
            position: position,
            appointment_time: appointmentTime.toISOString(),
          },
        ]);

      if (error) {
        alert('Booking failed: ' + error.message);
        return;
      }

      alert(
        `Booked ${slot.slot_type}!\nPosition: #${position}\nEst: ${appointmentTime.toLocaleTimeString()}`
      );
      fetchMyQueue();
      setDoctorSlots([]);
    } catch (err) {
      console.error('Booking error:', err);
      alert('Booking failed: ' + err.message);
    }
  };

  const fetchMyQueue = async () => {
    if (!patientId) return;

    const { data: myQueue } = await supabase
      .from('patient_queue')
      .select(`
        *,
        doctors(name, specialty),
        patients(name)
      `)
      .eq('patient_id', patientId)
      .in('status', ['waiting', 'lab_pending', 'completed_15min'])
      .maybeSingle();

    if (myQueue) {
      const { doctor_id } = myQueue;

      const { data: allQueue } = await supabase
        .from('patient_queue')
        .select(`
          *,
          patients(name),
          doctors(name, specialty)
        `)
        .eq('doctor_id', doctor_id)
        .in('status', ['waiting', 'lab_pending', 'completed_15min'])
        .order('created_at');

      const top10Queue = (allQueue || []).slice(0, 10);
      const myPositionIndex = top10Queue.findIndex(
        (q) => q.patient_id === patientId
      );

      setPatientQueue(top10Queue);
      setMyPosition(myPositionIndex !== -1 ? myPositionIndex + 1 : null);
      setSelectedDoctor(myQueue.doctors);
    } else {
      setPatientQueue([]);
      setMyPosition(null);
    }
  };

  const leaveQueue = async () => {
    const myQueueItem = patientQueue.find((q) => q.patient_id === patientId);
    if (myQueueItem) {
      await supabase.from('patient_queue').delete().eq('id', myQueueItem.id);
      setPatientQueue([]);
      setMyPosition(null);
      alert('Left queue successfully!');
    }
  };

  if (loading && !doctors.length) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 to-teal-100">
        <div className="text-center">
          <div className="w-20 h-20 border-4 border-emerald-200 border-t-emerald-500 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-xl text-gray-600">Loading Patient Dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-7xl mx-auto bg-gradient-to-br from-emerald-50 to-teal-100 min-h-screen">
      {/* HEADER */}
      <div className="text-center mb-12">
        <div className="inline-flex items-center bg-gradient-to-r from-emerald-500 to-teal-600 text-white px-8 py-4 rounded-3xl shadow-2xl mb-6">
          <div>
            <h1 className="text-4xl font-bold">Patient Dashboard</h1>
            <p className="text-xl opacity-90">Welcome, {user.name}</p>
          </div>
        </div>
      </div>

      {/* DOCTORS LIST */}
      <div className="mb-16">
        <h2 className="text-4xl font-bold mb-12 text-center">Select Doctor</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {doctors.map((doctor) => (
            <div
              key={doctor.id}
              onClick={() => selectDoctor(doctor)}
              className="bg-white p-8 rounded-3xl shadow-xl cursor-pointer transition-all hover:shadow-2xl hover:-translate-y-2 border-4 border-transparent hover:border-emerald-300 group"
            >
              <div className="w-24 h-24 bg-gradient-to-r from-emerald-500 to-teal-600 rounded-3xl flex items-center justify-center mx-auto mb-6 text-white text-3xl font-bold shadow-2xl">
                {doctor.name
                  .split(' ')
                  .map((n) => n[0])
                  .join('')}
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-3 text-center">
                {doctor.name}
              </h3>
              <p className="text-xl font-semibold text-emerald-600 mb-6 text-center bg-emerald-100 px-4 py-2 rounded-xl inline-block">
                {doctor.specialty}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* DOCTOR SLOTS */}
      {selectedDoctor && doctorSlots.length > 0 && (
        <div className="bg-white p-12 rounded-3xl shadow-2xl mb-16 border-4 border-emerald-200 max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-5xl font-bold text-gray-900 mb-4">
              Dr. {selectedDoctor.name}
            </h2>
            <p className="text-3xl font-semibold text-emerald-600 mb-2">
              {selectedDoctor.specialty}
            </p>
          </div>

          <h3 className="text-4xl font-bold mb-12 text-center">
            Available Slots Today
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {doctorSlots.map((slot, index) => (
              <div
                key={index}
                className="group bg-gradient-to-br from-emerald-50 to-green-50 p-8 rounded-3xl border-4 border-emerald-200 hover:shadow-2xl hover:-translate-y-2 transition-all cursor-pointer"
              >
                <h4 className="text-3xl font-bold text-gray-900 mb-6 text-center capitalize">
                  {slot.slot_type}
                </h4>
                <div className="text-center mb-8">
                  <p className="text-4xl font-bold text-emerald-700">
                    {slot.start_time} - {slot.end_time}
                  </p>
                </div>

                <button
                  onClick={() => bookAppointment(slot)}
                  className="w-full bg-gradient-to-r from-emerald-500 to-green-600 text-white py-5 px-8 rounded-3xl font-bold text-xl shadow-2xl hover:shadow-3xl hover:-translate-y-1 transition-all group-hover:bg-emerald-600"
                >
                  Book Appointment
                  <span className="block text-lg mt-2 opacity-90">
                    +15min queue time
                  </span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MY QUEUE */}
      {patientQueue.length > 0 && myPosition && (
        <div className="bg-gradient-to-r from-orange-50 to-red-100 p-10 rounded-3xl shadow-2xl border-4 border-orange-300 mb-12 max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-12">
            <h2 className="text-5xl font-bold">
              Your Position: <span className="text-6xl text-orange-600">#{myPosition}</span>
            </h2>
            <div className="flex items-center space-x-4 text-2xl font-bold text-green-600">
              <span>Live</span>
              <button
                onClick={leaveQueue}
                className="bg-red-500 text-white px-6 py-3 rounded-2xl font-bold hover:bg-red-600 shadow-xl transition-all ml-4"
              >
                Leave Queue
              </button>
            </div>
          </div>

          <div className="bg-white p-8 rounded-2xl shadow-xl mb-12 grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <h3 className="text-3xl font-bold mb-4">
                Dr. {selectedDoctor?.name}
              </h3>
              <p className="text-2xl mb-6">{selectedDoctor?.specialty}</p>
            </div>
            <div className="text-right">
              <span className="text-4xl font-bold text-orange-600 block mb-4">
                Wait: {(myPosition - 1) * 15} minutes
              </span>
            </div>
          </div>

          <h3 className="text-3xl font-bold mb-8">Current Queue (Top 10):</h3>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {patientQueue.map((queueItem, index) => {
              const isMe = queueItem.patient_id === patientId;
              const isLabPending = queueItem.status === 'lab_pending';
              const is15min = queueItem.status === 'completed_15min';

              return (
                <div
                  key={queueItem.id}
                  className={`p-10 rounded-3xl flex items-center space-x-8 transition-all shadow-2xl ${
                    isMe
                      ? 'bg-yellow-200 border-8 border-yellow-500 scale-105'
                      : isLabPending
                      ? 'bg-purple-100 border-6 border-purple-400'
                      : is15min
                      ? 'bg-gray-200 border-4 border-gray-400 opacity-75'
                      : index === 0
                      ? 'bg-emerald-100 border-8 border-emerald-500 scale-105'
                      : 'bg-gray-100 border-4 border-gray-300 hover:shadow-2xl hover:scale-[1.02]'
                  }`}
                >
                  <div
                    className={`w-28 h-28 rounded-3xl flex items-center justify-center text-4xl font-bold flex-shrink-0 ${
                      isMe
                        ? 'bg-yellow-500 text-white'
                        : isLabPending
                        ? 'bg-purple-500 text-white'
                        : is15min
                        ? 'bg-gray-500 text-white'
                        : index === 0
                        ? 'bg-emerald-500 text-white'
                        : 'bg-gray-500 text-white'
                    }`}
                  >
                    {isMe
                      ? 'YOU'
                      : isLabPending
                      ? 'LAB'
                      : is15min
                      ? '15m'
                      : index === 0
                      ? 'NEXT'
                      : index + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-bold text-4xl mb-4 truncate">
                      {queueItem.patients?.name || 'Loading...'}
                    </h4>
                    <p className="text-2xl text-gray-600 mb-4">
                      {isLabPending
                        ? 'Lab Test Pending'
                        : is15min
                        ? 'Doctor Complete - 15min left'
                        : `Est. time: ${index * 15} min`}
                    </p>
                    {index === 0 && !isLabPending && !is15min && (
                      <span className="px-8 py-4 bg-emerald-200 text-emerald-800 rounded-3xl font-bold text-2xl inline-block shadow-xl">
                        NEXT PATIENT
                      </span>
                    )}
                    {isMe && (
                      <span className="px-8 py-4 bg-yellow-200 text-yellow-800 rounded-3xl font-bold text-2xl inline-block shadow-xl ml-6">
                        THAT'S YOU
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {!patientQueue.length && !loading && !doctorSlots.length && (
        <div className="text-center py-32 bg-white rounded-3xl shadow-2xl max-w-4xl mx-auto">
          <div className="w-32 h-32 bg-gray-100 rounded-3xl flex items-center justify-center mx-auto mb-12">
            <span className="text-6xl">No Appointments</span>
          </div>
          <h3 className="text-4xl font-bold text-gray-700 mb-6">
            No appointments booked
          </h3>
          <p className="text-2xl text-gray-500 mb-12">
            Click any doctor above to see available slots and book your
            appointment!
          </p>
        </div>
      )}
    </div>
  );
};

export default PatientDashboard;
