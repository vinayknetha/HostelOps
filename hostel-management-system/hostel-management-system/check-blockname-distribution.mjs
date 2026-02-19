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

const multiBuilding = ['F', 'LH', 'MBA', 'MBH1', 'MBH2'];

const hRes = await fetch(`${BASE}/hostels?pageSize=100`);
const hostels = (await hRes.json()).data || [];

for (const code of multiBuilding) {
  const h = hostels.find(x => (x.code || x.hostelcode) === code);
  if (!h) continue;
  const id = h.id || h.hostelid;

  // Get buildings
  const bRes = await fetch(`${BASE}/hostels/${id}/buildings-with-floors`, { headers: auth });
  const buildings = (await bRes.json()).data || [];

  // Get rooms
  const rRes = await fetch(`${BASE}/rooms?hostelId=${id}&pageSize=2000`);
  const rooms = (await rRes.json()).data || [];

  console.log(`\n${'='.repeat(60)}`);
  console.log(`${code}: ${rooms.length} rooms, ${buildings.length} buildings`);
  console.log('='.repeat(60));

  // Distribution by blockname and floor
  const byBlock = {};
  for (const r of rooms) {
    const bn = r.blockName || r.blockname || '(none)';
    const floor = r.floorNumber ?? r.floornumber ?? 0;
    const key = `${bn}`;
    if (!byBlock[key]) byBlock[key] = { total: 0, floors: {} };
    byBlock[key].total++;
    if (!byBlock[key].floors[floor]) byBlock[key].floors[floor] = 0;
    byBlock[key].floors[floor]++;
  }

  // Show blockname distribution
  console.log('\nRoom distribution by blockName:');
  for (const [bn, data] of Object.entries(byBlock).sort((a, b) => a[0].localeCompare(b[0]))) {
    const floorStr = Object.entries(data.floors)
      .sort((a, b) => Number(a[0]) - Number(b[0]))
      .map(([f, c]) => `F${f}:${c}`)
      .join(', ');
    console.log(`  ${bn.padEnd(15)} total=${String(data.total).padStart(4)}  [${floorStr}]`);
  }

  // Show expected distribution from buildings
  console.log('\nExpected from buildings:');
  for (const b of buildings) {
    const floors = (b.floors || []).sort((a, c) => a.floorNumber - c.floorNumber);
    const totalDbRooms = floors.reduce((s, f) => s + (f.roomCount || 0), 0);
    const floorStr = floors.map(f => `F${f.floorNumber}:${f.roomCount || 0}`).join(', ');
    console.log(`  ${b.buildingCode.padEnd(15)} total=${String(totalDbRooms).padStart(4)}  [${floorStr}]`);
  }
}
