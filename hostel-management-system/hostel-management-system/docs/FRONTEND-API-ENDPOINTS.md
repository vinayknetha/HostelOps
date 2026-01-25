# Frontend API Endpoints Documentation

This document lists all API endpoints used by the frontend application, organized by file and feature.

## API Base URL
All endpoints use the base path: `/api/v1/`

---

## Layouts

### MainLayout.tsx
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/bookings` | GET | Fetch all bookings (with optional hostelId query param) |
| `/api/v1/approvals` | GET | Fetch pending approvals |
| `/api/v1/rooms` | GET | Fetch all rooms (with optional hostelId query param) |
| `/api/v1/guests` | GET | Fetch all guests (with optional hostelId query param) |
| `/api/v1/hostels` | GET | Fetch all hostels |
| `/api/v1/notifications?userId={userId}` | GET | Fetch user notifications |
| `/api/v1/notifications/{id}/read` | PATCH | Mark notification as read |

---

## Pages

### LoginPage.tsx
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/auth/login` | POST | User authentication login |

### DashboardPage.tsx
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/hostels/{hostelId}` | GET | Fetch specific hostel details |
| `/api/v1/dashboard/stats` | GET | Fetch dashboard statistics (with optional hostelId query param) |
| `/api/v1/dashboard/recent-bookings` | GET | Fetch recent bookings (with optional hostelId query param) |

### BookingsPage.tsx
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/hostels/{hostelId}` | GET | Fetch hostel details for header |
| `/api/v1/bookings` | GET | Fetch all bookings (with optional hostelId query param) |

### BookingDetailPage.tsx
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/bookings/{id}` | GET | Fetch booking details |
| `/api/v1/bookings/{id}/approval-history` | GET | Fetch booking approval history |
| `/api/v1/bookings/{id}/approve` | POST | Approve a booking |
| `/api/v1/bookings/{id}/reject` | POST | Reject a booking |
| `/api/v1/bookings/{id}/cancel` | POST | Cancel a booking |

### BookingStatusPage.tsx (Public)
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/public/demo-bookings` | GET | Fetch demo bookings for public status check |
| `/api/v1/public/booking-status` | GET | Check booking status by email and bookingId |

### ApprovalsPage.tsx
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/approvals` | GET | Fetch pending approvals |
| `/api/v1/bookings/{bookingId}/approval-history` | GET | Fetch approval history |
| `/api/v1/bookings/{bookingId}/approve` | POST | Approve a booking |
| `/api/v1/bookings/{bookingId}/reject` | POST | Reject a booking |

### GuestsPage.tsx
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/guests/{guestId}/bookings` | GET | Fetch guest's booking history |
| `/api/v1/hostels/{hostelId}` | GET | Fetch hostel details |
| `/api/v1/guests` | GET | Fetch all guests (with optional hostelId query param) |

### RoomsPage.tsx
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/hostels` | GET | Fetch all hostels |
| `/api/v1/rooms/stats` | GET | Fetch room statistics |
| `/api/v1/rooms?hostelId={hostelId}` | GET | Fetch rooms by hostel |

### HostelsPage.tsx
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/hostels` | GET | Fetch all hostels |
| `/api/v1/hostels/{hostelId}/gallery` | GET | Fetch hostel gallery images |
| `/api/v1/hostels/{hostelId}/approvers` | GET | Fetch hostel approvers |
| `/api/v1/hostels/{hostelId}/approvers` | POST | Add approver to hostel |
| `/api/v1/hostels/{hostelId}/approvers/{approverId}` | DELETE | Remove approver from hostel |
| `/api/v1/users/available-approvers` | GET | Fetch users available as approvers |

### HostelEditPage.tsx
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/hostels/{id}` | GET | Fetch hostel details for editing |
| `/api/v1/hostels/{id}/gallery` | GET | Fetch hostel gallery images |
| `/api/v1/uploads/request-url` | POST | Request signed upload URL |
| `/api/v1/hostels/{hostelId}/gallery` | POST | Add image to hostel gallery |
| `/api/v1/gallery/{imageId}` | DELETE | Delete gallery image |

### UsersPage.tsx
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/users/{userId}` | PUT | Update user details/status |
| `/api/v1/hostels` | GET | Fetch hostels for user assignment |
| `/api/v1/users` | POST | Create new user |
| `/api/v1/users` | GET | Fetch all users |

### SettingsPage.tsx
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/notification-templates` | GET | Fetch notification templates |
| `/api/v1/notification-templates/{id}` | PUT | Update notification template |

### ProfilePage.tsx
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/hostels/{hostelId}` | GET | Fetch user's assigned hostel details |

### LandingPage.tsx (Public)
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/hostels` | GET | Fetch hostels for public display |
| `/api/v1/parse-excel` | POST | Parse uploaded Excel file for bulk booking |
| `/api/v1/bookings/bulk` | POST | Submit bulk booking request |
| `/api/v1/hostels/{hostelId}/gallery` | GET | Fetch hostel gallery for public view |
| `/api/v1/excel-template` | GET | Download Excel template for bulk booking |

### PublicBookingPage.tsx
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/hostels` | GET | Fetch hostels for booking |
| `/api/v1/room-types` | GET | Fetch available room types |
| `/api/v1/bookings` | POST | Submit new booking |

---

## API Endpoints Summary by Category

### Authentication
| Endpoint | Method | File |
|----------|--------|------|
| `/api/v1/auth/login` | POST | LoginPage.tsx |

### Hostels
| Endpoint | Method | Files |
|----------|--------|-------|
| `/api/v1/hostels` | GET | MainLayout, RoomsPage, HostelsPage, UsersPage, LandingPage, PublicBookingPage |
| `/api/v1/hostels/{id}` | GET | BookingsPage, DashboardPage, GuestsPage, HostelEditPage, ProfilePage |
| `/api/v1/hostels/{id}/gallery` | GET | HostelsPage, HostelEditPage, LandingPage |
| `/api/v1/hostels/{id}/gallery` | POST | HostelEditPage |
| `/api/v1/hostels/{id}/approvers` | GET | HostelsPage |
| `/api/v1/hostels/{id}/approvers` | POST | HostelsPage |
| `/api/v1/hostels/{id}/approvers/{approverId}` | DELETE | HostelsPage |

### Bookings
| Endpoint | Method | Files |
|----------|--------|-------|
| `/api/v1/bookings` | GET | MainLayout, BookingsPage |
| `/api/v1/bookings` | POST | PublicBookingPage |
| `/api/v1/bookings/bulk` | POST | LandingPage |
| `/api/v1/bookings/{id}` | GET | BookingDetailPage |
| `/api/v1/bookings/{id}/approval-history` | GET | BookingDetailPage, ApprovalsPage |
| `/api/v1/bookings/{id}/approve` | POST | BookingDetailPage, ApprovalsPage |
| `/api/v1/bookings/{id}/reject` | POST | BookingDetailPage, ApprovalsPage |
| `/api/v1/bookings/{id}/cancel` | POST | BookingDetailPage |

### Guests
| Endpoint | Method | Files |
|----------|--------|-------|
| `/api/v1/guests` | GET | MainLayout, GuestsPage |
| `/api/v1/guests/{id}/bookings` | GET | GuestsPage |

### Rooms
| Endpoint | Method | Files |
|----------|--------|-------|
| `/api/v1/rooms` | GET | MainLayout, RoomsPage |
| `/api/v1/rooms/stats` | GET | RoomsPage |
| `/api/v1/room-types` | GET | PublicBookingPage |

### Users
| Endpoint | Method | Files |
|----------|--------|-------|
| `/api/v1/users` | GET | UsersPage |
| `/api/v1/users` | POST | UsersPage |
| `/api/v1/users/{id}` | PUT | UsersPage |
| `/api/v1/users/available-approvers` | GET | HostelsPage |

### Approvals
| Endpoint | Method | Files |
|----------|--------|-------|
| `/api/v1/approvals` | GET | MainLayout, ApprovalsPage |

### Dashboard
| Endpoint | Method | Files |
|----------|--------|-------|
| `/api/v1/dashboard/stats` | GET | DashboardPage |
| `/api/v1/dashboard/recent-bookings` | GET | DashboardPage |

### Notifications
| Endpoint | Method | Files |
|----------|--------|-------|
| `/api/v1/notifications` | GET | MainLayout |
| `/api/v1/notifications/{id}/read` | PATCH | MainLayout |
| `/api/v1/notification-templates` | GET | SettingsPage |
| `/api/v1/notification-templates/{id}` | PUT | SettingsPage |

### Public Endpoints
| Endpoint | Method | Files |
|----------|--------|-------|
| `/api/v1/public/demo-bookings` | GET | BookingStatusPage |
| `/api/v1/public/booking-status` | GET | BookingStatusPage |

### Uploads
| Endpoint | Method | Files |
|----------|--------|-------|
| `/api/v1/uploads/request-url` | POST | HostelEditPage |
| `/api/v1/excel-template` | GET | LandingPage |
| `/api/v1/parse-excel` | POST | LandingPage |

### Gallery
| Endpoint | Method | Files |
|----------|--------|-------|
| `/api/v1/gallery/{id}` | DELETE | HostelEditPage |

---

## Total Endpoint Count

| Category | Count |
|----------|-------|
| Authentication | 1 |
| Hostels | 7 |
| Bookings | 8 |
| Guests | 2 |
| Rooms | 3 |
| Users | 4 |
| Approvals | 1 |
| Dashboard | 2 |
| Notifications | 4 |
| Public | 2 |
| Uploads | 3 |
| Gallery | 1 |
| **Total** | **38** |

---

*Last updated: January 2026*
