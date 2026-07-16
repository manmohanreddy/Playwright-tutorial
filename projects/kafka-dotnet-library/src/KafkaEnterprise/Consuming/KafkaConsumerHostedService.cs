using System.Diagnostics;
using System.Text;
using Confluent.Kafka;
using KafkaEnterprise.Abstractions.Messages;
using KafkaEnterprise.Abstractions.Options;
using KafkaEnterprise.Abstractions.Serialization;
using KafkaEnterprise.Resilience;
using KafkaEnterprise.Serialization;
using KafkaEnterprise.Telemetry;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Polly;

namespace KafkaEnterprise.Consuming;

/// <summary>
/// Long-running <see cref="BackgroundService"/> that subscribes to the configured topics, dispatches each
/// message to the registered <see cref="IMessageHandler{TKey,TValue}"/> with retry/backoff, commits the
/// offset only after successful (or dead-lettered) processing, and gracefully drains on shutdown.
/// </summary>
/// <remarks>
/// Delivery semantics are at-least-once: offsets are committed synchronously after the handler completes,
/// so a crash between handling and commit can redeliver a message. Handlers must be idempotent.
/// A message that keeps failing after <see cref="KafkaConsumerOptions.MaxRetryAttempts"/> retries is
/// dead-lettered (or, if the DLQ is disabled, logged as critical) and the offset is still committed so a
/// single poison message cannot block the partition indefinitely.
/// </remarks>
public sealed class KafkaConsumerHostedService<TKey, TValue> : BackgroundService
{
    private readonly KafkaConsumerOptions _options;
    private readonly IMessageHandler<TKey, TValue> _handler;
    private readonly IDeadLetterPublisher<TKey, TValue>? _deadLetterPublisher;
    private readonly ILogger<KafkaConsumerHostedService<TKey, TValue>> _logger;
    private readonly ResiliencePipeline _retryPipeline;
    private readonly IConsumer<TKey, TValue> _consumer;

    public KafkaConsumerHostedService(
        IOptions<KafkaConsumerOptions> options,
        IMessageSerializer<TKey> keySerializer,
        IMessageSerializer<TValue> valueSerializer,
        IMessageHandler<TKey, TValue> handler,
        ILogger<KafkaConsumerHostedService<TKey, TValue>> logger,
        IDeadLetterPublisher<TKey, TValue>? deadLetterPublisher = null)
    {
        _options = options.Value;
        _options.Validate();
        _handler = handler;
        _deadLetterPublisher = deadLetterPublisher;
        _logger = logger;

        var config = KafkaConfigFactory.CreateConsumerConfig(_options);
        _consumer = new ConsumerBuilder<TKey, TValue>(config)
            .SetKeyDeserializer(new ConfluentSerializerAdapter<TKey>(keySerializer))
            .SetValueDeserializer(new ConfluentSerializerAdapter<TValue>(valueSerializer))
            .SetErrorHandler((_, error) =>
                _logger.LogError(
                    "Kafka consumer error (fatal: {IsFatal}, code: {Code}): {Reason}",
                    error.IsFatal, error.Code, error.Reason))
            .SetPartitionsAssignedHandler((_, partitions) =>
                _logger.LogInformation("Partitions assigned: {Partitions}", string.Join(", ", partitions)))
            .SetPartitionsRevokedHandler((_, partitions) =>
                _logger.LogInformation("Partitions revoked: {Partitions}", string.Join(", ", partitions)))
            .Build();

        _retryPipeline = ResiliencePolicies.CreateHandlerPipeline(_options.MaxRetryAttempts, _options.RetryBackoffMs, _logger);
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _consumer.Subscribe(_options.Topics);
        _logger.LogInformation(
            "Kafka consumer for group {GroupId} subscribed to topics: {Topics}",
            _options.GroupId, string.Join(", ", _options.Topics));

        try
        {
            while (!stoppingToken.IsCancellationRequested)
            {
                ConsumeResult<TKey, TValue>? consumeResult;
                try
                {
                    // Consume(TimeSpan) is a blocking librdkafka call; run it off the async pool so it
                    // cooperates with the host's shutdown token instead of stalling ExecuteAsync.
                    consumeResult = await Task.Run(() => _consumer.Consume(TimeSpan.FromSeconds(1)), stoppingToken)
                        .ConfigureAwait(false);
                }
                catch (ConsumeException ex)
                {
                    _logger.LogError(ex, "Error consuming from Kafka: {Reason}", ex.Error.Reason);
                    continue;
                }

                if (consumeResult is null || consumeResult.IsPartitionEOF)
                {
                    continue;
                }

                await ProcessMessageAsync(consumeResult, stoppingToken).ConfigureAwait(false);
            }
        }
        finally
        {
            _consumer.Close();
        }
    }

    private async Task ProcessMessageAsync(ConsumeResult<TKey, TValue> consumeResult, CancellationToken stoppingToken)
    {
        using var activity = StartConsumerActivity(consumeResult);
        var stopwatch = Stopwatch.StartNew();

        try
        {
            await _retryPipeline.ExecuteAsync(
                static async (state, ct) => await state.Handler.HandleAsync(state.Result, ct).ConfigureAwait(false),
                (Handler: _handler, Result: consumeResult),
                stoppingToken).ConfigureAwait(false);

            _consumer.Commit(consumeResult);
            KafkaDiagnostics.MessagesConsumed.Add(1, new KeyValuePair<string, object?>("topic", consumeResult.Topic));
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            activity?.SetStatus(ActivityStatusCode.Error, ex.Message);
            KafkaDiagnostics.MessagesHandlerFailed.Add(1, new KeyValuePair<string, object?>("topic", consumeResult.Topic));
            await HandleExhaustedRetriesAsync(consumeResult, ex, stoppingToken).ConfigureAwait(false);
        }
        finally
        {
            KafkaDiagnostics.ProcessingDurationMs.Record(
                stopwatch.Elapsed.TotalMilliseconds, new KeyValuePair<string, object?>("topic", consumeResult.Topic));
        }
    }

    private async Task HandleExhaustedRetriesAsync(ConsumeResult<TKey, TValue> consumeResult, Exception exception, CancellationToken stoppingToken)
    {
        _logger.LogError(
            exception,
            "Handler permanently failed for {Topic} [partition {Partition}, offset {Offset}] after {Attempts} attempts",
            consumeResult.Topic, consumeResult.Partition.Value, consumeResult.Offset.Value, _options.MaxRetryAttempts + 1);

        if (_options.EnableDeadLetterQueue && _deadLetterPublisher is not null)
        {
            await _deadLetterPublisher.PublishAsync(consumeResult, exception, stoppingToken).ConfigureAwait(false);
        }
        else
        {
            _logger.LogCritical(
                exception,
                "Dead-letter queue disabled: message from {Topic} [partition {Partition}, offset {Offset}] is being skipped and its offset committed",
                consumeResult.Topic, consumeResult.Partition.Value, consumeResult.Offset.Value);
        }

        // Commit even on permanent failure: a single poison message must not block the partition forever.
        // Operators are expected to alert on kafka.messages.dead_lettered / handler_failed metrics.
        _consumer.Commit(consumeResult);
    }

    private static Activity? StartConsumerActivity(ConsumeResult<TKey, TValue> consumeResult)
    {
        ActivityContext parentContext = default;
        var traceparent = consumeResult.Message.Headers?.FirstOrDefault(h => h.Key == "traceparent");
        if (traceparent is not null)
        {
            var value = Encoding.UTF8.GetString(traceparent.GetValueBytes());
            ActivityContext.TryParse(value, null, out parentContext);
        }

        var activity = KafkaDiagnostics.ActivitySource.StartActivity(
            $"{consumeResult.Topic} process", ActivityKind.Consumer, parentContext);

        activity?.SetTag("messaging.system", "kafka");
        activity?.SetTag("messaging.destination.name", consumeResult.Topic);
        activity?.SetTag("messaging.kafka.partition", consumeResult.Partition.Value);
        activity?.SetTag("messaging.kafka.offset", consumeResult.Offset.Value);
        return activity;
    }

    public override void Dispose()
    {
        _consumer.Dispose();
        base.Dispose();
    }
}
