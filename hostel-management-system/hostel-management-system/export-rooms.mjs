import XLSX from 'xlsx';

const BASE = 'http://localhost:5001/api';

const hRes = await fetch(`${BASE}/hostels?pageSize=100`);
const hostels = (await hRes.json()).data || [];

const wb = XLSX.utils.book_new();

for (const h of hostels) {
  const id = h.id || h.hostelid;
  const code = h.code || h.hostelcode;
  const name = h.name || h.hostelname;

  // Get rooms
  const rRes = await fetch(`${BASE}/rooms?hostelId=${id}&pageSize=2000`);
  const rooms = (await rRes.json()).data || [];

  // Build rows
  const rows = rooms
    .map(r => {
      const roomNumber = r.roomNumber || r.roomnumber || '';
      const floor = r.floorNumber ?? r.floornumber ?? 0;
      const buildingId = r.buildingId || r.buildingid || '';
      const blockName = r.blockName || r.blockname || '';
      const bedCount = r.bedCount || r.bedcount || 0;
      const status = r.status || 'Available';
      const roomType = r.roomTypeName || r.roomtypename || '';
      // Extract building code from room number (e.g. MBH2-A-6-6001 -> A)
      const parts = roomNumber.split('-');
      const buildingCode = parts.length >= 3 ? parts[1] : 'A';
      return {
        'Room Number': roomNumber,
        'Building Code': buildingCode,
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

  // Tab name (max 31 chars for Excel)
  const tabName = `${code} - ${name}`.slice(0, 31);

  if (rows.length === 0) {
    const ws = XLSX.utils.aoa_to_sheet([['No rooms configured for this hostel']]);
    XLSX.utils.book_append_sheet(wb, ws, tabName);
  } else {
    const ws = XLSX.utils.json_to_sheet(rows);
    // Set column widths
    ws['!cols'] = [
      { wch: 22 }, // Room Number
      { wch: 14 }, // Building Code
      { wch: 7 },  // Floor
      { wch: 10 }, // Bed Count
      { wch: 15 }, // Room Type
      { wch: 12 }, // Status
    ];
    XLSX.utils.book_append_sheet(wb, ws, tabName);
  }

  console.log(`${code.padEnd(10)} — ${rows.length} rooms added to sheet "${tabName}"`);
}

const outPath = '../HostelOps-Rooms.xlsx';
XLSX.writeFile(wb, outPath);
console.log(`\nExported to ${outPath}`);
