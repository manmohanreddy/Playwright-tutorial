using FluentAssertions;
using KafkaEnterprise.Abstractions.Options;

namespace KafkaEnterprise.Tests.Options;

public class KafkaProducerOptionsTests
{
    private static KafkaProducerOptions Valid() => new()
    {
        BootstrapServers = "localhost:9092",
    };

    [Fact]
    public void Validate_WithBootstrapServers_DoesNotThrow()
    {
        var act = () => Valid().Validate();

        act.Should().NotThrow();
    }

    [Fact]
    public void Validate_MissingBootstrapServers_Throws()
    {
        var options = Valid();
        options.BootstrapServers = string.Empty;

        var act = () => options.Validate();

        act.Should().Throw<InvalidOperationException>().WithMessage("*BootstrapServers*");
    }

    [Fact]
    public void Validate_SaslProtocolWithoutCredentials_Throws()
    {
        var options = Valid();
        options.SecurityProtocol = "sasl_ssl";

        var act = () => options.Validate();

        act.Should().Throw<InvalidOperationException>().WithMessage("*SASL*");
    }

    [Fact]
    public void Validate_SaslProtocolWithCredentials_DoesNotThrow()
    {
        var options = Valid();
        options.SecurityProtocol = "sasl_ssl";
        options.SaslMechanism = "PLAIN";
        options.SaslUsername = "user";
        options.SaslPassword = "pass";

        var act = () => options.Validate();

        act.Should().NotThrow();
    }

    [Fact]
    public void Validate_TooManyInFlightRequestsWithIdempotence_Throws()
    {
        var options = Valid();
        options.EnableIdempotence = true;
        options.MaxInFlightRequestsPerConnection = 10;

        var act = () => options.Validate();

        act.Should().Throw<InvalidOperationException>().WithMessage("*MaxInFlightRequestsPerConnection*");
    }
}
