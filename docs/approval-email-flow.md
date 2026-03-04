# Booking Approval Workflow — Email & Notification Flow

> Reference document for the complete booking approval email flow in HostelOps.
> Mermaid diagrams render in GitHub and VS Code (with Mermaid extension).

---

## Diagram 1: Booking Lifecycle — Email Flow

```mermaid
flowchart TD
    subgraph CREATION["STAGE 1: Booking Created"]
        A[Guest/Staff submits booking] --> B{Booking saved<br/>status = Pending<br/>level = 1}
        B --> C1["Email #1: BOOKING_PENDING<br/>To: Guest<br/>Channel: Email + SMS<br/>'Your booking is pending approval'"]
        B --> C2["Email #2: BOOKING_RECEIVED<br/>To: Highest-level Admin FYI<br/>Channel: InApp + Email + SMS<br/>'New booking submitted'"]
        B --> C3["Email #3: APPROVAL_REQUIRED_1<br/>To: Level 1 Approvers by role<br/>Channel: InApp + Email + SMS<br/>Includes: Approve/Reject buttons"]
        B --> C4{invitedByEmail provided<br/>AND not a system user?}
        C4 -->|Yes| C5["Email #4: Token Approval Email<br/>To: Inviting Staff external<br/>Channel: Email only<br/>Includes: Approve/Reject buttons"]
        C4 -->|No| C6["SKIPPED — assumes handled<br/>by role-based APPROVAL_REQUIRED"]
    end

    subgraph LEVEL1["STAGE 2: Level 1 Approval (Inviting Staff)"]
        D{Level 1 Approver<br/>takes action}
        D -->|Approve| E{More levels<br/>configured?}
        D -->|Reject| F["Booking status = Rejected<br/>NO EMAIL SENT (gap)"]
        E -->|Yes| G["Email #5: APPROVAL_REQUIRED_2<br/>To: Level 2 Approvers by role<br/>Channel: InApp + Email + SMS<br/>Includes: Approve/Reject buttons"]
        E -->|No| H[Jump to Final Approval]
    end

    subgraph LEVEL2["STAGE 3: Level 2 Approval (Hostel Admin)"]
        I{Level 2 Approver<br/>takes action}
        I -->|Approve| J{More levels<br/>configured?}
        I -->|Reject| K["Booking status = Rejected<br/>NO EMAIL SENT (gap)"]
        J -->|Yes| L["Email: APPROVAL_REQUIRED_N<br/>To: Next level approvers"]
        J -->|No| M[Final Approval]
    end

    subgraph PAYMENT["STAGE 4: Final Approval → Payment"]
        M --> N["status = PaymentPending<br/>Payment token generated 48h expiry"]
        N --> O["Email #6: Payment Required<br/>To: Guest<br/>Channel: Email + SMS<br/>'Booking approved! Pay within 48hrs'<br/>Includes: Payment link"]
    end

    subgraph CONFIRMED["STAGE 5: Payment Completed"]
        P[Guest completes payment<br/>via Razorpay] --> Q["status = Confirmed<br/>paymentstatus = Completed"]
        Q --> R["Email #7: BOOKING_CONFIRMED<br/>To: Guest<br/>Channel: Email + SMS<br/>'Booking confirmed + receipt'"]
        Q --> S["Event: PaymentCompleted<br/>To: Hostel Staff WARDEN, CARETAKER, ADMIN<br/>Channel: InApp + Email + SMS"]
    end

    subgraph CHECKIN["STAGE 6: Check-in / Check-out"]
        T["Check-in"] --> U["Event: CheckIn<br/>To: Hostel Staff<br/>Channel: InApp + Email + SMS"]
        V["Check-out"] --> W["Event: CheckOut<br/>To: Hostel Staff<br/>Channel: InApp + Email + SMS"]
    end

    subgraph ESCALATION["BACKGROUND: Escalation (every 30 min)"]
        X{Booking stale beyond<br/>escalationhours?} -->|Yes| Y["ESCALATION Notification<br/>To: Current-level approvers<br/>Channel: InApp + Email<br/>'Booking awaiting your approval'"]
    end

    CREATION --> LEVEL1
    LEVEL1 --> LEVEL2
    LEVEL2 --> PAYMENT
    PAYMENT --> CONFIRMED
    CONFIRMED --> CHECKIN
```

---

## Diagram 2: Roles, Actions & Emails Triggered

```mermaid
flowchart LR
    subgraph ROLES["System Roles"]
        R2["TENANT_ADMIN"]
        R3["HOSTEL_ADMIN"]
        R4["WARDEN"]
        R5["CARETAKER"]
        R6["STAFF / Faculty"]
        R7["Guest (external)"]
    end

    subgraph ACTIONS["Actions & Emails"]
        A1["Create Booking<br/>─────────────────<br/>Triggers:<br/>• BOOKING_PENDING → Guest<br/>• BOOKING_RECEIVED → Admin FYI<br/>• APPROVAL_REQUIRED_1 → L1 Approver<br/>• Token email → External inviter"]

        A2["Approve Level 1<br/>─────────────────<br/>Triggers:<br/>• APPROVAL_REQUIRED_2 → L2 Approver<br/>(or Payment email if final level)"]

        A3["Approve Level 2+<br/>─────────────────<br/>Triggers:<br/>• APPROVAL_REQUIRED_N → Next level<br/>(or Payment email if final level)"]

        A4["Reject<br/>─────────────────<br/>Triggers:<br/>• (none currently — GAP)"]

        A5["Final Approve<br/>─────────────────<br/>Triggers:<br/>• Payment Required → Guest"]

        A6["Complete Payment<br/>─────────────────<br/>Triggers:<br/>• BOOKING_CONFIRMED → Guest<br/>• PaymentCompleted event → Staff"]

        A7["Check-in / Check-out<br/>─────────────────<br/>Triggers:<br/>• CheckIn/CheckOut event → Staff"]

        A8["Cancel Booking<br/>─────────────────<br/>Triggers:<br/>• (none currently — GAP)"]
    end

    R6 --> A1
    R7 --> A1
    R3 --> A1

    R6 --> A2
    R4 --> A2

    R3 --> A3
    R2 --> A3

    R3 --> A5

    R7 --> A6

    R4 --> A7
    R5 --> A7
    R3 --> A7

    R3 --> A4
    R4 --> A4
```

---

## Complete Email/Notification Reference

| # | Template Code | Trigger Event | Recipient | Channels | Has Template? |
|---|---|---|---|---|---|
| 1 | `BOOKING_PENDING` | Booking created | Guest | Email + SMS | Yes |
| 2 | `BOOKING_RECEIVED` | Booking created | Highest-level Admin (FYI) | InApp + Email + SMS | Yes |
| 3 | `APPROVAL_REQUIRED_1` | Booking created | Level 1 approvers (by role) | InApp + Email (w/ buttons) + SMS | Yes |
| 4 | Token approval email | Booking created | External inviting staff | Email (w/ buttons) | Inline HTML |
| 5 | `APPROVAL_REQUIRED_2` | Level 1 approved | Level 2 approvers (by role) | InApp + Email (w/ buttons) + SMS | Yes |
| 6 | `APPROVAL_REQUIRED` | Level N approved | Level N+1 approvers | InApp + Email (w/ buttons) + SMS | Yes (fallback) |
| 7 | Payment Required | Final approval | Guest | Email + SMS | Inline text |
| 8 | `BOOKING_CONFIRMED` | Payment completed | Guest | Email + SMS | Yes |
| 9 | PaymentCompleted event | Payment completed | Hostel staff | InApp + Email + SMS | Via event system |
| 10 | CheckIn event | Guest checked in | Hostel staff | InApp + Email + SMS | Via event system |
| 11 | CheckOut event | Guest checked out | Hostel staff | InApp + Email + SMS | Via event system |
| 12 | Escalation reminder | Stale approval (30min check) | Current-level approvers | InApp + Email | Inline text |
| - | `BOOKING_REJECTED` | Booking rejected | Guest / Inviter | - | **MISSING** |
| - | `BOOKING_CANCELLED` | Booking cancelled | Guest | - | **MISSING** |
| - | `PAYMENT_REMINDER` | Payment link expiring | Guest | - | **MISSING** |

---

## Roles → Approval Level Mapping

| Approval Level | Level Name | Default Approver Role | Hostel-Specific? | Escalation Hours |
|---|---|---|---|---|
| 1 | Inviting Staff | Configured via `approvallevels` table | Depends on role | Configurable |
| 2 | Hostel Administration | Configured via `approvallevels` table | WARDEN/CARETAKER = yes | Configurable |
| 3+ | Higher Admin | Configured via `approvallevels` table | HOSTEL_ADMIN+ = no | Configurable |

---

## Role Permissions & Notification Receipt

| Role | Can Create Booking | Approves At Level | Receives FYI | Receives Events | Receives Escalation |
|---|---|---|---|---|---|
| TENANT_ADMIN | Yes | Any | Yes (highest) | No | Yes |
| HOSTEL_ADMIN | Yes | 2+ (system-wide) | Yes (highest) | Yes | Yes |
| WARDEN | No (staff-only) | 1-2 (hostel-specific) | No | Yes (hostel) | Yes |
| CARETAKER | No (staff-only) | 1-2 (hostel-specific) | No | Yes (hostel) | Yes |
| STAFF/Faculty | Yes | 1 (if assigned) | No | No | No |
| Guest (external) | Yes (public form) | None | No | No | No |

---

## Identified Gaps

1. **Rejection** — No email sent to guest or inviting staff when booking is rejected
2. **Cancellation** — No email sent to guest when booking is cancelled
3. **Inviting staff (system user)** — If inviting staff is a registered user but doesn't hold the Level 1 approver role, they receive NO approval email (the token email is skipped, and `createNotificationsForBooking` only targets role-based approvers)
4. **Payment SMS on token path** — The token-based approval endpoint (`POST /api/approval-action/:token`) does NOT send SMS to guest for payment (only email), while the in-app endpoint (`POST /api/bookings/:id/approve`) sends both email + SMS
5. **Payment reminder** — No reminder sent before payment link expires (48h)
6. **No approver confirmation** — Approver receives no confirmation that their action was recorded
