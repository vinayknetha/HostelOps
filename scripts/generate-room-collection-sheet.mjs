#!/usr/bin/env node
import pg from 'pg';
import XLSX from 'xlsx';
const { Pool } = pg;

const connStr = process.env.DATABASE_URL;
const useSSL = connStr && (connStr.includes('neon.tech') || connStr.includes('sslmode=require'));
const pool = new Pool({ connectionString: connStr, ssl: useSSL ? { rejectUnauthorized: false } : false });

// Default amenities list
const DEFAULT_AMENITIES = 'Wi-Fi, Bed, Mattress, Pillow, Study Table, Chair, Cupboard, Fan, Tubelight, Power Socket, Mirror, Dustbin';

async function generate() {
  // Read existing workbook to preserve structure
  const wb = XLSX.readFile('NITC-Hostels-Data/Hostel-Data-Collection-Updated.xlsx');

  // Get all rooms from DB
  const roomsResult = await pool.query(`
    SELECT h.hostelname, h.hostelcode, h.hostelid,
           b.buildingname, b.buildingcode, b.buildingid,
           hf.floorname, r.floornumber,
           r.roomnumber, r.roomcategory, r.bedcount, r.dailyrate, r.status
    FROM rooms r
    JOIN hostels h ON r.hostelid = h.hostelid
    LEFT JOIN buildings b ON r.buildingid = b.buildingid
    LEFT JOIN hostelfloors hf ON hf.buildingid = r.buildingid AND hf.floornumber = r.floornumber
    ORDER BY h.hostelname, b.buildingname, r.floornumber, r.roomnumber
  `);

  console.log(`Total rooms from DB: ${roomsResult.rows.length}`);

  // Group by hostel
  const byHostel = {};
  for (const row of roomsResult.rows) {
    const key = row.hostelname;
    if (!byHostel[key]) byHostel[key] = { code: row.hostelcode, rooms: [] };
    byHostel[key].rooms.push(row);
  }

  // Map hostel names to sheet names
  const hostelToSheet = {
    'A Hostel': 'A Hostel',
    'B Hostel': 'B Hostel',
    'C Hostel': 'C Hostel',
    'D Hostel': 'D Hostel',
    'E Hostel': 'E Hostel',
    'F Hostel': 'F Hostel',
    'G Hostel': 'G Hostel',
    'Guest House Atithi': 'Guest House Atithi',
    'Mega Boys Hostel 1': 'Mega Boys Hostel 1 (MBH 1)',
    'Ladies Hostel': 'Ladies Hostel',
    'MBA Hostel': 'MBA Hostel',
    'Mega Boys Hostel 2': 'Mega Boys Hostel 2 (MBH 2)',
    'Mega Hostel Ladies': 'Mega Hostel Ladies (MHL)',
    'PG Hostel I': 'PG Hostel I',
    'PG Hostel II': 'PG Hostel II',
    'Research Scholars Hostel': 'Research Scholars Hostel',
  };

  // For each hostel, create a new sheet with room data
  for (const [hostelName, data] of Object.entries(byHostel)) {
    const sheetName = hostelToSheet[hostelName] || hostelName;
    const rooms = data.rooms;

    // Group rooms by building then floor
    const byBuilding = {};
    for (const rm of rooms) {
      const bKey = rm.buildingname || hostelName;
      if (!byBuilding[bKey]) byBuilding[bKey] = { code: rm.buildingcode, floors: {} };
      const fKey = rm.floorname || `Floor ${rm.floornumber ?? 'Unknown'}`;
      const fNum = rm.floornumber ?? 0;
      if (!byBuilding[bKey].floors[fKey]) byBuilding[bKey].floors[fKey] = { number: fNum, rooms: [] };
      byBuilding[bKey].floors[fKey].rooms.push(rm);
    }

    // Build sheet data
    const sheetData = [];

    // Header
    sheetData.push([hostelName]);
    sheetData.push(['Code:', data.code, '', 'Total Rooms:', rooms.length]);
    sheetData.push([]);
    sheetData.push(['Instructions: Fill in the yellow columns (Room Type, Daily Rate, Amenities) for each room.']);
    sheetData.push(['Room Types: Single / Double / Triple / Four-Seated / Suite / Dormitory / Attached AC / Attached Non-AC']);
    sheetData.push([]);

    // Column headers
    sheetData.push([
      'S.No',
      'Building',
      'Floor',
      'Floor No.',
      'Room Number',
      'Current Beds',
      'Room Type (Fill)',
      'Daily Rate ₹ (Fill)',
      'Amenities (Fill)',
      'Status',
      'Notes',
    ]);

    let sno = 0;
    // Sort buildings
    const buildingKeys = Object.keys(byBuilding).sort();
    for (const bName of buildingKeys) {
      const bData = byBuilding[bName];
      // Sort floors by number
      const floorKeys = Object.keys(bData.floors).sort((a, b) => bData.floors[a].number - bData.floors[b].number);

      for (const fName of floorKeys) {
        const fData = bData.floors[fName];
        // Sort rooms by room number
        const sortedRooms = fData.rooms.sort((a, b) => {
          // Natural sort for room numbers
          return String(a.roomnumber).localeCompare(String(b.roomnumber), undefined, { numeric: true });
        });

        for (const rm of sortedRooms) {
          sno++;
          sheetData.push([
            sno,
            bName,
            fName,
            rm.floornumber ?? 0,
            rm.roomnumber,
            rm.bedcount || '',
            '',                      // Client fills Room Type
            '',                      // Client fills Daily Rate
            DEFAULT_AMENITIES,       // Default amenities, client can modify
            rm.status || 'Available',
            '',                      // Notes for client
          ]);
        }
      }
    }

    // Summary row
    sheetData.push([]);
    sheetData.push(['Total Rooms:', sno]);

    // Create worksheet
    const ws = XLSX.utils.aoa_to_sheet(sheetData);

    // Set column widths
    ws['!cols'] = [
      { wch: 6 },   // S.No
      { wch: 22 },  // Building
      { wch: 18 },  // Floor
      { wch: 10 },  // Floor No
      { wch: 14 },  // Room Number
      { wch: 12 },  // Current Beds
      { wch: 20 },  // Room Type
      { wch: 16 },  // Daily Rate
      { wch: 60 },  // Amenities
      { wch: 12 },  // Status
      { wch: 25 },  // Notes
    ];

    // Add or replace sheet
    if (wb.SheetNames.includes(sheetName)) {
      wb.Sheets[sheetName] = ws;
    } else {
      XLSX.utils.book_append_sheet(wb, ws, sheetName.substring(0, 31)); // Sheet name max 31 chars
    }

    console.log(`  ${sheetName}: ${sno} rooms across ${Object.keys(byBuilding).length} building(s), ${Object.values(byBuilding).reduce((s, b) => s + Object.keys(b.floors).length, 0)} floor(s)`);
  }

  // Update Main sheet summary
  const mainData = [
    ['NITC Hostels - Room Data Collection Sheet'],
    [],
    ['Instructions:'],
    ['1. Each hostel has its own tab - click the tab at the bottom to navigate'],
    ['2. For each room, fill in: Room Type, Daily Rate (₹), and Amenities'],
    ['3. Room Types: Single / Double / Triple / Four-Seated / Suite / Dormitory / Attached AC / Attached Non-AC'],
    ['4. Amenities: Default amenities are pre-filled. Add/remove as needed (comma-separated)'],
    ['5. Common Amenities: Wi-Fi, Bed, Mattress, Pillow, Study Table, Chair, Cupboard, Fan, Tubelight, Power Socket, Mirror, Dustbin'],
    ['6. Additional Amenities: AC, Geyser, Attached Bathroom, Balcony, TV, Refrigerator, Washing Machine, Water Purifier'],
    [],
    ['Hostel Name', 'Code', 'Campus', 'Total Rooms', 'Rooms Filled', 'Status'],
  ];

  // Add hostel rows
  const campusMap = {
    'A': 'Central', 'B': 'Central', 'C': 'Central', 'D': 'Central', 'E': 'Central', 'F': 'Central',
    'GH': 'Central', 'ATITHI': 'Central', 'PGI': 'Central', 'PGII': 'Central', 'RSH': 'Central', 'GHL': 'Central',
    'MBH1': 'West', 'MBH2': 'West',
    'LH': 'West Ladies', 'MHL': 'West Ladies', 'MBA': 'West Ladies',
    // Full codes
    'A-HOSTEL': 'Central', 'B-HOSTEL': 'Central', 'C-HOSTEL': 'Central', 'D-HOSTEL': 'Central',
    'E-HOSTEL': 'Central', 'F-HOSTEL': 'Central', 'PG-I': 'Central', 'PG-II': 'Central',
    'MBH-1': 'West', 'MBH-2': 'West', 'MBA-HOSTEL': 'West Ladies',
  };

  for (const [hostelName, data] of Object.entries(byHostel).sort((a, b) => a[0].localeCompare(b[0]))) {
    mainData.push([
      hostelName,
      data.code,
      campusMap[data.code] || '',
      data.rooms.length,
      '',  // Client fills
      'Pending',
    ]);
  }

  const mainWs = XLSX.utils.aoa_to_sheet(mainData);
  mainWs['!cols'] = [
    { wch: 30 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 12 },
  ];
  wb.Sheets['Main'] = mainWs;

  // Write output
  const outPath = 'NITC-Hostels-Data/Hostel-Room-Collection.xlsx';
  XLSX.writeFile(wb, outPath);
  console.log(`\nWritten to: ${outPath}`);

  await pool.end();
}

generate().catch(err => { console.error(err); process.exit(1); });
