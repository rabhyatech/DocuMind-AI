import { BrowserRouter, Route, Routes } from "react-router";
import { LandingPage } from "./pages/LandingPage.tsx";
import { ComparePage } from "./pages/dashboard/ComparePage.tsx";
import { DashboardLayout } from "./pages/dashboard/DashboardLayout.tsx";
import { DocumentsPage } from "./pages/dashboard/DocumentsPage.tsx";
import { HistoryPage } from "./pages/dashboard/HistoryPage.tsx";
import { OverviewPage } from "./pages/dashboard/OverviewPage.tsx";
import { SettingsPage } from "./pages/dashboard/SettingsPage.tsx";
import { WorkspacePage } from "./pages/dashboard/WorkspacePage.tsx";
import { DashboardUiProvider } from "./state/DashboardUiProvider.tsx";
import { LibraryProvider } from "./state/LibraryProvider.tsx";
import { WorkspaceProvider } from "./state/WorkspaceProvider.tsx";

function DashboardRoute() {
  return (
    <LibraryProvider>
      <WorkspaceProvider>
        <DashboardUiProvider>
          <DashboardLayout />
        </DashboardUiProvider>
      </WorkspaceProvider>
    </LibraryProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/dashboard" element={<DashboardRoute />}>
          <Route index element={<OverviewPage />} />
          <Route path="documents" element={<DocumentsPage />} />
          <Route path="workspace" element={<WorkspacePage />} />
          <Route path="compare" element={<ComparePage />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
