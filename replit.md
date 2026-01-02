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

### Backend (Not Active - requires .NET 8)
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

## Notes
- Database is PostgreSQL (adapted from original MS SQL Server schema)
- The .NET backend requires additional setup to connect to PostgreSQL
- Frontend is configured as a standalone demo with static data
