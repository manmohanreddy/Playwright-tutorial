using Confluent.Kafka;
using KafkaEnterprise.Abstractions.Serialization;

namespace KafkaEnterprise.Serialization;

/// <summary>
/// Bridges our transport-agnostic <see cref="IMessageSerializer{T}"/> into the <c>Confluent.Kafka</c>
/// <see cref="ISerializer{T}"/>/<see cref="IDeserializer{T}"/> contracts expected by ProducerBuilder/ConsumerBuilder.
/// </summary>
internal sealed class ConfluentSerializerAdapter<T> : ISerializer<T>, IDeserializer<T>
{
    private readonly IMessageSerializer<T> _inner;

    public ConfluentSerializerAdapter(IMessageSerializer<T> inner) => _inner = inner;

    public byte[] Serialize(T data, SerializationContext context) => _inner.Serialize(data);

    public T Deserialize(ReadOnlySpan<byte> data, bool isNull, SerializationContext context) =>
        isNull ? default! : _inner.Deserialize(data);
}
