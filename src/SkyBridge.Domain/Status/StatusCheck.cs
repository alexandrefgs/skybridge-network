namespace SkyBridge.Domain.Status;

public sealed class StatusCheck
{
    private StatusCheck() { }

    public long Id { get; private set; }
    public StatusComponent Component { get; private set; }
    public ServiceState State { get; private set; }
    public int ResponseMs { get; private set; }
    public DateTime CheckedAtUtc { get; private set; }

    public static StatusCheck Create(StatusComponent component, ServiceState state, int responseMs, DateTime checkedAtUtc)
    {
        if (!Enum.IsDefined(component))
            throw new ArgumentOutOfRangeException(nameof(component), "Unknown component.");
        if (!Enum.IsDefined(state))
            throw new ArgumentOutOfRangeException(nameof(state), "Unknown state.");
        ArgumentOutOfRangeException.ThrowIfNegative(responseMs);

        return new StatusCheck { Component = component, State = state, ResponseMs = responseMs, CheckedAtUtc = checkedAtUtc };
    }
}