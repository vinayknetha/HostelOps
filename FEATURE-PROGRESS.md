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

### 9. Assign Rooms to Existing Bookings -- DONE
- **Implemented**:
  - `POST /api/bookings/:id/assign-room` -- assigns a room with overlap checking, auto-calculates rate
  - `DELETE /api/bookings/:id/rooms/:roomId` -- removes a room assignment, recalculates total
  - `GET /api/bookings/:id/rooms` -- lists assigned rooms with full details
  - Room Assignment card in BookingDetailPage with assigned rooms list + "Assign Room" picker modal
  - Available rooms filtered by hostel and date range, overlap detection prevents double-booking

### 10. Check-in / Check-out (UI) -- DONE
- **Implemented**:
  - Check-in button: sidebar card "Guest Arrival" with blue "Check In Guest" button, visible when status is `Confirmed` or `PaymentPending`
  - Check-out button: sidebar card "Guest Departure" with indigo "Check Out Guest" button, visible when status is `CheckedIn`
  - Both buttons require admin role and show confirmation dialog before calling backend

### 11. Report Export -- DONE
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

### 13. Bulk Bookings (UI) -- DONE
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

## 2. Dashboard Reports (/reports) -- DONE

### What's Working
| Component | Status | Notes |
|-----------|--------|-------|
| Route `/reports` in App.tsx | Done | Role-restricted to SUPER_ADMIN, HOSTEL_ADMIN |
| Server: `GET /api/reports/dashboard` | Done | Total bookings, confirmed, pending, cancelled, revenue |
| Server: `GET /api/reports/occupancy/trend` | Done | Occupancy by hostel |
| Server: `GET /api/reports/revenue` | Done | Revenue by payment method |
| Server: `GET /api/reports/bookings/by-department` | Done | Department-wise stats |
| Server: `GET /api/reports/export/:reportType` | Done | CSV export for bookings, revenue, occupancy, departments |
| ReportsPage.tsx UI layout | Done | 4 stat cards, charts, department bars, quick stats |
| SimpleBarChart / SimpleLineChart components | Done | Basic SVG chart implementations |
| Export dropdown wired to backend | Done | 4 CSV export options via blob URL download |

---

## 3. Employee Management - Multi-Hostel Assignment

### Current State
- `hostelwardens` table supports multiple rows per user (UNIQUE on `hostelid, userid`)
- `isprimary` flag marks the main hostel
- UI currently treats it as **single hostel** -- edit overwrites the primary assignment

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

## 4. Backend Role-Based Access Control -- DONE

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
| Apply `requireRole()` to admin-only endpoints | Done | -- |
| Apply `requireRole()` to hostel management endpoints | Done | -- |
| Apply `requireRole()` to staff operation endpoints | Done | -- |
| Apply `requireRole()` to report endpoints | Done | -- |
| Hostel-scoped access (WARDEN/CARETAKER can only access their hostel's data) | Not Started | Medium |
| Audit log for sensitive operations | Not Started | Low |

---

## 5. Guest House Booking Flow

### Complete Lifecycle (NITC Guest House Process)

1. Guest opens the booking module and views room availability (dashboard shows "Available" / "Booked").
2. Guest selects a room, provides personal details, and uploads their ID card.
3. Guest provides the email ID and mobile number of the inviting faculty member.
4. Request is submitted -- notification sent to the inviting faculty and admin.
5. Inviting faculty can **Confirm** or **Reject** the booking request.
6. If faculty rejects -- guest is notified of rejection.
7. If faculty approves -- request is forwarded to admin for final approval.
8. If admin rejects -- guest is notified, copy sent to inviting faculty.
9. If admin approves -- guest receives a payment link via email/notification, copy sent to inviting faculty.
10. Guest completes payment -- payment details sent to admin, caretaker, and accounts department.
11. Caretaker receives notification with booking period and arrangement details.
12. On the scheduled date, the guest checks in and the caretaker confirms check-in.
13. If the guest does not show up -- no-show gap (room stays reserved).
14. Caretaker marks the room as "Occupied" upon check-in.
15. Check-in and check-out notifications sent to admin, caretaker, and inviting faculty.
16. Upon check-out, room status is updated back to "Available."

### Phase / Actor Summary

| Phase | Actor | Action / Status |
|-------|-------|-----------------|
| Initiation | Guest | Opens module, views availability, selects room, uploads ID |
| Faculty Review | Inviting Faculty | Receives request; can Confirm or Reject |
| Admin Review | Admin | If faculty approves, Admin performs final Approval or Rejection |
| Payment | Guest | If Admin approves, Guest receives a payment link to complete booking |
| Confirmation | System | Payment details sent to Admin, Caretaker, and Accounts |
| Check-In | Caretaker | Confirms arrival; marks room status as "Occupied" |
| Check-Out | Caretaker | Confirms departure; marks room status as "Available" |

### Implementation Status

| Step | Status | What Exists | What's Missing |
|------|--------|-------------|----------------|
| Guest views availability | Done | `PublicBookingPage.tsx`, `GET /api/rooms/available` | -- |
| Guest provides details + uploads ID | Partial | Form captures name, email, phone, ID type/number, address, org; `idproofdocurl` DB column exists | No file upload endpoint or UI for ID card document |
| Guest provides faculty email/phone | Partial | `invitedby` field on booking form | No faculty lookup/validation by email; no auto-notification routing by faculty email |
| Notification to faculty + admin | Done | `createNotificationsForBooking()` sends level-aware notifications | -- |
| Faculty confirms/rejects | Done | Level 2 approval (DEPT_HEAD/CONVENER), `ApprovalsPage.tsx` UI | No escalation if approval stale >48hrs |
| Rejection -- guest notified | Done | Rejection creates notification for booking creator | -- |
| Faculty approves -- admin review | Done | Level 3 approval chain (HOSTEL_ADMIN) | -- |
| Admin rejects -- guest + faculty notified | Done | Rejection notification to creator + previous approvers | -- |
| Admin approves -- payment link to guest | Done | Payment link generated (crypto token, 48hr expiry), email sent to guest | -- |
| Guest completes payment (Razorpay) | Done | `PaymentCheckoutPage.tsx`, `POST create-order`, `POST process` (signature verification), `POST webhook` | -- |
| Payment details -- admin, caretaker, accounts | Missing | -- | No payment-completion notifications to caretaker or accounts dept |
| Caretaker notified of booking period | Missing | -- | Caretaker never receives booking dates / arrangement details |
| Guest checks in, caretaker confirms | Partial | `POST /api/bookings/:id/check-in`, UI buttons on BookingDetailPage | No caretaker-specific dashboard |
| No-show handling | Missing | `expectedarrivaltime` and `isblacklisted` columns exist in DB | No detection logic, no scheduled job, no no-show UI or reporting |
| Room -- "Occupied" on check-in | Done | Check-in endpoint updates `rooms.status = 'Occupied'`, increments `currentoccupancy`, sets `bookingrooms.status = 'Occupied'` in transaction | -- |
| Check-out -- room "Available" | Done | Check-out endpoint decrements `currentoccupancy`, sets room `'Available'` if no other active bookings (preserves Maintenance/Blocked), sets `bookingrooms.status = 'CheckedOut'` | -- |
| Check-in/out notifications | Missing | -- | No notifications triggered on check-in or check-out events |

### Gaps (Prioritized)

| Priority | Gap | Details |
|----------|-----|---------|
| **P1** | Check-in/out notifications | Notify admin, caretaker, and inviting faculty on check-in and check-out |
| **P1** | Caretaker booking notification | Send caretaker booking period + arrangement details after payment confirmed |
| **P1** | Payment-complete notifications | Notify admin, caretaker + accounts department when payment is received |
| **P1** | ID document upload | File upload endpoint + storage; UI on PublicBookingPage + BookingDetailPage |
| **P1** | User Management for HOSTEL_ADMIN | Open `/admin/employees` to HOSTEL_ADMIN with scoped view |
| **P1** | Hostel-scoped access | WARDEN/CARETAKER restricted to their hostel's data |
| **P1** | Notifications full page | Dedicated `/notifications` page with history, filtering, pagination |
| **P2** | No-show detection + handling | Scheduled job to flag overdue check-ins; UI to mark no-show; room release logic |
| **P3** | Faculty lookup by email | Auto-resolve inviting faculty from email; route approval request directly |
| **P3** | Approval escalation timeout | Auto-escalate if approval pending >48 hours |

---

## Summary

| Feature | DB | Backend | Frontend | Integration | Overall |
|---------|:--:|:-------:|:--------:|:-----------:|:-------:|
| Notifications - Bell Icon | Done | Done | Done | Done | **Production Ready** |
| Notifications - Level-Aware | Done | Done | -- | Done | **Production Ready** |
| Notifications - Full Page | Done | Done | Missing | Missing | **Not Implemented** |
| Notification Templates | Done | Done | Done | Done | **Production Ready** |
| Email/SMS Notifications | Done | Missing | Partial | Missing | **Not Implemented** |
| Reports Page UI | Done | Done | Done | Done | **Production Ready** (wired to all 4 APIs) |
| Reports API Endpoints | Done | Done | Done | Done | **Production Ready** |
| Report Export | Done | Done | Done | Done | **Production Ready** (CSV: bookings, revenue, occupancy, departments) |
| Multi-Hostel Assignment | Done | Partial | Missing | Missing | **Schema Ready, Single-Hostel UI** |
| Hostel Policies | Missing | Missing | Missing | Missing | **Not Implemented** |
| Enable/Disable Booking | Done | Done | Done | Done | **Production Ready** (`isActive` + `isFeatured`) |
| Check-in / Check-out UI | Done | Done | Done | Done | **Production Ready** |
| Check-in / Check-out Room Status | Done | Done | -- | Done | **Production Ready** (auto Occupied/Available) |
| Modify Booking UI | Done | Done | Done | Done | **Production Ready** |
| Assign Room to Booking | Done | Done | Done | Done | **Production Ready** (POST assign-room, DELETE rooms/:id, GET rooms) |
| User Mgmt for HOSTEL_ADMIN | Done | Done | Missing | Missing | **Backend Ready, UI Blocked** |
| Bulk Bookings UI | Done | Done | Done | Done | **Production Ready** |
| Backend RBAC | -- | Done | -- | Done | **Production Ready** (49 endpoints protected across 3 tiers) |
| Guest Booking Flow - Availability + Form | Done | Done | Done | Done | **Production Ready** |
| Guest Booking Flow - Approval Chain | Done | Done | Done | Done | **Production Ready** (3-level: Staff -- Faculty -- Admin) |
| Guest Booking Flow - Payment Link | Done | Done | Done | Done | **Production Ready** (crypto token, 48hr expiry, email) |
| Guest Booking Flow - Payment Gateway | Done | Done | Done | Done | **Production Ready** (Razorpay: create-order, signature verify, webhook) |
| Guest Booking Flow - ID Upload | Done | Missing | Missing | Missing | **Not Implemented** (DB column exists) |
| Guest Booking Flow - Room Status Auto | Done | Done | -- | Done | **Production Ready** (check-in/out update room status + occupancy) |
| Guest Booking Flow - No-Show Handling | Done | Missing | Missing | Missing | **Not Implemented** (DB columns exist) |
| Guest Booking Flow - Check-in/out Notifications | Done | Missing | -- | Missing | **Not Implemented** |
| Guest Booking Flow - Payment Notifications | Done | Missing | -- | Missing | **Not Implemented** |

**P1 -- High Priority (Current Sprint):**
- Check-in/out notifications (admin, caretaker, faculty)
- Caretaker booking notification (dates + arrangements after payment)
- Payment-complete notifications (admin, caretaker, accounts)
- ID document upload (endpoint + storage + UI)
- User Management access for HOSTEL_ADMIN
- Hostel-scoped access (WARDEN/CARETAKER restricted to their hostel)
- Notifications full page (/notifications with history, filters)

**P2 -- Medium Priority:**
- No-show detection + handling
- Hostel Policies
- Multi-hostel assignment UI
- Audit log for sensitive operations

**P3 -- Low Priority:**
- Faculty lookup by email, approval escalation timeouts
- Email/SMS sending integration
- Real-time push (WebSocket/SSE)
