using Microsoft.EntityFrameworkCore;
using TRPGHelper.Infrastructure.Data;

namespace TRPGHelper.Api.Services;

internal static class UserStats
{
    /// <summary>用户的卡总数与最高的角色等级（没有卡时等级为 0）。</summary>
    public static async Task<(int Total, int HighestLevel)> GetAsync(
        AppDbContext db,
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var cards = db.CharacterCards.Where(card => card.OwnerId == userId);

        var total = await cards.CountAsync(cancellationToken);
        var highestLevel = total == 0
            ? 0
            : await cards.MaxAsync(card => card.Level, cancellationToken);

        return (total, highestLevel);
    }
}
