using KafkaEnterprise.Abstractions.Messages;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace KafkaEnterprise.Sample.Producer;

/// <summary>Publishes a handful of demo <see cref="OrderCreatedEvent"/> messages, then stops the host.</summary>
public sealed class OrderPublisherWorker : BackgroundService
{
    private const string Topic = "orders";
    private const int MessagesToPublish = 5;

    private readonly IKafkaProducer<string, OrderCreatedEvent> _producer;
    private readonly IHostApplicationLifetime _lifetime;
    private readonly ILogger<OrderPublisherWorker> _logger;

    public OrderPublisherWorker(
        IKafkaProducer<string, OrderCreatedEvent> producer,
        IHostApplicationLifetime lifetime,
        ILogger<OrderPublisherWorker> logger)
    {
        _producer = producer;
        _lifetime = lifetime;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        for (var i = 1; i <= MessagesToPublish && !stoppingToken.IsCancellationRequested; i++)
        {
            var orderId = $"order-{i}";
            var @event = new OrderCreatedEvent(
                OrderId: orderId,
                CustomerId: $"customer-{i % 3}",
                Amount: 19.99m * i,
                CreatedAtUtc: DateTimeOffset.UtcNow);

            // Keying by OrderId keeps all events for the same order on one partition, preserving order.
            var result = await _producer.ProduceAsync(
                Topic,
                key: orderId,
                value: @event,
                headers: new Dictionary<string, string> { ["event-type"] = nameof(OrderCreatedEvent) },
                cancellationToken: stoppingToken);

            _logger.LogInformation(
                "Published {OrderId} to {Topic} [partition {Partition}, offset {Offset}]",
                orderId, result.Topic, result.Partition.Value, result.Offset.Value);

            await Task.Delay(TimeSpan.FromSeconds(1), stoppingToken);
        }

        _logger.LogInformation("Finished publishing {Count} sample orders.", MessagesToPublish);
        _lifetime.StopApplication();
    }
}
