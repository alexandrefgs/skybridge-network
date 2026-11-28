using SkyBridge.Domain.Status;

namespace SkyBridge.UnitTests.Status;

public class StatusRulesTests
{
    private static readonly DateTime Noon = new(2026, 11, 28, 12, 0, 0, DateTimeKind.Utc);

    [Theory]
    [InlineData(true, 40, ServiceState.Operational)]
    [InlineData(true, 2000, ServiceState.Operational)]
    [InlineData(true, 2001, ServiceState.Degraded)]
    [InlineData(false, 120, ServiceState.Outage)]
    public void FromResponse_UsesReachabilityAndSpeed(bool reachable, int ms, ServiceState expected) =>
        Assert.Equal(expected, StatusRules.FromResponse(reachable, ms));

    [Theory]
    [InlineData(0, 0, ServiceState.Operational)]
    [InlineData(4, 0, ServiceState.Operational)]
    [InlineData(3, 2, ServiceState.Degraded)]
    [InlineData(0, 5, ServiceState.Outage)]
    public void DayState_NeedsFiveBadMinutes(int degraded, int outages, ServiceState expected) =>
        Assert.Equal(expected, StatusRules.DayState(degraded, outages));

    [Fact]
    public void Summarize_CountsTheDay_AndAveragesOnlyTheAnsweredChecks()
    {
        var checks = new[]
        {
            StatusCheck.Create(StatusComponent.Ivao, ServiceState.Operational, 100, Noon),
            StatusCheck.Create(StatusComponent.Ivao, ServiceState.Degraded, 2500, Noon.AddMinutes(1)),
            StatusCheck.Create(StatusComponent.Ivao, ServiceState.Outage, 10000, Noon.AddMinutes(2))
        };

        var day = StatusDay.Summarize(StatusComponent.Ivao, new DateOnly(2026, 11, 28), checks);

        Assert.Equal((3, 1, 1, 1300, ServiceState.Operational), (day.Checks, day.Degraded, day.Outages, day.AverageMs, day.State));
    }

    [Fact]
    public void Summarize_RejectsChecksFromAnotherDayOrComponent()
    {
        var check = StatusCheck.Create(StatusComponent.Api, ServiceState.Operational, 10, Noon);

        Assert.Throws<ArgumentException>(() => StatusDay.Summarize(StatusComponent.Api, new DateOnly(2026, 11, 27), [check]));
        Assert.Throws<ArgumentException>(() => StatusDay.Summarize(StatusComponent.Database, new DateOnly(2026, 11, 28), [check]));
        Assert.Throws<ArgumentException>(() => StatusDay.Summarize(StatusComponent.Api, new DateOnly(2026, 11, 28), []));
    }

    [Fact]
    public void Create_RejectsUnknownValues()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => StatusCheck.Create((StatusComponent)99, ServiceState.Operational, 1, Noon));
        Assert.Throws<ArgumentOutOfRangeException>(() => StatusCheck.Create(StatusComponent.Api, ServiceState.Operational, -1, Noon));
    }
}