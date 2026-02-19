const hRes = await fetch('http://localhost:5000/api/v1/hostels?pageSize=100');
const hostels = (await hRes.json()).data || [];

const codes = ['MBH2', 'MBH1', 'MHL', 'D', 'F', 'A', 'B', 'ATITHI', 'PGI'];
for (const code of codes) {
  const h = hostels.find(x => (x.code || x.hostelcode) === code);
  if (!h) continue;
  const id = h.id || h.hostelid;
  const rRes = await fetch(`http://localhost:5000/api/v1/rooms?hostelId=${id}&pageSize=2000`);
  const rooms = (await rRes.json()).data || [];

  const byFloor = {};
  rooms.forEach(r => {
    const f = r.floorNumber ?? r.floornumber ?? 0;
    if (!byFloor[f]) byFloor[f] = [];
    byFloor[f].push(r.roomNumber || r.roomnumber);
  });

  console.log(`\n=== ${code} (${rooms.length} rooms) ===`);
  const floors = Object.keys(byFloor).sort((a, b) => Number(a) - Number(b));
  for (const f of floors) {
    const names = byFloor[f].sort();
    console.log(`  Floor ${f} (${names.length}): ${names.slice(0, 8).join(', ')}${names.length > 8 ? '...' : ''}`);
  }
}
