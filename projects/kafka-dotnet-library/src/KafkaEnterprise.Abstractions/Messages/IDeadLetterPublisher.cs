using Confluent.Kafka;

namespace KafkaEnterprise.Abstractions.Messages;

/// <summary>
/// Routes messages that permanently failed processing (retry attempts exhausted) to a dead-letter topic
/// so the partition can keep making progress instead of blocking or silently dropping data.
/// </summary>
public interface IDeadLetterPublisher<TKey, TValue>
{
    Task PublishAsync(ConsumeResult<TKey, TValue> failedMessage, Exception exception, CancellationToken cancellationToken);
}
