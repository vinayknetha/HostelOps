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

  // Get buildings
  const bRes = await fetch(`${BASE}/hostels/${id}/buildings-with-floors`, { headers: auth });
  const buildings = (await bRes.json()).data || [];

  // Get rooms
  const rRes = await fetch(`${BASE}/rooms?hostelId=${id}&pageSize=2000`);
  const rooms = (await rRes.json()).data || [];

  const withBuildingId = rooms.filter(r => r.buildingId || r.buildingid);
  const withoutBuildingId = rooms.filter(r => !r.buildingId && !r.buildingid);

  if (buildings.length > 1 || withBuildingId.length > 0) {
    console.log(`\n${code}: ${rooms.length} rooms, ${buildings.length} building(s)`);
    console.log(`  With buildingId: ${withBuildingId.length}, Without: ${withoutBuildingId.length}`);

    // Check blockname field
    const blockNames = new Set();
    rooms.forEach(r => {
      const bn = r.blockName || r.blockname;
      if (bn) blockNames.add(bn);
    });
    if (blockNames.size > 0) {
      console.log(`  Block names found: ${[...blockNames].sort().join(', ')}`);
    }

    // Show building info
    for (const b of buildings) {
      const floors = (b.floors || []).sort((a, c) => a.floorNumber - c.floorNumber);
      const totalDbRooms = floors.reduce((s, f) => s + (f.roomCount || 0), 0);
      console.log(`  Building ${b.buildingCode}: ${totalDbRooms} expected rooms (${floors.length} floors)`);
    }
  }
}
