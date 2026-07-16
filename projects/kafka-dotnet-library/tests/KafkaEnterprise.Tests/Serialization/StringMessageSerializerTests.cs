using FluentAssertions;
using KafkaEnterprise.Serialization;

namespace KafkaEnterprise.Tests.Serialization;

public class StringMessageSerializerTests
{
    [Theory]
    [InlineData("order-123")]
    [InlineData("")]
    [InlineData("unicode-✓-value")]
    public void Serialize_Then_Deserialize_RoundTrips(string value)
    {
        var serializer = new StringMessageSerializer();

        var bytes = serializer.Serialize(value);
        var result = serializer.Deserialize(bytes);

        result.Should().Be(value);
    }
}
