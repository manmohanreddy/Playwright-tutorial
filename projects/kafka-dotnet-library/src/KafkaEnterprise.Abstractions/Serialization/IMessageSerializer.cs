namespace KafkaEnterprise.Abstractions.Serialization;

/// <summary>
/// Pluggable payload codec used by the producer and consumer to convert between CLR types and the
/// byte[] wire format Kafka transports. Implement this to swap in Avro/Protobuf/schema-registry-backed
/// serializers without changing any producer/consumer code.
/// </summary>
/// <typeparam name="T">The CLR message type.</typeparam>
public interface IMessageSerializer<T>
{
    byte[] Serialize(T data);

    T Deserialize(ReadOnlySpan<byte> data);
}
