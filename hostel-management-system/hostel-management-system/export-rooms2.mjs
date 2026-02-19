import XLSX from 'xlsx';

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

const wb = XLSX.utils.book_new();

for (const h of hostels) {
  const id = h.id || h.hostelid;
  const code = h.code || h.hostelcode;
  const name = h.name || h.hostelname;

  // Get buildings (authed)
  const bRes = await fetch(`${BASE}/hostels/${id}/buildings-with-floors`, { headers: auth });
  const buildings = (await bRes.json()).data || [];
  const buildingMap = {};
  for (const b of buildings) {
    buildingMap[b.id] = { code: b.buildingCode, name: b.buildingName };
  }

  // Get rooms
  const rRes = await fetch(`${BASE}/rooms?hostelId=${id}&pageSize=2000`);
  const rooms = (await rRes.json()).data || [];

  const rows = rooms
    .map(r => {
      const roomNumber = r.roomNumber || r.roomnumber || '';
      const floor = r.floorNumber ?? r.floornumber ?? 0;
      const buildingId = r.buildingId || r.buildingid || '';
      const bInfo = buildingMap[buildingId];
      const buildingCode = bInfo ? bInfo.code : '';
      const buildingName = bInfo ? bInfo.name : '';
      const bedCount = r.bedCount || r.bedcount || 0;
      const roomType = r.roomTypeName || r.roomtypename || '';
      const status = r.status || 'Available';
      return {
        'Room Number': roomNumber,
        'Building Code': buildingCode,
        'Building Name': buildingName,
        'Floor': floor,
        'Bed Count': bedCount,
        'Room Type': roomType,
        'Status': status,
      };
    })
    .sort((a, b) => {
      if (a['Building Code'] !== b['Building Code']) return a['Building Code'].localeCompare(b['Building Code']);
      if (a['Floor'] !== b['Floor']) return a['Floor'] - b['Floor'];
      return a['Room Number'].localeCompare(b['Room Number'], undefined, { numeric: true });
    });

  const tabName = `${code} - ${name}`.slice(0, 31);

  if (rows.length === 0) {
    const ws = XLSX.utils.aoa_to_sheet([['No rooms configured for this hostel']]);
    XLSX.utils.book_append_sheet(wb, ws, tabName);
  } else {
    const ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = [
      { wch: 24 }, // Room Number
      { wch: 14 }, // Building Code
      { wch: 22 }, // Building Name
      { wch: 7 },  // Floor
      { wch: 10 }, // Bed Count
      { wch: 15 }, // Room Type
      { wch: 12 }, // Status
    ];
    XLSX.utils.book_append_sheet(wb, ws, tabName);
  }

  console.log(`${code.padEnd(10)} — ${rows.length} rooms`);
}

const outPath = '../HostelOps-Rooms-v3.xlsx';
XLSX.writeFile(wb, outPath);
console.log(`\nExported to ${outPath}`);
