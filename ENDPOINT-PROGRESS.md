# Node.js Server Endpoint Implementation Progress

**ALL ENDPOINTS IMPLEMENTED** - 62 endpoints added/fixed

## Path Mismatches (QUICK FIXES)
- [x] `/api/rooms/types` — added alias to existing `/api/room-types`
- [x] `/api/hostels/:id/gallery/:imageId` DELETE — added alias to existing `/api/gallery/:imageId`

## HIGH Priority — Called from actual pages
### Auth
- [x] POST `/api/auth/logout`
- [x] POST `/api/auth/refresh`
- [x] POST `/api/auth/change-password`
- [x] GET `/api/auth/profile`
- [x] PUT `/api/auth/profile`

### Approvals
- [x] GET `/api/approvals/pending`
- [x] POST `/api/approvals/:id/approve`
- [x] POST `/api/approvals/:id/reject`
- [x] GET `/api/approvals/history/:id`

### Hostel Sub-resources
- [x] GET `/api/hostels/:id/floors`
- [x] POST `/api/hostels/:id/floors`
- [x] GET `/api/hostels/:id/notices`
- [x] POST `/api/hostels/:id/notices`
- [x] PUT `/api/hostels/:id/notices/:nid`
- [x] DELETE `/api/hostels/:id/notices/:nid`

### Amenities
- [x] GET `/api/amenities`
- [x] POST `/api/amenities`
- [x] PUT `/api/amenities/:id`
- [x] GET `/api/amenities/hostel/:id`
- [x] POST `/api/amenities/hostel/:id`
- [x] GET `/api/amenities/category/:cat`

### Config
- [x] GET `/api/config/roles`
- [x] POST `/api/config/upload-logo`

### Bookings
- [x] POST `/api/bookings/:id/cancel`
- [x] POST `/api/bookings/public`

### Rooms
- [x] GET `/api/rooms/:id`
- [x] PUT `/api/rooms/:id`
- [x] PUT `/api/rooms/:id/amenities`

### Guests
- [x] POST `/api/guests`

### Users
- [x] POST `/api/users/:id/activate`
- [x] POST `/api/users/:id/deactivate`

## MEDIUM Priority — api.ts service layer
### Auth
- [x] POST `/api/auth/forgot-password` (stub - acknowledges request)
- [x] POST `/api/auth/reset-password` (stub - acknowledges request)

### Bookings
- [x] PUT `/api/bookings/:id`
- [x] POST `/api/bookings/:id/check-in`
- [x] POST `/api/bookings/:id/check-out`
- [x] GET `/api/bookings/my`
- [x] POST `/api/bookings/calculate-cost`

### Guests
- [x] GET `/api/guests/:id`
- [x] PUT `/api/guests/:id`
- [x] GET `/api/guests/search`

### Rooms
- [x] GET `/api/rooms/available`
- [x] POST `/api/rooms/availability/check`
- [x] POST `/api/rooms`
- [x] POST `/api/rooms/types` (create room type)

### Hostels
- [x] GET `/api/hostels/:id/statistics`
- [x] POST `/api/hostels`

### Users
- [x] DELETE `/api/users/:id` (delete user + cleanup references)

## LOW Priority — Reports / SuperAdmin extras
### Reports
- [x] GET `/api/reports/dashboard`
- [x] GET `/api/reports/occupancy/trend`
- [x] GET `/api/reports/revenue`
- [x] GET `/api/reports/bookings/by-department`
- [x] GET `/api/reports/export/:type` (stub - returns message)

### Payments
- [x] GET `/api/payments`
- [x] GET `/api/payments/:id`
- [x] GET `/api/payments/:id/receipt`
- [x] POST `/api/payments/initiate`
- [x] GET `/api/payments/verify/:id`
- [x] GET `/api/payments/booking/:id`

### SuperAdmin
- [x] GET `/api/superadmin/tenants/:id`
- [x] GET `/api/superadmin/users/:id`
- [x] GET `/api/superadmin/health`
- [x] GET `/api/superadmin/impersonate/current`
- [x] GET `/api/superadmin/impersonate/history`
- [x] GET `/api/superadmin/impersonate/validate/:id`

## Notes
- All endpoints follow the same pattern as existing server code: raw pg queries, camelCase DTO mapping
- The `/api/v1/` prefix is handled by the rewrite middleware at line 46-49
- Stubs marked where full implementation requires external services (email, payment gateway)
- `forgot-password` and `reset-password` are stubs (no email service configured)
- `reports/export` is a stub (CSV/Excel generation not yet implemented)
