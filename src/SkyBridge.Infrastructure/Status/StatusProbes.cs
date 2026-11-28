using System.Diagnostics;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using SkyBridge.Application.Status;
using SkyBridge.Domain.Status;
using SkyBridge.Infrastructure.Persistence;

namespace SkyBridge.Infrastructure.Status;

internal sealed class ApiProbe(HealthCheckService health) : IStatusProbe
{
    public StatusComponent Component => StatusComponent.Api;

    public async Task<ProbeResult> ProbeAsync(CancellationToken cancellationToken)
    {
        var watch = Stopwatch.StartNew();
        var report = await health.CheckHealthAsync(cancellationToken);
        var ms = (int)watch.ElapsedMilliseconds;
        return report.Status switch
        {
            HealthStatus.Healthy => new ProbeResult(StatusRules.FromResponse(true, ms), ms),
            HealthStatus.Degraded => new ProbeResult(ServiceState.Degraded, ms),
            _ => new ProbeResult(ServiceState.Outage, ms)
        };
    }
}

internal sealed class DatabaseProbe(SkyBridgeDbContext db) : IStatusProbe
{
    public StatusComponent Component => StatusComponent.Database;

    public async Task<ProbeResult> ProbeAsync(CancellationToken cancellationToken)
    {
        var watch = Stopwatch.StartNew();
        var reachable = await db.Database.CanConnectAsync(cancellationToken);
        var ms = (int)watch.ElapsedMilliseconds;
        return new ProbeResult(StatusRules.FromResponse(reachable, ms), ms);
    }
}

internal sealed class HttpProbe(StatusComponent component, HttpClient client, string path) : IStatusProbe
{
    public StatusComponent Component => component;

    public async Task<ProbeResult> ProbeAsync(CancellationToken cancellationToken)
    {
        var watch = Stopwatch.StartNew();
        bool reachable;
        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Head, path);
            using var response = await client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancellationToken);
            reachable = (int)response.StatusCode < 500;
        }
        catch (Exception exception) when (exception is HttpRequestException or TaskCanceledException && !cancellationToken.IsCancellationRequested)
        {
            reachable = false;
        }
        var ms = (int)watch.ElapsedMilliseconds;
        return new ProbeResult(StatusRules.FromResponse(reachable, ms), ms);
    }
}