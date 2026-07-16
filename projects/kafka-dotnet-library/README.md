# KafkaEnterprise

An opinionated, enterprise-grade Kafka client library for .NET 8, built on top of
[Confluent.Kafka](https://github.com/confluentinc/confluent-kafka-dotnet). It wraps the raw client with
the plumbing every production Kafka integration ends up writing by hand: dependency injection, typed
serialization, resilient retries, manual offset commits, dead-letter handling, health checks, and
OpenTelemetry-compatible tracing/metrics.

## Why this exists

`Confluent.Kafka` is a thin, low-level wrapper over `librdkafka`. It is fast and correct, but every team
that adopts it re-implements the same set of concerns: how do we retry transient errors, where do poison
messages go, how do we wire this into `IServiceCollection`, how do we know the consumer is actually
healthy. `KafkaEnterprise` centralizes those decisions once, so application code is left with just the
part that's actually specific to the business: the message contract and the handler.

## Features

- **Typed producer/consumer APIs** — `IKafkaProducer<TKey,TValue>` and `IMessageHandler<TKey,TValue>`,
  registered per message type via DI.
- **Idempotent, resilient producer** — `Acks=all` + `EnableIdempotence=true` by default, with Polly-driven
  retry/backoff on non-fatal broker errors.
- **At-least-once consumer with manual commits** — offsets are only committed after your handler
  completes (or the message is dead-lettered), never on a timer.
- **Automatic dead-lettering** — a message that keeps failing after `MaxRetryAttempts` is routed to
  `{topic}.DLQ` with diagnostic headers, instead of blocking the partition forever.
- **Pluggable serialization** — `IMessageSerializer<T>` defaults to System.Text.Json; swap in Avro/Protobuf
  + Schema Registry without touching producer/consumer code.
- **Observability built in** — a shared `ActivitySource`/`Meter` (`KafkaDiagnostics`) emits distributed
  traces (with W3C `traceparent` propagation from producer to consumer) and metrics
  (`kafka.messages.produced`, `.consumed`, `.dead_lettered`, processing duration, etc.).
- **Health checks** — `IHealthChecksBuilder` integration that reports broker connectivity, not just
  process liveness.
- **Configuration via `IOptions`** — bind straight from `appsettings.json`, override per-environment, or
  configure in code.

## Project layout

```
kafka-dotnet-library/
├── src/
│   ├── KafkaEnterprise.Abstractions/   # Interfaces, options, message contracts — no implementation
│   └── KafkaEnterprise/                # Producer/consumer implementation, DI extensions, resilience,
│                                        # serialization, telemetry, health checks
├── tests/
│   └── KafkaEnterprise.Tests/          # xUnit unit tests (no live broker required)
├── samples/
│   ├── KafkaEnterprise.Sample.Producer/  # Console app publishing OrderCreatedEvent messages
│   └── KafkaEnterprise.Sample.Consumer/  # Worker service consuming + handling them, with a DLQ demo
├── docker-compose.yml                  # Single-broker Kafka (KRaft mode) + Kafka UI for local dev
└── KafkaEnterprise.sln
```

## Getting started

### 1. Start a local Kafka broker

```bash
cd projects/kafka-dotnet-library
docker compose up -d
```

This starts a single-node Kafka broker (KRaft mode, no ZooKeeper) on `localhost:9092` and
[Kafka UI](http://localhost:8080) for inspecting topics/messages.

### 2. Build and test

```bash
dotnet build KafkaEnterprise.sln
dotnet test KafkaEnterprise.sln
```

The test suite is entirely unit-level (serialization, options validation, config mapping, retry
policies, DI wiring) and does not require a running broker.

### 3. Run the samples

```bash
# Terminal 1 — consumes from "orders" and logs each processed order
dotnet run --project samples/KafkaEnterprise.Sample.Consumer

# Terminal 2 — publishes 5 demo orders, one per second, then exits
dotnet run --project samples/KafkaEnterprise.Sample.Producer
```

The consumer sample intentionally throws for any order with a non-positive amount, so you can watch a
message get retried and then routed to `orders.DLQ` — inspect it in Kafka UI to see the diagnostic
headers (`x-dlq-exception-type`, `x-dlq-original-offset`, etc.).

## Using the library in your own service

Add a project reference (or, once published, a NuGet package reference) to `KafkaEnterprise` and
`KafkaEnterprise.Abstractions`.

### Publish messages

```csharp
public sealed record OrderCreatedEvent(string OrderId, string CustomerId, decimal Amount);

// Program.cs
builder.Services.AddKafkaProducer<string, OrderCreatedEvent>(builder.Configuration);
```

```csharp
public sealed class OrdersController
{
    private readonly IKafkaProducer<string, OrderCreatedEvent> _producer;

    public OrdersController(IKafkaProducer<string, OrderCreatedEvent> producer) => _producer = producer;

    public async Task PlaceOrderAsync(OrderCreatedEvent order, CancellationToken ct)
    {
        // Keying by OrderId keeps every event for this order on the same partition (ordering guarantee).
        await _producer.ProduceAsync("orders", order.OrderId, order, cancellationToken: ct);
    }
}
```

### Consume messages

```csharp
public sealed class OrderCreatedHandler : IMessageHandler<string, OrderCreatedEvent>
{
    public Task HandleAsync(ConsumeResult<string, OrderCreatedEvent> message, CancellationToken ct)
    {
        // Your business logic. Throw to trigger retry -> dead-letter.
        return Task.CompletedTask;
    }
}

// Program.cs
builder.Services.AddKafkaConsumer<string, OrderCreatedEvent, OrderCreatedHandler>(builder.Configuration);
```

`AddKafkaConsumer` registers a `BackgroundService` that subscribes, dispatches to your handler, commits
offsets, and dead-letters permanent failures — there is nothing else to wire up.

### appsettings.json

```json
{
  "Kafka": {
    "Producer": {
      "BootstrapServers": "localhost:9092",
      "Acks": "all",
      "EnableIdempotence": true,
      "CompressionType": "snappy"
    },
    "Consumer": {
      "BootstrapServers": "localhost:9092",
      "GroupId": "orders-service",
      "Topics": [ "orders" ],
      "AutoOffsetReset": "earliest",
      "MaxRetryAttempts": 3,
      "EnableDeadLetterQueue": true,
      "DeadLetterTopicSuffix": ".DLQ"
    }
  }
}
```

For production SASL/SSL clusters, add `SecurityProtocol`, `SaslMechanism`, `SaslUsername`, `SaslPassword`
(pull the credentials from a secret store / environment variables — never commit them).

## Configuration reference

### `Kafka:Producer` → `KafkaProducerOptions`

| Setting | Default | Notes |
|---|---|---|
| `BootstrapServers` | *(required)* | Comma-separated `host:port` list |
| `Acks` | `all` | `all` \| `leader` \| `none` — `all` is the durable, recommended default |
| `EnableIdempotence` | `true` | Prevents duplicates on broker-side retries |
| `MessageTimeoutMs` | `30000` | Max time a message may sit unacknowledged |
| `MessageSendMaxRetries` | `5` | Broker-side send retries |
| `MaxInFlightRequestsPerConnection` | `5` | Must stay ≤ 5 while idempotence is enabled |
| `CompressionType` | `snappy` | `none` \| `gzip` \| `snappy` \| `lz4` \| `zstd` |
| `TransactionalId` | `null` | Set to enable exactly-once transactional production |

### `Kafka:Consumer` → `KafkaConsumerOptions`

| Setting | Default | Notes |
|---|---|---|
| `BootstrapServers` | *(required)* | |
| `GroupId` | *(required)* | |
| `Topics` | *(required)* | One or more topics to subscribe to |
| `AutoOffsetReset` | `earliest` | Where to start when no committed offset exists |
| `MaxRetryAttempts` | `3` | Handler retries before dead-lettering |
| `EnableDeadLetterQueue` | `true` | Publish exhausted-retry messages to the DLQ topic |
| `DeadLetterTopicSuffix` | `.DLQ` | Appended to the source topic name |

## Design decisions worth knowing about

- **Delivery semantics are at-least-once.** Offsets commit synchronously after the handler returns, so a
  crash between "handled" and "committed" can redeliver a message. **Handlers must be idempotent.** For
  strict exactly-once, set `TransactionalId` on the producer and adopt a transactional read-process-write
  pattern (not implemented here — most teams don't need it, and it comes with real throughput cost).
- **A poison message does not block the partition.** After `MaxRetryAttempts`, the message is
  dead-lettered (or, if the DLQ is disabled, logged as `Critical`) and the offset is committed regardless.
  The alternative — refusing to commit and retrying forever — trades partition availability for delivery
  guarantees; we chose availability and made the failure loud via metrics/logs instead.
- **Retry predicate for producing** is `!Error.IsFatal` — Confluent's client doesn't expose a granular
  "is this retriable" flag on non-fatal errors, so anything short of "the producer itself is unusable" is
  treated as transient.

## Observability

Wire the library's `ActivitySource`/`Meter` into your OpenTelemetry pipeline:

```csharp
builder.Services.AddOpenTelemetry()
    .WithTracing(t => t.AddSource(KafkaDiagnostics.SourceName))
    .WithMetrics(m => m.AddMeter(KafkaDiagnostics.SourceName));
```

Health checks are registered automatically by `AddKafkaProducer`/`AddKafkaConsumer`; expose them the usual
way:

```csharp
app.MapHealthChecks("/health");
```

## Testing this library

`dotnet test` runs 26 unit tests covering serialization round-trips, options validation, Confluent config
mapping, and Polly retry behavior (including that fatal produce errors are *not* retried) — all without a
live broker. **This environment doesn't have a Docker daemon available**, so end-to-end behavior against a
real broker (the sample apps, the DLQ flow) has been reviewed but not executed here; run `docker compose up
-d` and the two sample projects locally to verify it end-to-end before relying on it in production.

## Extending

- **Different wire format**: implement `IMessageSerializer<T>` (e.g. wrapping Confluent's
  `Confluent.SchemaRegistry.Serdes` Avro/Protobuf serializers) and register it before calling
  `AddKafkaProducer`/`AddKafkaConsumer` — the library only auto-registers a default (JSON, or UTF-8 for
  `string`) when nothing else is already registered.
- **Custom dead-letter routing**: implement `IDeadLetterPublisher<TKey,TValue>` and register it before
  `AddKafkaConsumer` to, e.g., route to a different cluster or add custom metadata.
