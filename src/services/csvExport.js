export function exportFleetCsv(vehicles) {
  const headers = [
    'Vehicle ID',
    'Registration Plate',
    'Model',
    'Fuel Type',
    'Corridor',
    'Route',
    'Driver',
    'Status',
    'Speed (km/h)',
    'Fuel/SoC (%)',
    'Engine Temp (C)',
    'Cost per km (INR)',
    'Driver Score',
    'Active DTCs',
  ];

  const rows = vehicles.map((v) => [
    v.id,
    v.plate,
    v.model,
    v.fuelType,
    v.corridor,
    v.route,
    v.driver,
    v.status.toUpperCase(),
    v.speed,
    v.fuelLevel,
    v.engineTemp,
    v.costPerKm,
    v.driverScore,
    v.dtcs.map((d) => d.code).join(' | ') || 'None',
  ]);

  const csvContent = [headers, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `axlepulse-fleet-report-${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportVehicleDiagnosticJson(vehicle) {
  const payload = {
    exportedAt: new Date().toISOString(),
    platform: 'AxlePulse Fleet Telemetry OS',
    vehicle,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${vehicle.plate.toLowerCase()}-diagnostics.json`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
