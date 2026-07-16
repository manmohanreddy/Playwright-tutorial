namespace KafkaEnterprise.Abstractions.Options;

/// <summary>
/// Configuration for a resilient Kafka consumer with manual offset commits, retry, and dead-letter handling.
/// </summary>
public sealed class KafkaConsumerOptions : KafkaClientOptions
{
    /// <summary>Configuration section name used by <c>IConfiguration.GetSection</c> when binding from appsettings.</summary>
    public const string SectionName = "Kafka:Consumer";

    /// <summary>Consumer group identifier. Required — determines partition assignment and offset tracking.</summary>
    public string GroupId { get; set; } = string.Empty;

    /// <summary>Topics this consumer subscribes to.</summary>
    public IReadOnlyList<string> Topics { get; set; } = Array.Empty<string>();

    /// <summary>Where to start reading when no committed offset exists: "earliest" or "latest".</summary>
    public string AutoOffsetReset { get; set; } = "earliest";

    /// <summary>Broker-side heartbeat timeout before the consumer is evicted from the group.</summary>
    public int SessionTimeoutMs { get; set; } = 45_000;

    /// <summary>Maximum time between successive polls before the broker considers the consumer stuck and rebalances.</summary>
    public int MaxPollIntervalMs { get; set; } = 300_000;

    /// <summary>
    /// Number of times a message handler is retried (with backoff) before the message is routed to the
    /// dead-letter topic. Set to 0 to send straight to the DLQ on first failure.
    /// </summary>
    public int MaxRetryAttempts { get; set; } = 3;

    /// <summary>Base delay for exponential backoff between handler retry attempts.</summary>
    public int RetryBackoffMs { get; set; } = 200;

    /// <summary>
    /// Enables publishing permanently-failed messages to <c>{topic}{DeadLetterTopicSuffix}</c> instead of
    /// blocking the partition or silently dropping data.
    /// </summary>
    public bool EnableDeadLetterQueue { get; set; } = true;

    /// <summary>Suffix appended to the source topic name to derive the dead-letter topic.</summary>
    public string DeadLetterTopicSuffix { get; set; } = ".DLQ";

    /// <inheritdoc />
    public override void Validate()
    {
        base.Validate();

        if (string.IsNullOrWhiteSpace(GroupId))
        {
            throw new InvalidOperationException($"{nameof(GroupId)} must be configured.");
        }

        if (Topics.Count == 0)
        {
            throw new InvalidOperationException($"{nameof(Topics)} must contain at least one topic.");
        }

        if (MaxRetryAttempts < 0)
        {
            throw new InvalidOperationException($"{nameof(MaxRetryAttempts)} cannot be negative.");
        }
    }
}
