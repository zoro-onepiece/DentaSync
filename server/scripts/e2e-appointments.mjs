// End-to-end appointment workflow test against a running API.
const B = process.env.B || 'http://localhost:4077/api';

const call = async (path, { token, method = 'GET', body } = {}) => {
  const res = await fetch(B + path, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
};

const login = async (email) => {
  const r = await call('/auth/login', { method: 'POST', body: { email, password: 'password123' } });
  if (!r.json?.data?.token) throw new Error(`login failed for ${email}: ${JSON.stringify(r.json)}`);
  return r.json.data.token;
};

const nextMonday = () => {
  const d = new Date();
  d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
  return d.toISOString().slice(0, 10);
};

const run = async () => {
  console.log('1. Patient login');
  const patient = await login('patient@dentasync.com');

  console.log('2. Booking options');
  const opts = (await call('/portal/booking-options', { token: patient })).json.data;
  const doctor = opts.doctors.find((d) => d.full_name.includes('Dana'));
  const branchId = doctor.branch_id; // book at the doctor's own branch (has availability)
  console.log(`   ${opts.branches.length} branches, ${opts.doctors.length} doctors, ${opts.services.length} services`);
  console.log(`   doctor=${doctor.full_name} branch=${branchId}`);

  console.log('3. Open slots');
  const date = nextMonday();
  const slots = (await call(`/availability/slots?doctorId=${doctor.id}&branchId=${branchId}&date=${date}`, { token: patient })).json.data.slots;
  console.log(`   date=${date} → ${slots.length} open slots; first=${slots[0]}`);
  if (!slots.length) throw new Error('no slots — availability seed missing?');
  const slot = slots[0];

  console.log('4. Patient books');
  const booked = await call('/portal/appointments', { token: patient, method: 'POST', body: { branchId, doctorId: doctor.id, scheduledAt: slot } });
  const appt = booked.json.data.appointment;
  console.log(`   http=${booked.status} status=${appt.status} id=${appt.id}`);
  if (appt.status !== 'pending') throw new Error(`expected pending, got ${appt.status}`);

  console.log('4b. Slot now hidden from availability (double-book guard)');
  const slots2 = (await call(`/availability/slots?doctorId=${doctor.id}&branchId=${branchId}&date=${date}`, { token: patient })).json.data.slots;
  console.log(`   slots before=${slots.length} after=${slots2.length} (removed=${slots.length - slots2.length}); booked slot present=${slots2.includes(slot)}`);

  console.log('5. Reception sees pending request');
  const reception = await login('reception@dentasync.com');
  const pending = (await call('/appointments?status=pending', { token: reception })).json.data.appointments;
  console.log(`   pending count=${pending.length}; contains new appt=${pending.some((a) => a.id === appt.id)}`);

  console.log('6. Reception approves → booked');
  const approved = await call(`/appointments/${appt.id}/status`, { token: reception, method: 'PATCH', body: { status: 'booked' } });
  console.log(`   http=${approved.status} status=${approved.json.data.appointment.status}`);
  if (approved.json.data.appointment.status !== 'booked') throw new Error('approve failed');

  console.log('7. Doctor sees confirmed appointment on that date');
  const doctorTok = await login('doctor@dentasync.com');
  const sched = (await call(`/appointments?date=${date}`, { token: doctorTok })).json.data.appointments;
  const mine = sched.find((a) => a.id === appt.id);
  console.log(`   doctor schedule count=${sched.length}; found appt status=${mine?.status}`);
  if (!mine || mine.status !== 'booked') throw new Error('appt not on doctor schedule as booked');

  console.log('8. Reject flow (reason persisted)');
  // Book another, then reject it.
  const slot2 = slots2[0];
  const b2 = (await call('/portal/appointments', { token: patient, method: 'POST', body: { branchId, doctorId: doctor.id, scheduledAt: slot2 } })).json.data.appointment;
  const rej = await call(`/appointments/${b2.id}/status`, { token: reception, method: 'PATCH', body: { status: 'rejected', reason: 'Doctor unavailable that day' } });
  console.log(`   status=${rej.json.data.appointment.status} reason="${rej.json.data.appointment.status_reason}"`);
  if (rej.json.data.appointment.status !== 'rejected' || !rej.json.data.appointment.status_reason) throw new Error('reject/reason failed');

  console.log('\n✅ END-TO-END WORKFLOW PASSED');
};

run().catch((e) => { console.error('\n❌ FAILED:', e.message); process.exit(1); });
