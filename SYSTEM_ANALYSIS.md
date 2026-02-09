# System Analysis: Permissions Matrix vs Actual Implementation

**Analysis Date:** February 8, 2026  
**Status:** ⚠️ MISALIGNMENT DETECTED - Matrix Does NOT Match System Implementation

---

## Executive Summary

The permissions matrix displayed on the ApprovalConfigPage shows a **6-role system** (Admin, Warden, Caretaker, Students-NITC, Non-NITC, Centres/Faculties), but the **actual backend system implements 11 distinct roles** with only **3 roles actively protected by authorization policies** (HostelAdmin, Warden, Caretaker). This creates a **critical gap** between the UI representation and the backend authorization reality.

---

## Section 1: Roles Inventory

### 1.1 Matrix Roles (Frontend - ApprovalConfigPage.tsx)

```
1. Admin               (HOSTEL_ADMIN role)
2. Warden             (WARDEN role)
3. Caretaker          (CARETAKER role)
4. Students-NITC      (STUDENT role) - All permissions: FALSE
5. Non-NITC           (GUEST role) - All permissions: FALSE
6. Centres/Faculties  (FACULTY role) - Mixed permissions
```

### 1.2 Actual System Roles (Backend - RoleCodes.cs)

```
1. SUPER_ADMIN        (System-wide administrator - NOT in matrix)
2. TENANT_ADMIN       (Tenant-level admin - NOT in matrix)
3. HOSTEL_ADMIN       (Hostel operations manager - shown as "Admin")
4. WARDEN             (Hostel-specific management - shown as "Warden")
5. CONVENER           (Campus-level authority - NOT in matrix)
6. CARETAKER          (Day-to-day operations - shown as "Caretaker")
7. FACULTY            (Department/Centre authority - shown as "Centres/Faculties")
8. STUDENT            (NITC student guests - shown as "Students-NITC")
9. GUEST              (External guests - shown as "Non-NITC")
10. STAFF             (General staff - NOT in matrix)
11. DEPT_HEAD         (Department head - NOT in matrix)
```

### ✗ ISSUE #1: Missing Roles in Matrix

**Roles that exist in backend but NOT represented in matrix:**
- SUPER_ADMIN
- TENANT_ADMIN
- CONVENER (defined in Hostel entity, used for campus-level oversight)
- STAFF
- DEPT_HEAD

---

## Section 2: Authorization Policies Analysis

### 2.1 Implemented Authorization Policies (13 Total)

```csharp
// ServiceCollectionExtensions.cs - AddApplicationAuthorization()
```

| Policy Name | Implemented | Roles Allowed | Matrix Accuracy |
|---|---|---|---|
| CanManageHostelPolicies | ✅ | HostelAdmin only | ✅ CORRECT |
| CanManageHostels | ✅ | HostelAdmin only | ✅ CORRECT |
| CanToggleGuestBooking | ✅ | HostelAdmin only | ✅ CORRECT |
| CanViewAllBookings | ✅ | HostelAdmin only | ✅ CORRECT |
| CanViewHostelBookings | ✅ | HostelAdmin, Warden, Caretaker | ✅ CORRECT |
| CanApproveBookings | ✅ | HostelAdmin, Warden | ✅ CORRECT |
| CanModifyBookings | ✅ | HostelAdmin, Warden | ✅ CORRECT |
| CanAssignRooms | ✅ | HostelAdmin, Warden, Caretaker | ✅ CORRECT |
| CanManageCheckInOut | ✅ | HostelAdmin, Warden, Caretaker | ⚠️ PARTIALLY CORRECT* |
| CanUpdateRoomStatus | ✅ | HostelAdmin, Warden, Caretaker | ✅ CORRECT |
| CanGenerateReports | ✅ | HostelAdmin, Warden, Caretaker | ✅ CORRECT |
| CanManageUsers | ✅ | HostelAdmin only | ✅ CORRECT |
| CanBulkBook | ✅ | HostelAdmin only | ⚠️ PARTIALLY CORRECT* |

**Notes for marked items:**
- **CanManageCheckInOut:** Matrix shows StudentsNITC, NonNITC, CentresFaculties = TRUE, but policies only allow 3 roles
- **CanBulkBook:** Matrix shows CentresFaculties = TRUE, but policy only allows HostelAdmin

### 2.2 Policy Role Requirement Summary

**Core 3 Operational Roles Protected:**
- HOSTEL_ADMIN: 13 / 13 permissions (100%)
- WARDEN: 10 / 13 permissions (77%) - Missing: CanManageHostelPolicies, CanToggleGuestBooking, CanManageUsers, CanBulkBook
- CARETAKER: 6 / 13 permissions (46%) - Missing: Approval, Modification, User Management, Bulk Operations

---

## Section 3: Permissions Matrix Content vs Implementation

### 3.1 Permission-by-Permission Validation

| # | Permission | Admin | Warden | Caretaker | Students-NITC | Non-NITC | Centres/Fac | Policy Name |
|---|---|---|---|---|---|---|---|---|
| 1 | Create/Modify Policies | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | CanManageHostelPolicies |
| 2 | Add/Remove Hostels | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | CanManageHostels |
| 3 | Enable/Disable Guest | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | CanToggleGuestBooking |
| 4 | View All Bookings | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | CanViewAllBookings |
| 5 | View Hostel Bookings | ✅ | ✅ | ✅ | ❌ | ❌ | ✅ | CanViewHostelBookings |
| 6 | Approve Bookings | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | CanApproveBookings |
| 7 | Modify Booking Dates | ✅ | ✅ | ❌ | ❌ | ❌ | ✅ | CanModifyBookings |
| 8 | Assign Rooms | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | CanAssignRooms |
| 9 | Check-in/Check-out | ✅ | ✅ | ✅ | **✅*** | **✅*** | ✅ | CanManageCheckInOut |
| 10 | Update Room Status | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | CanUpdateRoomStatus |
| 11 | Generate Reports | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | CanGenerateReports |
| 12 | User Management | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | CanManageUsers |
| 13 | Bulk Bookings | ✅ | ❌ | ❌ | ❌ | ❌ | **✅*** | CanBulkBook |

**Legend:**
- ✅ = Permission allowed in both matrix AND policy
- ❌ = Permission denied in both matrix AND policy
- **✅*** = Permission shown in matrix but NOT enforced in backend policy
- **ISSUE:** Marked items have inconsistencies between matrix and actual enforcement

---

## Section 4: Critical Misalignments

### ⚠️ Issue #1: Non-Operational Roles Have No Policies

**Problem:** 6 roles defined in backend (STUDENT, GUEST, FACULTY, SUPER_ADMIN, TENANT_ADMIN, CONVENER, STAFF, DEPT_HEAD) but authorization policies are **only defined for 3 roles** (HOSTEL_ADMIN, WARDEN, CARETAKER).

**Impact:**
- STUDENT, GUEST, FACULTY users CAN technically access protected endpoints if somehow authenticated
- No explicit authorization checks for these roles in policies
- Matrix misleadingly shows FALSE for these roles, implying explicit denial, but there's NO enforcement

**Current Code:**
```csharp
// Only these 3 roles are used in policies
options.AddPolicy("CanApproveBookings", policy =>
    policy.RequireRole(RoleCodes.HostelAdmin, RoleCodes.Warden));
    // STUDENT, FACULTY, GUEST NOT EXPLICITLY EXCLUDED
```

**Recommendation:**
Should explicitly deny non-operational roles or have separate policies for them.

---

### ⚠️ Issue #2: Check-in/Check-out Permissions Discrepancy

**Matrix Claims:** 
- Students-NITC = ✅ TRUE
- Non-NITC (Guest) = ✅ TRUE  
- Centres/Faculties = ✅ TRUE

**Backend Policy Implementation:**
```csharp
options.AddPolicy("CanManageCheckInOut", policy =>
    policy.RequireRole(RoleCodes.HostelAdmin, RoleCodes.Warden, RoleCodes.Caretaker));
    // NO STUDENT, GUEST, or FACULTY roles
```

**Reality:** Only Admin, Warden, Caretaker can check-in/out.

**Issue:** Matrix is INCORRECT - Non-admin roles cannot actually access this endpoint.

---

### ⚠️ Issue #3: Bulk Bookings Not Enforced for Faculty

**Matrix Claims:** 
- Centres/Faculties (FACULTY role) = ✅ TRUE

**Backend Policy Implementation:**
```csharp
options.AddPolicy("CanBulkBook", policy =>
    policy.RequireRole(RoleCodes.HostelAdmin));
    // FACULTY role NOT included
```

**Reality:** Only Admin can perform bulk bookings.

**Issue:** Matrix shows FACULTY as capable, but backend policy DENIES it.

---

### ⚠️ Issue #4: Permission #5 (View Hostel Bookings) - Centres/Faculties Anomaly

**Matrix Claims:** 
- Centres/Faculties (FACULTY) = ✅ TRUE

**Backend Policy:**
```csharp
options.AddPolicy("CanViewHostelBookings", policy =>
    policy.RequireRole(RoleCodes.HostelAdmin, RoleCodes.Warden, RoleCodes.Caretaker));
```

**Reality:** FACULTY users cannot view hostel bookings.

**Issue:** Why does the matrix give FACULTY access to CanViewHostelBookings but NOT to CanApproveBookings or CanModifyBookings? Inconsistent design.

---

### ⚠️ Issue #5: CONVENER Role Implemented But Not Documented

**Backend Entity (Hostel.cs):**
```csharp
public Guid? ConvenerId { get; set; }
public virtual User? Convener { get; set; }
```

**Database Schema:** ConvenerId column exists in Hostel table

**Authorization:** NO authorization policy for CONVENER role

**Matrix:** NO column for CONVENER

**Issue:** The system has infrastructure for CONVENER (campus-level oversight), but:
1. No access control policies defined
2. Not represented in permissions matrix
3. Role's purpose unclear

---

### ⚠️ Issue #6: SUPER_ADMIN and TENANT_ADMIN Not Addressed

**System Roles for Multi-tenancy:**
- SUPER_ADMIN: Cross-tenant system administration
- TENANT_ADMIN: Tenant-level administration

**Authorization:** NO policies defined for these system-level roles

**Matrix:** NO columns for these roles

**Issue:** System architecture supports multi-tenancy but permission matrix doesn't account for system-wide roles.

---

## Section 5: Endpoint Decorator Coverage

### 5.1 Endpoints Protected (21 Total)

All endpoint decorators are **correctly applied** to match the authorization policies defined:

✅ BookingEndpoints.cs
- PUT /{id} → CanModifyBookings
- POST /{id}/check-in → CanManageCheckInOut
- POST /{id}/check-out → CanManageCheckInOut  
- POST /{id}/allocate-room → CanAssignRooms

✅ HostelEndpoints.cs
- POST / → CanManageHostels
- PUT /{id} → CanManageHostels
- DELETE /{id} → CanManageHostels

✅ UserEndpoints.cs (6 operations)
- POST / → CanManageUsers
- PUT /{id} → CanManageUsers
- DELETE /{id} → CanManageUsers
- POST /{id}/activate → CanManageUsers
- POST /{id}/deactivate → CanManageUsers
- POST /{id}/roles → CanManageUsers

✅ RoomEndpoints.cs
- POST /{id}/block → CanUpdateRoomStatus
- POST /{id}/unblock → CanUpdateRoomStatus

✅ ReportEndpoints.cs (4 operations)
- GET /dashboard → CanGenerateReports
- GET /occupancy → CanGenerateReports
- GET /revenue → CanGenerateReports
- GET /guests → CanGenerateReports

✅ ApprovalEndpoints.cs
- POST /{id}/approve → CanApproveBookings
- POST /{id}/reject → CanApproveBookings

**Conclusion:** Endpoint decorators are consistent with policy definitions.

---

## Section 6: Hostel-Scoped Authorization Missing

### Critical Gap: No Hostel-Scoped Filtering

**System Design (PLAN.md):**
```
Warden: "View bookings for their assigned hostel only"
Caretaker: "View bookings for their assigned hostel only"
```

**Database Support:**
```csharp
// User.cs
public Guid? AssignedHostelId { get; set; }

// Hostel.cs  
public Guid? WardenId { get; set; }
public Guid? CaretakerId { get; set; }
public virtual HostelWarden[] HostelWardens { get; set; }
```

**Authorization Implementation:**
```csharp
// ServiceCollectionExtensions.cs - ONLY role-based, NO hostel-based
options.AddPolicy("CanViewHostelBookings", policy =>
    policy.RequireRole(RoleCodes.HostelAdmin, RoleCodes.Warden, RoleCodes.Caretaker));
    // Missing: .RequireAssertion(..hostel matching logic..)
```

**Impact:**
- ✅ Decorators prevent unauthorized roles from accessing endpoints
- ❌ No business logic prevents Warden from accessing ALL hostels
- ❌ Warden can see/modify bookings for hostels they don't manage
- ❌ Matrix doesn't reflect hostel-scoped restrictions

**Required Fix:**
```csharp
// Need endpoint-level logic to filter by AssignedHostelId
app.MapPut("/api/v1/bookings/{id}", async (BookingId id, ...) => {
    var user = context.User;
    var booking = await db.Bookings.FindAsync(id);
    
    if (user.HasRole(WARDEN) && booking.Hostel.WardenId != user.Id) {
        return Results.Forbid(); // Even though policy allows warden role
    }
    // ...
});
```

**Conclusion:** This is a **critical gap between matrix design and implementation**.

---

## Section 7: Comparison Matrix

### Overall System vs Matrix Alignment

| Aspect | System Implementation | Matrix Representation | Status |
|---|---|---|---|
| **Total Roles** | 11 roles | 6 roles | ❌ Incomplete |
| **Protected Roles** | 3 roles (HostelAdmin, Warden, Caretaker) | All 6 claimed | ⚠️ Misleading |
| **Policies Defined** | 13 policies | 13 permissions | ✅ Matching |
| **Policy-Role Mapping** | Admin(100%), Warden(77%), Caretaker(46%) | Assumes equal coverage | ⚠️ Inaccurate |
| **Endpoint Protection** | 21/21 endpoints decorated | Policies assumed enforced | ⚠️ Partial (see #6) |
| **Hostel-Scoped Access** | Designed but NOT enforced | No scoping shown | ❌ Missing |
| **Non-Operational Roles** | No policies defined | Shown with FALSE | ✅ Correct |
| **CONVENER Role** | Implemented but unused | Not shown | ❌ Orphaned |
| **System Roles** | SUPER_ADMIN, TENANT_ADMIN exist | Not shown | ⚠️ Unaddressed |
| **Data Consistency** | True implementation with gaps | Aspirational design | ⚠️ Misaligned |

---

## Section 8: Specific Finding Summary

### Rows with Discrepancies

#### Permission #9: Check-in/Check-out Confirmation
**Matrix:**
| Admin | Warden | Caretaker | Students-NITC | Non-NITC | Centres/Fac |
|---|---|---|---|---|---|
| ✅ | ✅ | ✅ | **✅** | **✅** | ✅ |

**Backend Policy:** Only allow HostelAdmin, Warden, Caretaker

**Issue:** Matrix falsely claims STUDENT and GUEST can check-in/out

---

#### Permission #7: Modify Booking Dates
**Matrix:**
| Admin | Warden | Caretaker | Students-NITC | Non-NITC | Centres/Fac |
|---|---|---|---|---|---|
| ✅ | ✅ | ❌ | ❌ | ❌ | **✅** |

**Backend Policy:** Only HostelAdmin, Warden

**Issue:** Matrix claims CentresFaculties (FACULTY) can modify, but policy only allows Admin and Warden

---

#### Permission #13: Bulk Bookings
**Matrix:**
| Admin | Warden | Caretaker | Students-NITC | Non-NITC | Centres/Fac |
|---|---|---|---|---|---|
| ✅ | ❌ | ❌ | ❌ | ❌ | **✅** |

**Backend Policy:** Only HostelAdmin

**Issue:** Matrix claims FACULTY can bulk book, but they're not in the policy

---

## Section 9: Recommendations

### Immediate Actions (Critical)

1. **Fix Check-in/Check-out Permission (#9)**
   - Remove ✅ from StudentsNITC and NonNITC columns
   - Only Admin, Warden, Caretaker should show ✅

2. **Fix Modify Booking Permission (#7)**
   - Remove ✅ from Centres/Faculties column
   - Only Admin and Warden should show ✅

3. **Fix Bulk Bookings Permission (#13)**
   - Remove ✅ from Centres/Faculties column
   - Only Admin should show ✅

### Short-term Actions (High Priority)

4. **Implement Hostel-Scoped Authorization**
   - Add assertion logic to policies to check AssignedHostelId
   - Ensure Warden/Caretaker can only access their assigned hostel
   - Update business logic in endpoints to enforce scoping

5. **Define Policies for Non-Operational Roles**
   - Create explicit policies for STUDENT, FACULTY, GUEST, SUPER_ADMIN, TENANT_ADMIN, STAFF, DEPT_HEAD
   - Decide what each role should be allowed to do
   - Update matrix to reflect actual permissions

6. **Document CONVENER Role**
   - Decide if CONVENER should have authorization policies
   - Remove from database schema if not used
   - If needed, create policies and document in matrix

### Long-term Actions (Strategic)

7. **Separate System Roles from Operational Roles**
   - Create distinct authorization policy groups
   - System-level: SUPER_ADMIN, TENANT_ADMIN, CONVENER
   - Operational-level: HOSTEL_ADMIN, WARDEN, CARETAKER
   - Guest-level: STUDENT, FACULTY, STAFF, GUEST, DEPT_HEAD

8. **Create Role Hierarchy**
   - Document role inheritance structure
   - Clarify which roles can assign other roles
   - Update permissions matrix with clear role levels

9. **Add Hostel Affiliation to Matrix**
   - Create separate column for "Hostel Scope" restrictions
   - Show which roles have hostel-wide vs hostel-specific access
   - Document CONVENER's relationship to hostels

---

## Conclusion

**Overall Verdict:** ⚠️ **MATRIX IS INCOMPLETE AND PARTIALLY INACCURATE**

**Green Lights (Correct):**
- ✅ 13 authorization policies are correctly implemented
- ✅ 21 endpoints are correctly decorated with appropriate policies
- ✅ Core 3 roles (Admin, Warden, Caretaker) have proper role-based protection
- ✅ Most permissions correctly reflect which roles can access them

**Yellow Lights (Gaps/Misleading):**
- ⚠️ 6 backend roles missing from matrix (CONVENER, SUPER_ADMIN, TENANT_ADMIN, STAFF, DEPT_HEAD, and 1 more)
- ⚠️ 3 permissions show FALSE for non-operational roles, but no explicit policy denial exists
- ⚠️ Hostel-scoped authorization designed but not enforced in code
- ⚠️ CONVENER infrastructure exists but is orphaned (no policies, no usage documented)

**Red Lights (Incorrect):**
- ❌ **Permission #9 (Check-in/Check-out):** Matrix shows STUDENT and GUEST with ✅, but policy only allows 3 operational roles
- ❌ **Permission #7 (Modify Booking):** Matrix shows FACULTY with ✅, but policy doesn't include FACULTY
- ❌ **Permission #13 (Bulk Bookings):** Matrix shows FACULTY with ✅, but policy only allows Admin

**Security Impact:** 
- **Low Risk:** Backend policies are correctly protecting endpoints. Non-operational roles cannot access them regardless of matrix display.
- **UX Risk:** Matrix is misleading for stakeholders about what non-admin roles can actually do.

**Recommended Matrix Fix Timeline:**
1. **Today:** Fix 3 checkmark discrepancies (Permissions #7, #9, #13)
2. **This week:** Implement hostel-scoped authorization in backend policies
3. **This month:** Define policies for remaining 8 roles and update matrix accordingly

