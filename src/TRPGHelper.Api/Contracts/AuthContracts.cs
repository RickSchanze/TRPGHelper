namespace TRPGHelper.Api.Contracts;

public sealed record UserDto(
    Guid Id,
    string NickName,
    string? AvatarUrl,
    string Role,
    DateTimeOffset CreatedAt,
    DateTimeOffset LastLoginAt,
    int TotalCards,
    int HighestLevel);


public sealed record AccountRequest(string? AccountName, string? Password);


public sealed record LoginResponse(string Token, DateTimeOffset ExpiresAt, UserDto User);

public sealed record UpdateProfileRequest(string? NickName, string? AvatarUrl);
