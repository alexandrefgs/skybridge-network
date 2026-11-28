namespace SkyBridge.Domain.Status;

public static class StatusRules
{
    public const int SlowMs = 2000;
    public const int BadMinutesPerDay = 5;

    public static ServiceState FromResponse(bool reachable, int responseMs) =>
        !reachable ? ServiceState.Outage : responseMs > SlowMs ? ServiceState.Degraded : ServiceState.Operational;

    public static ServiceState DayState(int degraded, int outages) =>
        outages >= BadMinutesPerDay ? ServiceState.Outage
        : degraded + outages >= BadMinutesPerDay ? ServiceState.Degraded
        : ServiceState.Operational;

    public static ServiceState Worst(IEnumerable<ServiceState> states) =>
        states.DefaultIfEmpty(ServiceState.Operational).Max();
}