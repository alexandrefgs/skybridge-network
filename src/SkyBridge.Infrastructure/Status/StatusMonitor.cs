using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SkyBridge.Application.Status;
using SkyBridge.Domain.Status;
using SkyBridge.Infrastructure.Persistence;

namespace SkyBridge.Infrastructure.Status;

internal sealed class StatusMonitor(SkyBridgeDbContext db, IEnumerable<IStatusProbe> probes, TimeProvider time, ILogger<StatusMonitor> logger) : IStatusMonitor
{
    public static readonly TimeSpan KeepChecksFor = TimeSpan.FromDays(2);

    public async Task RunAsync(CancellationToken cancellationToken)
    {
        var now = time.GetUtcNow().UtcDateTime;
        var results = await Task.WhenAll(probes.Select(probe => ProbeAsync(probe, cancellationToken)));
        db.StatusChecks.AddRange(results.Select(r => StatusCheck.Create(r.Component, r.Result.State, r.Result.ResponseMs, now)));
        await db.SaveChangesAsync(cancellationToken);

        await RollUpAsync(now, cancellationToken);
    }

    private async Task<(StatusComponent Component, ProbeResult Result)> ProbeAsync(IStatusProbe probe, CancellationToken cancellationToken)
    {
        try
        {
            return (probe.Component, await probe.ProbeAsync(cancellationToken));
        }
        catch (Exception exception) when (exception is not OperationCanceledException || !cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning("The {Component} status check failed: {Message}", probe.Component, exception.Message);
            return (probe.Component, new ProbeResult(ServiceState.Outage, 0));
        }
    }

    private async Task RollUpAsync(DateTime now, CancellationToken cancellationToken)
    {
        var today = DateOnly.FromDateTime(now);
        var todayStart = today.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        var keepFrom = now - KeepChecksFor;
        var firstDay = DateOnly.FromDateTime(keepFrom);

        var finished = await db.StatusChecks.AsNoTracking()
            .Where(c => c.CheckedAtUtc >= keepFrom && c.CheckedAtUtc < todayStart)
            .ToListAsync(cancellationToken);
        if (finished.Count > 0)
        {
            var known = await db.StatusDays.AsNoTracking()
                .Where(d => d.Date >= firstDay && d.Date < today)
                .Select(d => new { d.Component, d.Date })
                .ToListAsync(cancellationToken);
            var summaries = finished
                .GroupBy(c => (c.Component, Date: DateOnly.FromDateTime(c.CheckedAtUtc)))
                .Where(g => !known.Any(k => k.Component == g.Key.Component && k.Date == g.Key.Date))
                .Select(g => StatusDay.Summarize(g.Key.Component, g.Key.Date, g.ToList()))
                .ToList();
            if (summaries.Count > 0)
            {
                db.StatusDays.AddRange(summaries);
                await db.SaveChangesAsync(cancellationToken);
            }
        }

        var oldestDay = today.AddDays(1 - StatusTimeline.HistoryDays);
        await db.StatusChecks.Where(c => c.CheckedAtUtc < keepFrom).ExecuteDeleteAsync(cancellationToken);
        await db.StatusDays.Where(d => d.Date < oldestDay).ExecuteDeleteAsync(cancellationToken);
    }
}