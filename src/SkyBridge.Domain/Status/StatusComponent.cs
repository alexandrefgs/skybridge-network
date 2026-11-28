namespace SkyBridge.Domain.Status;

public enum StatusComponent
{
    Api = 1,
    Database = 2,
    Vatsim = 3,
    Ivao = 4,
    SimBrief = 5
}

public enum ServiceState
{
    Operational = 1,
    Degraded = 2,
    Outage = 3
}