namespace HostelMS.Api.Models.Requests;

public record CreateWorkflowRequest(
    string Name,
    string BookingType,  // "Guest", "Staff", "Conference"
    string? Description,
    List<CreateLevelRequest>? Levels
);

public record CreateLevelRequest(
    int LevelOrder,
    string LevelName,
    string? ApproverRoleCode,   // "WARDEN" - any user with this role can approve
    Guid? ApproverUserId,       // OR specific user ID
    int EscalationHours = 48,
    bool IsRequired = true
);

public record UpdateWorkflowRequest(
    string? Name,
    string? Description,
    bool? IsActive
);

public record UpdateLevelRequest(
    string? LevelName,
    string? ApproverRoleCode,
    Guid? ApproverUserId,
    int? EscalationHours,
    bool? IsRequired
);

public record ReorderLevelsRequest(
    List<Guid> LevelIds  // New order
);

public record UpdateTenantRequest(
    string? Name,
    string? ContactEmail,
    string? ContactPhone,
    string? Address,
    string? LogoUrl,
    string? PrimaryColor,
    string? SecondaryColor
);
