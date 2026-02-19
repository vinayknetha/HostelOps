const res = await fetch('http://localhost:5003/api/v1/hostels?pageSize=100');
const json = await res.json();
const items = json.data || [];
console.log('Total returned:', items.length);
items.forEach((h, i) => {
  const code = h.code || h.hostelcode || '';
  const name = h.name || h.hostelname || '';
  const active = h.isActive ?? h.isactive ?? 'unknown';
  console.log(`${i + 1}. ${code.padEnd(12)} ${name.padEnd(35)} active=${active}`);
});

// Also check directly if there are inactive ones hidden
const res2 = await fetch('http://localhost:5003/api/hostels?pageSize=100&includeInactive=true');
const json2 = await res2.json();
const items2 = json2.data || [];
if (items2.length !== items.length) {
  console.log(`\nWith inactive: ${items2.length} total`);
  const missing = items2.filter(h2 => !items.find(h1 => (h1.id || h1.hostelid) === (h2.id || h2.hostelid)));
  missing.forEach(h => {
    const code = h.code || h.hostelcode || '';
    const name = h.name || h.hostelname || '';
    console.log(`  MISSING: ${code.padEnd(12)} ${name.padEnd(35)} active=${h.isActive ?? h.isactive}`);
  });
}
