import { LanguageCode } from '../types/workspace';

export interface TranslationDict {
  nav: {
    dashboard: string;
    documents: string;
    spreadsheets: string;
    tasks: string;
    calendar: string;
    notes: string;
    checklists: string;
    files: string;
    settings: string;
  };
  auth: {
    tagline: string;
    subtitle: string;
    continueWithGoogle: string;
    signingIn: string;
    privacyNote: string;
    signOut: string;
    switchAccount: string;
  };
  status: {
    saving: string;
    saved: string;
    saveError: string;
    lastSaved: string;
  };
  dashboard: {
    goodMorning: string;
    goodAfternoon: string;
    goodEvening: string;
    quickCreate: string;
    newDocument: string;
    newSpreadsheet: string;
    newTask: string;
    newEvent: string;
    newNote: string;
    newChecklist: string;
    todaysTasks: string;
    upcomingEvents: string;
    recentDocuments: string;
    recentSpreadsheets: string;
    notesAndReminders: string;
    viewAll: string;
  };
  common: {
    search: string;
    cancel: string;
    save: string;
    delete: string;
    duplicate: string;
    rename: string;
    restore: string;
    create: string;
    edit: string;
    close: string;
    all: string;
    starred: string;
    trash: string;
    archive: string;
  };
}

const dictionaries: Record<LanguageCode, TranslationDict> = {
  en: {
    nav: {
      dashboard: 'Dashboard',
      documents: 'Documents',
      spreadsheets: 'Spreadsheets',
      tasks: 'Tasks',
      calendar: 'Calendar',
      notes: 'Notes',
      checklists: 'Checklists',
      files: 'File Manager',
      settings: 'Settings',
    },
    auth: {
      tagline: 'One calm workspace for everything you write, plan, and track.',
      subtitle:
        'Sign in with your Google account to open your private DAYFLOW workspace. Every document, spreadsheet, task, event, note, and checklist syncs automatically.',
      continueWithGoogle: 'Continue with Google',
      signingIn: 'Signing in...',
      privacyNote: 'Private by design. Only your signed-in Google account can access your workspace.',
      signOut: 'Sign out',
      switchAccount: 'Switch Google account',
    },
    status: {
      saving: 'Saving...',
      saved: 'Saved',
      saveError: 'Sync error',
      lastSaved: 'Last saved',
    },
    dashboard: {
      goodMorning: 'Good morning',
      goodAfternoon: 'Good afternoon',
      goodEvening: 'Good evening',
      quickCreate: 'Quick Create',
      newDocument: 'Document',
      newSpreadsheet: 'Spreadsheet',
      newTask: 'Task',
      newEvent: 'Event',
      newNote: 'Note',
      newChecklist: 'Checklist',
      todaysTasks: "Today's Tasks",
      upcomingEvents: 'Upcoming Events',
      recentDocuments: 'Recent Documents',
      recentSpreadsheets: 'Recent Spreadsheets',
      notesAndReminders: 'Notes & Reminders',
      viewAll: 'View all',
    },
    common: {
      search: 'Search',
      cancel: 'Cancel',
      save: 'Save',
      delete: 'Delete',
      duplicate: 'Duplicate',
      rename: 'Rename',
      restore: 'Restore',
      create: 'Create',
      edit: 'Edit',
      close: 'Close',
      all: 'All',
      starred: 'Starred',
      trash: 'Recently Deleted',
      archive: 'Archive',
    },
  },
  es: {
    nav: {
      dashboard: 'Panel',
      documents: 'Documentos',
      spreadsheets: 'Hojas de cálculo',
      tasks: 'Tareas',
      calendar: 'Calendario',
      notes: 'Notas',
      checklists: 'Listas',
      files: 'Archivos',
      settings: 'Configuración',
    },
    auth: {
      tagline: 'Un espacio sereno para todo lo que escribes, planeas y organizas.',
      subtitle:
        'Inicia sesión con tu cuenta de Google para abrir tu espacio privado de DAYFLOW. Tus documentos, hojas, tareas, eventos y notas se sincronizan automáticamente.',
      continueWithGoogle: 'Continuar con Google',
      signingIn: 'Iniciando sesión...',
      privacyNote: 'Privado por diseño. Solo tu cuenta de Google puede acceder a tu espacio.',
      signOut: 'Cerrar sesión',
      switchAccount: 'Cambiar cuenta de Google',
    },
    status: {
      saving: 'Guardando...',
      saved: 'Guardado',
      saveError: 'Error de sincronización',
      lastSaved: 'Último guardado',
    },
    dashboard: {
      goodMorning: 'Buenos días',
      goodAfternoon: 'Buenas tardes',
      goodEvening: 'Buenas noches',
      quickCreate: 'Creación rápida',
      newDocument: 'Documento',
      newSpreadsheet: 'Hoja',
      newTask: 'Tarea',
      newEvent: 'Evento',
      newNote: 'Nota',
      newChecklist: 'Lista',
      todaysTasks: 'Tareas de hoy',
      upcomingEvents: 'Próximos eventos',
      recentDocuments: 'Documentos recientes',
      recentSpreadsheets: 'Hojas recientes',
      notesAndReminders: 'Notas y recordatorios',
      viewAll: 'Ver todo',
    },
    common: {
      search: 'Buscar',
      cancel: 'Cancelar',
      save: 'Guardar',
      delete: 'Eliminar',
      duplicate: 'Duplicar',
      rename: 'Renombrar',
      restore: 'Restaurar',
      create: 'Crear',
      edit: 'Editar',
      close: 'Cerrar',
      all: 'Todo',
      starred: 'Destacados',
      trash: 'Eliminados recientemente',
      archive: 'Archivar',
    },
  },
  fr: {
    nav: {
      dashboard: 'Tableau de bord',
      documents: 'Documents',
      spreadsheets: 'Tableurs',
      tasks: 'Tâches',
      calendar: 'Calendrier',
      notes: 'Notes',
      checklists: 'Listes',
      files: 'Fichiers',
      settings: 'Paramètres',
    },
    auth: {
      tagline: 'Un espace calme pour tout ce que vous écrivez, planifiez et suivez.',
      subtitle:
        'Connectez-vous avec votre compte Google pour accéder à votre espace privé DAYFLOW. Tous vos documents, feuilles, tâches, événements et notes sont synchronisés.',
      continueWithGoogle: 'Continuer avec Google',
      signingIn: 'Connexion...',
      privacyNote: 'Privé par conception. Seul votre compte Google accède à vos données.',
      signOut: 'Déconnexion',
      switchAccount: 'Changer de compte Google',
    },
    status: {
      saving: 'Enregistrement...',
      saved: 'Enregistré',
      saveError: 'Erreur de synchronisation',
      lastSaved: 'Dernier enregistrement',
    },
    dashboard: {
      goodMorning: 'Bonjour',
      goodAfternoon: 'Bon après-midi',
      goodEvening: 'Bonsoir',
      quickCreate: 'Création rapide',
      newDocument: 'Document',
      newSpreadsheet: 'Tableur',
      newTask: 'Tâche',
      newEvent: 'Événement',
      newNote: 'Note',
      newChecklist: 'Liste',
      todaysTasks: "Tâches du jour",
      upcomingEvents: 'Événements à venir',
      recentDocuments: 'Documents récents',
      recentSpreadsheets: 'Tableurs récents',
      notesAndReminders: 'Notes et rappels',
      viewAll: 'Tout voir',
    },
    common: {
      search: 'Rechercher',
      cancel: 'Annuler',
      save: 'Enregistrer',
      delete: 'Supprimer',
      duplicate: 'Dupliquer',
      rename: 'Renommer',
      restore: 'Restaurer',
      create: 'Créer',
      edit: 'Modifier',
      close: 'Fermer',
      all: 'Tout',
      starred: 'Favoris',
      trash: 'Supprimés récemment',
      archive: 'Archiver',
    },
  },
  de: {
    nav: {
      dashboard: 'Übersicht',
      documents: 'Dokumente',
      spreadsheets: 'Tabellen',
      tasks: 'Aufgaben',
      calendar: 'Kalender',
      notes: 'Notizen',
      checklists: 'Checklisten',
      files: 'Dateimanager',
      settings: 'Einstellungen',
    },
    auth: {
      tagline: 'Ein ruhiger Arbeitsbereich für alles, was Sie schreiben, planen und verfolgen.',
      subtitle:
        'Melden Sie sich mit Ihrem Google-Konto an, um Ihren privaten DAYFLOW-Arbeitsbereich zu öffnen. Alle Inhalte werden automatisch synchronisiert.',
      continueWithGoogle: 'Mit Google fortfahren',
      signingIn: 'Anmeldung...',
      privacyNote: 'Privat konzipiert. Nur Ihr angemeldetes Google-Konto hat Zugriff.',
      signOut: 'Abmelden',
      switchAccount: 'Google-Konto wechseln',
    },
    status: {
      saving: 'Speichern...',
      saved: 'Gespeichert',
      saveError: 'Synchronisierungsfehler',
      lastSaved: 'Zuletzt gespeichert',
    },
    dashboard: {
      goodMorning: 'Guten Morgen',
      goodAfternoon: 'Guten Tag',
      goodEvening: 'Guten Abend',
      quickCreate: 'Schnellerstellung',
      newDocument: 'Dokument',
      newSpreadsheet: 'Tabelle',
      newTask: 'Aufgabe',
      newEvent: 'Termin',
      newNote: 'Notiz',
      newChecklist: 'Checkliste',
      todaysTasks: 'Heutige Aufgaben',
      upcomingEvents: 'Bevorstehende Termine',
      recentDocuments: 'Aktuelle Dokumente',
      recentSpreadsheets: 'Aktuelle Tabellen',
      notesAndReminders: 'Notizen & Erinnerungen',
      viewAll: 'Alle anzeigen',
    },
    common: {
      search: 'Suchen',
      cancel: 'Abbrechen',
      save: 'Speichern',
      delete: 'Löschen',
      duplicate: 'Duplizieren',
      rename: 'Umbenennen',
      restore: 'Wiederherstellen',
      create: 'Erstellen',
      edit: 'Bearbeiten',
      close: 'Schließen',
      all: 'Alle',
      starred: 'Markiert',
      trash: 'Kürzlich gelöscht',
      archive: 'Archivieren',
    },
  },
};

export function getTranslations(lang: LanguageCode): TranslationDict {
  return dictionaries[lang] || dictionaries.en;
}
