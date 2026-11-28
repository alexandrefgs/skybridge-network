namespace SkyBridge.Domain.Status;

public sealed class StatusDay
{
    private StatusDay() { }

    public StatusComponent Component { get; private set; }
    public DateOnly Date { get; private set; }
    public int Checks { get; private set; }
    public int Degraded { get; private set; }
    public int Outages { get; private set; }
    public int AverageMs { get; private set; }

    public ServiceState State => StatusRules.DayState(Degraded, Outages);

    public static StatusDay Summarize(StatusComponent component, DateOnly date, IReadOnlyCollection<StatusCheck> checks)
    {
        if (checks.Count == 0)
            throw new ArgumentException("A day needs at least one check.", nameof(checks));
        if (checks.Any(c => c.Component != component || DateOnly.FromDateTime(c.CheckedAtUtc) != date))
            throw new ArgumentException("Every check must belong to the component and the day.", nameof(checks));

        return new StatusDay
        {
            Component = component,
            Date = date,
            Checks = checks.Count,
            Degraded = checks.Count(c => c.State == ServiceState.Degraded),
            Outages = checks.Count(c => c.State == ServiceState.Outage),
            AverageMs = (int)Math.Round(checks.Where(c => c.State != ServiceState.Outage).Select(c => (double)c.ResponseMs).DefaultIfEmpty(0).Average())
        };
    }
}