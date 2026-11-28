using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SkyBridge.Application.Status;
using SkyBridge.Domain.Status;
using SkyBridge.Infrastructure.Persistence;
using SkyBridge.IntegrationTests.Infrastructure;

namespace SkyBridge.IntegrationTests;

[Collection(ApiCollection.Name)]
public class StatusTests(SkyBridgeApiFactory factory)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };
    private readonly HttpClient _client = factory.CreateClient();

    [Fact]
    public async Task Status_ShowsTheLatestCheckOfEachComponent()
    {
        FakeStatusProbe.Results[StatusComponent.Ivao] = new ProbeResult(ServiceState.Degraded, 2900);
        FakeStatusProbe.Results[StatusComponent.SimBrief] = null;
        try
        {
            await RunChecksAsync();

            var status = await StatusAsync();
            var ivao = status.Components.Single(c => c.Component == StatusComponent.Ivao);
            var simBrief = status.Components.Single(c => c.Component == StatusComponent.SimBrief);
            var api = status.Components.Single(c => c.Component == StatusComponent.Api);

            Assert.Equal(ServiceState.Outage, status.Overall);
            Assert.Equal(("test-version", "Test region"), (status.Version, status.Region));
            Assert.NotNull(status.CheckedAtUtc);
            Assert.Equal(5, status.Components.Count);
            Assert.Equal((ServiceState.Degraded, (int?)2900), (ivao.State, ivao.ResponseMs));
            Assert.Equal((ServiceState.Outage, (int?)null), (simBrief.State, simBrief.ResponseMs));
            Assert.Equal((ServiceState.Operational, (int?)10), (api.State, api.ResponseMs));
            Assert.Equal(90, api.Days.Count);
            Assert.Equal(ServiceState.Operational, api.Days[^1].State);
            Assert.NotEmpty(api.Last24Hours);
            Assert.Equal(100, api.UptimePercent);
        }
        finally
        {
            FakeStatusProbe.Results.Clear();
        }
    }

    [Fact]
    public async Task Monitor_SummarizesFinishedDays_AndForgetsOldData()
    {
        var now = DateTime.UtcNow;
        var yesterday = DateOnly.FromDateTime(now).AddDays(-1);
        var yesterdayNoon = yesterday.ToDateTime(new TimeOnly(12, 0), DateTimeKind.Utc);
        var ancient = now.AddDays(-3);
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<SkyBridgeDbContext>();
            db.StatusChecks.AddRange(Enumerable.Range(0, 6)
                .Select(i => StatusCheck.Create(StatusComponent.Vatsim, ServiceState.Outage, 0, yesterdayNoon.AddMinutes(i))));
            db.StatusChecks.Add(StatusCheck.Create(StatusComponent.Vatsim, ServiceState.Operational, 50, yesterdayNoon.AddMinutes(6)));
            db.StatusChecks.Add(StatusCheck.Create(StatusComponent.Database, ServiceState.Operational, 5, ancient));
            await db.SaveChangesAsync();
        }

        await RunChecksAsync();

        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<SkyBridgeDbContext>();
            var day = await db.StatusDays.SingleAsync(d => d.Component == StatusComponent.Vatsim && d.Date == yesterday);
            Assert.Equal((7, 6, ServiceState.Outage), (day.Checks, day.Outages, day.State));
            Assert.False(await db.StatusChecks.AnyAsync(c => c.CheckedAtUtc <= ancient));
        }

        var status = await StatusAsync();
        var vatsim = status.Components.Single(c => c.Component == StatusComponent.Vatsim);
        Assert.Equal(ServiceState.Outage, vatsim.Days[^2].State);
        Assert.Contains(status.Events, e => e.Component == StatusComponent.Vatsim && e.State == ServiceState.Outage
            && e.StartedAtUtc == yesterdayNoon && e.EndedAtUtc == yesterdayNoon.AddMinutes(6));
    }

    private async Task RunChecksAsync()
    {
        using var scope = factory.Services.CreateScope();
        await scope.ServiceProvider.GetRequiredService<IStatusMonitor>().RunAsync(CancellationToken.None);
    }

    private async Task<StatusResponse> StatusAsync()
    {
        var response = await _client.GetAsync("/api/public/status");
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<StatusResponse>(Json))!;
    }
}