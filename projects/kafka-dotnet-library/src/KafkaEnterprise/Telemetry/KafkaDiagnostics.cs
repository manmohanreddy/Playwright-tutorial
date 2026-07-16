using System.Diagnostics;
using System.Diagnostics.Metrics;

namespace KafkaEnterprise.Telemetry;

/// <summary>
/// Central <see cref="ActivitySource"/> and <see cref="Meter"/> for the library. Wire these up to your
/// OpenTelemetry pipeline via <c>.AddSource(KafkaDiagnostics.SourceName)</c> and
/// <c>.AddMeter(KafkaDiagnostics.SourceName)</c> to get distributed traces and metrics for free.
/// </summary>
public static class KafkaDiagnostics
{
    public const string SourceName = "KafkaEnterprise";

    public static readonly ActivitySource ActivitySource = new(SourceName, "1.0.0");

    private static readonly Meter Meter = new(SourceName, "1.0.0");

    public static readonly Counter<long> MessagesProduced =
        Meter.CreateCounter<long>("kafka.messages.produced", description: "Messages successfully published.");

    public static readonly Counter<long> MessagesProduceFailed =
        Meter.CreateCounter<long>("kafka.messages.produce_failed", description: "Produce calls that failed after retries.");

    public static readonly Counter<long> MessagesConsumed =
        Meter.CreateCounter<long>("kafka.messages.consumed", description: "Messages successfully handled and committed.");

    public static readonly Counter<long> MessagesHandlerFailed =
        Meter.CreateCounter<long>("kafka.messages.handler_failed", description: "Handler invocations that failed (including exhausted retries).");

    public static readonly Counter<long> MessagesDeadLettered =
        Meter.CreateCounter<long>("kafka.messages.dead_lettered", description: "Messages routed to a dead-letter topic.");

    public static readonly Histogram<double> ProcessingDurationMs =
        Meter.CreateHistogram<double>("kafka.messages.processing_duration", unit: "ms", description: "End-to-end handler processing time.");
}
