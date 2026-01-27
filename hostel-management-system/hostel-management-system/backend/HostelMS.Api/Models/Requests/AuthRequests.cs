namespace HostelMS.Api.Models.Requests;

public record LoginRequest(string Email, string Password);

public record RefreshTokenRequest(string RefreshToken);
