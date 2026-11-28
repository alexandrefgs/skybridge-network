namespace SkyBridge.Infrastructure.Status;

public sealed class StatusOptions
{
    public const string SectionName = "Status";

    public bool Enabled { get; set; } = true;
    public string Version { get; set; } = "dev";
    public string Region { get; set; } = "Local";
}