import { readFileSync } from 'fs';
const raw = readFileSync('./tmp-rooms.json', 'utf8');
const data = JSON.parse(raw);
const byHostel = {};
data.data.forEach(r => {
  const h = r.hostelName;
  if (!(h in byHostel)) byHostel[h] = [];
  byHostel[h].push({ rn: r.roomNumber, fl: r.floorNumber, bl: r.blockName });
});
Object.entries(byHostel).forEach(([h, rooms]) => {
  console.log(`\n=== ${h} (${rooms.length} rooms) ===`);
  rooms.sort((a, b) => a.rn.localeCompare(b.rn)).slice(0, 8).forEach(r =>
    console.log(`  ${r.rn}  Floor:${r.fl} Block:${r.bl || '-'}`)
  );
  if (rooms.length > 8) console.log(`  ... (${rooms.length - 8} more)`);
});
