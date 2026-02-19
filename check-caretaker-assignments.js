#!/usr/bin/env node
/**
 * Assign caretakers to hostels via REST API
 * This script:
 * 1. Gets all caretakers
 * 2. Gets all hostels
 * 3. Matches caretakers to hostels (round-robin style or name-based if possible)
 */

const API_BASE = 'http://localhost:7000/api/v1';

// Admin credentials for authentication
const ADMIN_EMAIL = 'admin@nitc.ac.in';
const ADMIN_PASSWORD = 'Admin@123';

let adminToken = null;

async function getAdminToken() {
  try {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD })
    });
    
    if (!res.ok) {
      throw new Error(`Login failed: ${res.status}`);
    }
    
    const data = await res.json();
    adminToken = data.data?.token || data.token;
    console.log('✅ Got admin token\n');
    return adminToken;
  } catch (err) {
    console.error('❌ Failed to get admin token:', err.message);
    process.exit(1);
  }
}

async function apiCall(endpoint, method = 'GET', body = null) {
  const options = {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(adminToken && { 'Authorization': `Bearer ${adminToken}` })
    }
  };
  
  if (body) {
    options.body = JSON.stringify(body);
  }
  
  const res = await fetch(`${API_BASE}${endpoint}`, options);
  if (!res.ok) {
    console.error(`API Error [${method} ${endpoint}]: ${res.status}`);
    const text = await res.text();
    console.error(text);
    throw new Error(`API call failed: ${res.status}`);
  }
  
  return res.json();
}

async function main() {
  try {
    console.log('🚀 Caretaker Assignment Script\n');
    
    // Get admin token
    await getAdminToken();
    
    // Get all caretakers
    console.log('📋 Fetching caretakers...');
    const caretakersRes = await apiCall('/users?role=CARETAKER&pageSize=100');
    const caretakers = caretakersRes.data || [];
    console.log(`Found ${caretakers.length} caretakers\n`);
    
    // Get all hostels
    console.log('🏨 Fetching hostels...');
    const hostelsRes = await apiCall('/hostels?pageSize=100');
    const hostels = hostelsRes.data || [];
    console.log(`Found ${hostels.length} hostels\n`);
    
    // Show current assignments
    console.log('📊 Current assignments:');
    console.log('='.repeat(80));
    
    let assignedCount = 0;
    let unassignedHostels = [];
    
    caretakers.forEach(c => {
      const hostelName = c.assignedHostelName || 'NOT ASSIGNED';
      console.log(`${c.firstName} ${c.lastName || ''} → ${hostelName}`);
      if (!c.assignedHostelName) {
        assignedCount++;
      }
    });
    
    hostels.forEach(h => {
      const caretaker = caretakers.find(c => c.assignedHostelName === h.hostelname || c.assignedHostelName === h.name);
      if (!caretaker) {
        unassignedHostels.push(h);
      }
    });
    
    console.log('\n' + '='.repeat(80));
    console.log(`\n📈 Summary:`);
    console.log(`  Caretakers: ${caretakers.length}`);
    console.log(`  Caretakers without assignment: ${caretakers.filter(c => !c.assignedHostelName).length}`);
    console.log(`  Hostels without caretaker: ${unassignedHostels.length}`);
    
    // Don't auto-assign - just show what needs to be done
    if (unassignedHostels.length > 0) {
      console.log(`\n⚠️  Action needed:`);
      console.log('  The following hostels need caretaker assignments:');
      unassignedHostels.forEach((h, idx) => {
        console.log(`    ${idx + 1}. ${h.hostelname || h.name}`);
      });
    } else {
      console.log('\n✅ All hostels have caretakers assigned!');
    }
    
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
}

main();
