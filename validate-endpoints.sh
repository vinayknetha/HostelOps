#!/bin/bash
# Endpoint Validation Script
BASE="http://localhost:5555"
PASS=0
FAIL=0
ERRORS=""

# Login first
LOGIN=$(curl -s -X POST $BASE/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@nitc.ac.in","password":"Admin@123"}')
TOKEN=$(echo "$LOGIN" | node -e "process.stdin.on('data',d=>{try{console.log(JSON.parse(d).data.accessToken)}catch(e){console.log('')}})" 2>/dev/null)

if [ -z "$TOKEN" ]; then
  echo "FATAL: Login failed. Response: $LOGIN"
  exit 1
fi
echo "Login OK. Token: ${TOKEN:0:30}..."
echo ""

check() {
  local method=$1
  local path=$2
  local body=$3
  local desc=$4
  local expect_status=${5:-200}

  if [ "$method" = "GET" ]; then
    RESP=$(curl -s -w "\n%{http_code}" -X GET "$BASE$path" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json")
  else
    RESP=$(curl -s -w "\n%{http_code}" -X $method "$BASE$path" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d "$body")
  fi

  STATUS=$(echo "$RESP" | tail -1)
  BODY=$(echo "$RESP" | sed '$d')

  # Check if response is JSON (buffer all input before parsing)
  echo "$BODY" | node -e "let buf='';process.stdin.on('data',d=>buf+=d);process.stdin.on('end',()=>{try{JSON.parse(buf);process.exit(0)}catch(e){process.exit(1)}})" 2>/dev/null
  IS_JSON=$?

  if [ "$STATUS" -ge 200 ] && [ "$STATUS" -lt 500 ] && [ "$IS_JSON" -eq 0 ]; then
    echo "  PASS  $method $path ($STATUS) - $desc"
    PASS=$((PASS+1))
  else
    echo "  FAIL  $method $path ($STATUS) - $desc"
    if [ "$IS_JSON" -ne 0 ]; then
      echo "        Not JSON: ${BODY:0:100}"
    fi
    FAIL=$((FAIL+1))
    ERRORS="$ERRORS\n  FAIL $method $path ($STATUS)"
  fi
}

echo "=== PATH MISMATCHES ==="
check GET "/api/rooms/types" "" "rooms/types alias"
check DELETE "/api/hostels/00000000-0000-0000-0000-000000000001/gallery/00000000-0000-0000-0000-000000000001" "" "gallery delete alias"

echo ""
echo "=== AUTH ENDPOINTS ==="
check POST "/api/auth/logout" "" "logout"
check POST "/api/auth/refresh" "" "refresh token"
check POST "/api/auth/change-password" '{"currentPassword":"Admin@123","newPassword":"Admin@123"}' "change password"
check GET "/api/auth/profile" "" "get profile"
check PUT "/api/auth/profile" '{"firstName":"Admin"}' "update profile"
check POST "/api/auth/forgot-password" '{"email":"test@test.com"}' "forgot password (stub)"
check POST "/api/auth/reset-password" '{"token":"test","password":"test123"}' "reset password (stub)"

echo ""
echo "=== APPROVAL ENDPOINTS ==="
check GET "/api/approvals/pending" "" "pending approvals"
check GET "/api/approvals/pending?pageSize=1" "" "pending approvals paginated"
# approve/reject need a real booking ID, so test with bad ID (expect 200 or 404)
check POST "/api/approvals/00000000-0000-0000-0000-000000000001/approve" '{"comments":"test"}' "approve (nonexistent)"
check POST "/api/approvals/00000000-0000-0000-0000-000000000001/reject" '{"reason":"test"}' "reject (nonexistent)"
check GET "/api/approvals/history/00000000-0000-0000-0000-000000000001" "" "approval history"

echo ""
echo "=== HOSTEL ENDPOINTS ==="
check GET "/api/hostels" "" "list hostels"
check GET "/api/hostels?pageSize=100" "" "list hostels paginated"

# Get a real hostel ID
HOSTEL_ID=$(curl -s "$BASE/api/hostels" -H "Authorization: Bearer $TOKEN" | node -e "process.stdin.on('data',d=>{try{const j=JSON.parse(d);const arr=j.data||j;console.log((arr[0]||{}).id||(arr[0]||{}).hostelid||'')}catch(e){console.log('')}})" 2>/dev/null)
echo "  Using hostel ID: $HOSTEL_ID"

if [ -n "$HOSTEL_ID" ]; then
  check GET "/api/hostels/$HOSTEL_ID" "" "get hostel by id"
  check GET "/api/hostels/$HOSTEL_ID/floors" "" "get floors"
  check POST "/api/hostels/$HOSTEL_ID/floors" '{"floors":[]}' "save floors (empty)"
  check GET "/api/hostels/$HOSTEL_ID/notices" "" "get notices"
  check POST "/api/hostels/$HOSTEL_ID/notices" '{"title":"Test Notice","content":"Test"}' "create notice" 201
  check GET "/api/hostels/$HOSTEL_ID/statistics" "" "hostel statistics"
  check GET "/api/hostels/$HOSTEL_ID/gallery" "" "hostel gallery"
  check GET "/api/hostels/$HOSTEL_ID/approvers" "" "hostel approvers"
fi

echo ""
echo "=== AMENITIES ENDPOINTS ==="
check GET "/api/amenities" "" "list amenities"
check GET "/api/amenities/category/Room" "" "amenities by category"
if [ -n "$HOSTEL_ID" ]; then
  check GET "/api/amenities/hostel/$HOSTEL_ID" "" "hostel amenities"
fi

echo ""
echo "=== ROOMS ENDPOINTS ==="
check GET "/api/rooms" "" "list rooms"
check GET "/api/rooms/stats" "" "room stats"
check GET "/api/rooms/available" "" "available rooms"
check POST "/api/rooms/availability/check" '{"hostelId":"'$HOSTEL_ID'"}' "availability check"

# Get a real room ID
ROOM_ID=$(curl -s "$BASE/api/rooms" -H "Authorization: Bearer $TOKEN" | node -e "process.stdin.on('data',d=>{try{const j=JSON.parse(d);const arr=j.data||j;console.log((arr[0]||{}).id||(arr[0]||{}).roomid||'')}catch(e){console.log('')}})" 2>/dev/null)
if [ -n "$ROOM_ID" ]; then
  echo "  Using room ID: $ROOM_ID"
  check GET "/api/rooms/$ROOM_ID" "" "get room by id"
fi

echo ""
echo "=== GUESTS ENDPOINTS ==="
check GET "/api/guests" "" "list guests"
check GET "/api/guests/search?q=test" "" "search guests"
# Get a real guest ID
GUEST_ID=$(curl -s "$BASE/api/guests" -H "Authorization: Bearer $TOKEN" | node -e "process.stdin.on('data',d=>{try{const j=JSON.parse(d);const arr=j.data||j;console.log((arr[0]||{}).id||(arr[0]||{}).guestid||'')}catch(e){console.log('')}})" 2>/dev/null)
if [ -n "$GUEST_ID" ]; then
  echo "  Using guest ID: $GUEST_ID"
  check GET "/api/guests/$GUEST_ID" "" "get guest by id"
  check GET "/api/guests/$GUEST_ID/bookings" "" "guest bookings"
fi

echo ""
echo "=== USERS ENDPOINTS ==="
check GET "/api/users" "" "list users"
check GET "/api/users/available-approvers" "" "available approvers"
# Get a real user ID
USER_ID=$(curl -s "$BASE/api/users" -H "Authorization: Bearer $TOKEN" | node -e "process.stdin.on('data',d=>{try{const j=JSON.parse(d);const arr=j.data||j;console.log((arr[0]||{}).id||(arr[0]||{}).userid||'')}catch(e){console.log('')}})" 2>/dev/null)
if [ -n "$USER_ID" ]; then
  echo "  Using user ID: $USER_ID"
  check GET "/api/users/$USER_ID" "" "get user by id"
fi

echo ""
echo "=== BOOKING ENDPOINTS ==="
check GET "/api/bookings" "" "list bookings"
check GET "/api/bookings/my" "" "my bookings"
# Get a real booking ID
BOOKING_ID=$(curl -s "$BASE/api/bookings" -H "Authorization: Bearer $TOKEN" | node -e "process.stdin.on('data',d=>{try{const j=JSON.parse(d);const arr=j.data||j;console.log((arr[0]||{}).id||(arr[0]||{}).bookingid||'')}catch(e){console.log('')}})" 2>/dev/null)
if [ -n "$BOOKING_ID" ]; then
  echo "  Using booking ID: $BOOKING_ID"
  check GET "/api/bookings/$BOOKING_ID" "" "get booking by id"
  check GET "/api/bookings/$BOOKING_ID/approval-history" "" "booking approval history"
fi
check POST "/api/bookings/calculate-cost" '{"checkInDate":"2026-03-01","checkOutDate":"2026-03-03","numberOfGuests":1}' "calculate cost"

echo ""
echo "=== CONFIG ENDPOINTS ==="
check GET "/api/v1/config/tenant" "" "get tenant info"
check GET "/api/config/roles" "" "get roles"

echo ""
echo "=== DASHBOARD/SIDEBAR ==="
check GET "/api/dashboard/stats" "" "dashboard stats"
check GET "/api/dashboard/recent-bookings" "" "recent bookings"
check GET "/api/sidebar-counts" "" "sidebar counts"

echo ""
echo "=== NOTIFICATIONS ==="
if [ -n "$USER_ID" ]; then
  check GET "/api/notifications?userId=$USER_ID" "" "notifications"
fi
check GET "/api/notification-templates" "" "notification templates"

echo ""
echo "=== REPORTS ==="
check GET "/api/reports/dashboard" "" "reports dashboard"
check GET "/api/reports/occupancy/trend" "" "occupancy trend"
check GET "/api/reports/revenue" "" "revenue report"
check GET "/api/reports/bookings/by-department" "" "bookings by department"
check GET "/api/reports/export/occupancy" "" "export (stub)"

echo ""
echo "=== PAYMENTS ==="
check GET "/api/payments" "" "list payments"
check GET "/api/payments/booking/00000000-0000-0000-0000-000000000001" "" "booking payments (nonexistent)"

echo ""
echo "=== PUBLIC ENDPOINTS ==="
check GET "/api/public/demo-bookings" "" "demo bookings"
check GET "/api/public/booking-status?bookingNumber=BK-TEST" "" "booking status"

echo ""
echo "=== SUPERADMIN ==="
check GET "/api/superadmin/tenants" "" "list tenants"
check GET "/api/superadmin/analytics" "" "analytics"
check GET "/api/superadmin/users" "" "superadmin users"
check GET "/api/superadmin/health" "" "health check"
check GET "/api/superadmin/impersonate/current" "" "impersonate current"
check GET "/api/superadmin/impersonate/history" "" "impersonate history"

# Get a real tenant ID
TENANT_ID=$(curl -s "$BASE/api/superadmin/tenants" -H "Authorization: Bearer $TOKEN" | node -e "process.stdin.on('data',d=>{try{const j=JSON.parse(d);console.log(j.data[0].id||'')}catch(e){console.log('')}})" 2>/dev/null)
if [ -n "$TENANT_ID" ]; then
  echo "  Using tenant ID: $TENANT_ID"
  check GET "/api/superadmin/tenants/$TENANT_ID" "" "get tenant by id"
fi

echo ""
echo "========================================"
echo "RESULTS: $PASS passed, $FAIL failed"
echo "========================================"
if [ $FAIL -gt 0 ]; then
  echo -e "Failed endpoints:$ERRORS"
fi
