namespace HostelMS.Api.Models.Requests;

public record CreateGuestRequest(
    string FirstName,
    string? LastName,
    string Email,
    string Phone,
    string? AlternatePhone,
    string? Gender,
    DateTime? DateOfBirth,
    string? IdProofType,
    string? IdProofNumber,
    string? IdProofImageUrl,
    string? Address,
    string? City,
    string? State,
    string? Country,
    string? PinCode,
    string? Organization,
    string? Designation
);

public record UpdateGuestRequest(
    string? FirstName,
    string? LastName,
    string? Email,
    string? Phone,
    string? AlternatePhone,
    string? Gender,
    DateTime? DateOfBirth,
    string? IdProofType,
    string? IdProofNumber,
    string? IdProofImageUrl,
    string? Address,
    string? City,
    string? State,
    string? Country,
    string? PinCode,
    string? Organization,
    string? Designation
);
