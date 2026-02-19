import pg from 'pg';
const { Pool } = pg;

const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://neondb_owner:npg_IdQfl76jWMuT@ep-odd-violet-ahabp88g.c-3.us-east-1.aws.neon.tech/neondb?sslmode=require';

const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function main() {
  const tenantRes = await pool.query('SELECT tenantid FROM tenants LIMIT 1');
  const tenantId = tenantRes.rows[0].tenantid;

  // Fix Guest House Atithi - create floors from actual room data
  const atithi = await pool.query("SELECT hostelid FROM hostels WHERE hostelcode='ATITHI'");
  const atithiId = atithi.rows[0].hostelid;
  const atithiBldg = await pool.query('SELECT buildingid FROM buildings WHERE hostelid=$1 AND isactive=true', [atithiId]);
  const atithiBldgId = atithiBldg.rows[0].buildingid;

  const atithiRooms = await pool.query(
    `SELECT floornumber, COUNT(*) as cnt, COALESCE(SUM(bedcount),0) as beds
     FROM rooms WHERE hostelid=$1 AND isactive=true GROUP BY floornumber ORDER BY floornumber`,
    [atithiId]
  );

  console.log('Creating floors for Guest House Atithi...');
  const floorNames = ['Ground Floor', 'First Floor', 'Second Floor', 'Third Floor', 'Fourth Floor'];
  for (let i = 0; i < atithiRooms.rows.length; i++) {
    const r = atithiRooms.rows[i];
    const name = floorNames[r.floornumber] || 'Floor ' + r.floornumber;
    await pool.query(
      `INSERT INTO hostelfloors (id, tenantid, hostelid, buildingid, floornumber, floorname, roomcount, bedcount, displayorder, isactive, createdat)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, true, NOW())`,
      [tenantId, atithiId, atithiBldgId, r.floornumber, name, parseInt(r.cnt), parseInt(r.beds), i]
    );
    console.log('  ' + name + ': ' + r.cnt + ' rooms, ' + r.beds + ' beds');
  }
  console.log('Done!');

  // Fix Research Scholars Hostel - create placeholder floors (no actual rooms in DB)
  const rsh = await pool.query("SELECT hostelid,totalrooms,totalbeds FROM hostels WHERE hostelcode='RSH'");
  const rshId = rsh.rows[0].hostelid;
  const rshBldg = await pool.query('SELECT buildingid FROM buildings WHERE hostelid=$1 AND isactive=true', [rshId]);
  const rshBldgId = rshBldg.rows[0].buildingid;

  console.log('\nCreating floors for Research Scholars Hostel...');
  const rshFloors = [
    { num: 0, name: 'Ground Floor', rooms: 25, beds: 25 },
    { num: 1, name: 'First Floor', rooms: 25, beds: 25 },
    { num: 2, name: 'Second Floor', rooms: 25, beds: 25 },
    { num: 3, name: 'Third Floor', rooms: 25, beds: 25 },
  ];
  for (let i = 0; i < rshFloors.length; i++) {
    const f = rshFloors[i];
    await pool.query(
      `INSERT INTO hostelfloors (id, tenantid, hostelid, buildingid, floornumber, floorname, roomcount, bedcount, displayorder, isactive, createdat)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, true, NOW())`,
      [tenantId, rshId, rshBldgId, f.num, f.name, f.rooms, f.beds, i]
    );
    console.log('  ' + f.name + ': ' + f.rooms + ' rooms, ' + f.beds + ' beds');
  }
  console.log('Done!');

  // Verify fix
  console.log('\n=== Verification ===');
  const verify = await pool.query(`
    SELECT h.hostelname,
      h.totalrooms AS stored_rooms, h.totalbeds AS stored_beds,
      COALESCE((SELECT SUM(f.roomcount) FROM hostelfloors f JOIN buildings b ON f.buildingid=b.buildingid WHERE b.hostelid=h.hostelid AND f.isactive=true AND b.isactive=true),0) AS calc_rooms,
      COALESCE((SELECT SUM(f.bedcount) FROM hostelfloors f JOIN buildings b ON f.buildingid=b.buildingid WHERE b.hostelid=h.hostelid AND f.isactive=true AND b.isactive=true),0) AS calc_beds
    FROM hostels h WHERE h.isactive=true ORDER BY h.hostelname
  `);
  console.log('Hostel'.padEnd(35) + 'Stored'.padEnd(14) + 'Calculated'.padEnd(14) + 'Match?');
  console.log('='.repeat(70));
  verify.rows.forEach(r => {
    const match = (r.stored_rooms == r.calc_rooms && r.stored_beds == r.calc_beds) ? 'OK' : 'MISMATCH';
    console.log(
      r.hostelname.padEnd(35) +
      (r.stored_rooms + '/' + r.stored_beds).padEnd(14) +
      (r.calc_rooms + '/' + r.calc_beds).padEnd(14) +
      match
    );
  });

  await pool.end();
}

main().catch(err => { console.error(err); process.exit(1); });
