using Confluent.Kafka;
using KafkaEnterprise.Abstractions.Messages;
using Microsoft.Extensions.Logging;

namespace KafkaEnterprise.Sample.Consumer;

/// <summary>
/// Business logic for a consumed <see cref="OrderCreatedEvent"/>. The library retries this handler on
/// exception and routes the message to the dead-letter topic once retries are exhausted, so this class
/// only needs to express the happy path plus whatever validation should trigger a retry/DLQ.
/// </summary>
public sealed class OrderCreatedHandler : IMessageHandler<string, OrderCreatedEvent>
{
    private readonly ILogger<OrderCreatedHandler> _logger;

    public OrderCreatedHandler(ILogger<OrderCreatedHandler> logger)
    {
        _logger = logger;
    }

    public Task HandleAsync(ConsumeResult<string, OrderCreatedEvent> message, CancellationToken cancellationToken)
    {
        var order = message.Message.Value;

        if (order.Amount <= 0)
        {
            // Throwing marks the message as failed: the hosted consumer retries with backoff and, if
            // still failing, publishes it to "orders.DLQ" instead of blocking the partition.
            throw new InvalidOperationException($"Order {order.OrderId} has a non-positive amount: {order.Amount}.");
        }

        _logger.LogInformation(
            "Processed order {OrderId} for {CustomerId}: {Amount:C} [partition {Partition}, offset {Offset}]",
            order.OrderId, order.CustomerId, order.Amount, message.Partition.Value, message.Offset.Value);

        return Task.CompletedTask;
    }
}
