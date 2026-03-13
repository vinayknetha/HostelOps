-- =====================================================
-- NITC Hostel Management System - Complete Database Schema
-- PostgreSQL (Neon) - Production Schema
-- All tables match the live Neon database
-- Source of truth: server/migrations/001_initial_schema.sql
-- =====================================================

-- =====================================================
-- SECTION 1: TENANT & CONFIGURATION
-- =====================================================

CREATE TABLE IF NOT EXISTS tenants (
    tenantid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenantcode VARCHAR(50) NOT NULL UNIQUE,
    tenantname VARCHAR(200) NOT NULL,
    subdomain VARCHAR(100) UNIQUE,
    logourl VARCHAR(500),
    primarycolor VARCHAR(20),
    secondarycolor TEXT,
    domain TEXT,
    contactemail VARCHAR(200),
    contactphone VARCHAR(20),
    address VARCHAR(500),
    isactive BOOLEAN NOT NULL DEFAULT TRUE,
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMP
);

CREATE TABLE IF NOT EXISTS systemconfigurations (
    systemconfigurationid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenantid UUID NOT NULL REFERENCES tenants(tenantid),
    configkey VARCHAR(100) NOT NULL,
    configvalue TEXT,
    configtype VARCHAR(50) NOT NULL,
    description VARCHAR(500),
    isencrypted BOOLEAN DEFAULT FALSE,
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMP,
    UNIQUE (tenantid, configkey)
);

-- =====================================================
-- SECTION 2: USERS & AUTHENTICATION
-- =====================================================

CREATE TABLE IF NOT EXISTS roles (
    roleid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenantid UUID NOT NULL REFERENCES tenants(tenantid),
    rolename VARCHAR(50) NOT NULL,
    rolecode VARCHAR(50) NOT NULL,
    description VARCHAR(200),
    issystemrole BOOLEAN DEFAULT FALSE,
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (tenantid, rolecode)
);

CREATE TABLE IF NOT EXISTS users (
    userid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenantid UUID NOT NULL REFERENCES tenants(tenantid),
    email VARCHAR(200) NOT NULL,
    passwordhash VARCHAR(500) NOT NULL,
    firstname VARCHAR(100) NOT NULL,
    lastname VARCHAR(100),
    phone VARCHAR(20),
    employeeid VARCHAR(50),
    department VARCHAR(100),
    designation VARCHAR(100),
    profileimageurl VARCHAR(500),
    hostelid UUID,
    isemailverified BOOLEAN DEFAULT FALSE,
    isphoneverified BOOLEAN DEFAULT FALSE,
    isactive BOOLEAN DEFAULT TRUE,
    lastloginat TIMESTAMP,
    passwordchangedat TIMESTAMP,
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMP,
    createdby UUID,
    UNIQUE (tenantid, email)
);

CREATE TABLE IF NOT EXISTS userroles (
    userroleid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    userid UUID NOT NULL REFERENCES users(userid),
    roleid UUID NOT NULL REFERENCES roles(roleid),
    assignedat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    assignedby UUID,
    UNIQUE (userid, roleid)
);

CREATE TABLE IF NOT EXISTS refreshtokens (
    refreshtokenid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    userid UUID NOT NULL REFERENCES users(userid),
    token VARCHAR(500) NOT NULL,
    expiresat TIMESTAMP NOT NULL,
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    revokedat TIMESTAMP,
    replacedbytoken VARCHAR(500),
    deviceinfo VARCHAR(500),
    ipaddress VARCHAR(50)
);

-- =====================================================
-- SECTION 3: HOSTELS & ROOMS
-- =====================================================

CREATE TABLE IF NOT EXISTS hostels (
    hostelid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenantid UUID NOT NULL REFERENCES tenants(tenantid),
    hostelcode VARCHAR(20) NOT NULL,
    hostelname VARCHAR(200) NOT NULL,
    hosteltype VARCHAR(50) NOT NULL,
    description TEXT,
    address VARCHAR(500),
    totalrooms INTEGER DEFAULT 0,
    totalbeds INTEGER DEFAULT 0,
    wardenid UUID REFERENCES users(userid) ON DELETE SET NULL,
    caretakerid UUID REFERENCES users(userid) ON DELETE SET NULL,
    convener_id UUID REFERENCES users(userid) ON DELETE SET NULL,
    contactphone VARCHAR(20),
    contactemail VARCHAR(200),
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    imageurl TEXT,
    campus INTEGER,
    isactive BOOLEAN DEFAULT TRUE,
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMP,
    UNIQUE (tenantid, hostelcode)
);

-- Circular FK: users.hostelid -> hostels.hostelid (added after both tables exist)
-- ALTER TABLE users ADD CONSTRAINT fk_users_hostel
--     FOREIGN KEY (hostelid) REFERENCES hostels(hostelid) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS buildings (
    buildingid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenantid UUID NOT NULL REFERENCES tenants(tenantid),
    hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
    buildingname VARCHAR(200) NOT NULL,
    buildingcode VARCHAR(50) NOT NULL,
    description TEXT,
    buildingtype VARCHAR(50) DEFAULT 'RCC Concrete',
    yearestablished INTEGER,
    totalrooms INTEGER DEFAULT 0,
    totalbeds INTEGER DEFAULT 0,
    displayorder INTEGER DEFAULT 0,
    isactive BOOLEAN DEFAULT TRUE,
    createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    roomtypeinfo TEXT,
    UNIQUE(hostelid, buildingcode)
);

CREATE TABLE IF NOT EXISTS roomtypes (
    roomtypeid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenantid UUID NOT NULL REFERENCES tenants(tenantid),
    typename VARCHAR(100) NOT NULL,
    typecode VARCHAR(20) NOT NULL,
    description VARCHAR(500),
    maxoccupancy INTEGER NOT NULL DEFAULT 1,
    defaulttariff DECIMAL(10, 2),
    amenities TEXT,
    isactive BOOLEAN DEFAULT TRUE,
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (tenantid, typecode)
);

CREATE TABLE IF NOT EXISTS rooms (
    roomid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenantid UUID NOT NULL REFERENCES tenants(tenantid),
    hostelid UUID NOT NULL REFERENCES hostels(hostelid),
    roomtypeid UUID NOT NULL REFERENCES roomtypes(roomtypeid),
    buildingid UUID REFERENCES buildings(buildingid) ON DELETE SET NULL,
    roomnumber VARCHAR(20) NOT NULL,
    floornumber INTEGER,
    blockname VARCHAR(50),
    bedcount INTEGER NOT NULL DEFAULT 1,
    currentoccupancy INTEGER DEFAULT 0,
    status VARCHAR(50) NOT NULL DEFAULT 'Available',
    amenities TEXT,
    notes VARCHAR(500),
    isreservedforwarden BOOLEAN DEFAULT FALSE,
    dailyrate DECIMAL(10, 2),
    isactive BOOLEAN DEFAULT TRUE,
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMP,
    UNIQUE (hostelid, roomnumber)
);

CREATE TABLE IF NOT EXISTS roomtariffs (
    tariffid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenantid UUID NOT NULL REFERENCES tenants(tenantid),
    roomtypeid UUID NOT NULL REFERENCES roomtypes(roomtypeid),
    tariffname VARCHAR(100) NOT NULL,
    tarifftype VARCHAR(50) NOT NULL,
    dailyrate DECIMAL(10, 2) NOT NULL,
    weeklyrate DECIMAL(10, 2),
    monthlyrate DECIMAL(10, 2),
    validfrom DATE NOT NULL,
    validto DATE,
    applicablefor VARCHAR(50),
    isdefault BOOLEAN DEFAULT FALSE,
    isactive BOOLEAN DEFAULT TRUE,
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMP
);

CREATE TABLE IF NOT EXISTS roomavailability (
    availabilityid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    roomid UUID NOT NULL REFERENCES rooms(roomid),
    availabilitydate DATE NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'Available',
    bookingid UUID,
    blockedreason VARCHAR(200),
    blockedby UUID,
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMP,
    UNIQUE (roomid, availabilitydate)
);

-- =====================================================
-- SECTION 4: GUESTS & BOOKINGS
-- =====================================================

CREATE TABLE IF NOT EXISTS guests (
    guestid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenantid UUID NOT NULL REFERENCES tenants(tenantid),
    firstname VARCHAR(100) NOT NULL,
    lastname VARCHAR(100),
    email VARCHAR(200) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    alternatephone VARCHAR(20),
    gender VARCHAR(10),
    dateofbirth DATE,
    idprooftype VARCHAR(50),
    idproofnumber VARCHAR(50),
    idproofdocurl VARCHAR(500),
    address VARCHAR(500),
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100) DEFAULT 'India',
    pincode VARCHAR(20),
    organization VARCHAR(200),
    designation VARCHAR(100),
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMP
);

CREATE TABLE IF NOT EXISTS bookings (
    bookingid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenantid UUID NOT NULL REFERENCES tenants(tenantid),
    bookingnumber VARCHAR(50) NOT NULL,
    bookingtype VARCHAR(50) NOT NULL,
    guestid UUID REFERENCES guests(guestid),
    bookedbyuserid UUID REFERENCES users(userid),
    invitedbyuserid UUID REFERENCES users(userid),
    invitedbydepartment VARCHAR(100),
    checkindate DATE NOT NULL,
    checkoutdate DATE NOT NULL,
    expectedarrivaltime TIME,
    purpose VARCHAR(500) NOT NULL,
    numberofguests INTEGER DEFAULT 1,
    specialrequests TEXT,
    status VARCHAR(50) NOT NULL DEFAULT 'Pending',
    currentapprovallevel INTEGER DEFAULT 1,
    totalamount DECIMAL(12, 2),
    paidamount DECIMAL(12, 2) DEFAULT 0,
    paymentstatus VARCHAR(50) DEFAULT 'Pending',
    eventname VARCHAR(200),
    eventdescription TEXT,
    approvedat TIMESTAMP,
    paymentcompletedat TIMESTAMP,
    checkinat TIMESTAMP,
    checkoutat TIMESTAMP,
    cancelledat TIMESTAMP,
    cancellationreason VARCHAR(500),
    department VARCHAR(200),
    invitedby VARCHAR(500),
    internalnotes TEXT,
    paymentlink TEXT,
    paymenttoken TEXT,
    paymentlinkexpiry TIMESTAMP,
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMP,
    UNIQUE (tenantid, bookingnumber)
);

CREATE TABLE IF NOT EXISTS bookingguests (
    bookingguestid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bookingid UUID NOT NULL REFERENCES bookings(bookingid),
    guestid UUID NOT NULL REFERENCES guests(guestid),
    roomid UUID REFERENCES rooms(roomid),
    bednumber INTEGER,
    checkindate DATE,
    checkoutdate DATE,
    actualcheckimat TIMESTAMP,
    actualcheckoutat TIMESTAMP,
    status VARCHAR(50) DEFAULT 'Pending',
    notes VARCHAR(500),
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS bookingrooms (
    bookingroomid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bookingid UUID NOT NULL REFERENCES bookings(bookingid),
    roomid UUID NOT NULL REFERENCES rooms(roomid),
    checkindate DATE NOT NULL,
    checkoutdate DATE NOT NULL,
    numberofbeds INTEGER DEFAULT 1,
    dailyrate DECIMAL(10, 2) NOT NULL,
    totalamount DECIMAL(10, 2) NOT NULL,
    status VARCHAR(50) DEFAULT 'Reserved',
    allocatedat TIMESTAMP,
    allocatedby UUID,
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- SECTION 5: APPROVAL WORKFLOW
-- =====================================================

CREATE TABLE IF NOT EXISTS approvalworkflows (
    workflowid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenantid UUID NOT NULL REFERENCES tenants(tenantid),
    workflowname VARCHAR(100) NOT NULL,
    bookingtype VARCHAR(50) NOT NULL,
    description VARCHAR(500),
    isactive BOOLEAN DEFAULT TRUE,
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS approvallevels (
    levelid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workflowid UUID NOT NULL REFERENCES approvalworkflows(workflowid),
    levelorder INTEGER NOT NULL,
    levelname VARCHAR(100) NOT NULL,
    approverroleid UUID REFERENCES roles(roleid),
    approverrolecode VARCHAR(50),
    approveruserid UUID REFERENCES users(userid) ON DELETE SET NULL,
    escalationhours INTEGER DEFAULT 48,
    isrequired BOOLEAN DEFAULT TRUE,
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS approvalhistory (
    approvalid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bookingid UUID NOT NULL REFERENCES bookings(bookingid),
    levelid UUID NOT NULL REFERENCES approvallevels(levelid),
    levelorder INTEGER NOT NULL,
    approveruserid UUID NOT NULL REFERENCES users(userid),
    action VARCHAR(50) NOT NULL,
    comments TEXT,
    actionat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ipaddress VARCHAR(50)
);

-- =====================================================
-- SECTION 6: PAYMENTS
-- =====================================================

CREATE TABLE IF NOT EXISTS payments (
    paymentid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenantid UUID NOT NULL REFERENCES tenants(tenantid),
    bookingid UUID NOT NULL REFERENCES bookings(bookingid),
    paymentnumber VARCHAR(50) NOT NULL,
    amount DECIMAL(12, 2) NOT NULL,
    currency VARCHAR(10) DEFAULT 'INR',
    paymentmethod VARCHAR(50),
    paymenttype VARCHAR(50) NOT NULL,
    gatewayname VARCHAR(50),
    gatewayorderid VARCHAR(100),
    gatewaypaymentid VARCHAR(100),
    gatewaysignature VARCHAR(500),
    gatewayresponse TEXT,
    transactionid VARCHAR(200),
    status VARCHAR(50) NOT NULL DEFAULT 'Initiated',
    settlementdepartment VARCHAR(100),
    settlementapprovedby UUID,
    settlementreference VARCHAR(100),
    initiatedat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completedat TIMESTAMP,
    failedat TIMESTAMP,
    failurereason VARCHAR(500),
    receiptnumber VARCHAR(50),
    receipturl VARCHAR(500),
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMP,
    UNIQUE (tenantid, paymentnumber)
);

CREATE TABLE IF NOT EXISTS paymentlinks (
    linkid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bookingid UUID NOT NULL REFERENCES bookings(bookingid),
    linkcode VARCHAR(100) NOT NULL UNIQUE,
    amount DECIMAL(12, 2) NOT NULL,
    expiresat TIMESTAMP NOT NULL,
    isused BOOLEAN DEFAULT FALSE,
    usedat TIMESTAMP,
    paymentid UUID REFERENCES payments(paymentid),
    sentvia VARCHAR(50),
    sentat TIMESTAMP,
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- SECTION 7: NOTIFICATIONS
-- =====================================================

CREATE TABLE IF NOT EXISTS notificationtemplates (
    templateid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenantid UUID NOT NULL REFERENCES tenants(tenantid),
    templatecode VARCHAR(50) NOT NULL,
    templatename VARCHAR(100) NOT NULL,
    channel VARCHAR(20) NOT NULL,
    subject VARCHAR(500),
    body TEXT NOT NULL,
    isactive BOOLEAN DEFAULT TRUE,
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMP,
    UNIQUE (tenantid, templatecode, channel)
);

CREATE TABLE IF NOT EXISTS notifications (
    notificationid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenantid UUID NOT NULL REFERENCES tenants(tenantid),
    templateid UUID REFERENCES notificationtemplates(templateid),
    channel VARCHAR(20) NOT NULL,
    recipientuserid UUID REFERENCES users(userid) ON DELETE SET NULL,
    recipientemail VARCHAR(200),
    recipientphone VARCHAR(20),
    subject VARCHAR(500),
    body TEXT NOT NULL,
    referencetype VARCHAR(50),
    referenceid UUID,
    status VARCHAR(50) NOT NULL DEFAULT 'Pending',
    sentat TIMESTAMP,
    deliveredat TIMESTAMP,
    readat TIMESTAMP,
    failurereason VARCHAR(500),
    retrycount INTEGER DEFAULT 0,
    htmlbody TEXT,
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMP
);

-- =====================================================
-- SECTION 8: WEBSITE CONTENT
-- =====================================================

CREATE TABLE IF NOT EXISTS websitesections (
    websitesectionid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenantid UUID NOT NULL REFERENCES tenants(tenantid),
    sectioncode VARCHAR(50) NOT NULL,
    sectiontitle VARCHAR(200),
    content TEXT,
    displayorder INTEGER DEFAULT 0,
    isvisible BOOLEAN DEFAULT TRUE,
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMP,
    updatedby UUID,
    UNIQUE (tenantid, sectioncode)
);

CREATE TABLE IF NOT EXISTS galleryimages (
    galleryimageid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenantid UUID NOT NULL REFERENCES tenants(tenantid),
    hostelid UUID REFERENCES hostels(hostelid),
    category VARCHAR(50),
    title VARCHAR(200),
    description VARCHAR(500),
    imageurl VARCHAR(500) NOT NULL,
    thumbnailurl VARCHAR(500),
    displayorder INTEGER DEFAULT 0,
    isactive BOOLEAN DEFAULT TRUE,
    uploadedby UUID,
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS banners (
    bannerid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenantid UUID NOT NULL REFERENCES tenants(tenantid),
    title VARCHAR(200),
    subtitle VARCHAR(500),
    imageurl VARCHAR(500) NOT NULL,
    linkurl VARCHAR(500),
    displayorder INTEGER DEFAULT 0,
    isactive BOOLEAN DEFAULT TRUE,
    startdate DATE,
    enddate DATE,
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS facilities (
    facilityid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenantid UUID NOT NULL REFERENCES tenants(tenantid),
    facilityname VARCHAR(100) NOT NULL,
    description TEXT,
    iconclass VARCHAR(50),
    iconurl VARCHAR(500),
    displayorder INTEGER DEFAULT 0,
    isactive BOOLEAN DEFAULT TRUE,
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS contactpoints (
    contactpointid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenantid UUID NOT NULL REFERENCES tenants(tenantid),
    contacttype VARCHAR(50) NOT NULL,
    name VARCHAR(200) NOT NULL,
    designation VARCHAR(100),
    email VARCHAR(200),
    phone VARCHAR(50),
    hostelid UUID REFERENCES hostels(hostelid),
    officelocation VARCHAR(200),
    officehours VARCHAR(100),
    displayorder INTEGER DEFAULT 0,
    isactive BOOLEAN DEFAULT TRUE,
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- SECTION 9: AUDIT & SESSIONS
-- =====================================================

CREATE TABLE IF NOT EXISTS auditlogs (
    auditlogid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenantid UUID NOT NULL REFERENCES tenants(tenantid),
    userid UUID,
    action VARCHAR(50) NOT NULL,
    entitytype VARCHAR(100) NOT NULL,
    entityid VARCHAR(100),
    oldvalues TEXT,
    newvalues TEXT,
    ipaddress VARCHAR(50),
    useragent VARCHAR(500),
    timestamp TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS impersonationsessions (
    impersonationsessionid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    adminuserid UUID NOT NULL REFERENCES users(userid),
    targetuserid UUID NOT NULL REFERENCES users(userid),
    targettenantid UUID REFERENCES tenants(tenantid),
    mode VARCHAR(50) NOT NULL DEFAULT 'view_only',
    reason TEXT,
    startedat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    endedat TIMESTAMP,
    expiresat TIMESTAMP NOT NULL,
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMP
);

-- =====================================================
-- SECTION 10: HOSTEL EXTENDED TABLES
-- =====================================================

CREATE TABLE IF NOT EXISTS amenities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenantid UUID REFERENCES tenants(tenantid),
    category VARCHAR(50) NOT NULL,
    name VARCHAR(100) NOT NULL,
    code VARCHAR(50) NOT NULL,
    description TEXT,
    icon VARCHAR(50),
    displayorder INTEGER DEFAULT 0,
    isactive BOOLEAN DEFAULT TRUE,
    createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(code)
);

CREATE TABLE IF NOT EXISTS hostelamenities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
    amenityid UUID NOT NULL REFERENCES amenities(id) ON DELETE CASCADE,
    isavailable BOOLEAN DEFAULT TRUE,
    notes TEXT,
    createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(hostelid, amenityid)
);

CREATE TABLE IF NOT EXISTS hostelgallery (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenantid UUID NOT NULL REFERENCES tenants(tenantid),
    hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    imagedata TEXT NOT NULL,
    mimetype VARCHAR(50) DEFAULT 'image/jpeg',
    filename VARCHAR(255),
    filesize BIGINT DEFAULT 0,
    displayorder INTEGER DEFAULT 0,
    isprimary BOOLEAN DEFAULT FALSE,
    isactive BOOLEAN DEFAULT TRUE,
    createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    createdby UUID,
    updatedby UUID
);

CREATE TABLE IF NOT EXISTS hostelnotices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenantid UUID NOT NULL REFERENCES tenants(tenantid),
    hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
    title VARCHAR(500) NOT NULL,
    content TEXT NOT NULL DEFAULT '',
    type VARCHAR(50) NOT NULL DEFAULT 'General',
    ispinned BOOLEAN DEFAULT FALSE,
    publishdate TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expirydate TIMESTAMP,
    imageurl TEXT,
    isactive BOOLEAN DEFAULT TRUE,
    createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hostelfloors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenantid UUID NOT NULL REFERENCES tenants(tenantid),
    hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
    buildingid UUID REFERENCES buildings(buildingid) ON DELETE CASCADE,
    floornumber INTEGER NOT NULL DEFAULT 0,
    floorname VARCHAR(100) NOT NULL DEFAULT '',
    displayorder INTEGER NOT NULL DEFAULT 0,
    roomcount INTEGER DEFAULT 0,
    bedcount INTEGER DEFAULT 0,
    isactive BOOLEAN DEFAULT TRUE,
    createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hostelwardens (
    hostelwardenid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
    userid UUID NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
    role VARCHAR(50) NOT NULL DEFAULT 'Warden',
    isprimary BOOLEAN NOT NULL DEFAULT FALSE,
    createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMP,
    UNIQUE(hostelid, userid)
);

CREATE TABLE IF NOT EXISTS hostelapprovers (
    approverid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
    userid UUID NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
    approvallevel INTEGER NOT NULL DEFAULT 1,
    isactive BOOLEAN DEFAULT TRUE,
    createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- SECTION 11: MIGRATION TRACKING
-- =====================================================

CREATE TABLE IF NOT EXISTS schema_migrations (
    id SERIAL PRIMARY KEY,
    version VARCHAR(255) NOT NULL UNIQUE,
    filename VARCHAR(255) NOT NULL,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    checksum VARCHAR(64)
);

CREATE TABLE IF NOT EXISTS "__EFMigrationsHistory" (
    "MigrationId" VARCHAR(150) NOT NULL PRIMARY KEY,
    "ProductVersion" VARCHAR(32) NOT NULL
);

-- =====================================================
-- SECTION 12: INDEXES
-- =====================================================

-- Core table indexes
CREATE INDEX IF NOT EXISTS ix_users_tenantid ON users(tenantid);
CREATE INDEX IF NOT EXISTS ix_users_email ON users(email);
CREATE INDEX IF NOT EXISTS ix_bookings_tenantid ON bookings(tenantid);
CREATE INDEX IF NOT EXISTS ix_bookings_status ON bookings(status);
CREATE INDEX IF NOT EXISTS ix_bookings_checkindate ON bookings(checkindate);
CREATE INDEX IF NOT EXISTS ix_bookings_guestid ON bookings(guestid);
CREATE INDEX IF NOT EXISTS ix_bookings_invitedbyuserid ON bookings(invitedbyuserid);
CREATE INDEX IF NOT EXISTS ix_rooms_tenantid ON rooms(tenantid);
CREATE INDEX IF NOT EXISTS ix_rooms_hostelid ON rooms(hostelid);
CREATE INDEX IF NOT EXISTS ix_rooms_status ON rooms(status);
CREATE INDEX IF NOT EXISTS ix_roomavailability_roomid_date ON roomavailability(roomid, availabilitydate);
CREATE INDEX IF NOT EXISTS ix_roomavailability_status ON roomavailability(status);
CREATE INDEX IF NOT EXISTS ix_payments_tenantid ON payments(tenantid);
CREATE INDEX IF NOT EXISTS ix_payments_bookingid ON payments(bookingid);
CREATE INDEX IF NOT EXISTS ix_payments_status ON payments(status);
CREATE INDEX IF NOT EXISTS ix_notifications_tenantid ON notifications(tenantid);
CREATE INDEX IF NOT EXISTS ix_notifications_status ON notifications(status);
CREATE INDEX IF NOT EXISTS ix_notifications_recipientuserid ON notifications(recipientuserid);
CREATE INDEX IF NOT EXISTS ix_auditlogs_tenantid ON auditlogs(tenantid);
CREATE INDEX IF NOT EXISTS ix_auditlogs_userid ON auditlogs(userid);
CREATE INDEX IF NOT EXISTS ix_auditlogs_timestamp ON auditlogs(timestamp);
CREATE INDEX IF NOT EXISTS ix_auditlogs_entitytype_entityid ON auditlogs(entitytype, entityid);

-- Extended table indexes
CREATE INDEX IF NOT EXISTS idx_amenities_category ON amenities(category);
CREATE INDEX IF NOT EXISTS idx_amenities_code ON amenities(code);
CREATE INDEX IF NOT EXISTS idx_hostelamenities_hostelid ON hostelamenities(hostelid);
CREATE INDEX IF NOT EXISTS idx_hostelgallery_hostelid ON hostelgallery(hostelid);
CREATE INDEX IF NOT EXISTS idx_hostelgallery_isprimary ON hostelgallery(isprimary);
CREATE INDEX IF NOT EXISTS idx_hostelnotices_hostelid ON hostelnotices(hostelid);
CREATE INDEX IF NOT EXISTS idx_hostelnotices_publishdate ON hostelnotices(publishdate DESC);
CREATE INDEX IF NOT EXISTS idx_buildings_hostelid ON buildings(hostelid);
CREATE INDEX IF NOT EXISTS idx_hostelfloors_buildingid ON hostelfloors(buildingid);
CREATE UNIQUE INDEX IF NOT EXISTS idx_hostelfloors_building_floor ON hostelfloors(buildingid, floornumber) WHERE buildingid IS NOT NULL;
