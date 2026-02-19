const BASE = 'http://localhost:5001/api';

// Check via list endpoint
const listRes = await fetch(`${BASE}/hostels?pageSize=100`);
const listData = await listRes.json();
const hostels = listData.data || [];
console.log('=== From LIST endpoint ===');
for (const h of hostels) {
  const code = h.code || h.hostelcode;
  const bc = h.buildingCount ?? '?';
  if (bc > 0) console.log(`${code.padEnd(10)} buildingCount=${bc}`);
}

// Check via detail endpoint for all
console.log('\n=== From DETAIL endpoint ===');
for (const h of hostels) {
  const id = h.id || h.hostelid;
  const code = h.code || h.hostelcode;
  const dRes = await fetch(`${BASE}/hostels/${id}`);
  const detail = await dRes.json();
  const bc = detail.buildingCount ?? 0;
  if (bc > 0) console.log(`${code.padEnd(10)} buildingCount=${bc}`);
}

// Check buildings-with-floors for MBH2
console.log('\n=== MBH2 buildings-with-floors ===');
const mbh2 = hostels.find(h => (h.code || h.hostelcode) === 'MBH2');
if (mbh2) {
  const bRes = await fetch(`${BASE}/hostels/${mbh2.id || mbh2.hostelid}/buildings-with-floors`);
  const bData = await bRes.json();
  console.log('Response:', JSON.stringify(bData).slice(0, 500));
}
