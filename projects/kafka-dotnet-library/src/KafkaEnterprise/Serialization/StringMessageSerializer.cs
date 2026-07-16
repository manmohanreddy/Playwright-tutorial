using System.Text;
using KafkaEnterprise.Abstractions.Serialization;

namespace KafkaEnterprise.Serialization;

/// <summary>UTF-8 string codec. The common choice for message keys.</summary>
public sealed class StringMessageSerializer : IMessageSerializer<string>
{
    public byte[] Serialize(string data) => Encoding.UTF8.GetBytes(data);

    public string Deserialize(ReadOnlySpan<byte> data) => Encoding.UTF8.GetString(data);
}
