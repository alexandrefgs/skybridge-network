using System.Diagnostics;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SkyBridge.Application.Status;
using SkyBridge.Domain.Status;
using SkyBridge.Infrastructure.Persistence;

namespace SkyBridge.Infrastructure.Status;

internal sealed class StatusQueries(SkyBridgeDbContext db, IOptions<StatusOptions> options, TimeProvider time) : IStatusQueries
{
    private static readonly DateTime StartedAtUtc = Process.GetCurrentProcess().StartTime.ToUniversalTime();

    public async Task<StatusResponse> GetAsync(CancellationToken cancellationToken)
    {
        var now = time.GetUtcNow().UtcDateTime;
        var today = DateOnly.FromDateTime(now);
        var todayStart = today.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        var since = now - StatusMonitor.KeepChecksFor;
        var oldestDay = today.AddDays(1 - StatusTimeline.HistoryDays);

        var checks = await db.StatusChecks.AsNoTracking()
            .Where(c => c.CheckedAtUtc >= since)
            .OrderBy(c => c.CheckedAtUtc)
            .ToListAsync(cancellationToken);
        var days = await db.StatusDays.AsNoTracking()
            .Where(d => d.Date >= oldestDay && d.Date < today)
            .ToListAsync(cancellationToken);

        var components = Enum.GetValues<StatusComponent>().Select(component =>
            {
                var mine = checks.Where(c => c.Component == component).ToList();
                var latest = mine.LastOrDefault();
                var history = days.Where(d => d.Component == component).ToList();
                var todays = mine.Where(c => c.CheckedAtUtc >= todayStart).ToList();
                if (todays.Count > 0)
                    history.Add(StatusDay.Summarize(component, today, todays));

                return new StatusComponentResponse(
                    component,
                    latest?.State,
                    latest is null || latest.State == ServiceState.Outage ? null : latest.ResponseMs,
                    StatusTimeline.Uptime(history),
                    StatusTimeline.Days(history, today),
                    StatusTimeline.Last24Hours(mine, now));
            })
            .ToList();

        var states = components.Where(c => c.State is not null).Select(c => c.State!.Value).ToList();
        var settings = options.Value;
        return new StatusResponse(
            states.Count == 0 ? null : StatusRules.Worst(states),
            checks.Count == 0 ? null : DateTime.SpecifyKind(checks[^1].CheckedAtUtc, DateTimeKind.Utc),
            settings.Version,
            StartedAtUtc,
            settings.Region,
            components,
            StatusTimeline.Events(checks));
    }
}