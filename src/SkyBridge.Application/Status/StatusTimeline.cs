using SkyBridge.Domain.Status;

namespace SkyBridge.Application.Status;

public static class StatusTimeline
{
    public const int HistoryDays = 90;
    public const int MinEventChecks = 3;
    public static readonly TimeSpan Bucket = TimeSpan.FromMinutes(5);

    public static IReadOnlyList<StatusPointResponse> Last24Hours(IEnumerable<StatusCheck> checks, DateTime nowUtc)
    {
        var since = nowUtc.AddHours(-24);
        return checks
            .Where(c => c.CheckedAtUtc > since && c.CheckedAtUtc <= nowUtc)
            .GroupBy(c => new DateTime(c.CheckedAtUtc.Ticks - c.CheckedAtUtc.Ticks % Bucket.Ticks, DateTimeKind.Utc))
            .OrderBy(g => g.Key)
            .Select(g =>
            {
                var reached = g.Where(c => c.State != ServiceState.Outage).ToList();
                return new StatusPointResponse(
                    g.Key,
                    reached.Count == 0 ? null : (int)Math.Round(reached.Average(c => c.ResponseMs)),
                    StatusRules.Worst(g.Select(c => c.State)));
            })
            .ToList();
    }

    public static IReadOnlyList<StatusDayResponse> Days(IEnumerable<StatusDay> days, DateOnly today)
    {
        var byDate = days.ToDictionary(d => d.Date);
        return Enumerable.Range(0, HistoryDays)
            .Select(offset => today.AddDays(offset - HistoryDays + 1))
            .Select(date => new StatusDayResponse(date, byDate.TryGetValue(date, out var day) ? day.State : null))
            .ToList();
    }

    public static double? Uptime(IEnumerable<StatusDay> days)
    {
        var list = days.ToList();
        var checks = list.Sum(d => d.Checks);
        return checks == 0 ? null : Math.Round(100.0 * (checks - list.Sum(d => d.Outages)) / checks, 2);
    }

    public static IReadOnlyList<StatusEventResponse> Events(IEnumerable<StatusCheck> checks)
    {
        var events = new List<StatusEventResponse>();
        foreach (var component in checks.GroupBy(c => c.Component))
        {
            var run = new List<StatusCheck>();
            foreach (var check in component.OrderBy(c => c.CheckedAtUtc))
            {
                if (check.State != ServiceState.Operational)
                {
                    run.Add(check);
                    continue;
                }
                Close(component.Key, run, Utc(check.CheckedAtUtc), events);
            }
            Close(component.Key, run, null, events);
        }
        return events.OrderByDescending(e => e.StartedAtUtc).ToList();
    }

    private static void Close(StatusComponent component, List<StatusCheck> run, DateTime? endedAtUtc, List<StatusEventResponse> events)
    {
        if (run.Count >= MinEventChecks)
            events.Add(new StatusEventResponse(component, StatusRules.Worst(run.Select(c => c.State)), Utc(run[0].CheckedAtUtc), endedAtUtc));
        run.Clear();
    }

    private static DateTime Utc(DateTime value) => DateTime.SpecifyKind(value, DateTimeKind.Utc);
}