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

### Backend (Not Active - requires SQL Server)
- **Framework**: .NET 8 Web API
- **Database**: SQL Server (not available in Replit)
- **Location**: `hostel-management-system/hostel-management-system/backend/`

## Running the Project
The frontend runs on port 5000 with Vite dev server.

## Key Files
- `frontend/vite.config.ts` - Vite configuration
- `frontend/src/App.tsx` - Main application component
- `frontend/src/pages/` - Page components
- `frontend/src/components/` - Reusable UI components

## Notes
- The backend requires SQL Server which is not available in Replit's environment
- The frontend is configured to work as a standalone demo
- API calls will not work without the backend running
