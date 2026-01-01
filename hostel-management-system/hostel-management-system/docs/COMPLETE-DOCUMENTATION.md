# NITC Hostel Management System - Complete Documentation

## Table of Contents
1. [Project Overview](#project-overview)
2. [Architecture](#architecture)
3. [Technology Stack](#technology-stack)
4. [Database Schema](#database-schema)
5. [API Endpoints](#api-endpoints)
6. [Frontend Structure](#frontend-structure)
7. [Deployment Guide](#deployment-guide)
8. [Configuration](#configuration)
9. [Security](#security)

---

## Project Overview

The NITC Hostel Management System is a comprehensive, multi-tenant web application designed for managing guest accommodations at the National Institute of Technology Calicut. The system handles:

- **Guest Booking Management**: End-to-end booking lifecycle from request to checkout
- **Multi-level Approval Workflows**: Configurable approval chains based on booking type
- **Room Management**: Real-time availability, pricing, and maintenance tracking
- **Payment Processing**: Integration with multiple payment gateways (Razorpay, PayU)
- **Reporting & Analytics**: Comprehensive dashboards and exportable reports
- **Notification System**: Email, SMS, and in-app notifications

### Key Features

| Feature | Description |
|---------|-------------|
| Multi-Tenant | Support for multiple institutions with isolated data |
| Role-Based Access | 8 predefined roles with granular permissions |
| Approval Workflows | Configurable 1-4 level approval chains |
| Dynamic Pricing | Category-based tariffs with seasonal rates |
| Payment Integration | Multiple gateway support with refund handling |
| Real-time Availability | Calendar-based room availability tracking |
| Audit Logging | Complete audit trail for compliance |

---

## Architecture

### System Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                           PRESENTATION LAYER                         │
├─────────────────────────────────────────────────────────────────────┤
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────────┐  │
│  │   React SPA     │  │   Mobile App    │  │   Public Website    │  │
│  │   (Dashboard)   │  │   (Future)      │  │   (Booking Portal)  │  │
│  └────────┬────────┘  └────────┬────────┘  └──────────┬──────────┘  │
│           │                    │                       │             │
│           └────────────────────┼───────────────────────┘             │
│                                ▼                                     │
│  ┌─────────────────────────────────────────────────────────────────┐ │
│  │                     Nginx Reverse Proxy                         │ │
│  │                 (SSL Termination, Load Balancing)               │ │
│  └─────────────────────────────┬───────────────────────────────────┘ │
└────────────────────────────────┼────────────────────────────────────┘
                                 │
┌────────────────────────────────┼────────────────────────────────────┐
│                         APPLICATION LAYER                            │
├────────────────────────────────┼────────────────────────────────────┤
│                                ▼                                     │
│  ┌─────────────────────────────────────────────────────────────────┐ │
│  │                    .NET 8 Web API                               │ │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐  │ │
│  │  │ Controllers │  │  Services   │  │  Background Jobs        │  │ │
│  │  │             │  │             │  │  (Hangfire)             │  │ │
│  │  └─────────────┘  └─────────────┘  └─────────────────────────┘  │ │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐  │ │
│  │  │ Middleware  │  │ Validators  │  │  SignalR Hub            │  │ │
│  │  │ (Auth/Log)  │  │ (FluentVal) │  │  (Real-time)            │  │ │
│  │  └─────────────┘  └─────────────┘  └─────────────────────────┘  │ │
│  └─────────────────────────────────────────────────────────────────┘ │
└────────────────────────────────┬────────────────────────────────────┘
                                 │
┌────────────────────────────────┼────────────────────────────────────┐
│                          DATA LAYER                                  │
├────────────────────────────────┼────────────────────────────────────┤
│                                ▼                                     │
│  ┌───────────────────┐  ┌───────────────────┐  ┌─────────────────┐  │
│  │   MS SQL Server   │  │   Redis Cache     │  │  File Storage   │  │
│  │   (Primary DB)    │  │   (Sessions)      │  │  (Documents)    │  │
│  └───────────────────┘  └───────────────────┘  └─────────────────┘  │
└─────────────────────────────────────────────────────────────────────┘
```

### Project Structure

```
hostel-management-system/
├── backend/
│   ├── src/
│   │   ├── HostelMS.API/           # Web API layer
│   │   │   ├── Controllers/        # API endpoints
│   │   │   ├── Middleware/         # Custom middleware
│   │   │   ├── Filters/            # Action filters
│   │   │   └── Configuration/      # DI setup
│   │   ├── HostelMS.Application/   # Business logic
│   │   │   ├── DTOs/               # Data transfer objects
│   │   │   └── Interfaces/         # Service contracts
│   │   ├── HostelMS.Domain/        # Core entities
│   │   │   ├── Entities/           # Domain models
│   │   │   └── Enums/              # Enumerations
│   │   └── HostelMS.Infrastructure/# Data access
│   │       ├── Persistence/        # DbContext & configs
│   │       ├── Repositories/       # Data repositories
│   │       └── Services/           # External services
│   ├── Dockerfile
│   └── HostelMS.sln
├── frontend/
│   ├── src/
│   │   ├── components/             # React components
│   │   │   └── ui/                 # UI component library
│   │   ├── pages/                  # Page components
│   │   ├── layouts/                # Layout components
│   │   ├── services/               # API services
│   │   ├── store/                  # Zustand stores
│   │   ├── hooks/                  # Custom hooks
│   │   └── styles/                 # Global styles
│   ├── package.json
│   ├── vite.config.ts
│   └── tailwind.config.js
├── database/
│   ├── schema.sql                  # Database schema
│   └── seed-data.sql               # Sample data
├── docs/
│   └── ARCHITECTURE.md
├── docker-compose.yml
└── README.md
```

---

## Technology Stack

### Backend
| Technology | Version | Purpose |
|------------|---------|---------|
| .NET | 8.0 | Core framework |
| ASP.NET Core | 8.0 | Web API |
| Entity Framework Core | 8.0 | ORM |
| SQL Server | 2022 | Database |
| JWT | - | Authentication |
| FluentValidation | 11.x | Input validation |
| Serilog | 3.x | Structured logging |
| AutoMapper | 12.x | Object mapping |

### Frontend
| Technology | Version | Purpose |
|------------|---------|---------|
| React | 18.2 | UI framework |
| TypeScript | 5.2 | Type safety |
| Vite | 5.0 | Build tool |
| Tailwind CSS | 3.3 | Styling |
| React Query | 5.x | Server state |
| Zustand | 4.4 | Client state |
| React Router | 6.x | Routing |
| Recharts | 2.10 | Charts |
| Framer Motion | 10.x | Animations |

### Infrastructure
| Technology | Purpose |
|------------|---------|
| Docker | Containerization |
| Nginx | Reverse proxy |
| Redis | Caching (optional) |

---

## Database Schema

### Core Tables

#### Tenants
Multi-tenant support table.
```sql
- Id, Code, Name, DisplayName
- Subdomain, ContactEmail, ContactPhone
- Address, City, State, Country, PostalCode
- LogoUrl, PrimaryColor, SecondaryColor
- IsActive, CreatedAt
```

#### Users
System users including staff and administrators.
```sql
- Id, TenantId, Email, PasswordHash
- FirstName, LastName, DisplayName
- Phone, Department, Designation, EmployeeId
- ProfileImage, EmailConfirmed, PhoneConfirmed
- IsActive, LastLoginAt, LockoutEnd
```

#### Hostels
Accommodation facilities.
```sql
- Id, TenantId, Name, Code, Type
- Description, Address, ContactPhone, ContactEmail
- TotalRooms, TotalBeds
- WardenId, CaretakerId
- Amenities (JSON), Images (JSON)
- CheckInTime, CheckOutTime
- IsActive, DisplayOrder
```

#### Rooms
Individual rooms within hostels.
```sql
- Id, TenantId, HostelId, RoomTypeId
- RoomNumber, FloorNumber, Capacity
- Status (Available/Occupied/Maintenance/Blocked)
- Description, Amenities (JSON)
- IsActive
```

#### Bookings
Guest booking records.
```sql
- Id, TenantId, BookingNumber, BookingType
- Status (Draft/PendingApproval/Approved/Confirmed/etc.)
- GuestId, InvitedByUserId, HostelId
- CheckInDate, CheckOutDate, NumberOfGuests
- Purpose, SpecialRequests
- TotalAmount, TaxAmount, DiscountAmount, FinalAmount
- PaymentStatus, ApprovalWorkflowId, CurrentApprovalLevel
```

#### Guests
Guest profile information.
```sql
- Id, TenantId, FirstName, LastName
- Email, Phone, Gender, DateOfBirth
- Nationality, IdProofType, IdProofNumber
- Organization, Designation, Purpose
- Address, City, State, Country, PostalCode
- EmergencyContactName, EmergencyContactPhone
- IsBlacklisted, BlacklistReason
```

#### Payments
Payment transaction records.
```sql
- Id, TenantId, PaymentNumber, BookingId
- Amount, Currency, Status
- PaymentMethod, GatewayName, TransactionId
- GatewayOrderId, GatewayPaymentId, GatewaySignature
- PaymentDate, RefundAmount, RefundDate
- PayerName, PayerEmail, PayerPhone
```

### Approval System

#### ApprovalWorkflows
Defines approval chains for different booking types.

#### ApprovalLevels
Individual levels within a workflow.

#### ApprovalHistory
Audit trail of approval actions.

---

## API Endpoints

### Authentication (`/api/v1/auth`)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /login | User login |
| POST | /logout | User logout |
| POST | /refresh | Refresh token |
| POST | /forgot-password | Request password reset |
| POST | /reset-password | Reset password |
| GET | /profile | Get current user |
| PUT | /profile | Update profile |

### Bookings (`/api/v1/bookings`)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | / | List bookings (paginated) |
| GET | /{id} | Get booking details |
| POST | / | Create booking |
| PUT | /{id} | Update booking |
| POST | /{id}/cancel | Cancel booking |
| POST | /{id}/check-in | Check-in guest |
| POST | /{id}/check-out | Check-out guest |
| GET | /my | Get current user's bookings |

### Rooms (`/api/v1/rooms`)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | / | List rooms |
| GET | /{id} | Get room details |
| GET | /available | Get available rooms |
| POST | /availability/check | Check availability |
| GET | /types | Get room types |
| POST | /{id}/block | Block room |
| POST | /{id}/unblock | Unblock room |

### Guests (`/api/v1/guests`)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | / | List guests |
| GET | /{id} | Get guest details |
| POST | / | Create guest |
| PUT | /{id} | Update guest |
| GET | /search | Search guests |

### Payments (`/api/v1/payments`)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | / | List payments |
| GET | /{id} | Get payment details |
| POST | /initiate | Initiate payment |
| POST | /callback | Payment gateway callback |
| GET | /verify/{id} | Verify payment |
| POST | /{id}/refund | Process refund |

### Reports (`/api/v1/reports`)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /dashboard | Dashboard statistics |
| GET | /occupancy/trend | Occupancy trend |
| GET | /revenue | Revenue report |
| GET | /bookings/by-department | Bookings by department |
| GET | /export/{type} | Export report |

---

## Frontend Structure

### Pages
- **LandingPage**: Public booking portal
- **LoginPage**: Authentication
- **DashboardPage**: Admin dashboard with stats
- **BookingsPage**: Booking management
- **RoomsPage**: Room management
- **GuestsPage**: Guest management
- **ApprovalsPage**: Pending approvals
- **ReportsPage**: Analytics & reports
- **SettingsPage**: System configuration

### Component Library
Located in `src/components/ui/`:
- **Atoms**: Button, Input, Badge, Avatar, Spinner
- **Molecules**: SearchInput, StatsCard, Alert, EmptyState
- **Organisms**: PageHeader, Card, Table, Pagination

### State Management
- **Zustand Stores**:
  - `useAuthStore`: Authentication state
  - `useUIStore`: Theme, sidebar state
  - `useNotificationStore`: Toast notifications
  - `useBookingFormStore`: Multi-step booking form

---

## Deployment Guide

### Prerequisites
- Docker & Docker Compose
- Node.js 20+ (for development)
- .NET 8 SDK (for development)

### Quick Start with Docker

```bash
# Clone the repository
git clone https://github.com/nitc/hostel-management-system.git
cd hostel-management-system

# Create environment file
cp .env.example .env
# Edit .env with your settings

# Start all services
docker-compose up -d

# Access the application
# Frontend: http://localhost:3000
# API: http://localhost:5000
# Database: localhost:1433
```

### Environment Variables

```env
# Database
DB_SA_PASSWORD=YourStrong@Passw0rd

# JWT
JWT_SECRET=your-super-secret-jwt-key-minimum-32-characters
JWT_ISSUER=HostelMS
JWT_AUDIENCE=HostelMS
JWT_EXPIRY=60

# SMTP (Email)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_FROM=noreply@hostelms.com
SMTP_USERNAME=your-email@gmail.com
SMTP_PASSWORD=your-app-password

# Payment Gateway
RAZORPAY_KEY=rzp_test_xxx
RAZORPAY_SECRET=xxx

# Frontend
VITE_API_URL=http://localhost:5000/api/v1
```

### Production Deployment

```bash
# Build production images
docker-compose -f docker-compose.prod.yml build

# Deploy with Nginx
docker-compose -f docker-compose.prod.yml --profile production up -d
```

---

## Configuration

### System Settings
Configurable via `SystemConfigurations` table:

| Key | Description | Default |
|-----|-------------|---------|
| INSTITUTION_NAME | Display name | NIT Calicut |
| DEFAULT_CURRENCY | Currency code | INR |
| DEFAULT_TIMEZONE | Timezone | Asia/Kolkata |
| TAX_RATE_PERCENTAGE | GST rate | 18 |
| MAX_ADVANCE_BOOKING_DAYS | Max days ahead | 90 |
| CANCELLATION_POLICY_HOURS | Free cancellation | 48 |
| PAYMENT_GATEWAY | Active gateway | Razorpay |

### Role Permissions

| Role | Permissions |
|------|-------------|
| SuperAdmin | Full system access |
| TenantAdmin | Tenant-level admin |
| HostelAdmin | Hostel operations |
| Warden | Check-in/out, room allocation |
| Caretaker | Day-to-day operations |
| Staff | Create bookings for guests |
| DeptHead | Level 2 approvals |
| Guest | View own bookings |

---

## Security

### Authentication
- JWT-based authentication
- Refresh token rotation
- Password hashing with BCrypt
- Account lockout after failed attempts

### Authorization
- Role-based access control (RBAC)
- Tenant isolation
- API rate limiting
- Request validation

### Data Protection
- HTTPS/TLS encryption
- SQL injection prevention (parameterized queries)
- XSS prevention (output encoding)
- CSRF protection
- Sensitive data encryption

### Audit
- Complete audit logging
- User activity tracking
- Change history for critical entities

---

## Support

For issues and feature requests, please contact:
- Email: hostel@nitc.ac.in
- Phone: +91-495-2286100

---

*Documentation Version: 1.0.0*
*Last Updated: January 2026*
