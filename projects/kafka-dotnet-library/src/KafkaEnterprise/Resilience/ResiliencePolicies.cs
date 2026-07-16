using Confluent.Kafka;
using Microsoft.Extensions.Logging;
using Polly;
using Polly.Retry;

namespace KafkaEnterprise.Resilience;

/// <summary>
/// Factory for the Polly resilience pipelines used by the producer and consumer. Centralizing policy
/// construction keeps retry/backoff behavior consistent and independently testable.
/// </summary>
internal static class ResiliencePolicies
{
    /// <summary>
    /// Retries produce calls that fail with a broker-reported retriable error (e.g. transient leader
    /// election, request timeout). Non-retriable errors (e.g. message too large, auth failure) fail fast.
    /// </summary>
    public static ResiliencePipeline<DeliveryResult<TKey, TValue>> CreateProducerPipeline<TKey, TValue>(
        int maxRetryAttempts, int baseDelayMs, ILogger logger)
    {
        return new ResiliencePipelineBuilder<DeliveryResult<TKey, TValue>>()
            .AddRetry(new RetryStrategyOptions<DeliveryResult<TKey, TValue>>
            {
                MaxRetryAttempts = maxRetryAttempts,
                BackoffType = DelayBackoffType.Exponential,
                Delay = TimeSpan.FromMilliseconds(baseDelayMs),
                // Confluent's Error type does not expose a retriable flag directly; IsFatal is the
                // client's own signal that the producer is unusable and retrying would be pointless
                // (e.g. authentication failure). Everything else (timeouts, leader-not-available, etc.)
                // is treated as transient and retried.
                ShouldHandle = new PredicateBuilder<DeliveryResult<TKey, TValue>>()
                    .Handle<ProduceException<TKey, TValue>>(ex => !ex.Error.IsFatal),
                OnRetry = args =>
                {
                    logger.LogWarning(
                        args.Outcome.Exception,
                        "Retrying Kafka produce (attempt {Attempt}) after {Delay}ms",
                        args.AttemptNumber + 1, args.RetryDelay.TotalMilliseconds);
                    return default;
                },
            })
            .Build();
    }

    /// <summary>
    /// Retries a message handler invocation with exponential backoff. Any exception is treated as
    /// retriable since business handlers can fail for many transient reasons (DB timeouts, downstream
    /// HTTP hiccups, etc.); after the configured attempts are exhausted the caller is responsible for
    /// dead-lettering.
    /// </summary>
    public static ResiliencePipeline CreateHandlerPipeline(int maxRetryAttempts, int baseDelayMs, ILogger logger)
    {
        return new ResiliencePipelineBuilder()
            .AddRetry(new RetryStrategyOptions
            {
                MaxRetryAttempts = maxRetryAttempts,
                BackoffType = DelayBackoffType.Exponential,
                Delay = TimeSpan.FromMilliseconds(baseDelayMs),
                OnRetry = args =>
                {
                    logger.LogWarning(
                        args.Outcome.Exception,
                        "Retrying Kafka message handler (attempt {Attempt}) after {Delay}ms",
                        args.AttemptNumber + 1, args.RetryDelay.TotalMilliseconds);
                    return default;
                },
            })
            .Build();
    }
}
