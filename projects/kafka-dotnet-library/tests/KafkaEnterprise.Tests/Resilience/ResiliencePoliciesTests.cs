using Confluent.Kafka;
using FluentAssertions;
using KafkaEnterprise.Resilience;
using Microsoft.Extensions.Logging.Abstractions;

namespace KafkaEnterprise.Tests.Resilience;

public class ResiliencePoliciesTests
{
    [Fact]
    public async Task HandlerPipeline_SucceedsAfterTransientFailures_WithinRetryBudget()
    {
        var pipeline = ResiliencePolicies.CreateHandlerPipeline(maxRetryAttempts: 3, baseDelayMs: 1, NullLogger.Instance);
        var attempts = 0;

        await pipeline.ExecuteAsync(async _ =>
        {
            attempts++;
            if (attempts < 3)
            {
                throw new InvalidOperationException("transient");
            }

            await Task.CompletedTask;
        });

        attempts.Should().Be(3);
    }

    [Fact]
    public async Task HandlerPipeline_ExhaustsRetries_ThenThrows()
    {
        var pipeline = ResiliencePolicies.CreateHandlerPipeline(maxRetryAttempts: 2, baseDelayMs: 1, NullLogger.Instance);
        var attempts = 0;

        Func<Task> act = async () => await pipeline.ExecuteAsync(_ =>
        {
            attempts++;
            throw new InvalidOperationException("permanent");
        });

        await act.Should().ThrowAsync<InvalidOperationException>();
        attempts.Should().Be(3); // 1 initial attempt + 2 retries
    }

    [Fact]
    public async Task ProducerPipeline_RetriesNonFatalProduceExceptions()
    {
        var pipeline = ResiliencePolicies.CreateProducerPipeline<string, string>(maxRetryAttempts: 2, baseDelayMs: 1, NullLogger.Instance);
        var attempts = 0;

        var result = await pipeline.ExecuteAsync(async _ =>
        {
            attempts++;
            if (attempts < 2)
            {
                var error = new Error(ErrorCode.Local_TimedOut, "timed out", isFatal: false);
                throw new ProduceException<string, string>(error, new DeliveryResult<string, string>());
            }

            await Task.CompletedTask;
            return new DeliveryResult<string, string> { Status = PersistenceStatus.Persisted };
        });

        attempts.Should().Be(2);
        result.Status.Should().Be(PersistenceStatus.Persisted);
    }

    [Fact]
    public async Task ProducerPipeline_DoesNotRetryFatalProduceExceptions()
    {
        var pipeline = ResiliencePolicies.CreateProducerPipeline<string, string>(maxRetryAttempts: 3, baseDelayMs: 1, NullLogger.Instance);
        var attempts = 0;

        Func<Task> act = async () => await pipeline.ExecuteAsync<DeliveryResult<string, string>>(_ =>
        {
            attempts++;
            var error = new Error(ErrorCode.Local_Authentication, "unrecoverable", isFatal: true);
            throw new ProduceException<string, string>(error, new DeliveryResult<string, string>());
        });

        await act.Should().ThrowAsync<ProduceException<string, string>>();
        attempts.Should().Be(1);
    }
}
