using System.Text;
using Confluent.Kafka;
using KafkaEnterprise.Abstractions.Messages;
using KafkaEnterprise.Abstractions.Options;
using KafkaEnterprise.Abstractions.Serialization;
using KafkaEnterprise.Serialization;
using KafkaEnterprise.Telemetry;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace KafkaEnterprise.Consuming;

/// <summary>
/// Default <see cref="IDeadLetterPublisher{TKey,TValue}"/>. Republishes a permanently-failed message to
/// <c>{originalTopic}{DeadLetterTopicSuffix}</c>, preserving the original headers and key, and adding
/// diagnostic headers describing why processing failed.
/// </summary>
public sealed class DeadLetterPublisher<TKey, TValue> : IDeadLetterPublisher<TKey, TValue>, IAsyncDisposable
{
    private readonly IProducer<TKey, TValue> _producer;
    private readonly KafkaConsumerOptions _options;
    private readonly ILogger<DeadLetterPublisher<TKey, TValue>> _logger;

    public DeadLetterPublisher(
        IOptions<KafkaConsumerOptions> options,
        IMessageSerializer<TKey> keySerializer,
        IMessageSerializer<TValue> valueSerializer,
        ILogger<DeadLetterPublisher<TKey, TValue>> logger)
    {
        _options = options.Value;
        _logger = logger;

        var config = KafkaConfigFactory.CreateDeadLetterProducerConfig(_options);
        _producer = new ProducerBuilder<TKey, TValue>(config)
            .SetKeySerializer(new ConfluentSerializerAdapter<TKey>(keySerializer))
            .SetValueSerializer(new ConfluentSerializerAdapter<TValue>(valueSerializer))
            .Build();
    }

    public async Task PublishAsync(ConsumeResult<TKey, TValue> failedMessage, Exception exception, CancellationToken cancellationToken)
    {
        var dlqTopic = failedMessage.Topic + _options.DeadLetterTopicSuffix;

        var headers = failedMessage.Message.Headers ?? new Headers();
        headers.Add("x-dlq-exception-type", Encoding.UTF8.GetBytes(exception.GetType().FullName ?? exception.GetType().Name));
        headers.Add("x-dlq-exception-message", Encoding.UTF8.GetBytes(exception.Message));
        headers.Add("x-dlq-original-topic", Encoding.UTF8.GetBytes(failedMessage.Topic));
        headers.Add("x-dlq-original-partition", Encoding.UTF8.GetBytes(failedMessage.Partition.Value.ToString()));
        headers.Add("x-dlq-original-offset", Encoding.UTF8.GetBytes(failedMessage.Offset.Value.ToString()));
        headers.Add("x-dlq-failed-at-utc", Encoding.UTF8.GetBytes(DateTimeOffset.UtcNow.ToString("O")));

        var dlqMessage = new Message<TKey, TValue>
        {
            Key = failedMessage.Message.Key,
            Value = failedMessage.Message.Value,
            Headers = headers,
            Timestamp = Timestamp.Default,
        };

        try
        {
            await _producer.ProduceAsync(dlqTopic, dlqMessage, cancellationToken).ConfigureAwait(false);
            KafkaDiagnostics.MessagesDeadLettered.Add(1, new KeyValuePair<string, object?>("topic", failedMessage.Topic));
            _logger.LogWarning(
                exception,
                "Routed message from {Topic} [partition {Partition}, offset {Offset}] to dead-letter topic {DlqTopic}",
                failedMessage.Topic, failedMessage.Partition.Value, failedMessage.Offset.Value, dlqTopic);
        }
        catch (Exception publishException)
        {
            _logger.LogCritical(
                publishException,
                "Failed to publish to dead-letter topic {DlqTopic}; original failure: {OriginalError}",
                dlqTopic, exception.Message);
            throw;
        }
    }

    public async ValueTask DisposeAsync()
    {
        await Task.Run(() => _producer.Flush(TimeSpan.FromSeconds(10))).ConfigureAwait(false);
        _producer.Dispose();
    }
}
