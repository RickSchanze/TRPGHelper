namespace TRPGHelper.Domain.Entities;

public sealed class KeeperWorkspace
{
    public Guid OwnerId { get; set; }
    public int Revision { get; set; }
    public required string Document { get; set; }
}

public sealed class KeeperMediaPart
{
    public Guid OwnerId { get; set; }
    public Guid AssetId { get; set; }
    public int Part { get; set; }
    public required byte[] Data { get; set; }
}
