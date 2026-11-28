using System.Collections.Concurrent;
using SkyBridge.Application.Status;
using SkyBridge.Domain.Status;

namespace SkyBridge.IntegrationTests.Infrastructure;

public sealed class FakeStatusProbe(StatusComponent component) : IStatusProbe
{
    public static readonly ConcurrentDictionary<StatusComponent, ProbeResult?> Results = new();

    public StatusComponent Component => component;

    public Task<ProbeResult> ProbeAsync(CancellationToken cancellationToken) =>
        Results.GetValueOrDefault(component, new ProbeResult(ServiceState.Operational, 10)) is { } result
            ? Task.FromResult(result)
            : throw new HttpRequestException("Unreachable");
}