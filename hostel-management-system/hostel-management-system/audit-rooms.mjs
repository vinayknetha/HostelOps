const BASE = 'http://localhost:5001/api';

const hRes = await fetch(`${BASE}/hostels?pageSize=100`);
const hostels = (await hRes.json()).data || [];

for (const h of hostels) {
  const id = h.id || h.hostelid;
  const code = h.code || h.hostelcode;
  const name = h.name || h.hostelname;

  // Get buildings
  const bRes = await fetch(`${BASE}/hostels/${id}/buildings-with-floors`);
  const buildings = (await bRes.json()).data || [];

  // Get rooms
  const rRes = await fetch(`${BASE}/rooms?hostelId=${id}&pageSize=2000`);
  const rooms = (await rRes.json()).data || [];

  console.log(`\n${'='.repeat(60)}`);
  console.log(`HOSTEL: ${code} (${name}) — ${rooms.length} rooms, ${buildings.length} building(s)`);
  console.log('='.repeat(60));

  if (buildings.length === 0) {
    console.log('  Buildings: NONE');
  } else {
    for (const b of buildings) {
      const floors = (b.floors || []).sort((a, b2) => a.floorNumber - b2.floorNumber);
      console.log(`  Building: ${b.buildingName} (${b.buildingCode}) — ${floors.length} floor(s)`);
      for (const f of floors) {
        const floorLabel = f.floorName || (f.floorNumber === 0 ? 'Ground' : `Floor ${f.floorNumber}`);
        console.log(`    ${floorLabel.padEnd(15)} rooms=${f.roomCount ?? '?'}, beds=${f.bedCount ?? '?'}`);
      }
    }
  }

  // Group rooms by floor
  const byFloor = {};
  for (const r of rooms) {
    const f = r.floorNumber ?? r.floornumber ?? 0;
    if (!byFloor[f]) byFloor[f] = [];
    byFloor[f].push(r.roomNumber || r.roomnumber);
  }

  const floors = Object.keys(byFloor).sort((a, b2) => Number(a) - Number(b2));
  console.log(`  Rooms by floor:`);
  for (const f of floors) {
    const names = byFloor[f].sort((a, b2) => a.localeCompare(b2, undefined, { numeric: true }));
    const first = names[0];
    const last = names[names.length - 1];
    console.log(`    Floor ${String(f).padEnd(3)} — ${String(names.length).padStart(3)} rooms — first: ${first.padEnd(25)} last: ${last}`);
  }
}
