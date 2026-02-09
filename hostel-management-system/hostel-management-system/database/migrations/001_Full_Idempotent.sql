CREATE TABLE IF NOT EXISTS "__EFMigrationsHistory" (
    "MigrationId" character varying(150) NOT NULL,
    "ProductVersion" character varying(32) NOT NULL,
    CONSTRAINT "PK___EFMigrationsHistory" PRIMARY KEY ("MigrationId")
);

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE amenities (
        id uuid NOT NULL,
        category text NOT NULL,
        name text NOT NULL,
        code text NOT NULL,
        description text,
        icon text,
        displayorder integer NOT NULL,
        isactive boolean NOT NULL,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        tenantid uuid NOT NULL,
        CONSTRAINT "PK_amenities" PRIMARY KEY (id)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE auditlogs (
        auditlogid uuid NOT NULL,
        tenantid uuid,
        userid uuid,
        action text NOT NULL,
        entityname text NOT NULL,
        entityid text NOT NULL,
        oldvalues text,
        newvalues text,
        ipaddress text,
        useragent text,
        timestamp timestamp with time zone NOT NULL,
        CONSTRAINT "PK_auditlogs" PRIMARY KEY (auditlogid)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE banners (
        bannerid uuid NOT NULL,
        title text,
        subtitle text,
        imageurl text NOT NULL,
        buttontext text,
        buttonurl text,
        displayorder integer NOT NULL,
        isactive boolean NOT NULL,
        startdate timestamp with time zone,
        enddate timestamp with time zone,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        tenantid uuid NOT NULL,
        CONSTRAINT "PK_banners" PRIMARY KEY (bannerid)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE facilities (
        facilityid uuid NOT NULL,
        name text NOT NULL,
        description text,
        iconclass text,
        imageurl text,
        displayorder integer NOT NULL,
        isactive boolean NOT NULL,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        tenantid uuid NOT NULL,
        CONSTRAINT "PK_facilities" PRIMARY KEY (facilityid)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE galleryimages (
        galleryimageid uuid NOT NULL,
        category text,
        title text,
        description text,
        imageurl text NOT NULL,
        thumbnailurl text,
        displayorder integer NOT NULL,
        isactive boolean NOT NULL,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        tenantid uuid NOT NULL,
        CONSTRAINT "PK_galleryimages" PRIMARY KEY (galleryimageid)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE guests (
        guestid uuid NOT NULL,
        firstname text NOT NULL,
        lastname text,
        email text NOT NULL,
        phone text NOT NULL,
        alternatephone text,
        gender text,
        dateofbirth timestamp with time zone,
        idprooftype text,
        idproofnumber text,
        idproofdocurl text,
        address text,
        city text,
        state text,
        country text NOT NULL,
        pincode text,
        organization text,
        designation text,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        tenantid uuid NOT NULL,
        CONSTRAINT "PK_guests" PRIMARY KEY (guestid)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE tenants (
        tenantid uuid NOT NULL,
        tenantcode text NOT NULL,
        tenantname text NOT NULL,
        subdomain text,
        logourl text,
        primarycolor text,
        contactemail text,
        contactphone text,
        address text,
        isactive boolean NOT NULL,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        CONSTRAINT "PK_tenants" PRIMARY KEY (tenantid)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE websitesections (
        websitesectionid uuid NOT NULL,
        sectionkey text NOT NULL,
        title text,
        content text,
        displayorder integer NOT NULL,
        isvisible boolean NOT NULL,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        updatedby uuid,
        tenantid uuid NOT NULL,
        CONSTRAINT "PK_websitesections" PRIMARY KEY (websitesectionid)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE approvalworkflows (
        workflowid uuid NOT NULL,
        workflowname text NOT NULL,
        bookingtype character varying(50) NOT NULL,
        description text,
        isactive boolean NOT NULL,
        createdat timestamp with time zone NOT NULL,
        tenantid uuid NOT NULL,
        CONSTRAINT "PK_approvalworkflows" PRIMARY KEY (workflowid),
        CONSTRAINT "FK_approvalworkflows_tenants_tenantid" FOREIGN KEY (tenantid) REFERENCES tenants (tenantid) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE notificationtemplates (
        templateid uuid NOT NULL,
        templatecode text NOT NULL,
        templatename text NOT NULL,
        channel character varying(50) NOT NULL,
        subject text,
        body text NOT NULL,
        isactive boolean NOT NULL,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        tenantid uuid NOT NULL,
        CONSTRAINT "PK_notificationtemplates" PRIMARY KEY (templateid),
        CONSTRAINT "FK_notificationtemplates_tenants_tenantid" FOREIGN KEY (tenantid) REFERENCES tenants (tenantid) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE roles (
        roleid uuid NOT NULL,
        rolecode text NOT NULL,
        rolename text NOT NULL,
        description text,
        issystemrole boolean NOT NULL,
        createdat timestamp with time zone NOT NULL,
        tenantid uuid NOT NULL,
        CONSTRAINT "PK_roles" PRIMARY KEY (roleid),
        CONSTRAINT "FK_roles_tenants_tenantid" FOREIGN KEY (tenantid) REFERENCES tenants (tenantid) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE roomtypes (
        roomtypeid uuid NOT NULL,
        typecode text NOT NULL,
        typename text NOT NULL,
        description text,
        maxoccupancy integer NOT NULL,
        defaulttariff numeric,
        amenities text,
        isactive boolean NOT NULL,
        createdat timestamp with time zone NOT NULL,
        tenantid uuid NOT NULL,
        CONSTRAINT "PK_roomtypes" PRIMARY KEY (roomtypeid),
        CONSTRAINT "FK_roomtypes_tenants_tenantid" FOREIGN KEY (tenantid) REFERENCES tenants (tenantid) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE systemconfigurations (
        systemconfigurationid uuid NOT NULL,
        configkey text NOT NULL,
        configvalue text,
        configtype text NOT NULL,
        category text,
        description text,
        isencrypted boolean NOT NULL,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        tenantid uuid NOT NULL,
        CONSTRAINT "PK_systemconfigurations" PRIMARY KEY (systemconfigurationid),
        CONSTRAINT "FK_systemconfigurations_tenants_tenantid" FOREIGN KEY (tenantid) REFERENCES tenants (tenantid) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE users (
        userid uuid NOT NULL,
        email text NOT NULL,
        passwordhash text NOT NULL,
        firstname text NOT NULL,
        lastname text,
        phone text,
        employeeid text,
        department text,
        designation text,
        profileimageurl text,
        isemailverified boolean NOT NULL,
        isphoneverified boolean NOT NULL,
        isactive boolean NOT NULL,
        lastloginat timestamp with time zone,
        passwordchangedat timestamp with time zone,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        createdby uuid,
        tenantid uuid NOT NULL,
        CONSTRAINT "PK_users" PRIMARY KEY (userid),
        CONSTRAINT "FK_users_tenants_tenantid" FOREIGN KEY (tenantid) REFERENCES tenants (tenantid) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE roomtariffs (
        tariffid uuid NOT NULL,
        roomtypeid uuid NOT NULL,
        tariffname text NOT NULL,
        tarifftype character varying(50) NOT NULL,
        dailyrate numeric NOT NULL,
        weeklyrate numeric,
        monthlyrate numeric,
        validfrom timestamp with time zone NOT NULL,
        validto timestamp with time zone,
        applicablefor text,
        isdefault boolean NOT NULL,
        isactive boolean NOT NULL,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        tenantid uuid NOT NULL,
        CONSTRAINT "PK_roomtariffs" PRIMARY KEY (tariffid),
        CONSTRAINT "FK_roomtariffs_roomtypes_roomtypeid" FOREIGN KEY (roomtypeid) REFERENCES roomtypes (roomtypeid) ON DELETE CASCADE,
        CONSTRAINT "FK_roomtariffs_tenants_tenantid" FOREIGN KEY (tenantid) REFERENCES tenants (tenantid) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE approvallevels (
        levelid uuid NOT NULL,
        workflowid uuid NOT NULL,
        levelorder integer NOT NULL,
        levelname text NOT NULL,
        approverrolecode text,
        approveruserid uuid,
        escalationhours integer NOT NULL,
        isrequired boolean NOT NULL,
        createdat timestamp with time zone NOT NULL,
        CONSTRAINT "PK_approvallevels" PRIMARY KEY (levelid),
        CONSTRAINT "FK_approvallevels_approvalworkflows_workflowid" FOREIGN KEY (workflowid) REFERENCES approvalworkflows (workflowid) ON DELETE CASCADE,
        CONSTRAINT "FK_approvallevels_users_approveruserid" FOREIGN KEY (approveruserid) REFERENCES users (userid) ON DELETE SET NULL
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE bookings (
        bookingid uuid NOT NULL,
        bookingnumber text NOT NULL,
        bookingtype character varying(50) NOT NULL,
        guestid uuid,
        bookedbyuserid uuid,
        invitedbyuserid uuid,
        department text,
        invitedby text,
        checkindate timestamp with time zone NOT NULL,
        checkoutdate timestamp with time zone NOT NULL,
        expectedarrivaltime interval,
        purpose text NOT NULL,
        numberofguests integer NOT NULL,
        specialrequests text,
        internalnotes text,
        status character varying(50) NOT NULL,
        currentapprovallevel integer NOT NULL,
        totalamount numeric,
        paidamount numeric NOT NULL,
        paymentstatus character varying(50) NOT NULL,
        eventname text,
        eventdescription text,
        approvedat timestamp with time zone,
        paymentcompletedat timestamp with time zone,
        checkedinat timestamp with time zone,
        checkedoutat timestamp with time zone,
        cancelledat timestamp with time zone,
        cancellationreason text,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        tenantid uuid NOT NULL,
        CONSTRAINT "PK_bookings" PRIMARY KEY (bookingid),
        CONSTRAINT "FK_bookings_guests_guestid" FOREIGN KEY (guestid) REFERENCES guests (guestid) ON DELETE SET NULL,
        CONSTRAINT "FK_bookings_tenants_tenantid" FOREIGN KEY (tenantid) REFERENCES tenants (tenantid) ON DELETE CASCADE,
        CONSTRAINT "FK_bookings_users_bookedbyuserid" FOREIGN KEY (bookedbyuserid) REFERENCES users (userid) ON DELETE SET NULL
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE hostels (
        hostelid uuid NOT NULL,
        hostelcode text NOT NULL,
        hostelname text NOT NULL,
        hosteltype character varying(50) NOT NULL,
        description text,
        address text,
        imageurl TEXT,
        totalrooms integer NOT NULL,
        totalbeds integer NOT NULL,
        wardenid uuid,
        caretakerid uuid,
        convener_id uuid,
        campus character varying(50),
        contactphone text,
        contactemail text,
        latitude numeric,
        longitude numeric,
        isactive boolean NOT NULL,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        tenantid uuid NOT NULL,
        CONSTRAINT "PK_hostels" PRIMARY KEY (hostelid),
        CONSTRAINT "FK_hostels_tenants_tenantid" FOREIGN KEY (tenantid) REFERENCES tenants (tenantid) ON DELETE CASCADE,
        CONSTRAINT "FK_hostels_users_caretakerid" FOREIGN KEY (caretakerid) REFERENCES users (userid) ON DELETE SET NULL,
        CONSTRAINT "FK_hostels_users_convener_id" FOREIGN KEY (convener_id) REFERENCES users (userid) ON DELETE SET NULL,
        CONSTRAINT "FK_hostels_users_wardenid" FOREIGN KEY (wardenid) REFERENCES users (userid) ON DELETE SET NULL
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE impersonationsessions (
        impersonationsessionid uuid NOT NULL,
        adminuserid uuid NOT NULL,
        targetuserid uuid NOT NULL,
        targettenantid uuid,
        mode character varying(50) NOT NULL,
        startedat timestamp with time zone NOT NULL,
        expiresat timestamp with time zone NOT NULL,
        endedat timestamp with time zone,
        endreason text,
        ipaddress text,
        useragent text,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        createdby uuid,
        updatedby uuid,
        CONSTRAINT "PK_impersonationsessions" PRIMARY KEY (impersonationsessionid),
        CONSTRAINT "FK_impersonationsessions_tenants_targettenantid" FOREIGN KEY (targettenantid) REFERENCES tenants (tenantid),
        CONSTRAINT "FK_impersonationsessions_users_adminuserid" FOREIGN KEY (adminuserid) REFERENCES users (userid) ON DELETE CASCADE,
        CONSTRAINT "FK_impersonationsessions_users_targetuserid" FOREIGN KEY (targetuserid) REFERENCES users (userid) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE notifications (
        notificationid uuid NOT NULL,
        templateid uuid,
        channel character varying(50) NOT NULL,
        recipientuserid uuid,
        recipientemail text NOT NULL,
        subject text,
        body text NOT NULL,
        referencetype text,
        referenceid uuid,
        status character varying(50) NOT NULL,
        sentat timestamp with time zone,
        deliveredat timestamp with time zone,
        readat timestamp with time zone,
        failurereason text,
        retrycount integer NOT NULL,
        createdat timestamp with time zone NOT NULL,
        tenantid uuid NOT NULL,
        CONSTRAINT "PK_notifications" PRIMARY KEY (notificationid),
        CONSTRAINT "FK_notifications_notificationtemplates_templateid" FOREIGN KEY (templateid) REFERENCES notificationtemplates (templateid),
        CONSTRAINT "FK_notifications_tenants_tenantid" FOREIGN KEY (tenantid) REFERENCES tenants (tenantid) ON DELETE CASCADE,
        CONSTRAINT "FK_notifications_users_recipientuserid" FOREIGN KEY (recipientuserid) REFERENCES users (userid) ON DELETE SET NULL
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE refreshtokens (
        refreshtokenid uuid NOT NULL,
        userid uuid NOT NULL,
        token text NOT NULL,
        expiresat timestamp with time zone NOT NULL,
        revokedat timestamp with time zone,
        replacedbytoken text,
        deviceinfo text,
        ipaddress text,
        useragent text,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        CONSTRAINT "PK_refreshtokens" PRIMARY KEY (refreshtokenid),
        CONSTRAINT "FK_refreshtokens_users_userid" FOREIGN KEY (userid) REFERENCES users (userid) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE userroles (
        userroleid uuid NOT NULL,
        userid uuid NOT NULL,
        roleid uuid NOT NULL,
        assignedat timestamp with time zone NOT NULL,
        assignedby uuid,
        CONSTRAINT "PK_userroles" PRIMARY KEY (userroleid),
        CONSTRAINT "FK_userroles_roles_roleid" FOREIGN KEY (roleid) REFERENCES roles (roleid) ON DELETE CASCADE,
        CONSTRAINT "FK_userroles_users_userid" FOREIGN KEY (userid) REFERENCES users (userid) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE approvalhistory (
        approvalid uuid NOT NULL,
        bookingid uuid NOT NULL,
        levelid uuid,
        levelorder integer NOT NULL,
        approveruserid uuid,
        action character varying(50) NOT NULL,
        comments text,
        actionat timestamp with time zone NOT NULL,
        ipaddress text,
        CONSTRAINT "PK_approvalhistory" PRIMARY KEY (approvalid),
        CONSTRAINT "FK_approvalhistory_approvallevels_levelid" FOREIGN KEY (levelid) REFERENCES approvallevels (levelid),
        CONSTRAINT "FK_approvalhistory_bookings_bookingid" FOREIGN KEY (bookingid) REFERENCES bookings (bookingid) ON DELETE CASCADE,
        CONSTRAINT "FK_approvalhistory_users_approveruserid" FOREIGN KEY (approveruserid) REFERENCES users (userid) ON DELETE SET NULL
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE payments (
        paymentid uuid NOT NULL,
        bookingid uuid NOT NULL,
        paymentnumber text NOT NULL,
        amount numeric NOT NULL,
        currency text NOT NULL,
        paymentmethod character varying(50),
        paymenttype character varying(50) NOT NULL,
        gatewayname text,
        gatewayorderid text,
        gatewaytransactionid text,
        gatewaysignature text,
        gatewayresponse text,
        transactionstatus character varying(50) NOT NULL,
        settlementdepartment text,
        settlementapprovedby uuid,
        settlementreference text,
        initiatedat timestamp with time zone NOT NULL,
        completedat timestamp with time zone,
        failedat timestamp with time zone,
        failurereason text,
        refundamount numeric,
        refundreason text,
        receiptnumber text,
        receipturl text,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        tenantid uuid NOT NULL,
        CONSTRAINT "PK_payments" PRIMARY KEY (paymentid),
        CONSTRAINT "FK_payments_bookings_bookingid" FOREIGN KEY (bookingid) REFERENCES bookings (bookingid) ON DELETE CASCADE,
        CONSTRAINT "FK_payments_tenants_tenantid" FOREIGN KEY (tenantid) REFERENCES tenants (tenantid) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE contactpoints (
        contactpointid uuid NOT NULL,
        title text NOT NULL,
        name text,
        designation text,
        email text,
        phone text,
        address text,
        imageurl text,
        hostelid uuid,
        officelocation text,
        officehours text,
        displayorder integer NOT NULL,
        isactive boolean NOT NULL,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        tenantid uuid NOT NULL,
        CONSTRAINT "PK_contactpoints" PRIMARY KEY (contactpointid),
        CONSTRAINT "FK_contactpoints_hostels_hostelid" FOREIGN KEY (hostelid) REFERENCES hostels (hostelid)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE hostelamenities (
        id uuid NOT NULL,
        hostelid uuid NOT NULL,
        amenityid uuid NOT NULL,
        isavailable boolean NOT NULL,
        notes text,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        CONSTRAINT "PK_hostelamenities" PRIMARY KEY (id),
        CONSTRAINT "FK_hostelamenities_amenities_amenityid" FOREIGN KEY (amenityid) REFERENCES amenities (id) ON DELETE CASCADE,
        CONSTRAINT "FK_hostelamenities_hostels_hostelid" FOREIGN KEY (hostelid) REFERENCES hostels (hostelid) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE hostelfloors (
        id uuid NOT NULL,
        hostelid uuid NOT NULL,
        floornumber integer NOT NULL,
        floorname text NOT NULL,
        displayorder integer NOT NULL,
        isactive boolean NOT NULL,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        tenantid uuid NOT NULL,
        CONSTRAINT "PK_hostelfloors" PRIMARY KEY (id),
        CONSTRAINT "FK_hostelfloors_hostels_hostelid" FOREIGN KEY (hostelid) REFERENCES hostels (hostelid) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE hostelgallery (
        id uuid NOT NULL,
        hostelid uuid NOT NULL,
        title text NOT NULL,
        description text,
        imagedata text NOT NULL,
        mimetype text NOT NULL,
        filename text,
        filesize bigint NOT NULL,
        displayorder integer NOT NULL,
        isprimary boolean NOT NULL,
        isactive boolean NOT NULL,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        createdby uuid,
        updatedby uuid,
        tenantid uuid NOT NULL,
        CONSTRAINT "PK_hostelgallery" PRIMARY KEY (id),
        CONSTRAINT "FK_hostelgallery_hostels_hostelid" FOREIGN KEY (hostelid) REFERENCES hostels (hostelid) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE hostelnotices (
        id uuid NOT NULL,
        hostelid uuid NOT NULL,
        title text NOT NULL,
        content text NOT NULL,
        type text NOT NULL,
        ispinned boolean NOT NULL,
        publishdate timestamp with time zone NOT NULL,
        expirydate timestamp with time zone,
        imageurl text,
        isactive boolean NOT NULL,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        tenantid uuid NOT NULL,
        CONSTRAINT "PK_hostelnotices" PRIMARY KEY (id),
        CONSTRAINT "FK_hostelnotices_hostels_hostelid" FOREIGN KEY (hostelid) REFERENCES hostels (hostelid) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE hostelwardens (
        hostelwardenid uuid NOT NULL,
        hostelid uuid NOT NULL,
        userid uuid NOT NULL,
        role text NOT NULL,
        isprimary boolean NOT NULL,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        CONSTRAINT "PK_hostelwardens" PRIMARY KEY (hostelwardenid),
        CONSTRAINT "FK_hostelwardens_hostels_hostelid" FOREIGN KEY (hostelid) REFERENCES hostels (hostelid) ON DELETE CASCADE,
        CONSTRAINT "FK_hostelwardens_users_userid" FOREIGN KEY (userid) REFERENCES users (userid) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE rooms (
        roomid uuid NOT NULL,
        hostelid uuid NOT NULL,
        roomtypeid uuid NOT NULL,
        roomnumber text NOT NULL,
        floornumber integer,
        blockname text,
        bedcount integer NOT NULL,
        dailyrate numeric,
        currentoccupancy integer NOT NULL,
        status character varying(50) NOT NULL,
        amenities text,
        notes text,
        isreservedforwarden boolean NOT NULL,
        isactive boolean NOT NULL,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        tenantid uuid NOT NULL,
        CONSTRAINT "PK_rooms" PRIMARY KEY (roomid),
        CONSTRAINT "FK_rooms_hostels_hostelid" FOREIGN KEY (hostelid) REFERENCES hostels (hostelid) ON DELETE CASCADE,
        CONSTRAINT "FK_rooms_roomtypes_roomtypeid" FOREIGN KEY (roomtypeid) REFERENCES roomtypes (roomtypeid) ON DELETE CASCADE,
        CONSTRAINT "FK_rooms_tenants_tenantid" FOREIGN KEY (tenantid) REFERENCES tenants (tenantid) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE paymentlinks (
        linkid uuid NOT NULL,
        bookingid uuid NOT NULL,
        linkcode text NOT NULL,
        amount numeric NOT NULL,
        expiresat timestamp with time zone NOT NULL,
        isused boolean NOT NULL,
        usedat timestamp with time zone,
        paymentid uuid,
        sentvia text,
        sentat timestamp with time zone,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        tenantid uuid NOT NULL,
        CONSTRAINT "PK_paymentlinks" PRIMARY KEY (linkid),
        CONSTRAINT "FK_paymentlinks_bookings_bookingid" FOREIGN KEY (bookingid) REFERENCES bookings (bookingid) ON DELETE CASCADE,
        CONSTRAINT "FK_paymentlinks_payments_paymentid" FOREIGN KEY (paymentid) REFERENCES payments (paymentid)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE bookingguests (
        bookingguestid uuid NOT NULL,
        bookingid uuid NOT NULL,
        guestid uuid NOT NULL,
        roomid uuid,
        bednumber integer,
        checkindate timestamp with time zone,
        checkoutdate timestamp with time zone,
        actualcheckimat timestamp with time zone,
        actualcheckoutat timestamp with time zone,
        status character varying(50) NOT NULL,
        notes text,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        CONSTRAINT "PK_bookingguests" PRIMARY KEY (bookingguestid),
        CONSTRAINT "FK_bookingguests_bookings_bookingid" FOREIGN KEY (bookingid) REFERENCES bookings (bookingid) ON DELETE CASCADE,
        CONSTRAINT "FK_bookingguests_guests_guestid" FOREIGN KEY (guestid) REFERENCES guests (guestid) ON DELETE CASCADE,
        CONSTRAINT "FK_bookingguests_rooms_roomid" FOREIGN KEY (roomid) REFERENCES rooms (roomid)
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE bookingrooms (
        bookingroomid uuid NOT NULL,
        bookingid uuid NOT NULL,
        roomid uuid NOT NULL,
        guestid uuid,
        checkindate timestamp with time zone NOT NULL,
        checkoutdate timestamp with time zone NOT NULL,
        numberofbeds integer NOT NULL,
        dailyrate numeric NOT NULL,
        totalamount numeric NOT NULL,
        status character varying(50) NOT NULL,
        allocatedat timestamp with time zone,
        allocatedby uuid,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        tenantid uuid NOT NULL,
        CONSTRAINT "PK_bookingrooms" PRIMARY KEY (bookingroomid),
        CONSTRAINT "FK_bookingrooms_bookings_bookingid" FOREIGN KEY (bookingid) REFERENCES bookings (bookingid) ON DELETE CASCADE,
        CONSTRAINT "FK_bookingrooms_guests_guestid" FOREIGN KEY (guestid) REFERENCES guests (guestid),
        CONSTRAINT "FK_bookingrooms_rooms_roomid" FOREIGN KEY (roomid) REFERENCES rooms (roomid) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE TABLE roomavailability (
        availabilityid uuid NOT NULL,
        roomid uuid NOT NULL,
        availabilitydate timestamp with time zone NOT NULL,
        status character varying(50) NOT NULL,
        bookingid uuid,
        blockedreason text,
        blockedby uuid,
        createdat timestamp with time zone NOT NULL,
        updatedat timestamp with time zone,
        tenantid uuid NOT NULL,
        CONSTRAINT "PK_roomavailability" PRIMARY KEY (availabilityid),
        CONSTRAINT "FK_roomavailability_bookings_bookingid" FOREIGN KEY (bookingid) REFERENCES bookings (bookingid),
        CONSTRAINT "FK_roomavailability_rooms_roomid" FOREIGN KEY (roomid) REFERENCES rooms (roomid) ON DELETE CASCADE
    );
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_approvalhistory_approveruserid" ON approvalhistory (approveruserid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_approvalhistory_bookingid" ON approvalhistory (bookingid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_approvalhistory_levelid" ON approvalhistory (levelid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_approvallevels_approveruserid" ON approvallevels (approveruserid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_approvallevels_workflowid" ON approvallevels (workflowid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_approvalworkflows_tenantid" ON approvalworkflows (tenantid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_bookingguests_bookingid" ON bookingguests (bookingid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_bookingguests_guestid" ON bookingguests (guestid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_bookingguests_roomid" ON bookingguests (roomid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_bookingrooms_bookingid" ON bookingrooms (bookingid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_bookingrooms_guestid" ON bookingrooms (guestid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_bookingrooms_roomid" ON bookingrooms (roomid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_bookings_bookedbyuserid" ON bookings (bookedbyuserid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_bookings_guestid" ON bookings (guestid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_bookings_tenantid" ON bookings (tenantid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_contactpoints_hostelid" ON contactpoints (hostelid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_hostelamenities_amenityid" ON hostelamenities (amenityid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_hostelamenities_hostelid" ON hostelamenities (hostelid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_hostelfloors_hostelid" ON hostelfloors (hostelid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_hostelgallery_hostelid" ON hostelgallery (hostelid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_hostelnotices_hostelid" ON hostelnotices (hostelid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_hostels_caretakerid" ON hostels (caretakerid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_hostels_convener_id" ON hostels (convener_id);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_hostels_tenantid" ON hostels (tenantid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_hostels_wardenid" ON hostels (wardenid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_hostelwardens_hostelid" ON hostelwardens (hostelid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_hostelwardens_userid" ON hostelwardens (userid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_impersonationsessions_adminuserid" ON impersonationsessions (adminuserid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_impersonationsessions_targettenantid" ON impersonationsessions (targettenantid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_impersonationsessions_targetuserid" ON impersonationsessions (targetuserid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_notifications_recipientuserid" ON notifications (recipientuserid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_notifications_templateid" ON notifications (templateid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_notifications_tenantid" ON notifications (tenantid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_notificationtemplates_tenantid" ON notificationtemplates (tenantid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_paymentlinks_bookingid" ON paymentlinks (bookingid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_paymentlinks_paymentid" ON paymentlinks (paymentid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_payments_bookingid" ON payments (bookingid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_payments_tenantid" ON payments (tenantid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_refreshtokens_userid" ON refreshtokens (userid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_roles_tenantid" ON roles (tenantid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_roomavailability_bookingid" ON roomavailability (bookingid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_roomavailability_roomid" ON roomavailability (roomid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_rooms_hostelid" ON rooms (hostelid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_rooms_roomtypeid" ON rooms (roomtypeid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_rooms_tenantid" ON rooms (tenantid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_roomtariffs_roomtypeid" ON roomtariffs (roomtypeid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_roomtariffs_tenantid" ON roomtariffs (tenantid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_roomtypes_tenantid" ON roomtypes (tenantid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_systemconfigurations_tenantid" ON systemconfigurations (tenantid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_userroles_roleid" ON userroles (roleid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_userroles_userid" ON userroles (userid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    CREATE INDEX "IX_users_tenantid" ON users (tenantid);
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209003709_InitialCreate') THEN
    INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
    VALUES ('20260209003709_InitialCreate', '10.0.2');
    END IF;
END $EF$;
COMMIT;

START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209021055_FixCampusTypeAndConvenerIdMapping') THEN
    ALTER TABLE hostels ALTER COLUMN campus TYPE integer;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209021055_FixCampusTypeAndConvenerIdMapping') THEN
    INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
    VALUES ('20260209021055_FixCampusTypeAndConvenerIdMapping', '10.0.2');
    END IF;
END $EF$;
COMMIT;

