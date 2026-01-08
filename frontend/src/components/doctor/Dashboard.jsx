import { useState, useEffect } from 'react';
import { supabase } from '../../supabase';

const DoctorDashboard = () => {
  const [patientQueue, setPatientQueue] = useState([]);
  const [todaySchedules, setTodaySchedules] = useState([]);
  const [doctorId, setDoctorId] = useState(null);
  const [loading, setLoading] = useState(true);
  
  // 🆕 LAB MODAL STATES - ADDED LAB SELECTION
  const [labs, setLabs] = useState([]);
  const [showLabModal, setShowLabModal] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [selectedTests, setSelectedTests] = useState({});
  const [selectedLabName, setSelectedLabName] = useState(''); // ✅ NEW: Selected lab name
  
  // 🆕 ASSISTANT ASSIGNMENTS
  const [assistantAssignments, setAssistantAssignments] = useState([]);
  
  const [morning, setMorning] = useState({ start: '09:00', end: '11:59' });
  const [afternoon, setAfternoon] = useState({ start: '12:00', end: '18:00' });
  const [night, setNight] = useState({ start: '18:00', end: '22:00' });
  
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  useEffect(() => {
    initDoctor();
    const interval = setInterval(() => {
      if (doctorId) {
        fetchPatientQueue(doctorId);
        fetchAssistantAssignments(doctorId);
      }
    }, 10000);
    return () => clearInterval(interval);
  }, [doctorId]);

  // 🆕 FETCH ASSISTANT ASSIGNMENTS
  const fetchAssistantAssignments = async (docId) => {
    try {
      const { data, error } = await supabase
        .from('doctors_assignments')
        .select('*')
        .eq('doctor_id', docId)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      setAssistantAssignments(data || []);
    } catch (error) {
      console.error('Error fetching assistant assignments:', error);
    }
  };

  // 🆕 EMERGENCY BUTTON - DELAY FIRST WAITING PATIENT BY 30 MINS
  const handleEmergency = async (assignmentId) => {
    if (confirm('🚨 EMERGENCY! Delay first waiting patient by 30 minutes?')) {
      try {
        // Find first waiting patient
        const waitingPatient = patientQueue.find(q => q.status === 'waiting');
        
        if (waitingPatient) {
         // Add 30 minutes to created_at
         const currentTime = new Date(waitingPatient.created_at);
         const delayedTime = new Date(currentTime.getTime() + 30 * 60 * 1000);
         
         await supabase
           .from('patient_queue')
           .update({ 
             created_at: delayedTime.toISOString(),
             status: 'delayed_emergency' // Mark as delayed for emergency
           })
           .eq('id', waitingPatient.id);
         
         // Mark assignment as handled
         await supabase
           .from('doctors_assignments')
           .update({ handled: true })
           .eq('id', assignmentId);
         
         alert('✅ Emergency patient prioritized! First waiting patient delayed 30 mins ⏳');
         fetchPatientQueue(doctorId);
         fetchAssistantAssignments(doctorId);
       } else {
         alert('ℹ️ No waiting patients to delay');
       }
      } catch (error) {
        console.error('Emergency error:', error);
        alert('❌ Emergency action failed');
      }
    }
  };

  // 🆕 FETCH LABS
  const fetchLabs = async () => {
    const { data } = await supabase.from('labs').select('*');
    setLabs(data || []);
  };

  const initDoctor = async () => {
    let docId = user.id;
    if (!docId && user.email) {
      const { data } = await supabase
        .from('doctors')
        .select('id')
        .eq('email', user.email)
        .single();
      docId = data?.id;
    }
    
    if (docId) {
      setDoctorId(docId);
      await Promise.all([
        fetchTodaySchedules(docId),
        fetchPatientQueue(docId),
        fetchAssistantAssignments(docId),
        fetchLabs()
      ]);
    }
    setLoading(false);
  };

  // ✅ FIXED: Show waiting + lab_pending + completed_15min
  const fetchPatientQueue = async (docId) => {
    const { data } = await supabase
      .from('patient_queue')
      .select(`
        *, 
        patients (
          id, name, email, phone, age
        )
      `)
      .eq('doctor_id', docId)
      .in('status', ['waiting', 'lab_pending', 'completed_15min', 'delayed_emergency'])
      .order('created_at', { ascending: false });
    
    setPatientQueue(data || []);
  };

  const fetchTodaySchedules = async (docId) => {
    const today = new Date().toISOString().split('T')[0];
    const { data } = await supabase
      .from('doctor_schedules')
      .select('*')
      .eq('doctor_id', docId)
      .eq('date', today)
      .order('slot_type');
    
    setTodaySchedules(data || []);
    
    data?.forEach(schedule => {
      if (schedule.slot_type === 'morning') setMorning({ start: schedule.start_time, end: schedule.end_time });
      if (schedule.slot_type === 'afternoon') setAfternoon({ start: schedule.start_time, end: schedule.end_time });
      if (schedule.slot_type === 'night') setNight({ start: schedule.start_time, end: schedule.end_time });
    });
  };

  const saveSlot = async (slotType, startTime, endTime) => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const { error } = await supabase
        .from('doctor_schedules')
        .upsert({
          doctor_id: doctorId,
          slot_type: slotType,
          start_time: startTime,
          end_time: endTime,
          date: today,
          is_available: true
        }, { onConflict: 'doctor_id,date,slot_type' });
      
      if (!error) {
        alert(`✅ ${slotType.toUpperCase()} slot saved!`);
        fetchTodaySchedules(doctorId);
      }
    } catch (error) {
      alert('❌ Save failed');
    }
  };

  // ✅ FIXED: 15min Timer on Complete
  const completePatient = async (queueId) => {
    if (confirm('Mark patient as completed? (Shows 15min more in queue)')) {
      await supabase.from('patient_queue').update({ 
        status: 'completed_15min' 
      }).eq('id', queueId);
      
      setTimeout(async () => {
        await supabase.from('patient_queue').update({ 
          status: 'completed'
        }).eq('id', queueId);
        fetchPatientQueue(doctorId);
      }, 15 * 60 * 1000);
      
      alert('✅ Patient completed! ⏳ Shows 15min more in queue');
      fetchPatientQueue(doctorId);
    }
  };

  // 🆕 OPEN LAB MODAL
  const openLabModal = (patient) => {
    setSelectedPatient(patient);
    setSelectedTests({});
    setSelectedLabName(''); // ✅ Reset lab selection
    setShowLabModal(true);
  };

  // ✅ NEW: SELECT LAB NAME CHECKBOX
  const selectLab = (labName) => {
    setSelectedLabName(labName === selectedLabName ? '' : labName);
  };

  // 🆕 TOGGLE TEST
  const toggleTest = (labId, test) => {
    setSelectedTests(prev => {
      const labTests = prev[labId] || [];
      const newLabTests = labTests.includes(test)
        ? labTests.filter(t => t !== test)
        : [...labTests, test];
      return { ...prev, [labId]: newLabTests };
    });
  };

  // 🆕 SUBMIT LAB REQUEST - ✅ NOW WITH SELECTED LAB NAME
  const submitLabRequest = async () => {
    const allSelectedTests = Object.values(selectedTests).flat();
    
    if (!selectedLabName) {
      alert('⚠️ Please select a lab first!');
      return;
    }
    
    if (allSelectedTests.length === 0) {
      alert('Select at least 1 test!');
      return;
    }

    try {
      console.log('🔍 Submitting lab request:', {
        patientQueueId: selectedPatient.id,
        patientId: selectedPatient.patients?.id,
        doctorId,
        labName: selectedLabName,      // ✅ Selected lab
        tests: allSelectedTests
      });

      // ✅ Step 1: Update patient queue status to lab_pending
      const { error: queueError } = await supabase
        .from('patient_queue')
        .update({ status: 'lab_pending' })
        .eq('id', selectedPatient.id);

      if (queueError) {
        console.error('Queue update error:', queueError);
        throw new Error('Failed to update patient status');
      }

      // ✅ Step 2: Insert lab request WITH SELECTED LAB NAME
      const labRequestData = {
        patient_queue_id: selectedPatient.id,
        patient_id: selectedPatient.patients.id,
        doctor_id: doctorId,
        lab_name: selectedLabName,     // ✅ STORED IN DATABASE
        tests_ordered: allSelectedTests,
        status: 'pending',
        created_at: new Date().toISOString()
      };

      console.log('📤 Inserting lab request:', labRequestData);

      const { error: insertError, data: insertedData } = await supabase
        .from('lab_requests')
        .insert([labRequestData])
        .select()
        .single();

      if (insertError) {
        console.error('Lab insert error:', insertError);
        throw new Error(`Failed to create lab request: ${insertError.message}`);
      }

      console.log('✅ Lab request SUCCESS:', insertedData);
      alert(`${allSelectedTests.length} tests sent to ${selectedLabName}! ✅`);
      
      setShowLabModal(false);
      setSelectedTests({});
      setSelectedLabName('');
      fetchPatientQueue(doctorId);
      
    } catch (error) {
      console.error('❌ Lab request FAILED:', error);
      alert(`❌ Failed to send tests: ${error.message}`);
    }
  };

  const slots = [
    { type: 'morning', emoji: '🌅', title: 'Morning', state: morning, setState: setMorning, save: () => saveSlot('morning', morning.start, morning.end) },
    { type: 'afternoon', emoji: '☀️', title: 'Afternoon', state: afternoon, setState: setAfternoon, save: () => saveSlot('afternoon', afternoon.start, afternoon.end) },
    { type: 'night', emoji: '🌙', title: 'Night', state: night, setState: setNight, save: () => saveSlot('night', night.start, night.end) }
  ];

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="text-center">
          <div className="w-20 h-20 border-4 border-blue-200 border-t-blue-500 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-xl text-gray-600">Loading Doctor Dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-7xl mx-auto bg-gradient-to-br from-blue-50 to-indigo-100 min-h-screen">
      <div className="text-center mb-12">
        <div className="inline-flex items-center bg-gradient-to-r from-blue-500 to-indigo-600 text-white px-8 py-4 rounded-3xl shadow-2xl mb-6">
          <span className="text-3xl mr-4"></span>
          <div>
            <h1 className="text-4xl font-bold">Doctor Dashboard</h1>
            <p className="text-xl opacity-90">Dr. {user.name}</p>
          </div>
        </div>
        <p className="text-2xl text-gray-600">
          {patientQueue.filter(q => q.status === 'waiting').length} waiting | 
          {patientQueue.filter(q => q.status === 'lab_pending').length} lab | 
          {patientQueue.filter(q => q.status === 'completed_15min').length} 15min | 
          {assistantAssignments.length} assistant | ↻ Live
        </p>
      </div>

      {/* 🆕 ASSISTANT ASSIGNMENTS SECTION */}
      {assistantAssignments.length > 0 && (
        <div className="bg-gradient-to-r from-indigo-50 to-purple-100 p-8 rounded-3xl shadow-2xl border-4 border-indigo-200 mb-12">
          <h2 className="text-4xl font-bold mb-8 flex items-center gap-4">
            🩺 Assistant Assignments ({assistantAssignments.length})
            <button 
              onClick={() => fetchAssistantAssignments(doctorId)}
              className="px-6 py-2 bg-indigo-500 hover:bg-indigo-600 text-white rounded-2xl font-bold ml-auto shadow-lg hover:shadow-xl transition-all text-sm"
            >
              🔄 Refresh
            </button>
          </h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {assistantAssignments.slice(0, 9).map((assignment) => (
              <div key={assignment.id} className="bg-white p-8 rounded-3xl border-4 border-indigo-200 hover:shadow-2xl hover:border-indigo-400 transition-all hover:-translate-y-1 group relative">
                <div className="flex items-start justify-between mb-6">
                  <div className="w-16 h-16 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-2xl flex items-center justify-center text-white font-bold text-xl shadow-xl group-hover:scale-110 transition-all">
                    🩺
                  </div>
                  <span className="px-4 py-2 bg-indigo-200 text-indigo-800 text-sm font-bold rounded-xl">
                    New Assignment
                  </span>
                </div>
                
                <h3 className="text-2xl font-black text-gray-900 mb-4 group-hover:text-indigo-700 transition-all">
                  {assignment.patient_name}
                </h3>
                
                <div className="bg-indigo-100 p-4 rounded-2xl mb-6">
                  <p className="text-xl font-semibold text-indigo-800">
                    🏠 {assignment.room_no}
                  </p>
                </div>
                
                <p className="text-sm text-gray-500 mb-6">
                  📅 {new Date(assignment.created_at).toLocaleString()}
                </p>
                
                {/* 🆕 EMERGENCY BUTTON */}
                <div className="flex gap-3 pt-4 border-t-2 border-indigo-200">
                  <button
                    onClick={() => handleEmergency(assignment.id)}
                    className="flex-1 bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-600 hover:to-orange-600 text-white font-bold py-3 px-4 rounded-2xl shadow-xl hover:shadow-2xl transition-all text-sm animate-pulse border-2 border-red-400"
                  >
                    🚨 EMERGENCY
                  </button>
                  <button
                    onClick={() => {
                      supabase.from('doctors_assignments').update({ handled: true }).eq('id', assignment.id);
                      fetchAssistantAssignments(doctorId);
                    }}
                    className="px-4 py-3 bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold rounded-2xl transition-all shadow-md hover:shadow-lg text-sm"
                  >
                    ✓ Seen
                  </button>
                </div>
              </div>
            ))}
          </div>
          
          {assistantAssignments.length > 9 && (
            <div className="text-center mt-8 p-8 bg-indigo-50 rounded-2xl">
              <p className="text-xl text-indigo-600 font-bold">
                +{assistantAssignments.length - 9} more assignments
              </p>
            </div>
          )}
        </div>
      )}

      {/* SCHEDULE SLOTS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-12">
        {slots.map((slot, index) => {
          const isActive = todaySchedules.find(s => s.slot_type === slot.type);
          return (
            <div key={index} className={`bg-white p-8 rounded-3xl shadow-xl border-4 transition-all hover:shadow-2xl ${
              isActive ? 'border-emerald-400 bg-emerald-50' : 'border-gray-200 hover:border-blue-400'
            }`}>
              <div className="text-center mb-8">
                <div className={`w-24 h-24 mx-auto rounded-3xl flex items-center justify-center text-4xl mb-4 shadow-2xl ${
                  isActive ? 'bg-emerald-500' : 'bg-gradient-to-r from-blue-500 to-indigo-600'
                } text-white`}>
                  {slot.emoji}
                </div>
                <h3 className="text-2xl font-bold text-gray-900 capitalize">{slot.title}</h3>
              </div>
              <div className="space-y-4 mb-8">
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">Start Time</label>
                  <input
                    type="time"
                    value={slot.state.start}
                    onChange={(e) => slot.setState({ ...slot.state, start: e.target.value })}
                    className="w-full p-4 border-2 border-gray-200 rounded-2xl focus:ring-4 focus:ring-blue-200 focus:border-blue-500 text-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">End Time</label>
                  <input
                    type="time"
                    value={slot.state.end}
                    onChange={(e) => slot.setState({ ...slot.state, end: e.target.value })}
                    className="w-full p-4 border-2 border-gray-200 rounded-2xl focus:ring-4 focus:ring-blue-200 focus:border-blue-500 text-lg"
                  />
                </div>
              </div>
              <button
                onClick={slot.save}
                className={`w-full py-4 px-6 rounded-2xl font-bold text-lg shadow-xl transition-all ${
                  isActive
                    ? 'bg-emerald-500 text-white hover:bg-emerald-600'
                    : 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white hover:from-blue-600 hover:to-indigo-700'
                }`}
              >
                {isActive ? ' Active' : ' Save Slot'}
              </button>
            </div>
          );
        })}
      </div>

      {/* PATIENT QUEUE */}
      <div className="bg-gradient-to-r from-orange-50 to-red-100 p-8 rounded-3xl shadow-2xl border-4 border-orange-200">
        <h2 className="text-4xl font-bold mb-12 flex items-center">
          Patient Queue 
          <span className="ml-4 text-2xl font-bold text-green-600 animate-pulse">↻ Live</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          <div className="bg-emerald-500 text-white p-8 rounded-3xl text-center shadow-2xl">
            <p className="text-4xl font-bold">{patientQueue.filter(q => q.status === 'waiting').length}</p>
            <p className="text-xl opacity-90">Waiting</p>
          </div>
          <div className="bg-purple-500 text-white p-8 rounded-3xl text-center shadow-2xl">
            <p className="text-4xl font-bold">{patientQueue.filter(q => q.status === 'lab_pending').length}</p>
            <p className="text-xl opacity-90">Lab Pending</p>
          </div>
          <div className="bg-gray-500 text-white p-8 rounded-3xl text-center shadow-2xl">
            <p className="text-4xl font-bold">{patientQueue.filter(q => q.status === 'completed_15min').length}</p>
            <p className="text-xl opacity-90">15min Timer</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {patientQueue.slice(0, 10).map((item, index) => {
            const patient = item.patients;
            const isNext = index === 0 && item.status === 'waiting';
            const is15min = item.status === 'completed_15min';
            const isDelayed = item.status === 'delayed_emergency';
            
            return (
              <div key={item.id} className={`p-8 rounded-3xl flex items-center justify-between shadow-2xl transition-all ${
                item.status === 'lab_pending' 
                  ? 'bg-purple-100 border-6 border-purple-400 animate-pulse' 
                  : is15min
                  ? 'bg-gray-200 border-4 border-gray-400 opacity-75' 
                  : isDelayed
                  ? 'bg-yellow-100 border-6 border-yellow-400 animate-pulse'
                  : isNext 
                  ? 'bg-emerald-100 border-6 border-emerald-400 scale-105 shadow-2xl' 
                  : 'bg-white border-2 border-gray-200 hover:shadow-xl hover:border-blue-300'
              }`}>
                <div className="flex items-center space-x-6 flex-1">
                  <div className={`w-20 h-20 rounded-2xl flex items-center justify-center text-2xl font-bold shadow-xl ${
                    item.status === 'lab_pending' ? 'bg-purple-500' :
                    is15min ? 'bg-gray-500' :
                    isDelayed ? 'bg-yellow-500' :
                    isNext ? 'bg-emerald-500' : 'bg-blue-500'
                  } text-white`}>
                    {item.status === 'lab_pending' ? '🧪' :
                     is15min ? '⏳' :
                     isDelayed ? '⚠️' :
                     isNext ? 'NEXT' : index + 1}
                  </div>
                  <div>
                    <h4 className="text-2xl font-bold text-gray-900">{patient?.name}</h4>
                    <p className="text-lg text-gray-600">{patient?.email}</p>
                    <p className="text-sm text-gray-500">
                      {isDelayed ? '🚨 Emergency Delay (30min)' :
                       is15min ? '⏳ 15min timer' : `Est: ${index * 15}min | ${item.slot_type}`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <span className={`px-4 py-2 rounded-2xl font-bold text-sm ${
                    item.status === 'lab_pending' ? 'bg-purple-200 text-purple-800' :
                    is15min ? 'bg-gray-300 text-gray-800' :
                    isDelayed ? 'bg-yellow-200 text-yellow-800' :
                    'bg-blue-200 text-blue-800'
                  }`}>
                    {item.status === 'delayed_emergency' ? 'DELAYED' :
                     item.status === 'completed_15min' ? '15MIN' :
                     item.status.replace('_', ' ').toUpperCase()}
                  </span>
                  {item.status === 'waiting' && !isDelayed && (
                    <>
                      {/* 🆕 LAB BUTTON */}
                      <button
                        onClick={() => openLabModal(item)}
                        className="bg-purple-500 hover:bg-purple-600 text-white px-6 py-3 rounded-2xl font-bold shadow-xl transition-all hover:shadow-2xl"
                      >
                        🧪 Lab Test
                      </button>
                      <button
                        onClick={() => completePatient(item.id)}
                        className="bg-emerald-500 hover:bg-emerald-600 text-white px-6 py-3 rounded-2xl font-bold shadow-xl transition-all hover:shadow-2xl"
                      >
                         Complete (15min)
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 🧪 LAB MODAL - ✅ LAB NAMES HAVE CHECKBOXES */}
      {showLabModal && selectedPatient && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="sticky top-0 bg-white border-b p-8">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-3xl font-bold"> Lab Tests: {selectedPatient.patients?.name}</h2>
                <button onClick={() => setShowLabModal(false)} className="text-3xl font-bold text-gray-500 hover:text-gray-700">✕</button>
              </div>
              <div className="flex gap-4 items-center">
                <span className={`px-4 py-2 rounded-xl font-bold ${
                  selectedLabName 
                    ? 'bg-emerald-100 text-emerald-800' 
                    : 'bg-gray-100 text-gray-600'
                }`}>
                  {selectedLabName || 'No lab selected'}
                </span>
                <span className="bg-blue-100 text-blue-800 px-4 py-2 rounded-xl font-bold">
                  {Object.values(selectedTests).flat().length} tests selected
                </span>
                <button 
                  onClick={submitLabRequest}
                  disabled={!selectedLabName || Object.values(selectedTests).flat().length === 0}
                  className="px-8 py-3 bg-emerald-600 text-white font-bold rounded-2xl shadow-xl hover:shadow-2xl disabled:opacity-50 transition-all"
                >
                  Send to Lab ({Object.values(selectedTests).flat().length})
                </button>
              </div>
            </div>

            {/* Labs + Tests - LAB NAMES HAVE CHECKBOXES */}
            <div className="p-8 space-y-6">
              {/* ✅ LAB SELECTION SECTION */}
              <div className="bg-gradient-to-r from-emerald-50 to-green-50 p-6 rounded-2xl border-2 border-emerald-200">
                <h3 className="text-xl font-bold text-emerald-800 mb-4">Select Lab:</h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {labs.map((lab) => (
                    <label key={lab.id} className={`p-4 rounded-xl cursor-pointer border-2 transition-all hover:shadow-md ${
                      selectedLabName === lab.name 
                        ? 'bg-emerald-500 text-white border-emerald-600 shadow-lg scale-105' 
                        : 'bg-white border-gray-200 hover:border-emerald-300 hover:bg-emerald-50'
                    }`}>
                      <input
                        type="checkbox"
                        checked={selectedLabName === lab.name}
                        onChange={() => selectLab(lab.name)}
                        className="w-5 h-5 text-emerald-600 rounded mr-3"
                      />
                      <span className="font-bold">{lab.name}</span>
                      <p className="text-xs opacity-75 mt-1">{lab.available_tests.length} tests</p>
                    </label>
                  ))}
                </div>
              </div>

              {/* ✅ TESTS SECTION */}
              <div>
                <h3 className="text-xl font-bold text-gray-800 mb-4">Select Tests:</h3>
                {labs.map((lab) => (
                  <div key={lab.id} className={`border-2 rounded-3xl p-6 mb-6 bg-gradient-to-r from-purple-50 to-indigo-50 ${
                    selectedLabName === lab.name ? 'border-emerald-400 bg-emerald-50' : 'border-gray-200 opacity-50'
                  }`}>
                    <div className="flex items-center justify-between mb-6 pb-4 border-b border-purple-200">
                      <div className="flex items-center space-x-4">
                        <div className="w-14 h-14 bg-gradient-to-r from-purple-500 to-indigo-600 rounded-2xl flex items-center justify-center text-white font-bold text-xl shadow-lg">
                          🧪
                        </div>
                        <h3 className="text-2xl font-bold text-purple-900">{lab.name}</h3>
                      </div>
                      <span className="bg-purple-100 text-purple-800 px-4 py-2 rounded-xl font-bold">
                        {selectedTests[lab.id]?.length || 0} selected
                      </span>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3 max-h-64 overflow-y-auto">
                      {lab.available_tests.map((test, index) => (
                        <label key={index} className="flex items-center p-4 bg-white hover:bg-purple-50 rounded-xl cursor-pointer border hover:border-purple-200 transition-all group hover:shadow-md">
                          <input
                            type="checkbox"
                            checked={selectedTests[lab.id]?.includes(test) || false}
                            onChange={() => toggleTest(lab.id, test)}
                            className="w-5 h-5 text-purple-600 rounded mr-4 flex-shrink-0"
                          />
                          <span className="font-medium text-gray-900 group-hover:text-purple-700">{test}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default DoctorDashboard;
