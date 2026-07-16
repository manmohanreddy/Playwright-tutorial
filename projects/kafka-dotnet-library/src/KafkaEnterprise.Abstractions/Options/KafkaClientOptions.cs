namespace KafkaEnterprise.Abstractions.Options;

/// <summary>
/// Connection and security settings shared by producers and consumers.
/// </summary>
public abstract class KafkaClientOptions
{
    /// <summary>Comma-separated list of "host:port" broker addresses.</summary>
    public string BootstrapServers { get; set; } = string.Empty;

    /// <summary>Logical client identifier reported to the broker (used for quotas/ACLs and logging).</summary>
    public string ClientId { get; set; } = string.Empty;

    /// <summary>"plaintext", "ssl", "sasl_plaintext" or "sasl_ssl". Defaults to "plaintext" for local development.</summary>
    public string SecurityProtocol { get; set; } = "plaintext";

    /// <summary>SASL mechanism, e.g. "PLAIN", "SCRAM-SHA-256", "SCRAM-SHA-512". Only used when SecurityProtocol is SASL-based.</summary>
    public string? SaslMechanism { get; set; }

    /// <summary>SASL username. Prefer supplying this via a secret store / environment variable, never hard-coded.</summary>
    public string? SaslUsername { get; set; }

    /// <summary>SASL password. Prefer supplying this via a secret store / environment variable, never hard-coded.</summary>
    public string? SaslPassword { get; set; }

    /// <summary>Path to the CA certificate bundle used to verify the broker's TLS certificate.</summary>
    public string? SslCaLocation { get; set; }

    /// <summary>Validates the required fields. Throws <see cref="InvalidOperationException"/> when misconfigured.</summary>
    public virtual void Validate()
    {
        if (string.IsNullOrWhiteSpace(BootstrapServers))
        {
            throw new InvalidOperationException($"{GetType().Name}.{nameof(BootstrapServers)} must be configured.");
        }

        var isSasl = SecurityProtocol.Contains("sasl", StringComparison.OrdinalIgnoreCase);
        if (isSasl && (string.IsNullOrWhiteSpace(SaslMechanism) || string.IsNullOrWhiteSpace(SaslUsername) || string.IsNullOrWhiteSpace(SaslPassword)))
        {
            throw new InvalidOperationException(
                $"{GetType().Name}: SASL security protocols require {nameof(SaslMechanism)}, {nameof(SaslUsername)} and {nameof(SaslPassword)}.");
        }
    }
}
