using Confluent.Kafka;
using FluentAssertions;
using KafkaEnterprise.Abstractions.Options;

namespace KafkaEnterprise.Tests;

public class KafkaConfigFactoryTests
{
    [Fact]
    public void CreateProducerConfig_MapsAcksAndCompression()
    {
        var options = new KafkaProducerOptions
        {
            BootstrapServers = "broker:9092",
            Acks = "all",
            CompressionType = "snappy",
            EnableIdempotence = true,
        };

        var config = KafkaConfigFactory.CreateProducerConfig(options);

        config.BootstrapServers.Should().Be("broker:9092");
        config.Acks.Should().Be(Acks.All);
        config.CompressionType.Should().Be(CompressionType.Snappy);
        config.EnableIdempotence.Should().BeTrue();
    }

    [Fact]
    public void CreateProducerConfig_UnknownAcks_Throws()
    {
        var options = new KafkaProducerOptions { BootstrapServers = "broker:9092", Acks = "quorum" };

        var act = () => KafkaConfigFactory.CreateProducerConfig(options);

        act.Should().Throw<InvalidOperationException>().WithMessage("*Acks*");
    }

    [Fact]
    public void CreateConsumerConfig_DisablesAutoCommit()
    {
        var options = new KafkaConsumerOptions
        {
            BootstrapServers = "broker:9092",
            GroupId = "group-1",
            Topics = new[] { "orders" },
        };

        var config = KafkaConfigFactory.CreateConsumerConfig(options);

        config.EnableAutoCommit.Should().BeFalse();
        config.EnableAutoOffsetStore.Should().BeFalse();
        config.GroupId.Should().Be("group-1");
    }

    [Fact]
    public void CreateProducerConfig_SaslCredentials_AreApplied()
    {
        var options = new KafkaProducerOptions
        {
            BootstrapServers = "broker:9092",
            SecurityProtocol = "sasl_ssl",
            SaslMechanism = "SCRAM-SHA-512",
            SaslUsername = "svc-account",
            SaslPassword = "secret",
        };

        var config = KafkaConfigFactory.CreateProducerConfig(options);

        config.SecurityProtocol.Should().Be(SecurityProtocol.SaslSsl);
        config.SaslMechanism.Should().Be(SaslMechanism.ScramSha512);
        config.SaslUsername.Should().Be("svc-account");
    }

    [Fact]
    public void CreateConsumerConfig_UnknownAutoOffsetReset_Throws()
    {
        var options = new KafkaConsumerOptions
        {
            BootstrapServers = "broker:9092",
            GroupId = "group-1",
            Topics = new[] { "orders" },
            AutoOffsetReset = "middle",
        };

        var act = () => KafkaConfigFactory.CreateConsumerConfig(options);

        act.Should().Throw<InvalidOperationException>().WithMessage("*AutoOffsetReset*");
    }
}
