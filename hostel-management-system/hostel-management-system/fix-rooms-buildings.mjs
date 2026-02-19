/**
 * Fix rooms: assign correct buildingId and rename room numbers
 * using actual building codes from the database.
 *
 * Strategy:
 * - Single-building hostels: assign all rooms to the one building
 * - Multi-building hostels with blockname: map blockname → building
 * - MBH1 (no blockname): distribute proportionally by floor based on expected counts
 *
 * Two-pass rename to avoid unique constraint violations.
 */

const BASE = 'http://localhost:5001/api';

// Login
const loginRes = await fetch(`${BASE}/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'admin@nitc.ac.in', password: 'Admin@123' }),
});
const token = (await loginRes.json()).data?.accessToken;
if (!token) { console.error('Login failed'); process.exit(1); }
const auth = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

// Blockname → building code mappings for multi-building hostels
const BLOCK_MAPPINGS = {
  F: {
    'F1': 'F1',
    'F2': 'F2',
  },
  LH: {
    'Block-I': 'B1',
    'Block-II': 'B2',
    'Block-III': 'B3',
    'Block-IV': 'B4',
  },
  MBA: {
    'A': 'A',
    'B': 'B',
    'C': 'C',
    'Entrance': 'ENT',
    'Intl': 'ENT',  // International rooms → Entrance building
  },
  MBH2: {
    'A': 'A',
    'B': 'B',
    'C': 'C',
    'D': 'D',
    'E': 'E',
    'F': 'F',
    'G': 'G',
  },
};

const hRes = await fetch(`${BASE}/hostels?pageSize=100`);
const hostels = (await hRes.json()).data || [];

let totalUpdated = 0;
let totalErrors = 0;

// Collect all updates first, then apply in two passes
const allUpdates = []; // { roomId, newRoomNumber, buildingId, blockName }

for (const h of hostels) {
  const hostelId = h.id || h.hostelid;
  const hostelCode = h.code || h.hostelcode;
  const hostelName = h.name || h.hostelname;

  // Get buildings (authed)
  const bRes = await fetch(`${BASE}/hostels/${hostelId}/buildings-with-floors`, { headers: auth });
  const buildings = (await bRes.json()).data || [];

  // Get rooms
  const rRes = await fetch(`${BASE}/rooms?hostelId=${hostelId}&pageSize=2000`);
  const rooms = (await rRes.json()).data || [];

  if (rooms.length === 0 || buildings.length === 0) {
    console.log(`${hostelCode}: ${rooms.length} rooms, ${buildings.length} buildings — SKIPPING`);
    continue;
  }

  console.log(`\n${'='.repeat(60)}`);
  console.log(`${hostelCode} (${hostelName}): ${rooms.length} rooms, ${buildings.length} building(s)`);
  console.log('='.repeat(60));

  // Build building lookup by code
  const buildingByCode = {};
  for (const b of buildings) {
    buildingByCode[b.buildingCode] = b;
  }

  // Determine room → building mapping
  const roomBuildings = []; // { room, building }

  if (buildings.length === 1) {
    // Single building — all rooms go to it
    const building = buildings[0];
    for (const r of rooms) {
      roomBuildings.push({ room: r, building });
    }
    console.log(`  Single building: ${building.buildingCode} — assigning all ${rooms.length} rooms`);

  } else if (hostelCode === 'MBH1') {
    // MBH1 has no blockname data — distribute proportionally by floor
    console.log(`  MBH1: distributing proportionally by floor`);

    // Build expected counts per building per floor
    const buildingFloorCounts = {};
    for (const b of buildings) {
      buildingFloorCounts[b.buildingCode] = {};
      for (const f of (b.floors || [])) {
        buildingFloorCounts[b.buildingCode][f.floorNumber] = f.roomCount || 0;
      }
    }

    // Group rooms by floor
    const roomsByFloor = {};
    for (const r of rooms) {
      const floor = r.floorNumber ?? r.floornumber ?? 0;
      if (!roomsByFloor[floor]) roomsByFloor[floor] = [];
      roomsByFloor[floor].push(r);
    }

    // For each floor, distribute rooms across buildings proportionally
    for (const [floor, floorRooms] of Object.entries(roomsByFloor)) {
      const floorNum = Number(floor);
      // Sort rooms by current room number
      floorRooms.sort((a, b) => {
        const aNum = a.roomNumber || a.roomnumber || '';
        const bNum = b.roomNumber || b.roomnumber || '';
        return aNum.localeCompare(bNum, undefined, { numeric: true });
      });

      // Get expected counts for each building on this floor
      const buildingCodes = Object.keys(buildingFloorCounts).sort();
      const expectedCounts = buildingCodes.map(bc => buildingFloorCounts[bc][floorNum] || 0);
      const totalExpected = expectedCounts.reduce((s, c) => s + c, 0);

      if (totalExpected === 0) {
        // No expected distribution — split evenly
        const perBuilding = Math.ceil(floorRooms.length / buildings.length);
        let idx = 0;
        for (let i = 0; i < buildingCodes.length; i++) {
          const count = Math.min(perBuilding, floorRooms.length - idx);
          for (let j = 0; j < count; j++) {
            roomBuildings.push({ room: floorRooms[idx++], building: buildingByCode[buildingCodes[i]] });
          }
        }
      } else {
        // Distribute proportionally based on expected counts
        let idx = 0;
        for (let i = 0; i < buildingCodes.length; i++) {
          const ratio = expectedCounts[i] / totalExpected;
          let count;
          if (i === buildingCodes.length - 1) {
            count = floorRooms.length - idx; // Last building gets remainder
          } else {
            count = Math.round(floorRooms.length * ratio);
          }
          count = Math.min(count, floorRooms.length - idx);
          for (let j = 0; j < count; j++) {
            roomBuildings.push({ room: floorRooms[idx++], building: buildingByCode[buildingCodes[i]] });
          }
        }
      }
    }

  } else if (BLOCK_MAPPINGS[hostelCode]) {
    // Multi-building with known blockname mapping
    const mapping = BLOCK_MAPPINGS[hostelCode];
    let unmapped = 0;

    for (const r of rooms) {
      const blockName = r.blockName || r.blockname || '';
      const targetBuildingCode = mapping[blockName];

      if (targetBuildingCode && buildingByCode[targetBuildingCode]) {
        roomBuildings.push({ room: r, building: buildingByCode[targetBuildingCode] });
      } else if (blockName === '' || !targetBuildingCode) {
        // No blockname — try to assign to first building or a default
        // For LH: no-blockname rooms (7) are REC building
        // For F: no-blockname rooms (5) go to F1
        // For MBA: no-blockname rooms (5) go to ENT
        let defaultBuilding;
        if (hostelCode === 'LH') defaultBuilding = buildingByCode['REC'];
        else if (hostelCode === 'F') defaultBuilding = buildingByCode['F1'];
        else if (hostelCode === 'MBA') defaultBuilding = buildingByCode['ENT'];
        else defaultBuilding = buildings[0];

        if (defaultBuilding) {
          roomBuildings.push({ room: r, building: defaultBuilding });
          unmapped++;
        }
      }
    }

    console.log(`  Mapped by blockname. ${unmapped} rooms had no blockname (assigned to default building)`);
  }

  if (roomBuildings.length !== rooms.length) {
    console.log(`  WARNING: only ${roomBuildings.length}/${rooms.length} rooms mapped!`);
  }

  // Group by building for renaming
  const byBuilding = {};
  for (const { room, building } of roomBuildings) {
    const key = building.buildingCode;
    if (!byBuilding[key]) byBuilding[key] = { building, rooms: [] };
    byBuilding[key].rooms.push(room);
  }

  // Generate new room numbers per building
  for (const [buildingCode, { building, rooms: bRooms }] of Object.entries(byBuilding)) {
    // Group by floor
    const byFloor = {};
    for (const r of bRooms) {
      const floor = r.floorNumber ?? r.floornumber ?? 0;
      if (!byFloor[floor]) byFloor[floor] = [];
      byFloor[floor].push(r);
    }

    for (const [floor, floorRooms] of Object.entries(byFloor)) {
      const floorNum = Number(floor);
      // Sort by current room number
      floorRooms.sort((a, b) => {
        const aNum = a.roomNumber || a.roomnumber || '';
        const bNum = b.roomNumber || b.roomnumber || '';
        return aNum.localeCompare(bNum, undefined, { numeric: true });
      });

      // Generate new room numbers: {HostelCode}-{BuildingCode}-{Floor}-{Floor}{3-digit-seq}
      for (let i = 0; i < floorRooms.length; i++) {
        const r = floorRooms[i];
        const roomId = r.id || r.roomId || r.roomid;
        const seq = String(i + 1).padStart(3, '0');
        const fourDigit = `${floorNum}${seq}`;
        const newRoomNumber = `${hostelCode}-${buildingCode}-${floorNum}-${fourDigit}`;

        allUpdates.push({
          roomId,
          newRoomNumber,
          buildingId: building.id,
          blockName: buildingCode,
          hostelCode,
        });
      }
    }

    const totalInBuilding = bRooms.length;
    console.log(`  ${buildingCode}: ${totalInBuilding} rooms`);
  }
}

console.log(`\n${'='.repeat(60)}`);
console.log(`Total rooms to update: ${allUpdates.length}`);
console.log('='.repeat(60));

// PASS 1: Rename all to temp names and set buildingId
console.log('\n--- PASS 1: Temp rename + set buildingId ---');
let pass1Ok = 0, pass1Err = 0;

for (let i = 0; i < allUpdates.length; i++) {
  const { roomId, buildingId, blockName } = allUpdates[i];
  const tempName = `__TMP__${i}__`;

  try {
    const res = await fetch(`${BASE}/rooms/${roomId}`, {
      method: 'PUT',
      headers: auth,
      body: JSON.stringify({
        roomNumber: tempName,
        buildingId: buildingId,
        block: blockName,
      }),
    });
    if (!res.ok) {
      const err = await res.text();
      console.error(`  PASS1 ERR [${roomId}]: ${err}`);
      pass1Err++;
    } else {
      pass1Ok++;
    }
  } catch (e) {
    console.error(`  PASS1 ERR [${roomId}]: ${e.message}`);
    pass1Err++;
  }

  if ((i + 1) % 500 === 0) console.log(`  Pass 1: ${i + 1}/${allUpdates.length}`);
}
console.log(`Pass 1 complete: ${pass1Ok} ok, ${pass1Err} errors`);

// PASS 2: Set final room numbers
console.log('\n--- PASS 2: Final room numbers ---');
let pass2Ok = 0, pass2Err = 0;

for (let i = 0; i < allUpdates.length; i++) {
  const { roomId, newRoomNumber } = allUpdates[i];
  const tempName = `__TMP__${i}__`;

  try {
    const res = await fetch(`${BASE}/rooms/${roomId}`, {
      method: 'PUT',
      headers: auth,
      body: JSON.stringify({ roomNumber: newRoomNumber }),
    });
    if (!res.ok) {
      const err = await res.text();
      console.error(`  PASS2 ERR [${roomId}] ${tempName} → ${newRoomNumber}: ${err}`);
      pass2Err++;
    } else {
      pass2Ok++;
    }
  } catch (e) {
    console.error(`  PASS2 ERR [${roomId}]: ${e.message}`);
    pass2Err++;
  }

  if ((i + 1) % 500 === 0) console.log(`  Pass 2: ${i + 1}/${allUpdates.length}`);
}
console.log(`Pass 2 complete: ${pass2Ok} ok, ${pass2Err} errors`);

console.log(`\n=== DONE ===`);
console.log(`Total: ${allUpdates.length} rooms processed`);
console.log(`Pass 1: ${pass1Ok} ok, ${pass1Err} errors`);
console.log(`Pass 2: ${pass2Ok} ok, ${pass2Err} errors`);
