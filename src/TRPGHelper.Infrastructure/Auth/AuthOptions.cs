namespace TRPGHelper.Infrastructure.Auth;

public sealed class JwtOptions
{
    public const string SectionName = "Jwt";

    public string Issuer { get; set; } = "TRPGHelper";

    public string Audience { get; set; } = "TRPGHelper.Client";

    public string Key { get; set; } = string.Empty;

    /// <summary>访问令牌有效期（分钟），默认 7 天。</summary>
    public int AccessTokenMinutes { get; set; } = 60 * 24 * 7;

    public bool IsValid => !string.IsNullOrWhiteSpace(Key) && Key.Length >= 32;
}
