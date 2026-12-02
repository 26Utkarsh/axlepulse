import { afterEach, describe, expect, it, vi } from 'vitest';
import { exportFleetCsv, exportVehicleDiagnosticJson } from '../services/csvExport';

describe('csvExport', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('generates an escaped CSV blob and triggers download', async () => {
    let capturedBlob = null;
    const createObjectURL = vi.fn((blob) => {
      capturedBlob = blob;
      return 'blob:mock-csv';
    });
    const revokeObjectURL = vi.fn();
    globalThis.URL.createObjectURL = createObjectURL;
    globalThis.URL.revokeObjectURL = revokeObjectURL;

    const clickSpy = vi.fn();
    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      const el = origCreateElement(tag);
      if (tag === 'a') {
        el.click = clickSpy;
      }
      return el;
    });

    const sampleVehicles = [
      {
        id: 'VH-1',
        plate: 'MH-12-TR-4821',
        model: 'Tata "Prima" 5530',
        fuelType: 'Diesel',
        corridor: 'NH-48',
        route: 'Pune, MH -> Ahmedabad',
        driver: 'Rajesh',
        status: 'active',
        speed: 68,
        fuelLevel: 64,
        engineTemp: 89,
        costPerKm: 19.4,
        driverScore: 91,
        dtcs: [{ code: 'P0217' }, { code: 'C0077' }],
      },
    ];

    exportFleetCsv(sampleVehicles);

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-csv');

    const text = await capturedBlob.text();
    const lines = text.split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain('"Vehicle ID"');
    expect(lines[1]).toContain('"Tata ""Prima"" 5530"');
    expect(lines[1]).toContain('"P0217 | C0077"');
  });

  it('exports vehicle diagnostic JSON payload', async () => {
    let capturedBlob = null;
    globalThis.URL.createObjectURL = vi.fn((blob) => {
      capturedBlob = blob;
      return 'blob:mock-json';
    });
    globalThis.URL.revokeObjectURL = vi.fn();

    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      const el = origCreateElement(tag);
      if (tag === 'a') el.click = vi.fn();
      return el;
    });

    exportVehicleDiagnosticJson({ id: 'VH-1', plate: 'MH-12-TR-4821', dtcs: [] });
    const parsed = JSON.parse(await capturedBlob.text());
    expect(parsed.platform).toBe('AxlePulse Fleet Telemetry OS');
    expect(parsed.vehicle.plate).toBe('MH-12-TR-4821');
  });
});
