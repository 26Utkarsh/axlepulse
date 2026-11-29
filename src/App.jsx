import React, { useEffect, useMemo, useState } from 'react';
import { useTheme } from './hooks/useTheme';
import { useFleetTelemetry } from './hooks/useFleetTelemetry';
import { useToast } from './hooks/useToast';
import { exportFleetCsv } from './services/csvExport';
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
    updateAlertStatus,
    simulateFault,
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

  const handleSimulateFault = () => {
    const result = simulateFault();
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
        />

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
