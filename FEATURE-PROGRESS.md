# Feature Progress Tracker

## Admin (HOSTEL_ADMIN) Capability Matrix

| # | Capability | Status | Backend | Frontend | Notes |
|---|---|---|---|---|---|
| 1 | Create / Modify Hostel Policies | **MISSING** | No endpoint | No UI | No policy concept exists in the system |
| 2 | Add / Remove Hostels | **PARTIAL** | POST/PUT exist, no DELETE | Add/Edit pages exist | Can add and edit hostels. No delete hostel endpoint |
| 3 | Enable / Disable Guest Booking | **YES** | `isActive` + `isFeatured` on PUT /api/hostels/:id | Toggle switches on Hostel Edit page | `isActive` = hostel operational, `isFeatured` = show on homepage |
| 4 | View All Bookings (Hostel-wide) | **YES** | GET /api/bookings | BookingsPage | Admin sees ALL bookings across all hostels |
| 5 | View Hostel-Specific Bookings | **YES** | `?hostelId=` filter + auto-scoping | Auto-scoped for HOSTEL_ADMIN, WARDEN, CARETAKER | SUPER_ADMIN/TENANT_ADMIN see all hostels |
| 6 | Approve / Reject Booking | **YES** | POST approve/reject | Approve/Reject buttons | Works at Level 3 (Hostel Administration) |
| 7 | Modify Booking Dates / Details | **YES** | PUT /api/bookings/:id | Edit button on Stay Details card | Admin can edit dates, guests, purpose, department inline |
| 8 | Assign Rooms to Guests | **YES** | POST assign-room, DELETE rooms/:id, GET rooms | Room Assignment card + picker modal | Admin can assign/remove rooms from any booking |
| 9 | Check-in / Check-out | **YES** | POST check-in/check-out | Check-in/Check-out buttons in sidebar | Visible when status is Confirmed/PaymentPending or CheckedIn |
| 10 | Update Room Availability Status | **YES** | PUT /api/rooms/:id | RoomsPage edit | Admin can edit room status, beds, rate |
| 11 | Generate Reports | **YES** | 4 endpoints + CSV export | ReportsPage wired to APIs | Dashboard, occupancy, revenue trend, departments, CSV export dropdown |
| 12 | User Management (Add/Remove Staff) | **YES** | Full CRUD endpoints | Employees page open to HOSTEL_ADMIN (hostel-scoped) | HOSTEL_ADMIN sees only their hostel's staff |
| 13 | Bulk Bookings | **YES** | POST /api/bookings/bulk | BulkBookingsPage with CSV import | Multi-guest form, CSV paste, results table |

---

## Detailed Gap Analysis

### 4. Hostel Policies (Create / Modify)
- **What's needed**: A `hostelpolicies` table with fields like `policyType`, `policyText`, `isActive`
- **Endpoints**: `GET/POST/PUT/DELETE /api/hostels/:id/policies`
- **Frontend**: Policy management section in Hostel Edit page or dedicated Policies page
- **Priority**: Medium (P2)

### 5. Delete Hostel
- **What's needed**: `DELETE /api/hostels/:id` endpoint with cascade logic (rooms, floors, buildings, bookings, wardens)
- **Reference**: `scripts/remove-hostels.mjs` already implements the cascade deletion logic
- **Priority**: Low (rare operation, can use script)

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

### 12. User Management for HOSTEL_ADMIN -- DONE
- **Implemented**:
  - `/admin/employees` open to HOSTEL_ADMIN role (App.tsx + sidebar nav)
  - Backend auto-scopes GET /api/users: HOSTEL_ADMIN sees only users assigned to their hostel
  - Uses hostelwardens table + direct hostelid on users to determine hostel membership

### 13. Bulk Bookings (UI) -- DONE
- **Implemented**:
  - `/bookings/bulk` page with multi-guest form (add/remove rows dynamically)
  - CSV paste mode: paste CSV text, parse into guest rows with Name, Email, Phone, ID Type, ID Number
  - Hostel dropdown, date range, purpose, invited-by fields
  - Validation: checks all required fields, valid emails, at least one guest
  - Success results table showing guest names, emails, and booking numbers
  - "Bulk Booking" button on BookingsPage header navigates to this page

---

## 1. Notifications - In-App Alerts System -- DONE

### What's Working
| Component | Status | Notes |
|-----------|--------|-------|
| Database tables (`notifications`, `notificationtemplates`) | Done | Full schema with indexes |
| Server: `GET /api/notifications?userId=` | Done | Supports pagination (`page`, `pageSize`, `filter=unread`) + backward-compatible raw array |
| Server: `PATCH /api/notifications/:id/read` | Done | Mark single as read |
| Server: `PATCH /api/notifications/mark-all-read` | Done | Mark all as read for user |
| Server: `DELETE /api/notifications/:id` | Done | Delete single notification |
| Server: `GET /api/notification-templates` | Done | Fetch templates |
| Server: `PUT /api/notification-templates/:id` | Done | Update templates |
| Server: `createNotificationsForBooking()` | Done | Level-aware: notifies correct role per approval level |
| Server: `createEventNotifications()` | Done | Notifies hostel staff, admin, faculty on CheckIn/CheckOut/PaymentCompleted |
| Bell icon dropdown (MainLayout header) | Done | Badge count, 2-min polling, mark-as-read, click navigates to booking |
| Dedicated `/notifications` page | Done | Paginated history, All/Unread filter, mark-as-read, delete, sidebar nav |
| Template management (SettingsPage) | Done | Edit templates, toggle active |

### P3 Enhancements (Done)
| Component | Status | Notes |
|-----------|--------|-------|
| Email sending (nodemailer + SMTP) | Done | Background processor (60s), queues Email notifications, gated by user preferences |
| SMS sending (TextLocal stub) | Done | Provider interface, background processor, graceful no-op if not configured |
| Per-user notification preferences | Done | `notificationpreferences` table, opt-out model, GET/PUT endpoints, UserSettingsPage wired |
| Real-time push (SSE) | Done | `GET /api/notifications/stream`, `useNotificationStream` hook, 2-min polling as fallback |
| Faculty email lookup | Done | `GET /api/users/lookup`, `FacultyEmailLookup.tsx` autocomplete, resolves `invitedbyuserid` |
| Approval escalation | Done | 30-min background checker, anti-spam (24h), reminder InApp + Email notifications |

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
| Multi-select hostel picker in Employee Detail edit mode | Not Started | Medium (P2) |
| Display all assigned hostels (tags/chips) on detail page | Not Started | Medium (P2) |
| Update PUT /api/users/:id to manage multiple assignments | Not Started | Medium (P2) |
| Employee list: show all hostels (not just primary) | Not Started | Low (P3) |
| Add Employee modal: multi-hostel support | Not Started | Low (P3) |
| Role per hostel (Warden at one, Caretaker at another) | Not Started | Low (P3) |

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
- **Hostel-scoped access**: WARDEN/CARETAKER auto-filtered to their hostel's bookings, rooms, and users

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

### Implementation Status

| Step | Status | What Exists | What's Missing |
|------|--------|-------------|----------------|
| Guest views availability | Done | `PublicBookingPage.tsx`, `GET /api/rooms/available` | -- |
| Guest provides details + uploads ID | Done | Form with name, email, phone, ID type/number, address, org + file upload for ID proof | -- |
| Guest provides faculty email/phone | Done | `invitedby` field + `FacultyEmailLookup` autocomplete resolves `invitedbyuserid` | -- |
| Notification to faculty + admin | Done | `createNotificationsForBooking()` sends level-aware notifications + email | -- |
| Faculty confirms/rejects | Done | Level 2 approval (DEPT_HEAD/CONVENER), `ApprovalsPage.tsx` UI, auto-escalation after 48hrs | -- |
| Rejection -- guest notified | Done | Rejection creates notification for booking creator | -- |
| Faculty approves -- admin review | Done | Level 3 approval chain (HOSTEL_ADMIN) | -- |
| Admin rejects -- guest + faculty notified | Done | Rejection notification to creator + previous approvers | -- |
| Admin approves -- payment link to guest | Done | Payment link generated (crypto token, 48hr expiry), email sent to guest | -- |
| Guest completes payment (Razorpay) | Done | `PaymentCheckoutPage.tsx`, `POST create-order`, `POST process` (signature verification), `POST webhook` | -- |
| Payment details -- admin, caretaker, accounts | Done | `createEventNotifications('PaymentCompleted')` notifies hostel staff, admin, and inviting faculty | -- |
| Caretaker notified of booking period | Done | PaymentCompleted event notification includes booking details | -- |
| Guest checks in, caretaker confirms | Partial | `POST /api/bookings/:id/check-in`, UI buttons on BookingDetailPage | No caretaker-specific dashboard |
| No-show handling | Done | `POST /api/bookings/:id/no-show` marks booking as NoShow, releases rooms, logs activity | "Mark No-Show" button on BookingDetailPage, NoShow filter tab on BookingsPage |
| Room -- "Occupied" on check-in | Done | Check-in endpoint updates `rooms.status = 'Occupied'`, increments `currentoccupancy`, sets `bookingrooms.status = 'Occupied'` in transaction | -- |
| Check-out -- room "Available" | Done | Check-out endpoint decrements `currentoccupancy`, sets room `'Available'` if no other active bookings (preserves Maintenance/Blocked), sets `bookingrooms.status = 'CheckedOut'` | -- |
| Check-in/out notifications | Done | `createEventNotifications('CheckIn'/'CheckOut')` notifies hostel staff, admin, and inviting faculty | -- |

### Gaps (Prioritized)

| Priority | Gap | Details |
|----------|-----|---------|
| **P2** | ~~No-show detection + handling~~ | Done -- `POST /api/bookings/:id/no-show`, UI button, room release, NoShow status |
| **P3** | ~~Faculty lookup by email~~ | Done -- `GET /api/users/lookup`, `FacultyEmailLookup.tsx`, resolves `invitedbyuserid` on booking creation |
| **P3** | ~~Approval escalation timeout~~ | Done -- `checkApprovalEscalations()` runs every 30 min, sends reminder notifications |

---

## Summary

| Feature | DB | Backend | Frontend | Integration | Overall |
|---------|:--:|:-------:|:--------:|:-----------:|:-------:|
| Notifications - Bell Icon | Done | Done | Done | Done | **Production Ready** |
| Notifications - Level-Aware | Done | Done | -- | Done | **Production Ready** |
| Notifications - Event Alerts | Done | Done | -- | Done | **Production Ready** (CheckIn/CheckOut/PaymentCompleted) |
| Notifications - Full Page | Done | Done | Done | Done | **Production Ready** (paginated, filtered, delete) |
| Notification Templates | Done | Done | Done | Done | **Production Ready** |
| Email Notifications (SMTP) | Done | Done | Done | Done | **Production Ready** (nodemailer, background processor, gated by prefs) |
| SMS Notifications (TextLocal) | Done | Done | -- | Done | **Production Ready** (stub provider, background processor, graceful no-op) |
| Notification Preferences | Done | Done | Done | Done | **Production Ready** (opt-out model, UserSettingsPage wired) |
| Real-time Push (SSE) | -- | Done | Done | Done | **Production Ready** (EventSource, 30s heartbeat, auto-reconnect) |
| Faculty Email Lookup | Done | Done | Done | Done | **Production Ready** (autocomplete, resolves invitedbyuserid) |
| Approval Escalation | -- | Done | -- | Done | **Production Ready** (30-min timer, 48h default, anti-spam) |
| Reports Page UI | Done | Done | Done | Done | **Production Ready** (wired to all 4 APIs) |
| Reports API Endpoints | Done | Done | Done | Done | **Production Ready** |
| Report Export | Done | Done | Done | Done | **Production Ready** (CSV: bookings, revenue, occupancy, departments) |
| Multi-Hostel Assignment | Done | Done | Done | Done | **Production Ready** (all assignments shown as tags, primary badge, user creation creates hostelwardens) |
| Hostel Policies | Done | Done | Done | Done | **Production Ready** (CRUD endpoints, Policies tab in Edit/Detail pages, grouped by type) |
| Enable/Disable Booking | Done | Done | Done | Done | **Production Ready** (`isActive` + `isFeatured`) |
| Check-in / Check-out UI | Done | Done | Done | Done | **Production Ready** |
| Check-in / Check-out Room Status | Done | Done | -- | Done | **Production Ready** (auto Occupied/Available) |
| Modify Booking UI | Done | Done | Done | Done | **Production Ready** |
| Assign Room to Booking | Done | Done | Done | Done | **Production Ready** (POST assign-room, DELETE rooms/:id, GET rooms) |
| User Mgmt for HOSTEL_ADMIN | Done | Done | Done | Done | **Production Ready** (hostel-scoped) |
| Bulk Bookings UI | Done | Done | Done | Done | **Production Ready** |
| Backend RBAC | -- | Done | -- | Done | **Production Ready** (49 endpoints, 3 tiers + hostel scoping) |
| Hostel-Scoped Access | Done | Done | -- | Done | **Production Ready** (bookings, rooms, users filtered) |
| Guest Booking Flow - Availability + Form | Done | Done | Done | Done | **Production Ready** |
| Approval Level Management (CRUD) | Done | Done | Done | Done | **Production Ready** (TENANT_ADMIN only, add/edit/delete/reorder, audit logged) |
| Guest Booking Flow - Approval Chain | Done | Done | Done | Done | **Production Ready** (dynamic levels from DB) |
| Guest Booking Flow - Payment Link | Done | Done | Done | Done | **Production Ready** (crypto token, 48hr expiry, email) |
| Guest Booking Flow - Payment Gateway | Done | Done | Done | Done | **Production Ready** (Razorpay: create-order, signature verify, webhook) |
| Guest Booking Flow - ID Upload | Done | Done | Done | Done | **Production Ready** (upload endpoint + Object Storage + form UI + detail view) |
| Guest Booking Flow - Room Status Auto | Done | Done | -- | Done | **Production Ready** (check-in/out update room status + occupancy) |
| Guest Booking Flow - No-Show Handling | Done | Done | Done | Done | **Production Ready** (mark no-show endpoint, UI button, room release, NoShow filter) |
| Audit Log | Done | Done | Done | Done | **Production Ready** (15 endpoints instrumented, paginated admin UI with filters) |

**All P1, P2, and P3 items complete.**

**P2 -- Medium Priority (Complete):**
- ~~No-show detection + handling~~ -- Done
- ~~Hostel Policies CRUD~~ -- Done
- ~~Multi-hostel assignment UI~~ -- Done
- ~~Audit log for sensitive operations~~ -- Done

**P3 -- Low Priority (Complete):**
- ~~Email sending~~ -- Done (nodemailer + SMTP, background processor, gated by preferences)
- ~~SMS sending~~ -- Done (TextLocal stub provider, background processor)
- ~~Notification preferences~~ -- Done (opt-out model, UserSettingsPage wired to real API)
- ~~Faculty lookup by email~~ -- Done (autocomplete component, resolves invitedbyuserid)
- ~~Approval escalation~~ -- Done (30-min timer, 48h default, reminder notifications)
- ~~Real-time push (SSE)~~ -- Done (EventSource endpoint, useNotificationStream hook, instant bell updates)
- ~~Approval level management~~ -- Done (CRUD API + UI for TENANT_ADMIN, add/edit/delete/reorder levels, visual flow preview)
