namespace KafkaEnterprise.Abstractions.Options;

/// <summary>
/// Configuration for a resilient, idempotent Kafka producer.
/// </summary>
public sealed class KafkaProducerOptions : KafkaClientOptions
{
    /// <summary>Configuration section name used by <c>IConfiguration.GetSection</c> when binding from appsettings.</summary>
    public const string SectionName = "Kafka:Producer";

    /// <summary>
    /// Acknowledgement level required before a produce call is considered successful.
    /// "all" (a.k.a. -1) is the durable, enterprise-recommended default: the leader waits for all in-sync replicas.
    /// </summary>
    public string Acks { get; set; } = "all";

    /// <summary>
    /// Enables the idempotent producer, which prevents duplicate messages on broker-side retries.
    /// Should remain true in production; combined with Acks=all this guarantees exactly-once delivery per partition.
    /// </summary>
    public bool EnableIdempotence { get; set; } = true;

    /// <summary>Maximum time a produced message may remain unacknowledged before the client gives up.</summary>
    public int MessageTimeoutMs { get; set; } = 30_000;

    /// <summary>Number of produce retries performed by the underlying client before surfacing an error.</summary>
    public int MessageSendMaxRetries { get; set; } = 5;

    /// <summary>Delay between broker-side retries.</summary>
    public int RetryBackoffMs { get; set; } = 250;

    /// <summary>
    /// Caps how many produce requests may be in flight per broker connection while idempotence is enabled
    /// (must be &lt;= 5 to preserve ordering guarantees per the Kafka idempotent-producer contract).
    /// </summary>
    public int MaxInFlightRequestsPerConnection { get; set; } = 5;

    /// <summary>Batches messages for this many milliseconds to improve throughput at the cost of added latency.</summary>
    public int LingerMs { get; set; } = 5;

    /// <summary>Wire compression codec: "none", "gzip", "snappy", "lz4" or "zstd".</summary>
    public string CompressionType { get; set; } = "snappy";

    /// <summary>
    /// Set to enable transactional (exactly-once) production. Must be unique per producer instance/process.
    /// Leave null for the common at-least-once idempotent producer.
    /// </summary>
    public string? TransactionalId { get; set; }

    /// <inheritdoc />
    public override void Validate()
    {
        base.Validate();

        if (MaxInFlightRequestsPerConnection > 5 && EnableIdempotence)
        {
            throw new InvalidOperationException(
                $"{nameof(MaxInFlightRequestsPerConnection)} must be <= 5 when {nameof(EnableIdempotence)} is true.");
        }
    }
}
