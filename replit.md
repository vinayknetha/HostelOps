# NITC Hostel Management System

## Overview
A comprehensive web application for managing guest accommodations, bookings, and hostel operations. Originally designed for the National Institute of Technology Calicut.

## Project Architecture

### Frontend (Active)
- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite
- **Styling**: Tailwind CSS
- **State Management**: Zustand + TanStack Query
- **Location**: `hostel-management-system/hostel-management-system/frontend/`
- **Port**: 5000

### Backend API Server (Active)
- **Framework**: Express.js with TypeScript
- **Runtime**: Node.js with tsx
- **Location**: `hostel-management-system/hostel-management-system/server/`
- **Port**: 3001
- **Features**: REST API for hostels, gallery images, Object Storage integration

### Legacy Backend (Not Active - requires .NET 8)
- **Framework**: .NET 8 Web API
- **Location**: `hostel-management-system/hostel-management-system/backend/`

### Database (PostgreSQL - Active)
- **Type**: PostgreSQL (Neon-backed)
- **Connection**: Use DATABASE_URL environment variable
- **Schema**: Multi-tenant hostel management with rooms, bookings, guests, payments

## Database Schema
Tables created:
- **Tenants** - Multi-tenant support (1 tenant: NITC)
- **Roles** - User roles (8 roles: Super Admin, Hostel Admin, Warden, etc.)
- **Users** - System users (10 users seeded)
- **UserRoles** - User-role mappings
- **Hostels** - Hostel properties (4 hostels: Mega, Ladies, Guest House, VIP)
- **RoomTypes** - Room categories (7 types: Standard, Deluxe, Suite, etc.)
- **Rooms** - Individual rooms (18 rooms seeded)
- **RoomTariffs** - Pricing configuration
- **Guests** - Guest records (5 guests seeded)
- **Bookings** - Room bookings (5 bookings seeded)
- **BookingRooms** - Room allocations
- **Payments** - Payment records (4 payments seeded)

## Default Credentials
| Role | Email | Password |
|------|-------|----------|
| Super Admin | admin@nitc.ac.in | Admin@123 |
| Hostel Admin | hostel.admin@nitc.ac.in | Admin@123 |
| Warden | warden.guesthouse@nitc.ac.in | Admin@123 |

## Running the Project
The frontend runs on port 5000 with Vite dev server.

## Key Files
- `frontend/vite.config.ts` - Vite configuration
- `frontend/src/App.tsx` - Main application component
- `frontend/src/pages/` - Page components
- `frontend/src/components/` - Reusable UI components
- `frontend/src/types/hostel.ts` - Shared hostel type definitions
- `database/schema.sql` - Original MS SQL Server schema (reference)
- `database/seed-data.sql` - Original seed data (reference)

## Hostel Type System
- **HostelBasic** - Simplified type for database format (lowercase fields) used in LandingPage
- **HostelDetails** - Comprehensive type for admin edit interface with full building details
- **HostelContact, HostelFloor, HostelAmenity, HostelGalleryImage, HostelNotice** - Supporting types

## API Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/hostels | List all active hostels |
| GET | /api/hostels/:id | Get hostel details |
| GET | /api/hostels/:id/gallery | Get gallery images for a hostel |
| POST | /api/hostels/:id/gallery | Add gallery image to hostel |
| DELETE | /api/gallery/:imageId | Soft delete a gallery image |
| POST | /api/uploads/request-url | Get presigned URL for file upload |
| GET | /objects/:objectPath | Retrieve uploaded object |
| GET | /api/public/booking-status | Public booking status lookup (email + bookingId) |
| GET | /api/public/demo-bookings | Demo bookings for testing (dev only) |

## Test Booking Data
| Booking # | Guest | Status | Description |
|-----------|-------|--------|-------------|
| BKM-COMPLETE-001 | Prof. Ramesh Sharma (ramesh.sharma@iisc.ac.in) | Confirmed | Full workflow complete: 3 approvals, room A-001, payment completed |

## Department Booking Portal
The Bulk Booking feature allows departments to submit bulk guest accommodation requests:
- **Department Selection**: Choose from 16 NITC departments
- **Event Types**: Conference, Seminar, Workshop, FDP, Industry Visit, Research Collaboration, etc.
- **Excel Upload**: Upload guest lists in Excel format (Name, Email, Phone, ID Type, ID Number columns)
- **Template Download**: Download pre-formatted Excel template for guest data
- **Multiple Guests**: Add/remove guests manually or import from Excel

## Object Storage Integration
- Uses Replit Object Storage with presigned URL upload flow
- Gallery images are uploaded directly to cloud storage
- Image metadata is persisted to `galleryimages` table with hostel reference
- Configured via environment variables: DEFAULT_OBJECT_STORAGE_BUCKET_ID, PUBLIC_OBJECT_SEARCH_PATHS, PRIVATE_OBJECT_DIR

## Notes
- Database is PostgreSQL (adapted from original MS SQL Server schema)
- Express API server provides REST endpoints for frontend
- Frontend proxies /api and /objects requests to backend (port 3001)
- Gallery images persist to both cloud storage and database
