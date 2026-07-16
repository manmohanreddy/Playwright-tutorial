using Confluent.Kafka;

namespace KafkaEnterprise.Abstractions.Messages;

/// <summary>
/// Application-provided business logic for a consumed message. Register an implementation per
/// (TKey, TValue) pair with <c>AddKafkaConsumer</c>; the hosted consumer service invokes it for every
/// message and handles retry, offset commit, and dead-lettering around it.
/// </summary>
/// <remarks>
/// Throw to signal failure — the consumer will retry with backoff up to the configured attempt count and
/// then route the message to the dead-letter topic. Do not swallow exceptions you want retried.
/// </remarks>
public interface IMessageHandler<TKey, TValue>
{
    Task HandleAsync(ConsumeResult<TKey, TValue> message, CancellationToken cancellationToken);
}
