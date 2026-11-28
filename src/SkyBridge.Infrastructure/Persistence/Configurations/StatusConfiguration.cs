using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SkyBridge.Domain.Status;

namespace SkyBridge.Infrastructure.Persistence.Configurations;

internal sealed class StatusCheckConfiguration : IEntityTypeConfiguration<StatusCheck>
{
    public void Configure(EntityTypeBuilder<StatusCheck> builder)
    {
        builder.HasKey(c => c.Id);
        builder.HasIndex(c => c.CheckedAtUtc);
    }
}

internal sealed class StatusDayConfiguration : IEntityTypeConfiguration<StatusDay>
{
    public void Configure(EntityTypeBuilder<StatusDay> builder)
    {
        builder.HasKey(d => new { d.Component, d.Date });
        builder.Ignore(d => d.State);
    }
}