using System.Diagnostics;
using Confluent.Kafka;
using KafkaEnterprise.Abstractions.Messages;
using KafkaEnterprise.Abstractions.Options;
using KafkaEnterprise.Abstractions.Serialization;
using KafkaEnterprise.Resilience;
using KafkaEnterprise.Serialization;
using KafkaEnterprise.Telemetry;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Polly;

namespace KafkaEnterprise.Producing;

/// <summary>
/// Default <see cref="IKafkaProducer{TKey,TValue}"/> implementation. Wraps a single long-lived
/// <see cref="IProducer{TKey,TValue}"/>, retries transient broker errors, and emits tracing/metrics for
/// every publish. Register via <c>services.AddKafkaProducer&lt;TKey,TValue&gt;(...)</c> rather than
/// constructing directly.
/// </summary>
public sealed class KafkaProducerService<TKey, TValue> : IKafkaProducer<TKey, TValue>, IAsyncDisposable
{
    private readonly IProducer<TKey, TValue> _producer;
    private readonly KafkaProducerOptions _options;
    private readonly ILogger<KafkaProducerService<TKey, TValue>> _logger;
    private readonly ResiliencePipeline<DeliveryResult<TKey, TValue>> _retryPipeline;

    public KafkaProducerService(
        IOptions<KafkaProducerOptions> options,
        IMessageSerializer<TKey> keySerializer,
        IMessageSerializer<TValue> valueSerializer,
        ILogger<KafkaProducerService<TKey, TValue>> logger)
    {
        _options = options.Value;
        _options.Validate();
        _logger = logger;

        var config = KafkaConfigFactory.CreateProducerConfig(_options);

        _producer = new ProducerBuilder<TKey, TValue>(config)
            .SetKeySerializer(new ConfluentSerializerAdapter<TKey>(keySerializer))
            .SetValueSerializer(new ConfluentSerializerAdapter<TValue>(valueSerializer))
            .SetErrorHandler((_, error) =>
                _logger.LogError(
                    "Kafka producer error (fatal: {IsFatal}, code: {Code}): {Reason}",
                    error.IsFatal, error.Code, error.Reason))
            .SetLogHandler((_, logMessage) =>
                _logger.Log(
                    MapSyslogLevel(logMessage.Level),
                    "librdkafka [{Facility}]: {Message}",
                    logMessage.Facility, logMessage.Message))
            .Build();

        _retryPipeline = ResiliencePolicies.CreateProducerPipeline<TKey, TValue>(
            _options.MessageSendMaxRetries, _options.RetryBackoffMs, _logger);
    }

    /// <inheritdoc />
    public async Task<DeliveryResult<TKey, TValue>> ProduceAsync(
        string topic,
        TKey key,
        TValue value,
        IReadOnlyDictionary<string, string>? headers = null,
        CancellationToken cancellationToken = default)
    {
        using var activity = KafkaDiagnostics.ActivitySource.StartActivity($"{topic} publish", ActivityKind.Producer);
        activity?.SetTag("messaging.system", "kafka");
        activity?.SetTag("messaging.destination.name", topic);

        var message = new Message<TKey, TValue>
        {
            Key = key,
            Value = value,
            Headers = BuildHeaders(headers, activity),
        };

        var stopwatch = Stopwatch.StartNew();
        try
        {
            var result = await _retryPipeline.ExecuteAsync(
                static async (state, ct) => await state.Producer.ProduceAsync(state.Topic, state.Message, ct).ConfigureAwait(false),
                (Producer: _producer, Topic: topic, Message: message),
                cancellationToken).ConfigureAwait(false);

            activity?.SetTag("messaging.kafka.partition", result.Partition.Value);
            activity?.SetTag("messaging.kafka.offset", result.Offset.Value);

            KafkaDiagnostics.MessagesProduced.Add(1, new KeyValuePair<string, object?>("topic", topic));
            _logger.LogDebug(
                "Produced message to {Topic} [partition {Partition}, offset {Offset}] in {ElapsedMs}ms",
                topic, result.Partition.Value, result.Offset.Value, stopwatch.Elapsed.TotalMilliseconds);

            return result;
        }
        catch (Exception ex)
        {
            activity?.SetStatus(ActivityStatusCode.Error, ex.Message);
            KafkaDiagnostics.MessagesProduceFailed.Add(1, new KeyValuePair<string, object?>("topic", topic));
            _logger.LogError(ex, "Failed to produce message to {Topic} after retries exhausted", topic);
            throw;
        }
    }

    private static Headers BuildHeaders(IReadOnlyDictionary<string, string>? headers, Activity? activity)
    {
        var result = new Headers();

        if (headers is not null)
        {
            foreach (var (key, value) in headers)
            {
                result.Add(key, System.Text.Encoding.UTF8.GetBytes(value));
            }
        }

        // Propagate W3C trace context so a consumer can link its span back to this producer call.
        if (activity is not null)
        {
            result.Add("traceparent", System.Text.Encoding.UTF8.GetBytes(activity.Id ?? string.Empty));
        }

        return result;
    }

    private static LogLevel MapSyslogLevel(SyslogLevel level) => level switch
    {
        SyslogLevel.Emergency or SyslogLevel.Alert or SyslogLevel.Critical => LogLevel.Critical,
        SyslogLevel.Error => LogLevel.Error,
        SyslogLevel.Warning => LogLevel.Warning,
        SyslogLevel.Notice or SyslogLevel.Info => LogLevel.Information,
        _ => LogLevel.Debug,
    };

    public async ValueTask DisposeAsync()
    {
        await Task.Run(() => _producer.Flush(TimeSpan.FromSeconds(10))).ConfigureAwait(false);
        _producer.Dispose();
    }
}
