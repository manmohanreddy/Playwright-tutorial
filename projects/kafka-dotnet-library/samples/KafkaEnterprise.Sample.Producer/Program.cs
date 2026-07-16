using KafkaEnterprise.DependencyInjection;
using KafkaEnterprise.Sample.Producer;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

var builder = Host.CreateApplicationBuilder(args);

builder.Services.AddKafkaProducer<string, OrderCreatedEvent>(
    builder.Configuration,
    options => options.ClientId = "order-producer-sample");

builder.Services.AddHostedService<OrderPublisherWorker>();

var host = builder.Build();
await host.RunAsync();
