-- Update notification template bodies to match canonical code definitions
-- Run against production database to sync templates
-- Safe to run multiple times (idempotent)

BEGIN;

-- 1. BOOKING_PENDING - Email (Guest confirmation)
UPDATE notificationtemplates
SET subject = 'Your booking {{BookingNumber}} has been received',
    templatename = 'Booking Received - Guest Email',
    body = E'Dear {{GuestName}},\n\nThank you for your booking request ({{BookingNumber}}).\n\nBooking Details:\n- Check-in: {{CheckInDate}}\n- Check-out: {{CheckOutDate}}\n- Purpose: {{Purpose}}\n- Organization: {{Organization}}\n\nYour booking is currently pending approval. You will be notified once it has been reviewed.\n\nYou can check the status of your booking at: {{BookingStatusUrl}}\n\nBest regards,\n{{InstitutionName}}',
    updatedat = NOW()
WHERE templatecode = 'BOOKING_PENDING' AND channel = 'Email';

-- 2. BOOKING_PENDING - SMS
UPDATE notificationtemplates
SET templatename = 'Booking Received - Guest SMS',
    body = 'Booking {{BookingNumber}} received. Check-in: {{CheckInDate}}. Status: Pending Approval.',
    updatedat = NOW()
WHERE templatecode = 'BOOKING_PENDING' AND channel = 'SMS';

-- 3. BOOKING_RECEIVED - Email (Admin FYI)
UPDATE notificationtemplates
SET subject = 'New booking {{BookingNumber}} submitted for your hostel',
    templatename = 'New Booking Submitted - Admin Email',
    body = E'A new booking has been submitted for your hostel.\n\nBooking {{BookingNumber}}:\n- Guest: {{GuestName}}\n- Organization: {{Organization}}\n- Check-in: {{CheckInDate}}\n- Check-out: {{CheckOutDate}}\n- Purpose: {{Purpose}}\n\nThis booking is currently in the approval workflow. You will be notified when it reaches your approval stage.\n\nBest regards,\n{{InstitutionName}}',
    updatedat = NOW()
WHERE templatecode = 'BOOKING_RECEIVED' AND channel = 'Email';

-- 4. BOOKING_RECEIVED - SMS
UPDATE notificationtemplates
SET templatename = 'New Booking Submitted - Admin SMS',
    body = 'New booking {{BookingNumber}} by {{GuestName}} needs review. Check-in: {{CheckInDate}}.',
    updatedat = NOW()
WHERE templatecode = 'BOOKING_RECEIVED' AND channel = 'SMS';

-- 5. APPROVAL_REQUIRED - Email (Approver notification)
-- Insert if missing, update if exists
INSERT INTO notificationtemplates (templateid, tenantid, templatecode, channel, templatename, subject, body, isactive, createdat)
SELECT gen_random_uuid(), tenantid, 'APPROVAL_REQUIRED', 'Email',
       'Approval Required - Email',
       'Approval Required - Booking {{BookingNumber}}',
       E'Dear {{ApproverName}},\n\nA new booking requires your approval.\n\nBooking Details:\n- Booking Number: {{BookingNumber}}\n- Guest: {{GuestName}}\n- Organization: {{Organization}}\n- Check-in: {{CheckInDate}}\n- Check-out: {{CheckOutDate}}\n- Purpose: {{Purpose}}\n\nPlease log in to the system to approve or reject this booking.\n\nBest regards,\n{{InstitutionName}}',
       true, NOW()
FROM tenants LIMIT 1
ON CONFLICT (tenantid, templatecode, channel)
DO UPDATE SET
    subject = EXCLUDED.subject,
    templatename = EXCLUDED.templatename,
    body = EXCLUDED.body,
    updatedat = NOW();

-- 6. APPROVAL_REQUIRED - SMS
UPDATE notificationtemplates
SET templatename = 'Approval Required - SMS',
    body = 'Booking {{BookingNumber}} requires your approval. Guest: {{GuestName}}, Check-in: {{CheckInDate}}.',
    updatedat = NOW()
WHERE templatecode = 'APPROVAL_REQUIRED' AND channel = 'SMS';

-- 6a. Remove stale level-specific templates (old L2=Reporting Authority, old L3=Hostel Administration)
DELETE FROM notificationtemplates WHERE templatecode = 'APPROVAL_REQUIRED_3';

-- 6b. APPROVAL_REQUIRED_1 - Email (Inviting Staff, Level 1)
INSERT INTO notificationtemplates (templateid, tenantid, templatecode, channel, templatename, subject, body, isactive, createdat)
SELECT gen_random_uuid(), tenantid, 'APPROVAL_REQUIRED_1', 'Email',
       'Approval Required - Inviting Staff (Level 1)',
       'Approval Required (Level 1) - Booking {{BookingNumber}}',
       E'Dear {{ApproverName}},\n\nBooking {{BookingNumber}} requires your approval as Inviting Staff (Level 1).\n\nBooking Details:\n- Booking Number: {{BookingNumber}}\n- Guest: {{GuestName}}\n- Organization: {{Organization}}\n- Check-in: {{CheckInDate}}\n- Check-out: {{CheckOutDate}}\n- Purpose: {{Purpose}}\n\nPlease review and approve or reject this booking.\n\nBest regards,\n{{InstitutionName}}',
       true, NOW()
FROM tenants LIMIT 1
ON CONFLICT (tenantid, templatecode, channel)
DO UPDATE SET
    subject = EXCLUDED.subject,
    templatename = EXCLUDED.templatename,
    body = EXCLUDED.body,
    updatedat = NOW();

-- 6c. APPROVAL_REQUIRED_2 - Email (Hostel Administration, Level 2)
INSERT INTO notificationtemplates (templateid, tenantid, templatecode, channel, templatename, subject, body, isactive, createdat)
SELECT gen_random_uuid(), tenantid, 'APPROVAL_REQUIRED_2', 'Email',
       'Approval Required - Hostel Administration (Level 2)',
       'Final Approval Required (Level 2) - Booking {{BookingNumber}}',
       E'Dear {{ApproverName}},\n\nBooking {{BookingNumber}} requires your final approval as Hostel Administration (Level 2).\n\nBooking Details:\n- Booking Number: {{BookingNumber}}\n- Guest: {{GuestName}}\n- Organization: {{Organization}}\n- Check-in: {{CheckInDate}}\n- Check-out: {{CheckOutDate}}\n- Purpose: {{Purpose}}\n\nPlease review and approve or reject this booking.\n\nBest regards,\n{{InstitutionName}}',
       true, NOW()
FROM tenants LIMIT 1
ON CONFLICT (tenantid, templatecode, channel)
DO UPDATE SET
    subject = EXCLUDED.subject,
    templatename = EXCLUDED.templatename,
    body = EXCLUDED.body,
    updatedat = NOW();

-- 7. BOOKING_CONFIRMED - Email (Payment receipt)
UPDATE notificationtemplates
SET subject = 'Booking Confirmed - {{BookingNumber}}',
    templatename = 'Booking Confirmed + Payment Receipt',
    body = E'Dear {{GuestName}},\n\nYour booking has been confirmed! Here are your booking and payment details:\n\nBOOKING DETAILS:\n- Booking Number: {{BookingNumber}}\n- Hostel: {{HostelName}}\n- Room: {{RoomNumber}}\n- Check-in: {{CheckInDate}}\n- Check-out: {{CheckOutDate}}\n- Purpose: {{Purpose}}\n- Organization: {{Organization}}\n\nPAYMENT RECEIPT:\n- Amount Paid: Rs. {{Amount}}\n- Payment Reference: {{PaymentRef}}\n- Payment Date: {{PaymentDate}}\n\nPlease keep this email as your confirmation and payment receipt.\n\nBest regards,\n{{InstitutionName}}',
    updatedat = NOW()
WHERE templatecode = 'BOOKING_CONFIRMED' AND channel = 'Email';

-- 8. BOOKING_CONFIRMED - SMS
UPDATE notificationtemplates
SET templatename = 'Booking Confirmed - SMS',
    body = 'Booking {{BookingNumber}} confirmed! Check-in: {{CheckInDate}}, {{HostelName}}. Payment of Rs.{{Amount}} received. Ref: {{PaymentRef}}.',
    updatedat = NOW()
WHERE templatecode = 'BOOKING_CONFIRMED' AND channel = 'SMS';

-- Verify results
SELECT templatecode, channel, templatename, subject,
       LEFT(body, 80) || '...' AS body_preview
FROM notificationtemplates
ORDER BY templatecode, channel;

COMMIT;
