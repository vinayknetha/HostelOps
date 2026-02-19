const BASE = 'http://localhost:5001/api';

const hRes = await fetch(`${BASE}/hostels?pageSize=100`);
const hostels = (await hRes.json()).data || [];

for (const h of hostels) {
  const id = h.id || h.hostelid;
  const code = h.code || h.hostelcode;

  // Get buildingCount from hostel detail
  const detailRes = await fetch(`${BASE}/hostels/${id}`);
  const detail = (await detailRes.json()).data || {};
  const buildingCount = detail.buildingCount ?? 0;

  // Get buildings from buildings-with-floors
  const bRes = await fetch(`${BASE}/hostels/${id}/buildings-with-floors`);
  const buildings = (await bRes.json()).data || [];

  if (buildingCount > 0 || buildings.length > 0) {
    console.log(`${code.padEnd(10)} buildingCount=${buildingCount}, buildings-with-floors=${buildings.length}`);
    buildings.forEach(b => {
      const floors = (b.floors || []).sort((a, b2) => a.floorNumber - b2.floorNumber);
      console.log(`  ${b.buildingName} (${b.buildingCode}) — ${floors.length} floors`);
      floors.forEach(f => console.log(`    Floor ${f.floorNumber}: ${f.floorName || ''} rooms=${f.roomCount ?? 0} beds=${f.bedCount ?? 0}`));
    });
  } else {
    console.log(`${code.padEnd(10)} buildingCount=0, buildings-with-floors=0`);
  }
}
