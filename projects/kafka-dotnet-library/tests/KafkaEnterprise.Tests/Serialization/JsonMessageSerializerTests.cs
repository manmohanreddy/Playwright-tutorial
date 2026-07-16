using FluentAssertions;
using KafkaEnterprise.Serialization;

namespace KafkaEnterprise.Tests.Serialization;

public class JsonMessageSerializerTests
{
    private sealed record SampleMessage(string Id, int Amount);

    [Fact]
    public void Serialize_Then_Deserialize_RoundTrips()
    {
        var serializer = new JsonMessageSerializer<SampleMessage>();
        var original = new SampleMessage("order-1", 42);

        var bytes = serializer.Serialize(original);
        var result = serializer.Deserialize(bytes);

        result.Should().Be(original);
    }

    [Fact]
    public void Serialize_UsesCamelCasePropertyNames()
    {
        var serializer = new JsonMessageSerializer<SampleMessage>();

        var bytes = serializer.Serialize(new SampleMessage("order-1", 42));
        var json = System.Text.Encoding.UTF8.GetString(bytes);

        json.Should().Contain("\"id\"").And.Contain("\"amount\"");
    }

    [Fact]
    public void Deserialize_NullPayload_Throws()
    {
        var serializer = new JsonMessageSerializer<SampleMessage>();
        var nullJsonBytes = System.Text.Encoding.UTF8.GetBytes("null");

        var act = () => serializer.Deserialize(nullJsonBytes);

        act.Should().Throw<InvalidOperationException>();
    }
}
