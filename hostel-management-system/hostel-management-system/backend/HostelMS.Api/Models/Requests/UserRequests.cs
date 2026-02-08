namespace HostelMS.Api.Models.Requests;

public record CreateUserRequest(
    string Email,
    string Password,
    string FirstName,
    string? LastName,
    string? Phone,
    string? EmployeeId,
    string? Department,
    string? Designation,
    Guid? AssignedHostelId,
    List<string>? RoleCodes
);

public record UpdateUserRequest(
    string? FirstName,
    string? LastName,
    string? Phone,
    string? EmployeeId,
    string? Department,
    string? Designation,
    string? ProfileImageUrl,
    Guid? AssignedHostelId
);

public record AssignRolesRequest(List<string> RoleCodes);
