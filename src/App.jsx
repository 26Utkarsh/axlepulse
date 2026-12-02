import React, { useEffect, useMemo, useState } from 'react';
import { useTheme } from './hooks/useTheme';
import { useFleetTelemetry } from './hooks/useFleetTelemetry';
import { useToast } from './hooks/useToast';
import { exportFleetCsv } from './services/csvExport';
import { getApiUrl } from './services/apiClient';
import Sidebar from './components/Sidebar';
import BottomNav from './components/BottomNav';
import TopBar from './components/TopBar';
import KpiStrip from './components/KpiStrip';
import FleetMap from './components/FleetMap';
import VehicleList from './components/VehicleList';
import VehicleDrawer from './components/VehicleDrawer';
import AnalyticsView from './components/AnalyticsView';
import AlertsView from './components/AlertsView';
import AiAssistantView from './components/AiAssistantView';
import CommandPalette from './components/CommandPalette';
import ToastStack from './components/ToastStack';

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const { toasts, addToast, dismissToast } = useToast();
  const {
    vehicles,
    allAlerts,
    telemetryEvents,
    kpis,
    isStreaming,
    setIsStreaming,
    lastUpdated,
    connectionState,
    loading,
    error,
    isMockMode,
    updateAlertStatus,
    simulateFault,
    enableMockFallback,
    retryConnection,
  } = useFleetTelemetry();

  const [activeTab, setActiveTab] = useState('operations');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [corridorFilter, setCorridorFilter] = useState('ALL');
  const [selectedVehicleId, setSelectedVehicleId] = useState(null);

  // Global keyboard shortcuts (Cmd/Ctrl + K for Command Palette, Escape to close overlays)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setCommandOpen(false);
        setSelectedVehicleId(null);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const filteredVehicles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vehicles.filter((v) => {
      const matchesStatus = statusFilter === 'all' || v.status === statusFilter;
      const matchesCorridor = corridorFilter === 'ALL' || v.corridor === corridorFilter;
      const matchesSearch =
        !q ||
        v.plate.toLowerCase().includes(q) ||
        v.model.toLowerCase().includes(q) ||
        v.driver.toLowerCase().includes(q) ||
        v.corridor.toLowerCase().includes(q) ||
        v.route.toLowerCase().includes(q);
      return matchesStatus && matchesCorridor && matchesSearch;
    });
  }, [vehicles, searchQuery, statusFilter, corridorFilter]);

  const handleSelectCorridor = (corridorId) => {
    setCorridorFilter(corridorId);
    setActiveTab('operations');
  };

  const selectedVehicle = useMemo(
    () => vehicles.find((v) => v.id === selectedVehicleId) || null,
    [vehicles, selectedVehicleId]
  );

  const handleExportCsv = () => {
    if (!isMockMode) {
      const link = document.createElement('a');
      link.href = getApiUrl('/api/export/fleet.csv');
      link.setAttribute('download', `axlepulse-fleet-report-${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      addToast('Downloaded fleet telemetry CSV from API', 'success');
      return;
    }
    exportFleetCsv(vehicles);
    addToast('Downloaded live fleet telemetry CSV report', 'success');
  };

  const handleToggleStreaming = () => {
    setIsStreaming((prev) => {
      const next = !prev;
      addToast(next ? 'Live telemetry stream resumed' : 'Telemetry stream paused', 'info');
      return next;
    });
  };

  const handleSimulateFault = async () => {
    const result = await simulateFault();
    if (!result) {
      addToast('No active units available for fault injection', 'info');
      return;
    }
    addToast(
      `CAN-Bus Critical Fault ${result.dtc.code} on ${result.vehicle.plate} (${result.dtc.system})`,
      'alert'
    );
  };

  return (
    <div className="min-h-[100dvh] bg-canvas-light dark:bg-canvas-dark text-slate-900 dark:text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        openAlertCount={kpis.openAlerts}
        vehicles={vehicles}
        allAlerts={allAlerts}
        corridorFilter={corridorFilter}
        onSelectCorridor={handleSelectCorridor}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="lg:pl-60 flex min-h-[100dvh] flex-col">
        <TopBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          isStreaming={isStreaming}
          onToggleStreaming={handleToggleStreaming}
          lastUpdated={lastUpdated}
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenCommandPalette={() => setCommandOpen(true)}
          onSimulateFault={handleSimulateFault}
          connectionState={connectionState}
          isMockMode={isMockMode}
        />

        {(loading || error || connectionState === 'reconnecting') && (
          <div
            role="status"
            className={`border-b px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-2 ${
              error
                ? 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300'
            }`}
          >
            <span className="font-mono">
              {loading
                ? 'Connecting to AxlePulse backend telemetry stream...'
                : error
                  ? `Backend error: ${error}`
                  : 'WebSocket connection lost — reconnecting with exponential backoff...'}
            </span>
            {error && (
              <div className="flex items-center gap-2">
                <button
                  onClick={retryConnection}
                  className="rounded border border-current px-2 py-0.5 font-medium hover:opacity-80"
                >
                  Retry API
                </button>
                <button
                  onClick={enableMockFallback}
                  className="rounded bg-slate-900 dark:bg-blue-600 px-2.5 py-0.5 font-medium text-white hover:opacity-90"
                >
                  Use Offline Demo
                </button>
              </div>
            )}
          </div>
        )}

        {/* Extra bottom padding on < lg screens to clear fixed BottomNav */}
        <main className="flex-1 p-3.5 sm:p-4 lg:p-5 pb-20 lg:pb-5 max-w-[1600px] w-full mx-auto">
          {activeTab === 'operations' && (
            <div className="space-y-4">
              <KpiStrip
                kpis={kpis}
                onOpenAlerts={() => setActiveTab('alerts')}
                onOpenAnalytics={() => setActiveTab('analytics')}
              />
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
                <div className="xl:col-span-8 min-w-0">
                  <FleetMap
                    vehicles={filteredVehicles}
                    selectedVehicleId={selectedVehicleId}
                    onSelectVehicle={setSelectedVehicleId}
                    corridorFilter={corridorFilter}
                    onSelectCorridor={handleSelectCorridor}
                    theme={theme}
                  />
                </div>
                <div className="xl:col-span-4 min-w-0">
                  <VehicleList
                    vehicles={filteredVehicles}
                    events={telemetryEvents}
                    statusFilter={statusFilter}
                    onStatusFilterChange={setStatusFilter}
                    corridorFilter={corridorFilter}
                    onClearCorridor={() => setCorridorFilter('ALL')}
                    selectedVehicleId={selectedVehicleId}
                    onSelectVehicle={setSelectedVehicleId}
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView
              vehicles={vehicles}
              searchQuery={searchQuery}
              theme={theme}
              onExportCsv={handleExportCsv}
              onInspectVehicle={setSelectedVehicleId}
            />
          )}

          {activeTab === 'alerts' && (
            <AlertsView
              alerts={allAlerts}
              searchQuery={searchQuery}
              onUpdateAlertStatus={updateAlertStatus}
              onInspectVehicle={setSelectedVehicleId}
              onNotify={addToast}
            />
          )}

          {activeTab === 'assistant' && (
            <AiAssistantView
              vehicles={vehicles}
              alerts={allAlerts}
              isMockMode={isMockMode}
              onInspectVehicle={setSelectedVehicleId}
            />
          )}
        </main>
      </div>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        openAlertCount={kpis.openAlerts}
      />

      <VehicleDrawer
        vehicle={selectedVehicle}
        onClose={() => setSelectedVehicleId(null)}
        allAlerts={allAlerts}
        isMockMode={isMockMode}
        onUpdateAlertStatus={updateAlertStatus}
        onNotify={addToast}
      />

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        vehicles={vehicles}
        onSelectVehicle={setSelectedVehicleId}
        onSelectTab={setActiveTab}
        onToggleTheme={toggleTheme}
        onExportCsv={handleExportCsv}
        onSimulateFault={handleSimulateFault}
        theme={theme}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
