using KafkaEnterprise.Abstractions.Messages;
using KafkaEnterprise.Abstractions.Options;
using KafkaEnterprise.Abstractions.Serialization;
using KafkaEnterprise.Consuming;
using KafkaEnterprise.HealthChecks;
using KafkaEnterprise.Producing;
using KafkaEnterprise.Serialization;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Options;

namespace KafkaEnterprise.DependencyInjection;

/// <summary>
/// Registers the KafkaEnterprise producer/consumer stack against <see cref="IServiceCollection"/>. This is
/// the intended entry point for consuming applications — see the sample projects for end-to-end usage.
/// </summary>
public static class ServiceCollectionExtensions
{
    /// <summary>
    /// Registers a resilient, idempotent <see cref="IKafkaProducer{TKey,TValue}"/> singleton bound to the
    /// "Kafka:Producer" configuration section (override the section name via <see cref="KafkaProducerOptions.SectionName"/>).
    /// </summary>
    public static IServiceCollection AddKafkaProducer<TKey, TValue>(
        this IServiceCollection services,
        IConfiguration configuration,
        Action<KafkaProducerOptions>? configure = null)
    {
        services.AddOptions<KafkaProducerOptions>()
            .Bind(configuration.GetSection(KafkaProducerOptions.SectionName))
            .Configure(o => configure?.Invoke(o));

        services.TryAddSingleton<IMessageSerializer<TKey>>(_ => CreateDefaultSerializer<TKey>());
        services.TryAddSingleton<IMessageSerializer<TValue>>(_ => CreateDefaultSerializer<TValue>());

        services.AddSingleton<IKafkaProducer<TKey, TValue>, KafkaProducerService<TKey, TValue>>();

        services.AddHealthChecks().Add(new HealthCheckRegistration(
            $"kafka-producer-{typeof(TKey).Name}-{typeof(TValue).Name}",
            sp => new KafkaBrokerHealthCheck(sp.GetRequiredService<IOptions<KafkaProducerOptions>>().Value.BootstrapServers),
            failureStatus: null,
            tags: new[] { "kafka", "ready" }));

        return services;
    }

    /// <summary>
    /// Registers a Kafka consumer as a hosted background service bound to the "Kafka:Consumer" configuration
    /// section. <typeparamref name="THandler"/> contains your business logic for each message; the library
    /// handles subscription, retry/backoff, offset commits, and dead-lettering around it.
    /// </summary>
    public static IServiceCollection AddKafkaConsumer<TKey, TValue, THandler>(
        this IServiceCollection services,
        IConfiguration configuration,
        Action<KafkaConsumerOptions>? configure = null)
        where THandler : class, IMessageHandler<TKey, TValue>
    {
        services.AddOptions<KafkaConsumerOptions>()
            .Bind(configuration.GetSection(KafkaConsumerOptions.SectionName))
            .Configure(o => configure?.Invoke(o));

        services.TryAddSingleton<IMessageSerializer<TKey>>(_ => CreateDefaultSerializer<TKey>());
        services.TryAddSingleton<IMessageSerializer<TValue>>(_ => CreateDefaultSerializer<TValue>());

        services.AddSingleton<THandler>();
        services.AddSingleton<IMessageHandler<TKey, TValue>>(sp => sp.GetRequiredService<THandler>());

        services.AddSingleton<IDeadLetterPublisher<TKey, TValue>, DeadLetterPublisher<TKey, TValue>>();
        services.AddHostedService<KafkaConsumerHostedService<TKey, TValue>>();

        services.AddHealthChecks().Add(new HealthCheckRegistration(
            $"kafka-consumer-{typeof(TKey).Name}-{typeof(TValue).Name}",
            sp => new KafkaBrokerHealthCheck(sp.GetRequiredService<IOptions<KafkaConsumerOptions>>().Value.BootstrapServers),
            failureStatus: null,
            tags: new[] { "kafka", "ready" }));

        return services;
    }

    private static IMessageSerializer<T> CreateDefaultSerializer<T>()
    {
        if (typeof(T) == typeof(string))
        {
            return (IMessageSerializer<T>)(object)new StringMessageSerializer();
        }

        return new JsonMessageSerializer<T>();
    }
}
