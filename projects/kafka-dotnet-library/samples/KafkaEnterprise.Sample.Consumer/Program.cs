using KafkaEnterprise.DependencyInjection;
using KafkaEnterprise.Sample.Consumer;

var builder = Host.CreateApplicationBuilder(args);

builder.Services.AddKafkaConsumer<string, OrderCreatedEvent, OrderCreatedHandler>(
    builder.Configuration,
    options => options.ClientId = "order-consumer-sample");

var host = builder.Build();
host.Run();
