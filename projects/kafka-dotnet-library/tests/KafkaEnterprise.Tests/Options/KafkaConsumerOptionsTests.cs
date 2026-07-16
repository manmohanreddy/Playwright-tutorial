using FluentAssertions;
using KafkaEnterprise.Abstractions.Options;

namespace KafkaEnterprise.Tests.Options;

public class KafkaConsumerOptionsTests
{
    private static KafkaConsumerOptions Valid() => new()
    {
        BootstrapServers = "localhost:9092",
        GroupId = "orders-service",
        Topics = new[] { "orders" },
    };

    [Fact]
    public void Validate_WithRequiredFields_DoesNotThrow()
    {
        var act = () => Valid().Validate();

        act.Should().NotThrow();
    }

    [Fact]
    public void Validate_MissingGroupId_Throws()
    {
        var options = Valid();
        options.GroupId = string.Empty;

        var act = () => options.Validate();

        act.Should().Throw<InvalidOperationException>().WithMessage("*GroupId*");
    }

    [Fact]
    public void Validate_NoTopics_Throws()
    {
        var options = Valid();
        options.Topics = Array.Empty<string>();

        var act = () => options.Validate();

        act.Should().Throw<InvalidOperationException>().WithMessage("*Topics*");
    }

    [Fact]
    public void Validate_NegativeRetryAttempts_Throws()
    {
        var options = Valid();
        options.MaxRetryAttempts = -1;

        var act = () => options.Validate();

        act.Should().Throw<InvalidOperationException>().WithMessage("*MaxRetryAttempts*");
    }
}
