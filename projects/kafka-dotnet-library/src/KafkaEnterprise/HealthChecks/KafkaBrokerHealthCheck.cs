using Confluent.Kafka;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace KafkaEnterprise.HealthChecks;

/// <summary>
/// Reports "Healthy" when the configured Kafka cluster responds to a metadata request within the timeout,
/// and "Unhealthy" otherwise. Register via <c>AddKafkaProducer</c>/<c>AddKafkaConsumer</c> (which wire this
/// up automatically) so <c>/health</c> reflects real broker connectivity, not just process liveness.
/// </summary>
public sealed class KafkaBrokerHealthCheck : IHealthCheck
{
    private readonly string _bootstrapServers;
    private readonly TimeSpan _timeout;

    public KafkaBrokerHealthCheck(string bootstrapServers, TimeSpan? timeout = null)
    {
        _bootstrapServers = bootstrapServers;
        _timeout = timeout ?? TimeSpan.FromSeconds(5);
    }

    public Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken = default)
    {
        try
        {
            using var admin = new AdminClientBuilder(new AdminClientConfig { BootstrapServers = _bootstrapServers }).Build();
            var metadata = admin.GetMetadata(_timeout);

            return Task.FromResult(metadata.Brokers.Count > 0
                ? HealthCheckResult.Healthy($"Connected to {metadata.Brokers.Count} broker(s).")
                : HealthCheckResult.Unhealthy("No brokers reported by cluster metadata."));
        }
        catch (Exception ex)
        {
            return Task.FromResult(HealthCheckResult.Unhealthy("Failed to reach Kafka cluster.", ex));
        }
    }
}
