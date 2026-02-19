const BASE = 'http://localhost:5001/api';

// Login
const loginRes = await fetch(`${BASE}/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'admin@nitc.ac.in', password: 'Admin@123' }),
});
const token = (await loginRes.json()).data?.accessToken;
if (!token) { console.error('Login failed'); process.exit(1); }
const auth = { Authorization: `Bearer ${token}` };

const hRes = await fetch(`${BASE}/hostels?pageSize=100`);
const hostels = (await hRes.json()).data || [];

for (const h of hostels) {
  const id = h.id || h.hostelid;
  const code = h.code || h.hostelcode;
  const name = h.name || h.hostelname;
  const bc = h.buildingCount ?? 0;

  // Get buildings with floors (authed)
  const bRes = await fetch(`${BASE}/hostels/${id}/buildings-with-floors`, { headers: auth });
  const buildings = (await bRes.json()).data || [];

  // Get rooms
  const rRes = await fetch(`${BASE}/rooms?hostelId=${id}&pageSize=2000`);
  const rooms = (await rRes.json()).data || [];

  console.log(`\n${'='.repeat(70)}`);
  console.log(`${code} (${name}) — ${bc} building(s), ${rooms.length} rooms`);
  console.log('='.repeat(70));

  for (const b of buildings) {
    const floors = (b.floors || []).sort((a, c) => a.floorNumber - c.floorNumber);
    console.log(`  Building: ${b.buildingName} (${b.buildingCode}) — ${floors.length} floor(s)`);
    for (const f of floors) {
      const floorLabel = f.floorName || (f.floorNumber === 0 ? 'Ground' : `Floor ${f.floorNumber}`);
      // Find a sample room for this building+floor
      const floorRooms = rooms.filter(r =>
        (r.buildingId || r.buildingid) === b.id &&
        (r.floorNumber ?? r.floornumber ?? 0) === f.floorNumber
      );
      const allFloorRooms = rooms.filter(r =>
        (r.floorNumber ?? r.floornumber ?? 0) === f.floorNumber
      );
      const sample = floorRooms.length > 0 ? floorRooms[0].roomNumber || floorRooms[0].roomnumber :
                     allFloorRooms.length > 0 ? allFloorRooms[0].roomNumber || allFloorRooms[0].roomnumber : 'none';
      console.log(`    ${floorLabel.padEnd(15)} dbRooms=${String(f.roomCount ?? 0).padStart(3)}, matchedRooms=${String(floorRooms.length).padStart(3)}, allFloorRooms=${String(allFloorRooms.length).padStart(3)}, sample: ${sample}`);
    }
  }

  if (buildings.length === 0) {
    // Group rooms by floor
    const byFloor = {};
    rooms.forEach(r => {
      const f = r.floorNumber ?? r.floornumber ?? 0;
      if (!byFloor[f]) byFloor[f] = [];
      byFloor[f].push(r.roomNumber || r.roomnumber);
    });
    const floors = Object.keys(byFloor).sort((a, c) => Number(a) - Number(c));
    console.log('  NO BUILDINGS in buildings-with-floors (but buildingCount=' + bc + ')');
    for (const f of floors) {
      const names = byFloor[f].sort((a, c) => a.localeCompare(c, undefined, { numeric: true }));
      console.log(`    Floor ${String(f).padEnd(3)} — ${String(names.length).padStart(3)} rooms — sample: ${names[0]}`);
    }
  }
}
