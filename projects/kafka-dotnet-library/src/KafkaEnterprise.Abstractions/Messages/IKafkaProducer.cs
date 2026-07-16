using Confluent.Kafka;

namespace KafkaEnterprise.Abstractions.Messages;

/// <summary>
/// Publishes strongly-typed messages to Kafka with built-in resilience (retry/backoff on transient broker
/// errors) and observability (tracing + metrics). One instance is safe to share across the app; it is
/// registered as a singleton by the DI extensions.
/// </summary>
/// <typeparam name="TKey">Message key CLR type. Use <see cref="Ignore"/>/<see cref="Null"/> or <c>string</c> when unkeyed.</typeparam>
/// <typeparam name="TValue">Message value (payload) CLR type.</typeparam>
public interface IKafkaProducer<TKey, TValue>
{
    /// <summary>
    /// Publishes a message and asynchronously awaits the broker's delivery acknowledgement.
    /// Throws <see cref="ProduceException{TKey,TValue}"/> for non-retriable failures after all retries are exhausted.
    /// </summary>
    /// <param name="topic">Destination topic.</param>
    /// <param name="key">Partitioning key. Messages with the same key land on the same partition, preserving order.</param>
    /// <param name="value">Message payload.</param>
    /// <param name="headers">Optional message headers (e.g. correlation id, trace context, event type).</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    Task<DeliveryResult<TKey, TValue>> ProduceAsync(
        string topic,
        TKey key,
        TValue value,
        IReadOnlyDictionary<string, string>? headers = null,
        CancellationToken cancellationToken = default);
}
