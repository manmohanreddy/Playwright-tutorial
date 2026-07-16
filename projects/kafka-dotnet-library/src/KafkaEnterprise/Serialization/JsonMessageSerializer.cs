using System.Text.Json;
using KafkaEnterprise.Abstractions.Serialization;

namespace KafkaEnterprise.Serialization;

/// <summary>
/// Default <see cref="IMessageSerializer{T}"/> backed by System.Text.Json. Suitable for most services;
/// swap in an Avro or Protobuf implementation backed by a schema registry for strict schema-evolution needs.
/// </summary>
public sealed class JsonMessageSerializer<T> : IMessageSerializer<T>
{
    private readonly JsonSerializerOptions _options;

    public JsonMessageSerializer(JsonSerializerOptions? options = null)
    {
        _options = options ?? new JsonSerializerOptions(JsonSerializerDefaults.Web);
    }

    public byte[] Serialize(T data) => JsonSerializer.SerializeToUtf8Bytes(data, _options);

    public T Deserialize(ReadOnlySpan<byte> data)
    {
        var value = JsonSerializer.Deserialize<T>(data, _options);
        return value is null
            ? throw new InvalidOperationException($"Deserialized payload for type '{typeof(T).Name}' was null.")
            : value;
    }
}
