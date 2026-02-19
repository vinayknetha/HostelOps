// Rename all rooms to format: {HostelCode}-{BuildingCode}-{Floor}-{FloorDigit}{3-digit-seq}
// e.g. MBH2-A-6-6001, MBH2-A-6-6002, ..., MBH2-A-6-6122

const BASE = 'http://localhost:5000/api/v1';

async function main() {
  // 1. Login
  const loginRes = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@nitc.ac.in', password: 'Admin@123' }),
  });
  const loginData = await loginRes.json();
  const token = loginData.data?.accessToken;
  if (!token) { console.error('Login failed:', loginData); return; }
  console.log('Logged in OK\n');

  const authHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  // 2. Get all hostels
  const hRes = await fetch(`${BASE}/hostels?pageSize=100`);
  const hostels = (await hRes.json()).data || [];

  let totalUpdated = 0;
  let totalFailed = 0;
  let totalSkipped = 0;

  for (const h of hostels) {
    const hostelId = h.id || h.hostelid;
    const hostelCode = h.code || h.hostelcode;
    const hostelName = h.name || h.hostelname;

    // 3. Get all rooms for this hostel
    const rRes = await fetch(`${BASE}/rooms?hostelId=${hostelId}&pageSize=2000`);
    const rooms = (await rRes.json()).data || [];
    if (rooms.length === 0) {
      console.log(`${hostelCode.padEnd(8)} (${hostelName}) - no rooms, skipping`);
      continue;
    }

    // 4. Get buildings (if any) to determine building code
    const bRes = await fetch(`${BASE}/hostels/${hostelId}/buildings-with-floors`);
    const buildings = (await bRes.json()).data || [];

    // Build a buildingId -> buildingCode map
    const buildingCodeMap = {};
    for (const b of buildings) {
      buildingCodeMap[b.id] = b.buildingCode || 'A';
    }

    // 5. Group rooms by (buildingCode, floor)
    const groups = {};
    for (const r of rooms) {
      const bid = r.buildingId || r.buildingid;
      const buildingCode = bid ? (buildingCodeMap[bid] || 'A') : 'A';
      const floor = r.floorNumber ?? r.floornumber ?? 0;
      const key = `${buildingCode}|${floor}`;
      if (!groups[key]) groups[key] = [];
      groups[key].push(r);
    }

    // 6. For each group, sort rooms and assign new names
    let hostelUpdated = 0;
    let hostelFailed = 0;
    let hostelSkipped = 0;

    for (const [key, groupRooms] of Object.entries(groups)) {
      const [buildingCode, floorStr] = key.split('|');
      const floor = Number(floorStr);

      // Sort by current room number to maintain relative order
      groupRooms.sort((a, b) => {
        const aNum = a.roomNumber || a.roomnumber || '';
        const bNum = b.roomNumber || b.roomnumber || '';
        return aNum.localeCompare(bNum, undefined, { numeric: true });
      });

      // First pass: rename to temp names to avoid unique constraint collisions
      for (let i = 0; i < groupRooms.length; i++) {
        const r = groupRooms[i];
        const roomId = r.id || r.roomid;
        const tempName = `__TMP__${hostelCode}-${roomId.slice(0, 8)}`;
        const res = await fetch(`${BASE}/rooms/${roomId}`, {
          method: 'PUT',
          headers: authHeaders,
          body: JSON.stringify({ roomNumber: tempName }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          console.error(`  TEMP FAIL: ${r.roomNumber} -> ${tempName}: ${data.message || res.statusText}`);
        }
      }

      // Second pass: rename to final format
      for (let i = 0; i < groupRooms.length; i++) {
        const r = groupRooms[i];
        const roomId = r.id || r.roomid;
        const oldName = r.roomNumber || r.roomnumber;
        const seq = i + 1;
        const fourDigit = `${floor}${String(seq).padStart(3, '0')}`;
        const newName = `${hostelCode}-${buildingCode}-${floor}-${fourDigit}`;

        // Skip if already correct
        if (oldName === newName) {
          hostelSkipped++;
          continue;
        }

        const res = await fetch(`${BASE}/rooms/${roomId}`, {
          method: 'PUT',
          headers: authHeaders,
          body: JSON.stringify({ roomNumber: newName }),
        });
        const data = await res.json().catch(() => ({}));
        if (data.success) {
          hostelUpdated++;
        } else {
          hostelFailed++;
          console.error(`  FAIL: ${oldName} -> ${newName}: ${data.message || 'unknown error'}`);
        }
      }
    }

    totalUpdated += hostelUpdated;
    totalFailed += hostelFailed;
    totalSkipped += hostelSkipped;
    console.log(`${hostelCode.padEnd(8)} (${hostelName.padEnd(30)}) - ${rooms.length} rooms: ${hostelUpdated} updated, ${hostelSkipped} skipped, ${hostelFailed} failed`);
  }

  console.log(`\n=== DONE === ${totalUpdated} updated, ${totalSkipped} skipped, ${totalFailed} failed (${totalUpdated + totalSkipped + totalFailed} total)`);
}

main().catch(console.error);
