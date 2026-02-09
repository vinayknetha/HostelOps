using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace HostelMS.Api.Migrations
{
    /// <inheritdoc />
    public partial class InitialCreate : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "amenities",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    category = table.Column<string>(type: "text", nullable: false),
                    name = table.Column<string>(type: "text", nullable: false),
                    code = table.Column<string>(type: "text", nullable: false),
                    description = table.Column<string>(type: "text", nullable: true),
                    icon = table.Column<string>(type: "text", nullable: true),
                    displayorder = table.Column<int>(type: "integer", nullable: false),
                    isactive = table.Column<bool>(type: "boolean", nullable: false),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    tenantid = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_amenities", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "auditlogs",
                columns: table => new
                {
                    auditlogid = table.Column<Guid>(type: "uuid", nullable: false),
                    tenantid = table.Column<Guid>(type: "uuid", nullable: true),
                    userid = table.Column<Guid>(type: "uuid", nullable: true),
                    action = table.Column<string>(type: "text", nullable: false),
                    entityname = table.Column<string>(type: "text", nullable: false),
                    entityid = table.Column<string>(type: "text", nullable: false),
                    oldvalues = table.Column<string>(type: "text", nullable: true),
                    newvalues = table.Column<string>(type: "text", nullable: true),
                    ipaddress = table.Column<string>(type: "text", nullable: true),
                    useragent = table.Column<string>(type: "text", nullable: true),
                    timestamp = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_auditlogs", x => x.auditlogid);
                });

            migrationBuilder.CreateTable(
                name: "banners",
                columns: table => new
                {
                    bannerid = table.Column<Guid>(type: "uuid", nullable: false),
                    title = table.Column<string>(type: "text", nullable: true),
                    subtitle = table.Column<string>(type: "text", nullable: true),
                    imageurl = table.Column<string>(type: "text", nullable: false),
                    buttontext = table.Column<string>(type: "text", nullable: true),
                    buttonurl = table.Column<string>(type: "text", nullable: true),
                    displayorder = table.Column<int>(type: "integer", nullable: false),
                    isactive = table.Column<bool>(type: "boolean", nullable: false),
                    startdate = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    enddate = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    tenantid = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_banners", x => x.bannerid);
                });

            migrationBuilder.CreateTable(
                name: "facilities",
                columns: table => new
                {
                    facilityid = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "text", nullable: false),
                    description = table.Column<string>(type: "text", nullable: true),
                    iconclass = table.Column<string>(type: "text", nullable: true),
                    imageurl = table.Column<string>(type: "text", nullable: true),
                    displayorder = table.Column<int>(type: "integer", nullable: false),
                    isactive = table.Column<bool>(type: "boolean", nullable: false),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    tenantid = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_facilities", x => x.facilityid);
                });

            migrationBuilder.CreateTable(
                name: "galleryimages",
                columns: table => new
                {
                    galleryimageid = table.Column<Guid>(type: "uuid", nullable: false),
                    category = table.Column<string>(type: "text", nullable: true),
                    title = table.Column<string>(type: "text", nullable: true),
                    description = table.Column<string>(type: "text", nullable: true),
                    imageurl = table.Column<string>(type: "text", nullable: false),
                    thumbnailurl = table.Column<string>(type: "text", nullable: true),
                    displayorder = table.Column<int>(type: "integer", nullable: false),
                    isactive = table.Column<bool>(type: "boolean", nullable: false),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    tenantid = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_galleryimages", x => x.galleryimageid);
                });

            migrationBuilder.CreateTable(
                name: "guests",
                columns: table => new
                {
                    guestid = table.Column<Guid>(type: "uuid", nullable: false),
                    firstname = table.Column<string>(type: "text", nullable: false),
                    lastname = table.Column<string>(type: "text", nullable: true),
                    email = table.Column<string>(type: "text", nullable: false),
                    phone = table.Column<string>(type: "text", nullable: false),
                    alternatephone = table.Column<string>(type: "text", nullable: true),
                    gender = table.Column<string>(type: "text", nullable: true),
                    dateofbirth = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    idprooftype = table.Column<string>(type: "text", nullable: true),
                    idproofnumber = table.Column<string>(type: "text", nullable: true),
                    idproofdocurl = table.Column<string>(type: "text", nullable: true),
                    address = table.Column<string>(type: "text", nullable: true),
                    city = table.Column<string>(type: "text", nullable: true),
                    state = table.Column<string>(type: "text", nullable: true),
                    country = table.Column<string>(type: "text", nullable: false),
                    pincode = table.Column<string>(type: "text", nullable: true),
                    organization = table.Column<string>(type: "text", nullable: true),
                    designation = table.Column<string>(type: "text", nullable: true),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    tenantid = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_guests", x => x.guestid);
                });

            migrationBuilder.CreateTable(
                name: "tenants",
                columns: table => new
                {
                    tenantid = table.Column<Guid>(type: "uuid", nullable: false),
                    tenantcode = table.Column<string>(type: "text", nullable: false),
                    tenantname = table.Column<string>(type: "text", nullable: false),
                    subdomain = table.Column<string>(type: "text", nullable: true),
                    logourl = table.Column<string>(type: "text", nullable: true),
                    primarycolor = table.Column<string>(type: "text", nullable: true),
                    contactemail = table.Column<string>(type: "text", nullable: true),
                    contactphone = table.Column<string>(type: "text", nullable: true),
                    address = table.Column<string>(type: "text", nullable: true),
                    isactive = table.Column<bool>(type: "boolean", nullable: false),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_tenants", x => x.tenantid);
                });

            migrationBuilder.CreateTable(
                name: "websitesections",
                columns: table => new
                {
                    websitesectionid = table.Column<Guid>(type: "uuid", nullable: false),
                    sectionkey = table.Column<string>(type: "text", nullable: false),
                    title = table.Column<string>(type: "text", nullable: true),
                    content = table.Column<string>(type: "text", nullable: true),
                    displayorder = table.Column<int>(type: "integer", nullable: false),
                    isvisible = table.Column<bool>(type: "boolean", nullable: false),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    updatedby = table.Column<Guid>(type: "uuid", nullable: true),
                    tenantid = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_websitesections", x => x.websitesectionid);
                });

            migrationBuilder.CreateTable(
                name: "approvalworkflows",
                columns: table => new
                {
                    workflowid = table.Column<Guid>(type: "uuid", nullable: false),
                    workflowname = table.Column<string>(type: "text", nullable: false),
                    bookingtype = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    description = table.Column<string>(type: "text", nullable: true),
                    isactive = table.Column<bool>(type: "boolean", nullable: false),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    tenantid = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_approvalworkflows", x => x.workflowid);
                    table.ForeignKey(
                        name: "FK_approvalworkflows_tenants_tenantid",
                        column: x => x.tenantid,
                        principalTable: "tenants",
                        principalColumn: "tenantid",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "notificationtemplates",
                columns: table => new
                {
                    templateid = table.Column<Guid>(type: "uuid", nullable: false),
                    templatecode = table.Column<string>(type: "text", nullable: false),
                    templatename = table.Column<string>(type: "text", nullable: false),
                    channel = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    subject = table.Column<string>(type: "text", nullable: true),
                    body = table.Column<string>(type: "text", nullable: false),
                    isactive = table.Column<bool>(type: "boolean", nullable: false),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    tenantid = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_notificationtemplates", x => x.templateid);
                    table.ForeignKey(
                        name: "FK_notificationtemplates_tenants_tenantid",
                        column: x => x.tenantid,
                        principalTable: "tenants",
                        principalColumn: "tenantid",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "roles",
                columns: table => new
                {
                    roleid = table.Column<Guid>(type: "uuid", nullable: false),
                    rolecode = table.Column<string>(type: "text", nullable: false),
                    rolename = table.Column<string>(type: "text", nullable: false),
                    description = table.Column<string>(type: "text", nullable: true),
                    issystemrole = table.Column<bool>(type: "boolean", nullable: false),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    tenantid = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_roles", x => x.roleid);
                    table.ForeignKey(
                        name: "FK_roles_tenants_tenantid",
                        column: x => x.tenantid,
                        principalTable: "tenants",
                        principalColumn: "tenantid",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "roomtypes",
                columns: table => new
                {
                    roomtypeid = table.Column<Guid>(type: "uuid", nullable: false),
                    typecode = table.Column<string>(type: "text", nullable: false),
                    typename = table.Column<string>(type: "text", nullable: false),
                    description = table.Column<string>(type: "text", nullable: true),
                    maxoccupancy = table.Column<int>(type: "integer", nullable: false),
                    defaulttariff = table.Column<decimal>(type: "numeric", nullable: true),
                    amenities = table.Column<string>(type: "text", nullable: true),
                    isactive = table.Column<bool>(type: "boolean", nullable: false),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    tenantid = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_roomtypes", x => x.roomtypeid);
                    table.ForeignKey(
                        name: "FK_roomtypes_tenants_tenantid",
                        column: x => x.tenantid,
                        principalTable: "tenants",
                        principalColumn: "tenantid",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "systemconfigurations",
                columns: table => new
                {
                    systemconfigurationid = table.Column<Guid>(type: "uuid", nullable: false),
                    configkey = table.Column<string>(type: "text", nullable: false),
                    configvalue = table.Column<string>(type: "text", nullable: true),
                    configtype = table.Column<string>(type: "text", nullable: false),
                    category = table.Column<string>(type: "text", nullable: true),
                    description = table.Column<string>(type: "text", nullable: true),
                    isencrypted = table.Column<bool>(type: "boolean", nullable: false),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    tenantid = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_systemconfigurations", x => x.systemconfigurationid);
                    table.ForeignKey(
                        name: "FK_systemconfigurations_tenants_tenantid",
                        column: x => x.tenantid,
                        principalTable: "tenants",
                        principalColumn: "tenantid",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "users",
                columns: table => new
                {
                    userid = table.Column<Guid>(type: "uuid", nullable: false),
                    email = table.Column<string>(type: "text", nullable: false),
                    passwordhash = table.Column<string>(type: "text", nullable: false),
                    firstname = table.Column<string>(type: "text", nullable: false),
                    lastname = table.Column<string>(type: "text", nullable: true),
                    phone = table.Column<string>(type: "text", nullable: true),
                    employeeid = table.Column<string>(type: "text", nullable: true),
                    department = table.Column<string>(type: "text", nullable: true),
                    designation = table.Column<string>(type: "text", nullable: true),
                    profileimageurl = table.Column<string>(type: "text", nullable: true),
                    isemailverified = table.Column<bool>(type: "boolean", nullable: false),
                    isphoneverified = table.Column<bool>(type: "boolean", nullable: false),
                    isactive = table.Column<bool>(type: "boolean", nullable: false),
                    lastloginat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    passwordchangedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    createdby = table.Column<Guid>(type: "uuid", nullable: true),
                    tenantid = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_users", x => x.userid);
                    table.ForeignKey(
                        name: "FK_users_tenants_tenantid",
                        column: x => x.tenantid,
                        principalTable: "tenants",
                        principalColumn: "tenantid",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "roomtariffs",
                columns: table => new
                {
                    tariffid = table.Column<Guid>(type: "uuid", nullable: false),
                    roomtypeid = table.Column<Guid>(type: "uuid", nullable: false),
                    tariffname = table.Column<string>(type: "text", nullable: false),
                    tarifftype = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    dailyrate = table.Column<decimal>(type: "numeric", nullable: false),
                    weeklyrate = table.Column<decimal>(type: "numeric", nullable: true),
                    monthlyrate = table.Column<decimal>(type: "numeric", nullable: true),
                    validfrom = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    validto = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    applicablefor = table.Column<string>(type: "text", nullable: true),
                    isdefault = table.Column<bool>(type: "boolean", nullable: false),
                    isactive = table.Column<bool>(type: "boolean", nullable: false),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    tenantid = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_roomtariffs", x => x.tariffid);
                    table.ForeignKey(
                        name: "FK_roomtariffs_roomtypes_roomtypeid",
                        column: x => x.roomtypeid,
                        principalTable: "roomtypes",
                        principalColumn: "roomtypeid",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_roomtariffs_tenants_tenantid",
                        column: x => x.tenantid,
                        principalTable: "tenants",
                        principalColumn: "tenantid",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "approvallevels",
                columns: table => new
                {
                    levelid = table.Column<Guid>(type: "uuid", nullable: false),
                    workflowid = table.Column<Guid>(type: "uuid", nullable: false),
                    levelorder = table.Column<int>(type: "integer", nullable: false),
                    levelname = table.Column<string>(type: "text", nullable: false),
                    approverrolecode = table.Column<string>(type: "text", nullable: true),
                    approveruserid = table.Column<Guid>(type: "uuid", nullable: true),
                    escalationhours = table.Column<int>(type: "integer", nullable: false),
                    isrequired = table.Column<bool>(type: "boolean", nullable: false),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_approvallevels", x => x.levelid);
                    table.ForeignKey(
                        name: "FK_approvallevels_approvalworkflows_workflowid",
                        column: x => x.workflowid,
                        principalTable: "approvalworkflows",
                        principalColumn: "workflowid",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_approvallevels_users_approveruserid",
                        column: x => x.approveruserid,
                        principalTable: "users",
                        principalColumn: "userid",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "bookings",
                columns: table => new
                {
                    bookingid = table.Column<Guid>(type: "uuid", nullable: false),
                    bookingnumber = table.Column<string>(type: "text", nullable: false),
                    bookingtype = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    guestid = table.Column<Guid>(type: "uuid", nullable: true),
                    bookedbyuserid = table.Column<Guid>(type: "uuid", nullable: true),
                    invitedbyuserid = table.Column<Guid>(type: "uuid", nullable: true),
                    department = table.Column<string>(type: "text", nullable: true),
                    invitedby = table.Column<string>(type: "text", nullable: true),
                    checkindate = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    checkoutdate = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    expectedarrivaltime = table.Column<TimeSpan>(type: "interval", nullable: true),
                    purpose = table.Column<string>(type: "text", nullable: false),
                    numberofguests = table.Column<int>(type: "integer", nullable: false),
                    specialrequests = table.Column<string>(type: "text", nullable: true),
                    internalnotes = table.Column<string>(type: "text", nullable: true),
                    status = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    currentapprovallevel = table.Column<int>(type: "integer", nullable: false),
                    totalamount = table.Column<decimal>(type: "numeric", nullable: true),
                    paidamount = table.Column<decimal>(type: "numeric", nullable: false),
                    paymentstatus = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    eventname = table.Column<string>(type: "text", nullable: true),
                    eventdescription = table.Column<string>(type: "text", nullable: true),
                    approvedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    paymentcompletedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    checkedinat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    checkedoutat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    cancelledat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    cancellationreason = table.Column<string>(type: "text", nullable: true),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    tenantid = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_bookings", x => x.bookingid);
                    table.ForeignKey(
                        name: "FK_bookings_guests_guestid",
                        column: x => x.guestid,
                        principalTable: "guests",
                        principalColumn: "guestid",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_bookings_tenants_tenantid",
                        column: x => x.tenantid,
                        principalTable: "tenants",
                        principalColumn: "tenantid",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_bookings_users_bookedbyuserid",
                        column: x => x.bookedbyuserid,
                        principalTable: "users",
                        principalColumn: "userid",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "hostels",
                columns: table => new
                {
                    hostelid = table.Column<Guid>(type: "uuid", nullable: false),
                    hostelcode = table.Column<string>(type: "text", nullable: false),
                    hostelname = table.Column<string>(type: "text", nullable: false),
                    hosteltype = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    description = table.Column<string>(type: "text", nullable: true),
                    address = table.Column<string>(type: "text", nullable: true),
                    imageurl = table.Column<string>(type: "TEXT", nullable: true),
                    totalrooms = table.Column<int>(type: "integer", nullable: false),
                    totalbeds = table.Column<int>(type: "integer", nullable: false),
                    wardenid = table.Column<Guid>(type: "uuid", nullable: true),
                    caretakerid = table.Column<Guid>(type: "uuid", nullable: true),
                    convener_id = table.Column<Guid>(type: "uuid", nullable: true),
                    campus = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    contactphone = table.Column<string>(type: "text", nullable: true),
                    contactemail = table.Column<string>(type: "text", nullable: true),
                    latitude = table.Column<decimal>(type: "numeric", nullable: true),
                    longitude = table.Column<decimal>(type: "numeric", nullable: true),
                    isactive = table.Column<bool>(type: "boolean", nullable: false),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    tenantid = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_hostels", x => x.hostelid);
                    table.ForeignKey(
                        name: "FK_hostels_tenants_tenantid",
                        column: x => x.tenantid,
                        principalTable: "tenants",
                        principalColumn: "tenantid",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_hostels_users_caretakerid",
                        column: x => x.caretakerid,
                        principalTable: "users",
                        principalColumn: "userid",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_hostels_users_convener_id",
                        column: x => x.convener_id,
                        principalTable: "users",
                        principalColumn: "userid",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_hostels_users_wardenid",
                        column: x => x.wardenid,
                        principalTable: "users",
                        principalColumn: "userid",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "impersonationsessions",
                columns: table => new
                {
                    impersonationsessionid = table.Column<Guid>(type: "uuid", nullable: false),
                    adminuserid = table.Column<Guid>(type: "uuid", nullable: false),
                    targetuserid = table.Column<Guid>(type: "uuid", nullable: false),
                    targettenantid = table.Column<Guid>(type: "uuid", nullable: true),
                    mode = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    startedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    expiresat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    endedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    endreason = table.Column<string>(type: "text", nullable: true),
                    ipaddress = table.Column<string>(type: "text", nullable: true),
                    useragent = table.Column<string>(type: "text", nullable: true),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    createdby = table.Column<Guid>(type: "uuid", nullable: true),
                    updatedby = table.Column<Guid>(type: "uuid", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_impersonationsessions", x => x.impersonationsessionid);
                    table.ForeignKey(
                        name: "FK_impersonationsessions_tenants_targettenantid",
                        column: x => x.targettenantid,
                        principalTable: "tenants",
                        principalColumn: "tenantid");
                    table.ForeignKey(
                        name: "FK_impersonationsessions_users_adminuserid",
                        column: x => x.adminuserid,
                        principalTable: "users",
                        principalColumn: "userid",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_impersonationsessions_users_targetuserid",
                        column: x => x.targetuserid,
                        principalTable: "users",
                        principalColumn: "userid",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "notifications",
                columns: table => new
                {
                    notificationid = table.Column<Guid>(type: "uuid", nullable: false),
                    templateid = table.Column<Guid>(type: "uuid", nullable: true),
                    channel = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    recipientuserid = table.Column<Guid>(type: "uuid", nullable: true),
                    recipientemail = table.Column<string>(type: "text", nullable: false),
                    subject = table.Column<string>(type: "text", nullable: true),
                    body = table.Column<string>(type: "text", nullable: false),
                    referencetype = table.Column<string>(type: "text", nullable: true),
                    referenceid = table.Column<Guid>(type: "uuid", nullable: true),
                    status = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    sentat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    deliveredat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    readat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    failurereason = table.Column<string>(type: "text", nullable: true),
                    retrycount = table.Column<int>(type: "integer", nullable: false),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    tenantid = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_notifications", x => x.notificationid);
                    table.ForeignKey(
                        name: "FK_notifications_notificationtemplates_templateid",
                        column: x => x.templateid,
                        principalTable: "notificationtemplates",
                        principalColumn: "templateid");
                    table.ForeignKey(
                        name: "FK_notifications_tenants_tenantid",
                        column: x => x.tenantid,
                        principalTable: "tenants",
                        principalColumn: "tenantid",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_notifications_users_recipientuserid",
                        column: x => x.recipientuserid,
                        principalTable: "users",
                        principalColumn: "userid",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "refreshtokens",
                columns: table => new
                {
                    refreshtokenid = table.Column<Guid>(type: "uuid", nullable: false),
                    userid = table.Column<Guid>(type: "uuid", nullable: false),
                    token = table.Column<string>(type: "text", nullable: false),
                    expiresat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    revokedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    replacedbytoken = table.Column<string>(type: "text", nullable: true),
                    deviceinfo = table.Column<string>(type: "text", nullable: true),
                    ipaddress = table.Column<string>(type: "text", nullable: true),
                    useragent = table.Column<string>(type: "text", nullable: true),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_refreshtokens", x => x.refreshtokenid);
                    table.ForeignKey(
                        name: "FK_refreshtokens_users_userid",
                        column: x => x.userid,
                        principalTable: "users",
                        principalColumn: "userid",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "userroles",
                columns: table => new
                {
                    userroleid = table.Column<Guid>(type: "uuid", nullable: false),
                    userid = table.Column<Guid>(type: "uuid", nullable: false),
                    roleid = table.Column<Guid>(type: "uuid", nullable: false),
                    assignedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    assignedby = table.Column<Guid>(type: "uuid", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_userroles", x => x.userroleid);
                    table.ForeignKey(
                        name: "FK_userroles_roles_roleid",
                        column: x => x.roleid,
                        principalTable: "roles",
                        principalColumn: "roleid",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_userroles_users_userid",
                        column: x => x.userid,
                        principalTable: "users",
                        principalColumn: "userid",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "approvalhistory",
                columns: table => new
                {
                    approvalid = table.Column<Guid>(type: "uuid", nullable: false),
                    bookingid = table.Column<Guid>(type: "uuid", nullable: false),
                    levelid = table.Column<Guid>(type: "uuid", nullable: true),
                    levelorder = table.Column<int>(type: "integer", nullable: false),
                    approveruserid = table.Column<Guid>(type: "uuid", nullable: true),
                    action = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    comments = table.Column<string>(type: "text", nullable: true),
                    actionat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    ipaddress = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_approvalhistory", x => x.approvalid);
                    table.ForeignKey(
                        name: "FK_approvalhistory_approvallevels_levelid",
                        column: x => x.levelid,
                        principalTable: "approvallevels",
                        principalColumn: "levelid");
                    table.ForeignKey(
                        name: "FK_approvalhistory_bookings_bookingid",
                        column: x => x.bookingid,
                        principalTable: "bookings",
                        principalColumn: "bookingid",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_approvalhistory_users_approveruserid",
                        column: x => x.approveruserid,
                        principalTable: "users",
                        principalColumn: "userid",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "payments",
                columns: table => new
                {
                    paymentid = table.Column<Guid>(type: "uuid", nullable: false),
                    bookingid = table.Column<Guid>(type: "uuid", nullable: false),
                    paymentnumber = table.Column<string>(type: "text", nullable: false),
                    amount = table.Column<decimal>(type: "numeric", nullable: false),
                    currency = table.Column<string>(type: "text", nullable: false),
                    paymentmethod = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    paymenttype = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    gatewayname = table.Column<string>(type: "text", nullable: true),
                    gatewayorderid = table.Column<string>(type: "text", nullable: true),
                    gatewaytransactionid = table.Column<string>(type: "text", nullable: true),
                    gatewaysignature = table.Column<string>(type: "text", nullable: true),
                    gatewayresponse = table.Column<string>(type: "text", nullable: true),
                    transactionstatus = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    settlementdepartment = table.Column<string>(type: "text", nullable: true),
                    settlementapprovedby = table.Column<Guid>(type: "uuid", nullable: true),
                    settlementreference = table.Column<string>(type: "text", nullable: true),
                    initiatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    completedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    failedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    failurereason = table.Column<string>(type: "text", nullable: true),
                    refundamount = table.Column<decimal>(type: "numeric", nullable: true),
                    refundreason = table.Column<string>(type: "text", nullable: true),
                    receiptnumber = table.Column<string>(type: "text", nullable: true),
                    receipturl = table.Column<string>(type: "text", nullable: true),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    tenantid = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_payments", x => x.paymentid);
                    table.ForeignKey(
                        name: "FK_payments_bookings_bookingid",
                        column: x => x.bookingid,
                        principalTable: "bookings",
                        principalColumn: "bookingid",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_payments_tenants_tenantid",
                        column: x => x.tenantid,
                        principalTable: "tenants",
                        principalColumn: "tenantid",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "contactpoints",
                columns: table => new
                {
                    contactpointid = table.Column<Guid>(type: "uuid", nullable: false),
                    title = table.Column<string>(type: "text", nullable: false),
                    name = table.Column<string>(type: "text", nullable: true),
                    designation = table.Column<string>(type: "text", nullable: true),
                    email = table.Column<string>(type: "text", nullable: true),
                    phone = table.Column<string>(type: "text", nullable: true),
                    address = table.Column<string>(type: "text", nullable: true),
                    imageurl = table.Column<string>(type: "text", nullable: true),
                    hostelid = table.Column<Guid>(type: "uuid", nullable: true),
                    officelocation = table.Column<string>(type: "text", nullable: true),
                    officehours = table.Column<string>(type: "text", nullable: true),
                    displayorder = table.Column<int>(type: "integer", nullable: false),
                    isactive = table.Column<bool>(type: "boolean", nullable: false),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    tenantid = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_contactpoints", x => x.contactpointid);
                    table.ForeignKey(
                        name: "FK_contactpoints_hostels_hostelid",
                        column: x => x.hostelid,
                        principalTable: "hostels",
                        principalColumn: "hostelid");
                });

            migrationBuilder.CreateTable(
                name: "hostelamenities",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    hostelid = table.Column<Guid>(type: "uuid", nullable: false),
                    amenityid = table.Column<Guid>(type: "uuid", nullable: false),
                    isavailable = table.Column<bool>(type: "boolean", nullable: false),
                    notes = table.Column<string>(type: "text", nullable: true),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_hostelamenities", x => x.id);
                    table.ForeignKey(
                        name: "FK_hostelamenities_amenities_amenityid",
                        column: x => x.amenityid,
                        principalTable: "amenities",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_hostelamenities_hostels_hostelid",
                        column: x => x.hostelid,
                        principalTable: "hostels",
                        principalColumn: "hostelid",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "hostelfloors",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    hostelid = table.Column<Guid>(type: "uuid", nullable: false),
                    floornumber = table.Column<int>(type: "integer", nullable: false),
                    floorname = table.Column<string>(type: "text", nullable: false),
                    displayorder = table.Column<int>(type: "integer", nullable: false),
                    isactive = table.Column<bool>(type: "boolean", nullable: false),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    tenantid = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_hostelfloors", x => x.id);
                    table.ForeignKey(
                        name: "FK_hostelfloors_hostels_hostelid",
                        column: x => x.hostelid,
                        principalTable: "hostels",
                        principalColumn: "hostelid",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "hostelgallery",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    hostelid = table.Column<Guid>(type: "uuid", nullable: false),
                    title = table.Column<string>(type: "text", nullable: false),
                    description = table.Column<string>(type: "text", nullable: true),
                    imagedata = table.Column<string>(type: "text", nullable: false),
                    mimetype = table.Column<string>(type: "text", nullable: false),
                    filename = table.Column<string>(type: "text", nullable: true),
                    filesize = table.Column<long>(type: "bigint", nullable: false),
                    displayorder = table.Column<int>(type: "integer", nullable: false),
                    isprimary = table.Column<bool>(type: "boolean", nullable: false),
                    isactive = table.Column<bool>(type: "boolean", nullable: false),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    createdby = table.Column<Guid>(type: "uuid", nullable: true),
                    updatedby = table.Column<Guid>(type: "uuid", nullable: true),
                    tenantid = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_hostelgallery", x => x.id);
                    table.ForeignKey(
                        name: "FK_hostelgallery_hostels_hostelid",
                        column: x => x.hostelid,
                        principalTable: "hostels",
                        principalColumn: "hostelid",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "hostelnotices",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    hostelid = table.Column<Guid>(type: "uuid", nullable: false),
                    title = table.Column<string>(type: "text", nullable: false),
                    content = table.Column<string>(type: "text", nullable: false),
                    type = table.Column<string>(type: "text", nullable: false),
                    ispinned = table.Column<bool>(type: "boolean", nullable: false),
                    publishdate = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    expirydate = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    imageurl = table.Column<string>(type: "text", nullable: true),
                    isactive = table.Column<bool>(type: "boolean", nullable: false),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    tenantid = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_hostelnotices", x => x.id);
                    table.ForeignKey(
                        name: "FK_hostelnotices_hostels_hostelid",
                        column: x => x.hostelid,
                        principalTable: "hostels",
                        principalColumn: "hostelid",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "hostelwardens",
                columns: table => new
                {
                    hostelwardenid = table.Column<Guid>(type: "uuid", nullable: false),
                    hostelid = table.Column<Guid>(type: "uuid", nullable: false),
                    userid = table.Column<Guid>(type: "uuid", nullable: false),
                    role = table.Column<string>(type: "text", nullable: false),
                    isprimary = table.Column<bool>(type: "boolean", nullable: false),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_hostelwardens", x => x.hostelwardenid);
                    table.ForeignKey(
                        name: "FK_hostelwardens_hostels_hostelid",
                        column: x => x.hostelid,
                        principalTable: "hostels",
                        principalColumn: "hostelid",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_hostelwardens_users_userid",
                        column: x => x.userid,
                        principalTable: "users",
                        principalColumn: "userid",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "rooms",
                columns: table => new
                {
                    roomid = table.Column<Guid>(type: "uuid", nullable: false),
                    hostelid = table.Column<Guid>(type: "uuid", nullable: false),
                    roomtypeid = table.Column<Guid>(type: "uuid", nullable: false),
                    roomnumber = table.Column<string>(type: "text", nullable: false),
                    floornumber = table.Column<int>(type: "integer", nullable: true),
                    blockname = table.Column<string>(type: "text", nullable: true),
                    bedcount = table.Column<int>(type: "integer", nullable: false),
                    dailyrate = table.Column<decimal>(type: "numeric", nullable: true),
                    currentoccupancy = table.Column<int>(type: "integer", nullable: false),
                    status = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    amenities = table.Column<string>(type: "text", nullable: true),
                    notes = table.Column<string>(type: "text", nullable: true),
                    isreservedforwarden = table.Column<bool>(type: "boolean", nullable: false),
                    isactive = table.Column<bool>(type: "boolean", nullable: false),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    tenantid = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_rooms", x => x.roomid);
                    table.ForeignKey(
                        name: "FK_rooms_hostels_hostelid",
                        column: x => x.hostelid,
                        principalTable: "hostels",
                        principalColumn: "hostelid",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_rooms_roomtypes_roomtypeid",
                        column: x => x.roomtypeid,
                        principalTable: "roomtypes",
                        principalColumn: "roomtypeid",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_rooms_tenants_tenantid",
                        column: x => x.tenantid,
                        principalTable: "tenants",
                        principalColumn: "tenantid",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "paymentlinks",
                columns: table => new
                {
                    linkid = table.Column<Guid>(type: "uuid", nullable: false),
                    bookingid = table.Column<Guid>(type: "uuid", nullable: false),
                    linkcode = table.Column<string>(type: "text", nullable: false),
                    amount = table.Column<decimal>(type: "numeric", nullable: false),
                    expiresat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    isused = table.Column<bool>(type: "boolean", nullable: false),
                    usedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    paymentid = table.Column<Guid>(type: "uuid", nullable: true),
                    sentvia = table.Column<string>(type: "text", nullable: true),
                    sentat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    tenantid = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_paymentlinks", x => x.linkid);
                    table.ForeignKey(
                        name: "FK_paymentlinks_bookings_bookingid",
                        column: x => x.bookingid,
                        principalTable: "bookings",
                        principalColumn: "bookingid",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_paymentlinks_payments_paymentid",
                        column: x => x.paymentid,
                        principalTable: "payments",
                        principalColumn: "paymentid");
                });

            migrationBuilder.CreateTable(
                name: "bookingguests",
                columns: table => new
                {
                    bookingguestid = table.Column<Guid>(type: "uuid", nullable: false),
                    bookingid = table.Column<Guid>(type: "uuid", nullable: false),
                    guestid = table.Column<Guid>(type: "uuid", nullable: false),
                    roomid = table.Column<Guid>(type: "uuid", nullable: true),
                    bednumber = table.Column<int>(type: "integer", nullable: true),
                    checkindate = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    checkoutdate = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    actualcheckimat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    actualcheckoutat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    status = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    notes = table.Column<string>(type: "text", nullable: true),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_bookingguests", x => x.bookingguestid);
                    table.ForeignKey(
                        name: "FK_bookingguests_bookings_bookingid",
                        column: x => x.bookingid,
                        principalTable: "bookings",
                        principalColumn: "bookingid",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_bookingguests_guests_guestid",
                        column: x => x.guestid,
                        principalTable: "guests",
                        principalColumn: "guestid",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_bookingguests_rooms_roomid",
                        column: x => x.roomid,
                        principalTable: "rooms",
                        principalColumn: "roomid");
                });

            migrationBuilder.CreateTable(
                name: "bookingrooms",
                columns: table => new
                {
                    bookingroomid = table.Column<Guid>(type: "uuid", nullable: false),
                    bookingid = table.Column<Guid>(type: "uuid", nullable: false),
                    roomid = table.Column<Guid>(type: "uuid", nullable: false),
                    guestid = table.Column<Guid>(type: "uuid", nullable: true),
                    checkindate = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    checkoutdate = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    numberofbeds = table.Column<int>(type: "integer", nullable: false),
                    dailyrate = table.Column<decimal>(type: "numeric", nullable: false),
                    totalamount = table.Column<decimal>(type: "numeric", nullable: false),
                    status = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    allocatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    allocatedby = table.Column<Guid>(type: "uuid", nullable: true),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    tenantid = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_bookingrooms", x => x.bookingroomid);
                    table.ForeignKey(
                        name: "FK_bookingrooms_bookings_bookingid",
                        column: x => x.bookingid,
                        principalTable: "bookings",
                        principalColumn: "bookingid",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_bookingrooms_guests_guestid",
                        column: x => x.guestid,
                        principalTable: "guests",
                        principalColumn: "guestid");
                    table.ForeignKey(
                        name: "FK_bookingrooms_rooms_roomid",
                        column: x => x.roomid,
                        principalTable: "rooms",
                        principalColumn: "roomid",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "roomavailability",
                columns: table => new
                {
                    availabilityid = table.Column<Guid>(type: "uuid", nullable: false),
                    roomid = table.Column<Guid>(type: "uuid", nullable: false),
                    availabilitydate = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    status = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    bookingid = table.Column<Guid>(type: "uuid", nullable: true),
                    blockedreason = table.Column<string>(type: "text", nullable: true),
                    blockedby = table.Column<Guid>(type: "uuid", nullable: true),
                    createdat = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updatedat = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    tenantid = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_roomavailability", x => x.availabilityid);
                    table.ForeignKey(
                        name: "FK_roomavailability_bookings_bookingid",
                        column: x => x.bookingid,
                        principalTable: "bookings",
                        principalColumn: "bookingid");
                    table.ForeignKey(
                        name: "FK_roomavailability_rooms_roomid",
                        column: x => x.roomid,
                        principalTable: "rooms",
                        principalColumn: "roomid",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_approvalhistory_approveruserid",
                table: "approvalhistory",
                column: "approveruserid");

            migrationBuilder.CreateIndex(
                name: "IX_approvalhistory_bookingid",
                table: "approvalhistory",
                column: "bookingid");

            migrationBuilder.CreateIndex(
                name: "IX_approvalhistory_levelid",
                table: "approvalhistory",
                column: "levelid");

            migrationBuilder.CreateIndex(
                name: "IX_approvallevels_approveruserid",
                table: "approvallevels",
                column: "approveruserid");

            migrationBuilder.CreateIndex(
                name: "IX_approvallevels_workflowid",
                table: "approvallevels",
                column: "workflowid");

            migrationBuilder.CreateIndex(
                name: "IX_approvalworkflows_tenantid",
                table: "approvalworkflows",
                column: "tenantid");

            migrationBuilder.CreateIndex(
                name: "IX_bookingguests_bookingid",
                table: "bookingguests",
                column: "bookingid");

            migrationBuilder.CreateIndex(
                name: "IX_bookingguests_guestid",
                table: "bookingguests",
                column: "guestid");

            migrationBuilder.CreateIndex(
                name: "IX_bookingguests_roomid",
                table: "bookingguests",
                column: "roomid");

            migrationBuilder.CreateIndex(
                name: "IX_bookingrooms_bookingid",
                table: "bookingrooms",
                column: "bookingid");

            migrationBuilder.CreateIndex(
                name: "IX_bookingrooms_guestid",
                table: "bookingrooms",
                column: "guestid");

            migrationBuilder.CreateIndex(
                name: "IX_bookingrooms_roomid",
                table: "bookingrooms",
                column: "roomid");

            migrationBuilder.CreateIndex(
                name: "IX_bookings_bookedbyuserid",
                table: "bookings",
                column: "bookedbyuserid");

            migrationBuilder.CreateIndex(
                name: "IX_bookings_guestid",
                table: "bookings",
                column: "guestid");

            migrationBuilder.CreateIndex(
                name: "IX_bookings_tenantid",
                table: "bookings",
                column: "tenantid");

            migrationBuilder.CreateIndex(
                name: "IX_contactpoints_hostelid",
                table: "contactpoints",
                column: "hostelid");

            migrationBuilder.CreateIndex(
                name: "IX_hostelamenities_amenityid",
                table: "hostelamenities",
                column: "amenityid");

            migrationBuilder.CreateIndex(
                name: "IX_hostelamenities_hostelid",
                table: "hostelamenities",
                column: "hostelid");

            migrationBuilder.CreateIndex(
                name: "IX_hostelfloors_hostelid",
                table: "hostelfloors",
                column: "hostelid");

            migrationBuilder.CreateIndex(
                name: "IX_hostelgallery_hostelid",
                table: "hostelgallery",
                column: "hostelid");

            migrationBuilder.CreateIndex(
                name: "IX_hostelnotices_hostelid",
                table: "hostelnotices",
                column: "hostelid");

            migrationBuilder.CreateIndex(
                name: "IX_hostels_caretakerid",
                table: "hostels",
                column: "caretakerid");

            migrationBuilder.CreateIndex(
                name: "IX_hostels_convener_id",
                table: "hostels",
                column: "convener_id");

            migrationBuilder.CreateIndex(
                name: "IX_hostels_tenantid",
                table: "hostels",
                column: "tenantid");

            migrationBuilder.CreateIndex(
                name: "IX_hostels_wardenid",
                table: "hostels",
                column: "wardenid");

            migrationBuilder.CreateIndex(
                name: "IX_hostelwardens_hostelid",
                table: "hostelwardens",
                column: "hostelid");

            migrationBuilder.CreateIndex(
                name: "IX_hostelwardens_userid",
                table: "hostelwardens",
                column: "userid");

            migrationBuilder.CreateIndex(
                name: "IX_impersonationsessions_adminuserid",
                table: "impersonationsessions",
                column: "adminuserid");

            migrationBuilder.CreateIndex(
                name: "IX_impersonationsessions_targettenantid",
                table: "impersonationsessions",
                column: "targettenantid");

            migrationBuilder.CreateIndex(
                name: "IX_impersonationsessions_targetuserid",
                table: "impersonationsessions",
                column: "targetuserid");

            migrationBuilder.CreateIndex(
                name: "IX_notifications_recipientuserid",
                table: "notifications",
                column: "recipientuserid");

            migrationBuilder.CreateIndex(
                name: "IX_notifications_templateid",
                table: "notifications",
                column: "templateid");

            migrationBuilder.CreateIndex(
                name: "IX_notifications_tenantid",
                table: "notifications",
                column: "tenantid");

            migrationBuilder.CreateIndex(
                name: "IX_notificationtemplates_tenantid",
                table: "notificationtemplates",
                column: "tenantid");

            migrationBuilder.CreateIndex(
                name: "IX_paymentlinks_bookingid",
                table: "paymentlinks",
                column: "bookingid");

            migrationBuilder.CreateIndex(
                name: "IX_paymentlinks_paymentid",
                table: "paymentlinks",
                column: "paymentid");

            migrationBuilder.CreateIndex(
                name: "IX_payments_bookingid",
                table: "payments",
                column: "bookingid");

            migrationBuilder.CreateIndex(
                name: "IX_payments_tenantid",
                table: "payments",
                column: "tenantid");

            migrationBuilder.CreateIndex(
                name: "IX_refreshtokens_userid",
                table: "refreshtokens",
                column: "userid");

            migrationBuilder.CreateIndex(
                name: "IX_roles_tenantid",
                table: "roles",
                column: "tenantid");

            migrationBuilder.CreateIndex(
                name: "IX_roomavailability_bookingid",
                table: "roomavailability",
                column: "bookingid");

            migrationBuilder.CreateIndex(
                name: "IX_roomavailability_roomid",
                table: "roomavailability",
                column: "roomid");

            migrationBuilder.CreateIndex(
                name: "IX_rooms_hostelid",
                table: "rooms",
                column: "hostelid");

            migrationBuilder.CreateIndex(
                name: "IX_rooms_roomtypeid",
                table: "rooms",
                column: "roomtypeid");

            migrationBuilder.CreateIndex(
                name: "IX_rooms_tenantid",
                table: "rooms",
                column: "tenantid");

            migrationBuilder.CreateIndex(
                name: "IX_roomtariffs_roomtypeid",
                table: "roomtariffs",
                column: "roomtypeid");

            migrationBuilder.CreateIndex(
                name: "IX_roomtariffs_tenantid",
                table: "roomtariffs",
                column: "tenantid");

            migrationBuilder.CreateIndex(
                name: "IX_roomtypes_tenantid",
                table: "roomtypes",
                column: "tenantid");

            migrationBuilder.CreateIndex(
                name: "IX_systemconfigurations_tenantid",
                table: "systemconfigurations",
                column: "tenantid");

            migrationBuilder.CreateIndex(
                name: "IX_userroles_roleid",
                table: "userroles",
                column: "roleid");

            migrationBuilder.CreateIndex(
                name: "IX_userroles_userid",
                table: "userroles",
                column: "userid");

            migrationBuilder.CreateIndex(
                name: "IX_users_tenantid",
                table: "users",
                column: "tenantid");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "approvalhistory");

            migrationBuilder.DropTable(
                name: "auditlogs");

            migrationBuilder.DropTable(
                name: "banners");

            migrationBuilder.DropTable(
                name: "bookingguests");

            migrationBuilder.DropTable(
                name: "bookingrooms");

            migrationBuilder.DropTable(
                name: "contactpoints");

            migrationBuilder.DropTable(
                name: "facilities");

            migrationBuilder.DropTable(
                name: "galleryimages");

            migrationBuilder.DropTable(
                name: "hostelamenities");

            migrationBuilder.DropTable(
                name: "hostelfloors");

            migrationBuilder.DropTable(
                name: "hostelgallery");

            migrationBuilder.DropTable(
                name: "hostelnotices");

            migrationBuilder.DropTable(
                name: "hostelwardens");

            migrationBuilder.DropTable(
                name: "impersonationsessions");

            migrationBuilder.DropTable(
                name: "notifications");

            migrationBuilder.DropTable(
                name: "paymentlinks");

            migrationBuilder.DropTable(
                name: "refreshtokens");

            migrationBuilder.DropTable(
                name: "roomavailability");

            migrationBuilder.DropTable(
                name: "roomtariffs");

            migrationBuilder.DropTable(
                name: "systemconfigurations");

            migrationBuilder.DropTable(
                name: "userroles");

            migrationBuilder.DropTable(
                name: "websitesections");

            migrationBuilder.DropTable(
                name: "approvallevels");

            migrationBuilder.DropTable(
                name: "amenities");

            migrationBuilder.DropTable(
                name: "notificationtemplates");

            migrationBuilder.DropTable(
                name: "payments");

            migrationBuilder.DropTable(
                name: "rooms");

            migrationBuilder.DropTable(
                name: "roles");

            migrationBuilder.DropTable(
                name: "approvalworkflows");

            migrationBuilder.DropTable(
                name: "bookings");

            migrationBuilder.DropTable(
                name: "hostels");

            migrationBuilder.DropTable(
                name: "roomtypes");

            migrationBuilder.DropTable(
                name: "guests");

            migrationBuilder.DropTable(
                name: "users");

            migrationBuilder.DropTable(
                name: "tenants");
        }
    }
}
