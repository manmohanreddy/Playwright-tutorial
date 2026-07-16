using Confluent.Kafka;
using KafkaEnterprise.Abstractions.Options;

namespace KafkaEnterprise;

/// <summary>Translates our strongly-typed options into the Confluent.Kafka client config objects.</summary>
internal static class KafkaConfigFactory
{
    public static ProducerConfig CreateProducerConfig(KafkaProducerOptions options)
    {
        var config = new ProducerConfig
        {
            BootstrapServers = options.BootstrapServers,
            ClientId = string.IsNullOrWhiteSpace(options.ClientId) ? null : options.ClientId,
            Acks = ParseAcks(options.Acks),
            EnableIdempotence = options.EnableIdempotence,
            MessageTimeoutMs = options.MessageTimeoutMs,
            MessageSendMaxRetries = options.MessageSendMaxRetries,
            RetryBackoffMs = options.RetryBackoffMs,
            MaxInFlight = options.MaxInFlightRequestsPerConnection,
            LingerMs = options.LingerMs,
            CompressionType = ParseCompressionType(options.CompressionType),
            TransactionalId = options.TransactionalId,
        };

        ApplySecurity(config, options);
        return config;
    }

    /// <summary>Producer config used solely to publish permanently-failed messages to a dead-letter topic.</summary>
    public static ProducerConfig CreateDeadLetterProducerConfig(KafkaConsumerOptions options)
    {
        var config = new ProducerConfig
        {
            BootstrapServers = options.BootstrapServers,
            ClientId = string.IsNullOrWhiteSpace(options.ClientId) ? null : $"{options.ClientId}-dlq",
            Acks = Acks.All,
            EnableIdempotence = true,
        };

        ApplySecurity(config, options);
        return config;
    }

    public static ConsumerConfig CreateConsumerConfig(KafkaConsumerOptions options)
    {
        var config = new ConsumerConfig
        {
            BootstrapServers = options.BootstrapServers,
            ClientId = string.IsNullOrWhiteSpace(options.ClientId) ? null : options.ClientId,
            GroupId = options.GroupId,
            AutoOffsetReset = ParseAutoOffsetReset(options.AutoOffsetReset),
            SessionTimeoutMs = options.SessionTimeoutMs,
            MaxPollIntervalMs = options.MaxPollIntervalMs,
            // Offsets are committed manually by the hosted consumer only after a message is fully
            // processed (or dead-lettered) -- this is what makes at-least-once delivery correct.
            EnableAutoCommit = false,
            EnableAutoOffsetStore = false,
        };

        ApplySecurity(config, options);
        return config;
    }

    private static void ApplySecurity(ClientConfig config, KafkaClientOptions options)
    {
        config.SecurityProtocol = ParseSecurityProtocol(options.SecurityProtocol);

        if (!string.IsNullOrWhiteSpace(options.SaslMechanism))
        {
            config.SaslMechanism = ParseSaslMechanism(options.SaslMechanism);
            config.SaslUsername = options.SaslUsername;
            config.SaslPassword = options.SaslPassword;
        }

        if (!string.IsNullOrWhiteSpace(options.SslCaLocation))
        {
            config.SslCaLocation = options.SslCaLocation;
        }
    }

    private static Acks ParseAcks(string value) => value.Trim().ToLowerInvariant() switch
    {
        "all" or "-1" => Acks.All,
        "leader" or "1" => Acks.Leader,
        "none" or "0" => Acks.None,
        _ => throw new InvalidOperationException($"Unsupported Acks value '{value}'. Expected 'all', 'leader' or 'none'."),
    };

    private static CompressionType ParseCompressionType(string value) => value.Trim().ToLowerInvariant() switch
    {
        "none" => CompressionType.None,
        "gzip" => CompressionType.Gzip,
        "snappy" => CompressionType.Snappy,
        "lz4" => CompressionType.Lz4,
        "zstd" => CompressionType.Zstd,
        _ => throw new InvalidOperationException($"Unsupported CompressionType value '{value}'."),
    };

    private static SecurityProtocol ParseSecurityProtocol(string value) => value.Trim().ToLowerInvariant() switch
    {
        "plaintext" => SecurityProtocol.Plaintext,
        "ssl" => SecurityProtocol.Ssl,
        "sasl_plaintext" => SecurityProtocol.SaslPlaintext,
        "sasl_ssl" => SecurityProtocol.SaslSsl,
        _ => throw new InvalidOperationException($"Unsupported SecurityProtocol value '{value}'."),
    };

    private static SaslMechanism ParseSaslMechanism(string value) => value.Trim().ToUpperInvariant() switch
    {
        "PLAIN" => SaslMechanism.Plain,
        "SCRAM-SHA-256" => SaslMechanism.ScramSha256,
        "SCRAM-SHA-512" => SaslMechanism.ScramSha512,
        "GSSAPI" => SaslMechanism.Gssapi,
        "OAUTHBEARER" => SaslMechanism.OAuthBearer,
        _ => throw new InvalidOperationException($"Unsupported SaslMechanism value '{value}'."),
    };

    private static AutoOffsetReset ParseAutoOffsetReset(string value) => value.Trim().ToLowerInvariant() switch
    {
        "earliest" => AutoOffsetReset.Earliest,
        "latest" => AutoOffsetReset.Latest,
        _ => throw new InvalidOperationException($"Unsupported AutoOffsetReset value '{value}'. Expected 'earliest' or 'latest'."),
    };
}
