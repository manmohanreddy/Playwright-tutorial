using Confluent.Kafka;
using FluentAssertions;
using KafkaEnterprise.Abstractions.Messages;
using KafkaEnterprise.Consuming;
using KafkaEnterprise.DependencyInjection;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace KafkaEnterprise.Tests.DependencyInjection;

public class ServiceCollectionExtensionsTests
{
    private sealed record OrderCreated(string OrderId, decimal Amount);

    private sealed class NoOpHandler : IMessageHandler<string, OrderCreated>
    {
        public Task HandleAsync(ConsumeResult<string, OrderCreated> message, CancellationToken cancellationToken) =>
            Task.CompletedTask;
    }

    private static IConfiguration BuildConfiguration() => new ConfigurationBuilder()
        .AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Kafka:Producer:BootstrapServers"] = "localhost:9092",
            ["Kafka:Consumer:BootstrapServers"] = "localhost:9092",
            ["Kafka:Consumer:GroupId"] = "test-group",
            ["Kafka:Consumer:Topics:0"] = "orders",
        })
        .Build();

    [Fact]
    public void AddKafkaProducer_RegistersResolvableProducerAndHealthCheck()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddKafkaProducer<string, OrderCreated>(BuildConfiguration());
        var provider = services.BuildServiceProvider();

        var producer = provider.GetService<IKafkaProducer<string, OrderCreated>>();
        var healthCheckService = provider.GetService<HealthCheckService>();

        producer.Should().NotBeNull();
        healthCheckService.Should().NotBeNull();
    }

    [Fact]
    public void AddKafkaConsumer_RegistersHostedServiceAndHandler()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddKafkaConsumer<string, OrderCreated, NoOpHandler>(BuildConfiguration());
        var provider = services.BuildServiceProvider();

        var hostedServices = provider.GetServices<IHostedService>();
        var handler = provider.GetService<IMessageHandler<string, OrderCreated>>();

        hostedServices.Should().ContainSingle(s => s is KafkaConsumerHostedService<string, OrderCreated>);
        handler.Should().BeOfType<NoOpHandler>();
    }
}
