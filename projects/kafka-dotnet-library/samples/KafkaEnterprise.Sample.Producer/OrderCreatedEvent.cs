namespace KafkaEnterprise.Sample.Producer;

/// <summary>Domain event published whenever a new order is placed.</summary>
public sealed record OrderCreatedEvent(string OrderId, string CustomerId, decimal Amount, DateTimeOffset CreatedAtUtc);
