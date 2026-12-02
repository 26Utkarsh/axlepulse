export function createWsGateway(app, { store }) {
  const clients = new Set();

  app.get('/ws/telemetry', { websocket: true }, async (socket) => {
    clients.add(socket);

    try {
      const [vehicles, alerts, events, analytics] = await Promise.all([
        store.listVehicles(),
        store.listAlerts(),
        store.listEvents(30),
        store.getAnalytics(),
      ]);
      socket.send(
        JSON.stringify({
          type: 'snapshot',
          timestamp: new Date().toISOString(),
          vehicles,
          alerts,
          events,
          kpis: analytics.kpis,
        })
      );
    } catch (err) {
      app.log.error(err, 'Failed sending initial WS snapshot');
    }

    socket.on('close', () => {
      clients.delete(socket);
    });
    socket.on('error', () => {
      clients.delete(socket);
    });
  });

  function broadcast(payload) {
    if (clients.size === 0) return;
    const raw = JSON.stringify(payload);
    for (const client of clients) {
      if (client.readyState === 1) {
        client.send(raw);
      }
    }
  }

  return { broadcast, getClientCount: () => clients.size };
}
