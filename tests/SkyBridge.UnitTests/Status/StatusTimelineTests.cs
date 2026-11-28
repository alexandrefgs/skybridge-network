using SkyBridge.Application.Status;
using SkyBridge.Domain.Status;

namespace SkyBridge.UnitTests.Status;

public class StatusTimelineTests
{
    private static readonly DateTime Now = new(2026, 11, 28, 15, 0, 0, DateTimeKind.Utc);

    private static StatusCheck Check(ServiceState state, int ms, DateTime at, StatusComponent component = StatusComponent.Ivao) =>
        StatusCheck.Create(component, state, ms, at);

    [Fact]
    public void Last24Hours_GroupsChecksInFiveMinuteBuckets()
    {
        var checks = new[]
        {
            Check(ServiceState.Operational, 100, Now.AddMinutes(-9)),
            Check(ServiceState.Operational, 300, Now.AddMinutes(-8)),
            Check(ServiceState.Outage, 10000, Now.AddMinutes(-4)),
            Check(ServiceState.Operational, 999, Now.AddHours(-25))
        };

        var points = StatusTimeline.Last24Hours(checks, Now);

        Assert.Equal(2, points.Count);
        Assert.Equal(new StatusPointResponse(Now.AddMinutes(-10), 200, ServiceState.Operational), points[0]);
        Assert.Equal(new StatusPointResponse(Now.AddMinutes(-5), null, ServiceState.Outage), points[1]);
    }

    [Fact]
    public void Days_FillsNinetyDays_EndingToday()
    {
        var today = new DateOnly(2026, 11, 28);
        var bad = StatusDay.Summarize(StatusComponent.Ivao, today.AddDays(-1),
            Enumerable.Range(0, 5).Select(i => Check(ServiceState.Outage, 0, Now.AddDays(-1).AddMinutes(i))).ToList());

        var days = StatusTimeline.Days([bad], today);

        Assert.Equal(90, days.Count);
        Assert.Equal(today, days[^1].Date);
        Assert.Equal(today.AddDays(-89), days[0].Date);
        Assert.Equal(ServiceState.Outage, days[^2].State);
        Assert.Null(days[^1].State);
    }

    [Fact]
    public void Uptime_CountsOutagesAgainstEveryCheck()
    {
        var day = StatusDay.Summarize(StatusComponent.Ivao, new DateOnly(2026, 11, 28),
            [Check(ServiceState.Operational, 1, Now), Check(ServiceState.Degraded, 3000, Now.AddMinutes(1)),
             Check(ServiceState.Outage, 0, Now.AddMinutes(2)), Check(ServiceState.Operational, 1, Now.AddMinutes(3))]);

        Assert.Equal(75, StatusTimeline.Uptime([day]));
        Assert.Null(StatusTimeline.Uptime([]));
    }

    [Fact]
    public void Events_ListRunsOfThreeOrMoreBadChecks_NewestFirst()
    {
        var checks = new List<StatusCheck>();
        void Add(ServiceState state, int minute, StatusComponent component = StatusComponent.Ivao) =>
            checks.Add(Check(state, 1, Now.AddMinutes(minute), component));

        Add(ServiceState.Degraded, -60); Add(ServiceState.Outage, -59); Add(ServiceState.Degraded, -58); Add(ServiceState.Operational, -57);
        Add(ServiceState.Degraded, -40); Add(ServiceState.Operational, -39);
        Add(ServiceState.Degraded, -3); Add(ServiceState.Degraded, -2); Add(ServiceState.Degraded, -1);
        Add(ServiceState.Degraded, -50, StatusComponent.Api);

        var events = StatusTimeline.Events(checks);

        Assert.Equal(2, events.Count);
        Assert.Equal(new StatusEventResponse(StatusComponent.Ivao, ServiceState.Degraded, Now.AddMinutes(-3), null), events[0]);
        Assert.Equal(new StatusEventResponse(StatusComponent.Ivao, ServiceState.Outage, Now.AddMinutes(-60), Now.AddMinutes(-57)), events[1]);
    }
}