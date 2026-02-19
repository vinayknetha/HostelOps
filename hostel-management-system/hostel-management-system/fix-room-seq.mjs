/**
 * Fix room number format: change 4-digit seq to 3-digit seq
 * MBH2-A-4-4022 → MBH2-A-4-022
 * Pattern: {Hostel}-{Building}-{Floor}-{Floor}{3seq} → {Hostel}-{Building}-{Floor}-{3seq}
 */

const BASE = 'http://localhost:5001/api';

// Login
const loginRes = await fetch(`${BASE}/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'admin@nitc.ac.in', password: 'Admin@123' }),
});
const token = (await loginRes.json()).data?.accessToken;
if (!token) { console.error('Login failed'); process.exit(1); }
const auth = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

const hRes = await fetch(`${BASE}/hostels?pageSize=100`);
const hostels = (await hRes.json()).data || [];

const allUpdates = [];

for (const h of hostels) {
  const hostelId = h.id || h.hostelid;
  const hostelCode = h.code || h.hostelcode;

  const rRes = await fetch(`${BASE}/rooms?hostelId=${hostelId}&pageSize=2000`);
  const rooms = (await rRes.json()).data || [];

  for (const r of rooms) {
    const roomId = r.id || r.roomId || r.roomid;
    const oldName = r.roomNumber || r.roomnumber || '';
    // Parse: {Hostel}-{Building}-{Floor}-{4digit}
    const parts = oldName.split('-');
    if (parts.length < 4) continue;

    const fourDigit = parts[parts.length - 1];
    if (fourDigit.length !== 4) continue;

    // Strip leading floor digit, keep 3-digit seq
    const threeDigit = fourDigit.slice(1);
    parts[parts.length - 1] = threeDigit;
    const newName = parts.join('-');

    if (oldName !== newName) {
      allUpdates.push({ roomId, oldName, newName });
    }
  }

  console.log(`${hostelCode.padEnd(10)} — ${rooms.length} rooms`);
}

console.log(`\nTotal to rename: ${allUpdates.length}`);

// Pass 1: temp names
console.log('\n--- Pass 1: Temp names ---');
let p1ok = 0, p1err = 0;
for (let i = 0; i < allUpdates.length; i++) {
  const { roomId } = allUpdates[i];
  const res = await fetch(`${BASE}/rooms/${roomId}`, {
    method: 'PUT', headers: auth,
    body: JSON.stringify({ roomNumber: `__T${i}__` }),
  });
  if (!res.ok) { p1err++; console.error(`P1 ERR ${roomId}`); } else { p1ok++; }
  if ((i + 1) % 500 === 0) console.log(`  ${i + 1}/${allUpdates.length}`);
}
console.log(`Pass 1: ${p1ok} ok, ${p1err} errors`);

// Pass 2: final names
console.log('\n--- Pass 2: Final names ---');
let p2ok = 0, p2err = 0;
for (let i = 0; i < allUpdates.length; i++) {
  const { roomId, newName } = allUpdates[i];
  const res = await fetch(`${BASE}/rooms/${roomId}`, {
    method: 'PUT', headers: auth,
    body: JSON.stringify({ roomNumber: newName }),
  });
  if (!res.ok) { p2err++; console.error(`P2 ERR ${roomId}: ${newName}`); } else { p2ok++; }
  if ((i + 1) % 500 === 0) console.log(`  ${i + 1}/${allUpdates.length}`);
}
console.log(`Pass 2: ${p2ok} ok, ${p2err} errors`);
console.log(`\nDone. ${p2ok} rooms renamed.`);
