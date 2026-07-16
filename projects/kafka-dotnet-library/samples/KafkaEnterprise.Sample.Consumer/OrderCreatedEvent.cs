namespace KafkaEnterprise.Sample.Consumer;

/// <summary>Domain event consumed from the "orders" topic (mirrors the producer sample's contract).</summary>
public sealed record OrderCreatedEvent(string OrderId, string CustomerId, decimal Amount, DateTimeOffset CreatedAtUtc);
