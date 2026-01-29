# NITC Hostel Management System - Roles & Access Analysis

## Overview

This document analyzes the roles, permissions, and booking flow as specified by NITC (National Institute of Technology Calicut) for their hostel guest management system.

---

## 1. Organization Structure

```
                    Dr. Haribabu K
              Chairperson, Council of Wardens
                          |
    ┌─────────────┬───────────────┬─────────────────┐
    |             |               |                 |
Dr. Basil     Dr. Suresh      Dr. Lintu        Mr. K.V. Vivek
Kuriachen     Kumar Nadupuri  Rajan            Asst. Registrar
(Central)     (West Campus)   (West-Ladies)    (NITC Hostels)
    |             |               |
 Wardens       Wardens        Wardens
 Caretakers    Caretakers     Caretakers
 Attenders     Attenders      Attenders

Administrative Support:
- Mr. Manu Mohan E (Superintendent)
- Ms. Srithya (Mess Manager)
```

---

## 2. Roles & Permissions Matrix

| Action / Permission | Admin | Warden | Caretaker | Students-NITC | non-NITC | Centres/Faculty |
|---------------------|:-----:|:------:|:---------:|:-------------:|:--------:|:---------------:|
| Create / Modify Hostel Policies | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Add / Remove Hostels | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Enable / Disable Guest Booking | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| View All Bookings (Hostel-wide) | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| View Hostel-Specific Bookings | ✅ | ✅ | ✅ | ❌ | ❌ | ✅ |
| Approve / Reject Guest Booking | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Modify Booking Dates / Details | ✅ | ✅ | ❌ | ❌ | ❌ | ✅ |
| Assign Rooms to Guests | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| Check-in / Check-out Confirmation | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Update Room Availability Status | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| Generate Reports (Usage / Revenue) | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| User Management (Add/Remove Staff) | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Bulk bookings | ✅ | ❌ | ❌ | ❌ | ❌ | ✅ |

---

## 3. Role Definitions

### 3.1 Admin (Hostel Administrator)
**Full system access** - Manages the entire hostel system
- Create and modify hostel policies
- Add/remove hostels from the system
- Enable/disable guest booking functionality
- View all bookings across all hostels
- Approve/reject any booking
- User management (add/remove staff)
- All operational capabilities

### 3.2 Warden
**Hostel-specific management** - Assigned to specific hostel(s)
- View bookings for their assigned hostel only
- Approve/reject bookings for their hostel
- Modify booking dates and details
- Assign rooms to guests
- Confirm check-in/check-out
- Update room availability status
- Generate reports for their hostel

### 3.3 Caretaker
**Operational staff** - Day-to-day hostel operations
- View bookings for their assigned hostel
- Assign rooms to guests
- Confirm check-in/check-out (primary responsibility)
- Update room availability status
- Generate reports
- **Cannot** approve/reject bookings

### 3.4 Students-NITC
**Internal students** - Limited booking capabilities
- Can confirm their own check-in/check-out
- Cannot view other bookings or manage rooms

### 3.5 Non-NITC (External Guests)
**External visitors** - Minimal access
- Can confirm their own check-in/check-out
- All other actions require staff assistance

### 3.6 Centres/Concerned Faculties
**Faculty/Department representatives** - Bulk booking capabilities
- View hostel-specific bookings
- Modify booking dates/details (for their bookings)
- Confirm check-in/check-out
- **Bulk bookings** for events/conferences

---

## 4. Booking Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                     GUEST BOOKING FLOW                          │
└─────────────────────────────────────────────────────────────────┘

    ┌──────────────┐
    │ Guest opens  │
    │ booking page │
    └──────┬───────┘
           │
           ▼
    ┌──────────────┐
    │ View Room    │ (Available / Occupied / Blocked)
    │ Availability │
    └──────┬───────┘
           │
           ▼
    ┌──────────────┐
    │ Select Room  │
    │ Fill Form    │
    └──────┬───────┘
           │
           ▼
    ┌──────────────┐
    │ Request sent │
    │ to Admin     │
    └──────┬───────┘
           │
           ▼
    ┌──────────────┐     ┌──────────────┐
    │ Admin/Warden │────▶│   REJECTED   │ ──▶ Notify Guest
    │   Reviews    │     └──────────────┘
    └──────┬───────┘
           │ APPROVED
           ▼
    ┌──────────────┐
    │   Payment    │
    │   Window     │
    └──────┬───────┘
           │
           ▼
    ┌──────────────┐
    │   Payment    │
    │  Completed   │
    └──────┬───────┘
           │
           ▼
    ┌──────────────────────────────────────┐
    │ Notification sent to:                │
    │ • Admin                              │
    │ • Caretaker                          │
    │ • Accounts (hostelaccounts@nitc.ac.in)│
    └──────┬───────────────────────────────┘
           │
           ▼
    ┌──────────────┐
    │  Caretaker   │
    │ arranges     │
    │  check-in    │
    └──────┬───────┘
           │
           ▼
    ┌──────────────┐
    │  CHECK-IN    │ ──▶ Room Status: OCCUPIED
    │  Confirmed   │
    └──────┬───────┘
           │
           ▼
    ┌──────────────┐
    │  CHECK-OUT   │ ──▶ Room Status: AVAILABLE
    │  Confirmed   │
    └──────────────┘
```

---

## 5. Contact Sections & Escalation

### Service Sections
| Section | Services | Email | Contact |
|---------|----------|-------|---------|
| Hostel Rooms | Guest/Student room bookings | hostel@nitc.ac.in | - |
| Hostel Enquiry | General enquiries, app issues | hostelenquiry@nitc.ac.in | 0495-2286953 |
| Hostel Dues | Clearance, demand generation | hosteldues@nitc.ac.in | 0495-2286991 |
| Mess Manager | Mess activities, complaints | messmanager@nitc.ac.in | 0495-2286990 |
| Hostel Support | Technical queries | Supporthostels@nitc.ac.in | - |
| Hostel Accounts | Payment notifications | hostelaccounts@nitc.ac.in | - |

### Escalation Hierarchy
| Level | Role | Email |
|-------|------|-------|
| L1 | Superintendent Hostels | superintendent.hostels@nitc.ac.in |
| L2 | Assistant Registrar (Hostels) | arhostels@nitc.ac.in |
| L3 | Chairperson, Council of Wardens | chairperson.cow@nitc.ac.in |

---

## 6. Implementation Recommendations

### 6.1 Role Mapping to System

| NITC Role | System Role Code | Policy |
|-----------|------------------|--------|
| Admin | `HOSTEL_ADMIN` | Full access to all features |
| Warden | `WARDEN` | Hostel-scoped access |
| Caretaker | `CARETAKER` | Operational access |
| Students-NITC | `STUDENT` | Self-service only |
| Non-NITC | `GUEST` | Minimal access |
| Centres/Faculty | `FACULTY` | Bulk booking + view |

### 6.2 Key Features to Implement

1. **Hostel-scoped access control** - Wardens and Caretakers should only see their assigned hostel(s)

2. **Approval workflow**
   - Booking → Pending Approval → Admin/Warden reviews → Approved/Rejected
   - Only Admin and Warden can approve/reject

3. **Room status management**
   - Available, Occupied, Blocked
   - Admin can block rooms
   - Status auto-updates on check-in/check-out

4. **Payment integration**
   - Payment window opens after approval
   - Notification to Admin, Caretaker, Accounts on payment

5. **Bulk booking feature**
   - Available to Admin and Faculty
   - For events/conferences

6. **Notification system**
   - Email notifications to relevant parties
   - Payment confirmation to hostelaccounts@nitc.ac.in

### 6.3 Current System Gap Analysis

| Feature | Current Status | Required |
|---------|---------------|----------|
| Role-based access | ⚠️ Partial | Full implementation per matrix |
| Hostel-scoped access | ❌ Missing | Warden/Caretaker see only their hostel |
| Approval workflow | ✅ Exists | Verify Admin+Warden can approve |
| Bulk bookings | ✅ Exists | Add Faculty role access |
| Payment flow | ⚠️ Partial | Integrate payment gateway |
| Email notifications | ⚠️ Partial | Add to all stakeholders |
| Check-in/out by Caretaker | ✅ Exists | Verify workflow |
| Room blocking | ✅ Exists | Admin only |
| Reports | ✅ Exists | Verify role access |

---

## 7. Next Steps

1. **Update authorization policies** to match the NITC role matrix exactly
2. **Add hostel-scoped filtering** for Warden and Caretaker roles
3. **Add FACULTY role** with bulk booking and view permissions
4. **Verify email notification** recipients match NITC requirements
5. **Test approval workflow** for Admin and Warden roles
6. **Add room blocking** feature for Admin only
