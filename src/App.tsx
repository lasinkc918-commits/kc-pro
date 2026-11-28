import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WelcomeAuthPage } from './components/WelcomeAuthPage';
import { WorkspaceShell } from './components/WorkspaceShell';
import { DashboardView } from './components/DashboardView';
import { DocumentsView } from './components/DocumentsView';
import { SpreadsheetsView } from './components/SpreadsheetsView';
import { TasksView } from './components/TasksView';
import { CalendarView } from './components/CalendarView';
import { NotesView } from './components/NotesView';
import { ChecklistsView } from './components/ChecklistsView';
import { FileManagerView } from './components/FileManagerView';
import { SettingsView } from './components/SettingsView';
import { NavSection } from './types/workspace';

function AuthenticatedWorkspace() {
  const { profile } = useAuth();
  const { createDocument, createSpreadsheet } = useWorkspace();

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [selectedSheetId, setSelectedSheetId] = useState<string | null>(null);
  const appliedDefaultRef = useRef(false);

  useEffect(() => {
    if (profile?.defaultView && !appliedDefaultRef.current) {
      appliedDefaultRef.current = true;
      setActiveSection(profile.defaultView);
    }
  }, [profile?.defaultView]);

  const handleNavigate = (section: NavSection, itemId?: string) => {
    if (section === 'documents' && itemId) setSelectedDocId(itemId);
    if (section === 'spreadsheets' && itemId) setSelectedSheetId(itemId);
    setActiveSection(section);
  };

  const handleQuickCreateDoc = async () => {
    const id = await createDocument('Untitled Document');
    setSelectedDocId(id);
    setActiveSection('documents');
  };

  const handleQuickCreateSheet = async () => {
    const id = await createSpreadsheet('Untitled Spreadsheet');
    setSelectedSheetId(id);
    setActiveSection('spreadsheets');
  };

  return (
    <WorkspaceShell activeSection={activeSection} onSelectSection={setActiveSection}>
      {activeSection === 'dashboard' && (
        <DashboardView
          onNavigate={handleNavigate}
          onQuickCreateDoc={() => void handleQuickCreateDoc()}
          onQuickCreateSheet={() => void handleQuickCreateSheet()}
        />
      )}
      {activeSection === 'documents' && (
        <DocumentsView selectedId={selectedDocId} onSelectId={setSelectedDocId} />
      )}
      {activeSection === 'spreadsheets' && (
        <SpreadsheetsView selectedId={selectedSheetId} onSelectId={setSelectedSheetId} />
      )}
      {activeSection === 'tasks' && <TasksView />}
      {activeSection === 'calendar' && <CalendarView />}
      {activeSection === 'notes' && <NotesView />}
      {activeSection === 'checklists' && <ChecklistsView />}
      {activeSection === 'files' && (
        <FileManagerView
          onOpenDocument={(id) => {
            setSelectedDocId(id);
            setActiveSection('documents');
          }}
          onOpenSpreadsheet={(id) => {
            setSelectedSheetId(id);
            setActiveSection('spreadsheets');
          }}
          onNavigate={setActiveSection}
        />
      )}
      {activeSection === 'settings' && <SettingsView />}
    </WorkspaceShell>
  );
}

function DayflowGate() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FFFFFF] flex flex-col items-center justify-center gap-3 text-slate-600">
        <Loader2 className="w-6 h-6 animate-spin text-slate-900" />
        <p className="text-sm font-medium">Opening DAYFLOW...</p>
      </div>
    );
  }

  // Strict auth gate: unauthenticated visitors see ONLY the Welcome & Google Sign-In page
  if (!user) {
    return <WelcomeAuthPage />;
  }

  return (
    <WorkspaceProvider>
      <AuthenticatedWorkspace />
    </WorkspaceProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <DayflowGate />
      </AuthProvider>
    </ErrorBoundary>
  );
}
