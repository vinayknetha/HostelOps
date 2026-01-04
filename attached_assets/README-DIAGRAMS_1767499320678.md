# NITC Hostel Management System - Workflow & System Diagrams

## 📋 Project Overview

This document contains comprehensive workflow diagrams, system architecture, and data models for the **NITC Hostel Management System** - a professional system that digitizes and streamlines the entire guest accommodation process for visitors, faculty guests, and program participants.

---

## 📁 Diagram Files Included

| # | File | Description |
|---|------|-------------|
| 1 | `01-booking-workflow.mermaid` | Complete guest room booking workflow |
| 2 | `02-approval-workflow.mermaid` | Multi-level approval chain |
| 3 | `03-payment-flow.mermaid` | Payment integration flow |
| 4 | `04-bulk-booking-flow.mermaid` | Bulk booking for events/programs |
| 5 | `05-er-diagram.mermaid` | Entity Relationship Diagram |
| 6 | `06-sequence-booking.mermaid` | Sequence diagram for booking process |
| 7 | `07-system-architecture.mermaid` | System architecture overview |
| 8 | `08-booking-state-diagram.mermaid` | Booking status lifecycle |
| 9 | `09-class-diagram.mermaid` | Domain class diagram |
| 10 | `NITCHostelDiagrams.jsx` | Interactive React component with all diagrams |

---

## 🔄 1. Booking Workflow

### Overview
The booking workflow covers the complete journey from booking initiation to guest check-in.

### Key Steps:
1. **Initiation**: Guest/Staff accesses booking portal
2. **Details Entry**: Guest info, dates, purpose, "Invited By" (mandatory)
3. **Availability Check**: Real-time room availability verification
4. **Approval Workflow**: Multi-level approval chain
5. **Payment Processing**: Online payment via integrated gateway
6. **Confirmation**: Auto-blocking, receipt generation
7. **Notifications**: Email/SMS to all stakeholders
8. **Check-In**: Digital register update

### Decision Points:
- Room availability check
- Each approval level (Yes/No)
- Payment success/failure

---

## ✅ 2. Approval Workflow

### Multi-Level Approval Chain:

```
Level 1: Inviting Staff
    ↓ (Approved)
Level 2: Reporting Authority  
    ↓ (Approved)
Level 3: Hostel Admin/Delegate
    ↓ (Approved)
→ Generate Payment Link
```

### Features:
- Automatic routing to appropriate approvers
- Approval history and comments tracking
- Escalation mechanism for delayed approvals
- Rejection notifications with reasons

---

## 💳 3. Payment Flow

### Supported Payment Methods:
- 📲 UPI (Google Pay, PhonePe, etc.)
- 💳 Credit Cards (Visa, Mastercard)
- 💳 Debit Cards (All Banks)
- 🏦 Net Banking (All Major Banks)

### Flow:
1. System generates unique payment link
2. Link sent via Email and SMS
3. Guest accesses secure payment page
4. Selects payment method
5. Redirected to payment gateway
6. Transaction processed (SSL encrypted)
7. Callback received and verified
8. On success:
   - Receipt generated (PDF with QR)
   - Booking confirmed
   - Room blocked
   - Notifications sent

---

## 📦 4. Bulk Booking (Events/Programs)

### Purpose:
For departments organizing seminars, conferences, or events requiring multiple guest accommodations.

### Features:
- Excel upload for guest lists
- Validation of guest data
- Bulk room reservation
- Auto guest-to-room assignment
- Internal settlement (Dept → Hostel Office)
- Summary reports for finance reconciliation

---

## 🗄️ 5. Entity Relationship Diagram

### Core Entities:

| Entity | Description |
|--------|-------------|
| **USERS** | System users (Admin, Warden, Faculty, Staff) |
| **GUESTS** | External visitors |
| **HOSTELS** | Hostel buildings |
| **ROOMS** | Individual rooms |
| **ROOM_TYPES** | Room classifications |
| **BOOKINGS** | Booking records |
| **PAYMENTS** | Payment transactions |
| **APPROVALS** | Approval workflow records |
| **TARIFFS** | Room pricing |

### Key Relationships:
- Users → Bookings (invites)
- Guests → Bookings (makes)
- Bookings → Rooms (allocates)
- Rooms → Hostels (belongs to)
- Bookings → Payments (has)
- Bookings → Approvals (requires)

---

## 🔀 6. Sequence Diagram - Booking Process

### Participants:
1. Guest (Actor)
2. Web Portal (UI)
3. API Gateway
4. Booking Service
5. Room Service
6. Notification Service
7. Database

### Message Flow:
Detailed interaction showing request/response between all components during booking creation.

---

## 🏗️ 7. System Architecture

### Technology Stack:

| Layer | Technology |
|-------|------------|
| Frontend | HTML5, CSS3, JavaScript, React, Bootstrap |
| Backend | .NET Core Web API |
| Database | MS SQL Server |
| Cache | Redis (Sessions) |
| External | Payment Gateway, SMS Gateway, Email Service |

### Architecture Layers:
1. **Users Layer**: Different user roles
2. **Frontend Layer**: Web Portal, Admin Dashboard, Mobile Interface
3. **API Gateway**: RESTful services with JWT authentication
4. **Services Layer**: Booking, Approval, Payment, Room, Notification, Report, Auth
5. **External Integrations**: Payment, SMS, Email
6. **Data Layer**: Database, Cache, File Storage

---

## 📊 8. Booking State Diagram

### States:

```
[Draft] → [Submitted] → [Level1_Pending] → [Level2_Pending] → [Level3_Pending]
                                    ↓               ↓               ↓
                               [Rejected]      [Rejected]      [Rejected]
                                                                    ↓
                                                              [Approved]
                                                                    ↓
                                                           [PaymentPending]
                                                                    ↓
                                                         [PaymentProcessing]
                                                           ↓           ↓
                                                    [PaymentFailed] [PaymentSuccess]
                                                                         ↓
                                                                   [Confirmed]
                                                                         ↓
                                                                   [CheckedIn]
                                                                         ↓
                                                                  [CheckedOut]
                                                                         ↓
                                                                   [Completed]
```

---

## 🎯 9. Class Diagram

### Main Domain Classes:
- **User**: System users with authentication
- **Guest**: External visitors
- **Booking**: Core booking entity
- **Room**: Room inventory
- **Hostel**: Hostel buildings
- **Payment**: Payment transactions
- **Approval**: Workflow approvals
- **RoomType**: Room classifications
- **Tariff**: Pricing rules
- **Notification**: Communication records

---

## 🚀 How to View Diagrams

### Option 1: Mermaid Live Editor
1. Go to [mermaid.live](https://mermaid.live)
2. Copy content from any `.mermaid` file
3. Paste in the editor

### Option 2: VS Code
1. Install "Mermaid Preview" extension
2. Open `.mermaid` file
3. Use preview feature

### Option 3: GitHub/GitLab
- Both platforms render Mermaid diagrams automatically in markdown

### Option 4: React Component
1. Use the `NITCHostelDiagrams.jsx` file
2. Import into any React project
3. Renders interactive SVG diagrams

---

## 📝 Notes

1. **Mandatory Field**: "Invited By" is required for all bookings
2. **Payment Timeout**: Links expire after 24-48 hours
3. **Room Blocking**: Automatic upon successful payment
4. **Notifications**: Sent at each stage to relevant stakeholders
5. **Audit Trail**: Complete history maintained for all actions

---

## 🛠️ Technology Requirements

- **Frontend**: HTML5, CSS3, JavaScript, Bootstrap/React
- **Backend**: .NET Core
- **Database**: MS SQL Server
- **Payment Gateway**: Integrated (UPI, Card, NetBanking)
- **Notification**: Email & SMS services

---

## 📞 Contact

For questions about these diagrams or the system design, please contact the NITC Hostel Office.

---

*Document Version: 1.0*
*Last Updated: January 2025*
