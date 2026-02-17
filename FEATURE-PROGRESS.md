# Feature Progress Tracker

## Admin (HOSTEL_ADMIN) Capability Matrix

| # | Capability | Status | Backend | Frontend | Notes |
|---|---|---|---|---|---|
| 1 | Create / Modify Hostel Policies | **MISSING** | No endpoint | No UI | No policy concept exists in the system |
| 2 | Add / Remove Hostels | **PARTIAL** | POST/PUT exist, no DELETE | Add/Edit pages exist | Can add and edit hostels. No delete hostel endpoint |
| 3 | Enable / Disable Guest Booking | **YES** | `isActive` + `isFeatured` on PUT /api/hostels/:id | Toggle switches on Hostel Edit page | `isActive` = hostel operational, `isFeatured` = show on homepage |
| 4 | View All Bookings (Hostel-wide) | **YES** | GET /api/bookings | BookingsPage | Admin sees ALL bookings across all hostels |
| 5 | View Hostel-Specific Bookings | **YES** | `?hostelId=` filter works | Auto-scoped for HOSTEL_ADMIN, WARDEN, CARETAKER | SUPER_ADMIN/TENANT_ADMIN see all hostels |
| 6 | Approve / Reject Booking | **YES** | POST approve/reject | Approve/Reject buttons | Works at Level 3 (Hostel Administration) |
| 7 | Modify Booking Dates / Details | **YES** | PUT /api/bookings/:id | Edit button on Stay Details card | Admin can edit dates, guests, purpose, department inline |
| 8 | Assign Rooms to Guests | **YES** | POST assign-room, DELETE rooms/:id, GET rooms | Room Assignment card + picker modal | Admin can assign/remove rooms from any booking |
| 9 | Check-in / Check-out | **YES** | POST check-in/check-out | Check-in/Check-out buttons in sidebar | Visible when status is Confirmed/PaymentPending or CheckedIn |
| 10 | Update Room Availability Status | **YES** | PUT /api/rooms/:id | RoomsPage edit | Admin can edit room status, beds, rate |
| 11 | Generate Reports | **YES** | 4 endpoints + CSV export | ReportsPage wired to APIs | Dashboard, occupancy, revenue trend, departments, CSV export dropdown |
| 12 | User Management (Add/Remove Staff) | **API ONLY** | Full CRUD endpoints | Employees page blocked for HOSTEL_ADMIN | Frontend restricts to SUPER_ADMIN/TENANT_ADMIN only |
| 13 | Bulk Bookings | **YES** | POST /api/bookings/bulk | BulkBookingsPage with CSV import | Multi-guest form, CSV paste, results table |

---

## Detailed Gap Analysis

### 4. Hostel Policies (Create / Modify)
- **What's needed**: A `hostelpolicies` table with fields like `policyType`, `policyText`, `isActive`
- **Endpoints**: `GET/POST/PUT/DELETE /api/hostels/:id/policies`
- **Frontend**: Policy management section in Hostel Edit page or dedicated Policies page
- **Priority**: Medium

### 5. Delete Hostel
- **What's needed**: `DELETE /api/hostels/:id` endpoint with cascade logic (rooms, floors, buildings, bookings, wardens)
- **Reference**: `scripts/remove-hostels.mjs` already implements the cascade deletion logic
- **Priority**: Low (rare operation, can use script)

### 7. Hostel-Specific Booking Scoping for Admin
- **What's needed**: Frontend `BookingsPage.tsx` should auto-filter by `hostelId` for HOSTEL_ADMIN (like it does for WARDEN/CARETAKER)
- **Current behavior**: HOSTEL_ADMIN sees ALL bookings, not just their hostel's
- **Priority**: High

### 8. Modify Booking Dates / Details (UI)
- **What's needed**: Edit form in `BookingDetailPage.tsx` to modify dates, purpose, guest count, department, notes
- **Backend**: `PUT /api/bookings/:id` already supports all these fields
- **Priority**: High

### 9. Assign Rooms to Existing Bookings — DONE
- **Implemented**:
  - `POST /api/bookings/:id/assign-room` — assigns a room with overlap checking, auto-calculates rate
  - `DELETE /api/bookings/:id/rooms/:roomId` — removes a room assignment, recalculates total
  - `GET /api/bookings/:id/rooms` — lists assigned rooms with full details
  - Room Assignment card in BookingDetailPage with assigned rooms list + "Assign Room" picker modal
  - Available rooms filtered by hostel and date range, overlap detection prevents double-booking

### 10. Check-in / Check-out (UI) — DONE
- **Implemented**:
  - Check-in button: sidebar card "Guest Arrival" with blue "Check In Guest" button, visible when status is `Confirmed` or `PaymentPending`
  - Check-out button: sidebar card "Guest Departure" with indigo "Check Out Guest" button, visible when status is `CheckedIn`
  - Both buttons require admin role and show confirmation dialog before calling backend

### 11. Report Export — DONE
- **Implemented**:
  - `GET /api/reports/export/:reportType` returns CSV with proper headers and Content-Disposition
  - Supported types: `bookings`, `revenue`, `occupancy`, `departments`
  - Frontend: Export dropdown with 4 options, downloads CSV file via blob URL
  - ReportsPage fully wired to all 4 backend APIs (dashboard, occupancy/trend, revenue, by-department)
  - Revenue endpoint enhanced with `monthlyTrend[]` (last 6 months) and `todayRevenue`
  - Occupancy chart shows per-hostel bars with color coding (green < 50%, amber 50-80%, red > 80%)

### 12. User Management for HOSTEL_ADMIN
- **Options**:
  - A) Open `/admin/employees` to HOSTEL_ADMIN with scoped view (only their hostel's staff)
  - B) Build a separate lightweight Staff Management page for HOSTEL_ADMIN
- **Backend**: All CRUD endpoints exist and work, just need frontend access
- **Priority**: High

### 13. Bulk Bookings (UI) — DONE
- **Implemented**:
  - `/bookings/bulk` page with multi-guest form (add/remove rows dynamically)
  - CSV paste mode: paste CSV text, parse into guest rows with Name, Email, Phone, ID Type, ID Number
  - Hostel dropdown, date range, purpose, invited-by fields
  - Validation: checks all required fields, valid emails, at least one guest
  - Success results table showing guest names, emails, and booking numbers
  - "Bulk Booking" button on BookingsPage header navigates to this page

---

## 1. Notifications - In-App Alerts System

### What's Working
| Component | Status | Notes |
|-----------|--------|-------|
| Database tables (`notifications`, `notificationtemplates`) | Done | Full schema with indexes |
| Server: `GET /api/notifications?userId=` | Done | Returns last 20 with booking info |
| Server: `PATCH /api/notifications/:id/read` | Done | Mark single as read |
| Server: `PATCH /api/notifications/mark-all-read` | Done | Mark all as read for user |
| Server: `GET /api/notification-templates` | Done | Fetch templates |
| Server: `PUT /api/notification-templates/:id` | Done | Update templates |
| Server: `createNotificationsForBooking()` | Done | Level-aware: notifies correct role per approval level |
| Bell icon dropdown (MainLayout header) | Done | Badge count, 2-min polling, mark-as-read |
| Template management (SettingsPage) | Done | Edit templates, toggle active |

### What's Missing
| Component | Status | Priority |
|-----------|--------|----------|
| Dedicated `/notifications` page (full history) | Not Started | High |
| Route `/notifications` in App.tsx | Not Started | High |
| Notification filtering (type, date, read/unread) | Not Started | Medium |
| Pagination for older notifications (beyond last 20) | Not Started | Medium |
| Bulk actions (delete, archive) | Not Started | Low |
| `DELETE /api/notifications/:id` endpoint | Not Started | Medium |
| Email/SMS sending integration | Not Started | Low |
| Per-user notification preferences | Not Started | Low |
| Real-time push (WebSocket/SSE) | Not Started | Low |
| Notification categories/grouping | Not Started | Low |

---

## 2. Dashboard Reports (/reports)

### What's Working
| Component | Status | Notes |
|-----------|--------|-------|
| Route `/reports` in App.tsx | Done | Role-restricted to SUPER_ADMIN, HOSTEL_ADMIN |
| Server: `GET /api/reports/dashboard` | Done | Total bookings, confirmed, pending, cancelled, revenue |
| Server: `GET /api/reports/occupancy/trend` | Done | Occupancy by hostel |
| Server: `GET /api/reports/revenue` | Done | Revenue by payment method |
| Server: `GET /api/reports/bookings/by-department` | Done | Department-wise stats |
| ReportsPage.tsx UI layout | Done | 4 stat cards, charts, department bars, quick stats |
| SimpleBarChart / SimpleLineChart components | Done | Basic SVG chart implementations |
| Date range selector (7/30/90 days, This Year) | Done | UI only, not wired |

### What's Missing
| Component | Status | Priority |
|-----------|--------|----------|
| Wire ReportsPage to backend APIs (replace mock data) | Not Started | **Critical** |
| Date range filtering on API calls | Not Started | High |
| Export endpoint implementation (`GET /api/reports/export/:type`) | Not Started | Medium |
| Export button wired to backend | Not Started | Medium |
| Hostel filter on reports | Not Started | Medium |
| Booking type / status filters | Not Started | Medium |
| Drill-down (click department → see bookings) | Not Started | Low |
| PDF/print export | Not Started | Low |
| Data refresh indicator | Not Started | Low |
| Room utilization reports | Not Started | Low |
| Guest analytics | Not Started | Low |
| Revenue forecasting | Not Started | Low |

---

## 3. Employee Management - Multi-Hostel Assignment

### Current State
- `hostelwardens` table supports multiple rows per user (UNIQUE on `hostelid, userid`)
- `isprimary` flag marks the main hostel
- UI currently treats it as **single hostel** — edit overwrites the primary assignment

### What's Needed
| Component | Status | Priority |
|-----------|--------|----------|
| Multi-select hostel picker in Employee Detail edit mode | Not Started | Medium |
| Display all assigned hostels (tags/chips) on detail page | Not Started | Medium |
| Update PUT /api/users/:id to manage multiple assignments | Not Started | Medium |
| Employee list: show all hostels (not just primary) | Not Started | Low |
| Add Employee modal: multi-hostel support | Not Started | Low |
| Role per hostel (Warden at one, Caretaker at another) | Not Started | Low |

---

## 4. Backend Role-Based Access Control — DONE

### Implementation
- `requireRole()` middleware applied to **49 endpoints** across 3 access tiers
- Role groups defined in `server/index.ts`:
  - `ADMIN` = SUPER_ADMIN, TENANT_ADMIN (user CRUD, hostel creation, config, notification templates)
  - `HOSTEL_MGMT` = + HOSTEL_ADMIN (hostel edit, rooms, buildings, floors, notices, gallery, approvers, amenities, reports, bulk bookings, room types)
  - `STAFF` = + WARDEN, CARETAKER (booking edit/status, check-in/out, room assignment, guest create/edit, room stats/activity)
- Endpoints left open for **any authenticated user**: view bookings, create booking, cancel booking, approvals, dashboard, notifications, payments, guest search, profile
- Endpoints left **fully public** (via auth.ts `PUBLIC_GET_PATTERNS`): GET hostels, rooms, amenities, config/roles, statistics, gallery, notices, buildings-with-floors, payment tokens

### What's Still Needed
| Component | Status | Priority |
|-----------|--------|----------|
| Apply `requireRole()` to admin-only endpoints | Done | — |
| Apply `requireRole()` to hostel management endpoints | Done | — |
| Apply `requireRole()` to staff operation endpoints | Done | — |
| Apply `requireRole()` to report endpoints | Done | — |
| Hostel-scoped access (WARDEN/CARETAKER can only access their hostel's data) | Not Started | Medium |
| Audit log for sensitive operations | Not Started | Low |

---

## Summary

| Feature | DB | Backend | Frontend | Integration | Overall |
|---------|:--:|:-------:|:--------:|:-----------:|:-------:|
| Notifications - Bell Icon | ✅ | ✅ | ✅ | ✅ | **Production Ready** |
| Notifications - Level-Aware | ✅ | ✅ | — | ✅ | **Production Ready** |
| Notifications - Full Page | ✅ | ✅ | ❌ | ❌ | **Not Implemented** |
| Notification Templates | ✅ | ✅ | ✅ | ✅ | **Production Ready** |
| Email/SMS Notifications | ✅ | ❌ | ⚠️ | ❌ | **Not Implemented** |
| Reports Page UI | ✅ | ✅ | ✅ | ✅ | **Production Ready** (wired to all 4 APIs) |
| Reports API Endpoints | ✅ | ✅ | ✅ | ✅ | **Production Ready** |
| Report Export | ✅ | ✅ | ✅ | ✅ | **Production Ready** (CSV: bookings, revenue, occupancy, departments) |
| Multi-Hostel Assignment | ✅ | ⚠️ | ❌ | ❌ | **Schema Ready, Single-Hostel UI** |
| Hostel Policies | ❌ | ❌ | ❌ | ❌ | **Not Implemented** |
| Enable/Disable Booking | ✅ | ✅ | ✅ | ✅ | **Production Ready** (`isActive` + `isFeatured`) |
| Check-in / Check-out UI | ✅ | ✅ | ✅ | ✅ | **Production Ready** |
| Modify Booking UI | ✅ | ✅ | ✅ | ✅ | **Production Ready** |
| Assign Room to Booking | ✅ | ✅ | ✅ | ✅ | **Production Ready** (POST assign-room, DELETE rooms/:id, GET rooms) |
| User Mgmt for HOSTEL_ADMIN | ✅ | ✅ | ❌ | ❌ | **Backend Ready, UI Blocked** |
| Bulk Bookings UI | ✅ | ✅ | ✅ | ✅ | **Production Ready** |
| Backend RBAC | — | ✅ | — | ✅ | **Production Ready** (49 endpoints protected across 3 tiers) |

**High Priority:**
- User Management access for HOSTEL_ADMIN
- Hostel-scoped access (WARDEN/CARETAKER restricted to their hostel's data)

**Medium Priority:**
- Hostel Policies
- Audit log for sensitive operations
- Bulk Bookings UI
- Report Export
