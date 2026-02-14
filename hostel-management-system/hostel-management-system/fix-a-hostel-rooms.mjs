/**
 * Fix A Hostel room data:
 * - Floor 0 (GF): has 42 rooms, expected 48 → add 6 missing
 * - Floor 1 (1F): has 73 rooms, expected 47 → reassign overflow (148-172) to floor 2
 * - Floor 2 (2F): has 0 rooms, expected 46 → create remaining after reassignment
 *
 * Expected layout: GF:48, 1F:47, 2F:46 = 141 rooms
 * Run from: hostel-management-system/hostel-management-system/
 *   node fix-a-hostel-rooms.mjs
 */
import pg from 'pg';
import { readFileSync } from 'fs';

// Parse server/.env manually (dotenv not installed at this level)
const envContent = readFileSync('server/.env', 'utf8');
for (const line of envContent.split('\n')) {
  const m = line.match(/^(\w+)=(.*)/);
  if (m) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
}

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
  const client = await pool.connect();
  try {
    // Get A Hostel ID
    const hostelRes = await client.query(
      `SELECT hostelid FROM hostels WHERE hostelcode = 'A-HOSTEL' LIMIT 1`
    );
    if (hostelRes.rows.length === 0) {
      console.log('A Hostel not found');
      return;
    }
    const hostelId = hostelRes.rows[0].hostelid;
    console.log('A Hostel ID:', hostelId);

    // Get current room stats
    const statsRes = await client.query(
      `SELECT floornumber, COUNT(*) as cnt FROM rooms WHERE hostelid = $1 AND isactive = true GROUP BY floornumber ORDER BY floornumber`,
      [hostelId]
    );
    console.log('\n=== Current Room Distribution ===');
    for (const r of statsRes.rows) {
      console.log(`  Floor ${r.floornumber}: ${r.cnt} rooms`);
    }
    const total = statsRes.rows.reduce((s, r) => s + parseInt(r.cnt), 0);
    console.log(`  Total: ${total}`);

    // Get room type IDs
    const tenantRes = await client.query(`SELECT tenantid FROM hostels WHERE hostelid = $1`, [hostelId]);
    const tenantId = tenantRes.rows[0].tenantid;

    const tripleRes = await client.query(`SELECT roomtypeid FROM roomtypes WHERE typecode = 'TRIPLE' AND tenantid = $1`, [tenantId]);
    const doubleRes = await client.query(`SELECT roomtypeid FROM roomtypes WHERE typecode = 'DOUBLE' AND tenantid = $1`, [tenantId]);
    const attachedRes = await client.query(`SELECT roomtypeid FROM roomtypes WHERE typecode = 'ATTACHED' AND tenantid = $1`, [tenantId]);

    const tripleTypeId = tripleRes.rows[0]?.roomtypeid;
    const doubleTypeId = doubleRes.rows[0]?.roomtypeid;
    const attachedTypeId = attachedRes.rows[0]?.roomtypeid;

    console.log('\nRoom type IDs:', { triple: tripleTypeId, double: doubleTypeId, attached: attachedTypeId });

    const amenities = '["Bed","Cupboard","Study Table","Chair","Fan","Light","Plug Point"]';

    await client.query('BEGIN');

    // ─── Step 1: Fix Floor 0 (GF) ─────────────────────
    // Currently: 35 A-HOSTEL + 5 specials + 2 New Block = 42
    // Need: 48 total = 6 more rooms
    // Add A-HOSTEL-036 to A-HOSTEL-041 (3 triple + 2 double + 1 attached to match seed variety)
    console.log('\n--- Step 1: Adding missing Floor 0 rooms ---');
    const floor0Additions = [
      { num: 'A-HOSTEL-036', type: tripleTypeId, beds: 3 },
      { num: 'A-HOSTEL-037', type: tripleTypeId, beds: 3 },
      { num: 'A-HOSTEL-038', type: tripleTypeId, beds: 3 },
      { num: 'A-HOSTEL-039', type: doubleTypeId || tripleTypeId, beds: 2 },
      { num: 'A-HOSTEL-040', type: doubleTypeId || tripleTypeId, beds: 2 },
      { num: 'A-HOSTEL-041', type: attachedTypeId || tripleTypeId, beds: 1 },
    ];

    for (const room of floor0Additions) {
      const exists = await client.query(`SELECT 1 FROM rooms WHERE hostelid = $1 AND roomnumber = $2`, [hostelId, room.num]);
      if (exists.rows.length === 0) {
        await client.query(`
          INSERT INTO rooms (roomid, tenantid, hostelid, roomtypeid, roomnumber, floornumber, bedcount, currentoccupancy, status, amenities, isactive, createdat, updatedat)
          VALUES (gen_random_uuid(), $1, $2, $3, $4, 0, $5, 0, 'Available', $6, true, NOW(), NOW())
        `, [tenantId, hostelId, room.type, room.num, room.beds, amenities]);
        console.log(`  Created ${room.num} on floor 0`);
      } else {
        console.log(`  ${room.num} already exists, skipping`);
      }
    }

    // ─── Step 2: Fix Floor 1 overflow → move to Floor 2 ─────────────────────
    // Floor 1 has: A-001 + A-HOSTEL-101..172 = 73 rooms
    // Should have 47 rooms: keep A-001 + A-HOSTEL-101..146 = 47
    // Move A-HOSTEL-147..172 → rename to A-HOSTEL-201..226 on floor 2
    console.log('\n--- Step 2: Reassigning overflow rooms to Floor 2 ---');

    // First, figure out which rooms to reassign (148-172 = 25 rooms)
    const overflowRes = await client.query(`
      SELECT roomid, roomnumber FROM rooms
      WHERE hostelid = $1 AND roomnumber LIKE 'A-HOSTEL-1%'
        AND CAST(SUBSTRING(roomnumber FROM 'A-HOSTEL-(.*)') AS INTEGER) >= 148
      ORDER BY roomnumber
    `, [hostelId]);

    console.log(`  Found ${overflowRes.rows.length} overflow rooms to reassign`);

    for (const row of overflowRes.rows) {
      const oldNum = parseInt(row.roomnumber.replace('A-HOSTEL-', ''));
      const newNum = oldNum - 148 + 201; // 148→201, 149→202, ..., 172→225
      const newRoomNumber = `A-HOSTEL-${String(newNum).padStart(3, '0')}`;

      await client.query(`
        UPDATE rooms SET roomnumber = $1, floornumber = 2, updatedat = NOW() WHERE roomid = $2
      `, [newRoomNumber, row.roomid]);
      console.log(`  ${row.roomnumber} → ${newRoomNumber} (floor 2)`);
    }

    // Also move A-HOSTEL-147 to floor 1 (it should stay, it's room 47 on 1F)
    // Keep A-001 + A-HOSTEL-101..147 = 48 rooms on floor 1
    // That's 1 extra. Let's also move A-HOSTEL-147 to floor 2
    // Actually: A-001 + A-HOSTEL-101..146 = 1 + 46 = 47 rooms. Perfect.
    // Move A-HOSTEL-147 to floor 2 as well
    const r147 = await client.query(`SELECT roomid FROM rooms WHERE hostelid = $1 AND roomnumber = 'A-HOSTEL-147'`, [hostelId]);
    if (r147.rows.length > 0) {
      const newNum = 226; // continues from 225
      await client.query(`
        UPDATE rooms SET roomnumber = $1, floornumber = 2, updatedat = NOW() WHERE roomid = $2
      `, [`A-HOSTEL-${String(newNum).padStart(3, '0')}`, r147.rows[0].roomid]);
      console.log(`  A-HOSTEL-147 → A-HOSTEL-${String(newNum).padStart(3, '0')} (floor 2)`);
    }

    // ─── Step 3: Add remaining Floor 2 rooms ─────────────────────
    // After reassignment: floor 2 has 26 rooms (201-226)
    // Need 46 total: add 227-246 = 20 more rooms
    console.log('\n--- Step 3: Adding remaining Floor 2 rooms ---');

    for (let i = 227; i <= 246; i++) {
      const roomNum = `A-HOSTEL-${String(i).padStart(3, '0')}`;
      const exists = await client.query(`SELECT 1 FROM rooms WHERE hostelid = $1 AND roomnumber = $2`, [hostelId, roomNum]);
      if (exists.rows.length === 0) {
        // Mix room types: mostly triple, some double, one attached
        let typeId = tripleTypeId;
        let beds = 3;
        if (i >= 243 && i <= 244) { typeId = doubleTypeId || tripleTypeId; beds = 2; }
        if (i === 245) { typeId = attachedTypeId || tripleTypeId; beds = 1; }

        await client.query(`
          INSERT INTO rooms (roomid, tenantid, hostelid, roomtypeid, roomnumber, floornumber, bedcount, currentoccupancy, status, amenities, isactive, createdat, updatedat)
          VALUES (gen_random_uuid(), $1, $2, $3, $4, 2, $5, 0, 'Available', $6, true, NOW(), NOW())
        `, [tenantId, hostelId, typeId, roomNum, beds, amenities]);
        console.log(`  Created ${roomNum} on floor 2`);
      }
    }

    // ─── Step 4: Update hostelfloors room/bed counts ─────────────────────
    console.log('\n--- Step 4: Updating hostelfloors counts ---');

    const floorStats = await client.query(`
      SELECT floornumber, COUNT(*) as roomcount, COALESCE(SUM(bedcount), 0) as bedcount
      FROM rooms WHERE hostelid = $1 AND isactive = true
      GROUP BY floornumber ORDER BY floornumber
    `, [hostelId]);

    for (const fs of floorStats.rows) {
      await client.query(`
        UPDATE hostelfloors SET roomcount = $1, bedcount = $2
        WHERE hostelid = $3 AND floornumber = $4
      `, [parseInt(fs.roomcount), parseInt(fs.bedcount), hostelId, fs.floornumber]);
      console.log(`  Floor ${fs.floornumber}: ${fs.roomcount} rooms, ${fs.bedcount} beds`);
    }

    await client.query('COMMIT');

    // Final verification
    const finalRes = await client.query(`
      SELECT floornumber, COUNT(*) as cnt FROM rooms WHERE hostelid = $1 AND isactive = true GROUP BY floornumber ORDER BY floornumber
    `, [hostelId]);
    console.log('\n=== Final Room Distribution ===');
    let finalTotal = 0;
    for (const r of finalRes.rows) {
      console.log(`  Floor ${r.floornumber}: ${r.cnt} rooms`);
      finalTotal += parseInt(r.cnt);
    }
    console.log(`  Total: ${finalTotal}`);

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error:', error);
  } finally {
    client.release();
    await pool.end();
  }
}

main();
