# NITC Hostel Management System - Architecture Document

## 1. Project Overview

A comprehensive hostel management system for NITC that handles:
- Static website with hostel information
- Guest/Student room booking with multi-level approval workflow
- Payment integration
- Real-time room availability and occupancy tracking
- Bulk booking for events/programs
- Multi-tenant architecture for future scaling

## 2. System Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              PRESENTATION LAYER                              │
├─────────────────────────────────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐    │
│  │   Public     │  │    Guest     │  │    Staff     │  │    Admin     │    │
│  │   Website    │  │   Portal     │  │   Portal     │  │   Dashboard  │    │
│  │   (React)    │  │   (React)    │  │   (React)    │  │   (React)    │    │
│  └──────────────┘  └──────────────┘  └──────────────┘  └──────────────┘    │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              API GATEWAY / BFF                               │
├─────────────────────────────────────────────────────────────────────────────┤
│  • Authentication & Authorization (JWT)                                      │
│  • Rate Limiting                                                            │
│  • Request Validation                                                       │
│  • Multi-tenant Context Resolution                                          │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                           APPLICATION LAYER (.NET Core)                      │
├─────────────────────────────────────────────────────────────────────────────┤
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐             │
│  │  Booking        │  │  Approval       │  │  Payment        │             │
│  │  Service        │  │  Workflow       │  │  Service        │             │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘             │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐             │
│  │  Room           │  │  Notification   │  │  Reporting      │             │
│  │  Management     │  │  Service        │  │  Service        │             │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘             │
│  ┌─────────────────┐  ┌─────────────────┐                                  │
│  │  User           │  │  Tenant         │                                  │
│  │  Management     │  │  Management     │                                  │
│  └─────────────────┘  └─────────────────┘                                  │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              DATA LAYER                                      │
├─────────────────────────────────────────────────────────────────────────────┤
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                    MS SQL Server (Multi-tenant)                      │   │
│  │  • Shared Database with TenantId discrimination                      │   │
│  │  • Row-level security for tenant isolation                           │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
```

## 3. Multi-Tenant Strategy

### Approach: Shared Database with Tenant Discriminator

```
┌────────────────────────────────────────────────────────────┐
│                    TENANT RESOLUTION                        │
├────────────────────────────────────────────────────────────┤
│  Request → Subdomain/Header → TenantId → Scoped Services   │
│                                                            │
│  Examples:                                                 │
│  • nitc.hostelsystem.com → TenantId: "NITC"               │
│  • iitm.hostelsystem.com → TenantId: "IITM"               │
│  • Header: X-Tenant-Id: "NITC"                            │
└────────────────────────────────────────────────────────────┘
```

### Benefits:
- Cost-effective (single database)
- Easy to maintain
- Simplified deployment
- Good for initial scaling (up to ~100 tenants)

## 4. Module Breakdown

### 4.1 Public Website Module
- Landing page with banner/slider
- Hostel information section
- Facilities listing
- Photo gallery
- Contact information
- SEO optimized, responsive design

### 4.2 Booking Management Module
- Guest registration and profile
- Room search and availability check
- Booking request creation
- Document upload capability
- Booking history and status tracking

### 4.3 Approval Workflow Module
- Multi-level approval chain
- Configurable workflow per booking type
- Approval/rejection with comments
- Escalation rules
- Audit trail

### 4.4 Payment Module
- Payment gateway integration (Razorpay/PayU)
- Multiple payment methods (UPI, Cards, NetBanking)
- Receipt generation
- Refund processing
- Payment reconciliation

### 4.5 Room Management Module
- Room inventory management
- Real-time availability tracking
- Tariff configuration
- Room blocking/reservation
- Maintenance scheduling

### 4.6 Notification Module
- Email notifications (SMTP/SendGrid)
- SMS notifications (Twilio/MSG91)
- In-app notifications
- Notification templates
- Delivery tracking

### 4.7 Reporting Module
- Occupancy reports
- Revenue reports
- Department-wise booking reports
- Audit logs
- Export to Excel/PDF

## 5. User Roles & Permissions

| Role | Permissions |
|------|-------------|
| **Guest** | Create booking, View own bookings, Make payments |
| **Staff** | Invite guests, View department bookings, Approve Level 1 |
| **Department Head** | Approve Level 2, View department reports |
| **Warden** | Room allocation, Check-in/out, View hostel bookings |
| **Hostel Admin** | Final approval, Room management, All reports |
| **Super Admin** | Tenant management, System configuration |

## 6. API Structure

```
/api/v1/
├── /auth
│   ├── POST /login
│   ├── POST /register
│   ├── POST /refresh-token
│   └── POST /forgot-password
│
├── /bookings
│   ├── GET /
│   ├── POST /
│   ├── GET /{id}
│   ├── PUT /{id}
│   ├── DELETE /{id}
│   └── POST /bulk
│
├── /approvals
│   ├── GET /pending
│   ├── POST /{bookingId}/approve
│   ├── POST /{bookingId}/reject
│   └── GET /history
│
├── /rooms
│   ├── GET /
│   ├── GET /availability
│   ├── POST /
│   ├── PUT /{id}
│   └── POST /{id}/block
│
├── /payments
│   ├── POST /initiate
│   ├── POST /callback
│   ├── GET /{id}/receipt
│   └── POST /{id}/refund
│
├── /reports
│   ├── GET /occupancy
│   ├── GET /revenue
│   ├── GET /department-wise
│   └── GET /audit-logs
│
└── /admin
    ├── /users
    ├── /hostels
    ├── /tariffs
    └── /settings
```

## 7. Technology Stack Details

### Frontend
- **Framework**: React 18+ with TypeScript
- **State Management**: Redux Toolkit / Zustand
- **UI Library**: Tailwind CSS + Headless UI
- **Forms**: React Hook Form + Zod validation
- **HTTP Client**: Axios with interceptors
- **Routing**: React Router v6

### Backend
- **Framework**: .NET 8 (Core)
- **ORM**: Entity Framework Core
- **Authentication**: JWT + Identity
- **API Documentation**: Swagger/OpenAPI
- **Validation**: FluentValidation
- **Logging**: Serilog
- **Background Jobs**: Hangfire

### Database
- **Primary**: MS SQL Server 2019+
- **Caching**: Redis (for sessions, rate limiting)
- **File Storage**: Azure Blob / Local storage

### DevOps
- **Containerization**: Docker
- **CI/CD**: GitHub Actions / Azure DevOps
- **Monitoring**: Application Insights

## 8. Security Considerations

- JWT tokens with refresh mechanism
- Role-based access control (RBAC)
- Row-level security for multi-tenancy
- Input validation and sanitization
- SQL injection prevention (parameterized queries)
- XSS protection
- CORS configuration
- Rate limiting
- Audit logging
- Data encryption at rest and in transit

## 9. Development Phases

### Phase 1: Foundation (Weeks 1-3)
- Project setup and architecture
- Database schema design
- Authentication system
- Basic CRUD operations

### Phase 2: Core Features (Weeks 4-7)
- Room management
- Booking system
- Approval workflow
- Notification system

### Phase 3: Integration (Weeks 8-9)
- Payment gateway integration
- Email/SMS integration
- File upload handling

### Phase 4: Frontend (Weeks 10-13)
- Public website
- Guest portal
- Staff portal
- Admin dashboard

### Phase 5: Testing & Deployment (Weeks 14-16)
- Unit and integration testing
- UAT
- Performance optimization
- Production deployment

## 10. Scalability Path

```
Stage 1 (Current)          Stage 2 (Growth)           Stage 3 (Enterprise)
─────────────────         ─────────────────          ─────────────────────
Single Instance    →      Load Balanced       →      Microservices
Shared DB          →      Read Replicas       →      Database per Tenant
Local Storage      →      CDN + Blob Storage  →      Distributed Cache
```
