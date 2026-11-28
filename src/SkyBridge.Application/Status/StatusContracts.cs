using SkyBridge.Domain.Status;

namespace SkyBridge.Application.Status;

public sealed record StatusPointResponse(DateTime AtUtc, int? ResponseMs, ServiceState State);

public sealed record StatusDayResponse(DateOnly Date, ServiceState? State);

public sealed record StatusComponentResponse(
    StatusComponent Component,
    ServiceState? State,
    int? ResponseMs,
    double? UptimePercent,
    IReadOnlyList<StatusDayResponse> Days,
    IReadOnlyList<StatusPointResponse> Last24Hours);

public sealed record StatusEventResponse(StatusComponent Component, ServiceState State, DateTime StartedAtUtc, DateTime? EndedAtUtc);

public sealed record StatusResponse(
    ServiceState? Overall,
    DateTime? CheckedAtUtc,
    string Version,
    DateTime StartedAtUtc,
    string Region,
    IReadOnlyList<StatusComponentResponse> Components,
    IReadOnlyList<StatusEventResponse> Events);

public sealed record ProbeResult(ServiceState State, int ResponseMs);

public interface IStatusProbe
{
    StatusComponent Component { get; }
    Task<ProbeResult> ProbeAsync(CancellationToken cancellationToken);
}

public interface IStatusMonitor
{
    Task RunAsync(CancellationToken cancellationToken);
}

public interface IStatusQueries
{
    Task<StatusResponse> GetAsync(CancellationToken cancellationToken);
}