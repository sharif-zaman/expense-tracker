import { useCallback, useEffect, useState } from 'react';
import {
  ChevronRight,
  FilePlus2,
  FolderSearch,
  Link2,
  Loader2,
  RefreshCw,
  Search,
  Table2,
  X,
} from 'lucide-react';
import {
  createPaymentLogSpreadsheet,
  extractSpreadsheetId,
  fetchSpreadsheetMetadata,
  listDriveSpreadsheets,
  openGoogleSheetPicker,
  SheetsApiError,
} from '../services/sheets';
import type {
  DriveSpreadsheetFile,
  SelectedSheetConfig,
  SpreadsheetMetadata,
} from '../types/expense';

interface SheetPickerModalProps {
  accessToken: string;
  currentSelection: SelectedSheetConfig | null;
  onSelect: (config: SelectedSheetConfig) => void;
  onUnauthorized: () => void;
  onClose?: () => void;
  isInitialSetup?: boolean;
}

export function SheetPickerModal({
  accessToken,
  currentSelection,
  onSelect,
  onUnauthorized,
  onClose,
  isInitialSetup = false,
}: SheetPickerModalProps) {
  const [files, setFiles] = useState<DriveSpreadsheetFile[]>([]);
  const [isLoadingFiles, setIsLoadingFiles] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pendingMeta, setPendingMeta] = useState<SpreadsheetMetadata | null>(null);
  const [isLoadingMeta, setIsLoadingMeta] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isOpeningPicker, setIsOpeningPicker] = useState(false);

  const loadFiles = useCallback(
    async (query?: string) => {
      setIsLoadingFiles(true);
      setError(null);
      try {
        const list = await listDriveSpreadsheets(accessToken, query);
        setFiles(list);
      } catch (err) {
        if (err instanceof SheetsApiError && err.status === 401) {
          onUnauthorized();
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : 'Could not list spreadsheets from Google Drive. You can paste a sheet URL below.',
        );
      } finally {
        setIsLoadingFiles(false);
      }
    },
    [accessToken, onUnauthorized],
  );

  useEffect(() => {
    void loadFiles();
  }, [loadFiles]);

  const handleChooseSpreadsheetId = async (spreadsheetId: string) => {
    setIsLoadingMeta(true);
    setError(null);
    try {
      const meta = await fetchSpreadsheetMetadata(accessToken, spreadsheetId);
      if (meta.tabs.length === 0) {
        setError('This spreadsheet has no sheets/tabs.');
        return;
      }
      if (meta.tabs.length === 1) {
        onSelect({
          spreadsheetId: meta.spreadsheetId,
          spreadsheetTitle: meta.title,
          sheetName: meta.tabs[0].title,
          spreadsheetUrl: meta.spreadsheetUrl,
        });
        return;
      }
      setPendingMeta(meta);
    } catch (err) {
      if (err instanceof SheetsApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to open that spreadsheet. Verify the link and your Google account access.',
      );
    } finally {
      setIsLoadingMeta(false);
    }
  };

  const handleOpenPicker = async () => {
    setIsOpeningPicker(true);
    setError(null);
    try {
      const picked = await openGoogleSheetPicker(accessToken);
      if (picked) {
        await handleChooseSpreadsheetId(picked.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Picker could not be opened.');
    } finally {
      setIsOpeningPicker(false);
    }
  };

  const handlePasteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractSpreadsheetId(urlInput);
    if (!id) {
      setError('Paste a valid Google Sheets URL or spreadsheet ID.');
      return;
    }
    void handleChooseSpreadsheetId(id);
  };

  const handleCreateFresh = async () => {
    setIsCreating(true);
    setError(null);
    try {
      const created = await createPaymentLogSpreadsheet(accessToken, 'Payment Log');
      onSelect(created);
    } catch (err) {
      if (err instanceof SheetsApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setError(err instanceof Error ? err.message : 'Could not create a new Payment Log sheet.');
    } finally {
      setIsCreating(false);
    }
  };

  const content = (
    <div className="w-full max-w-2xl bg-white border border-[#E2E7EF] rounded-2xl overflow-hidden flex flex-col max-h-[88dvh]">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 px-5 sm:px-6 pt-5 pb-4 border-b border-[#EDF0F5]">
        <div>
          <h2 className="text-lg font-semibold text-[#0F172A]">
            {pendingMeta ? 'Choose sheet tab' : 'Select your Google Sheet'}
          </h2>
          <p className="text-sm text-[#5A6474] mt-0.5">
            {pendingMeta
              ? `${pendingMeta.title} has multiple tabs. Pick the one containing your Date, Amount, Invoice, and Category columns.`
              : 'Pick your existing Payment Log spreadsheet or create a new one.'}
          </p>
        </div>
        {onClose && !isInitialSetup && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sheet picker"
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-[#5A6474] hover:text-[#0F172A] hover:bg-[#F5F7FA] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
        {error && (
          <div
            role="alert"
            className="bg-[#FEF3F2] border border-[#FECDCA] rounded-xl px-4 py-3 text-sm text-[#B42318]"
          >
            {error}
          </div>
        )}

        {pendingMeta ? (
          <div className="space-y-2">
            <div className="divide-y divide-[#EDF0F5] border border-[#E2E7EF] rounded-xl overflow-hidden">
              {pendingMeta.tabs.map((tab) => (
                <button
                  key={tab.sheetId}
                  type="button"
                  onClick={() =>
                    onSelect({
                      spreadsheetId: pendingMeta.spreadsheetId,
                      spreadsheetTitle: pendingMeta.title,
                      sheetName: tab.title,
                      spreadsheetUrl: pendingMeta.spreadsheetUrl,
                    })
                  }
                  className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 bg-white hover:bg-[#F5F7FA] text-left transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-[15px] font-medium text-[#0F172A] truncate">
                      {tab.title}
                    </div>
                    <div className="text-xs text-[#7B8596] tabular-nums">
                      {tab.rowCount.toLocaleString()} rows · {tab.columnCount} columns
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#7B8596] shrink-0" />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setPendingMeta(null)}
              className="min-h-[44px] px-2 text-sm font-medium text-[#5A6474] hover:text-[#0F172A] transition-colors"
            >
              Back to spreadsheet list
            </button>
          </div>
        ) : (
          <>
            {/* Quick Actions Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleOpenPicker}
                disabled={isOpeningPicker || isLoadingMeta}
                className="min-h-[46px] px-4 rounded-xl bg-[#0F6E56] hover:bg-[#0C5A46] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                {isOpeningPicker ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FolderSearch className="w-4 h-4" />
                )}
                Browse Google Drive
              </button>
              <button
                type="button"
                onClick={handleCreateFresh}
                disabled={isCreating || isLoadingMeta}
                className="min-h-[46px] px-4 rounded-xl border border-[#E2E7EF] bg-white hover:bg-[#F5F7FA] text-[#0F172A] text-sm font-medium flex items-center justify-center gap-2 transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                {isCreating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FilePlus2 className="w-4 h-4 text-[#0F6E56]" />
                )}
                Create new Payment Log
              </button>
            </div>

            {/* Search Drive spreadsheets */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="sheet-search" className="text-xs font-semibold text-[#5A6474]">
                  Your Google Sheets
                </label>
                <button
                  type="button"
                  onClick={() => void loadFiles(searchTerm)}
                  disabled={isLoadingFiles}
                  className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-[#5A6474] hover:text-[#0F172A] hover:bg-[#F5F7FA] inline-flex items-center gap-1.5 transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingFiles ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>

              <div className="relative">
                <Search
                  className="w-4 h-4 text-[#7B8596] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="sheet-search"
                  type="search"
                  value={searchTerm}
                  onChange={(e) => {
                    const next = e.target.value;
                    setSearchTerm(next);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void loadFiles(searchTerm);
                    }
                  }}
                  placeholder="Filter by spreadsheet name…"
                  className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-[#E2E7EF] bg-[#F5F7FA] focus:bg-white focus:border-[#0F6E56] focus:outline-none focus:ring-2 focus:ring-[#0F6E56]/15 text-sm text-[#0F172A]"
                />
              </div>

              {isLoadingFiles || isLoadingMeta ? (
                <div className="border border-[#EDF0F5] rounded-xl divide-y divide-[#EDF0F5]">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="px-4 py-3.5 flex items-center gap-3 animate-pulse">
                      <div className="w-8 h-8 rounded-lg bg-[#EEF1F6]" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3.5 w-2/5 bg-[#EEF1F6] rounded" />
                        <div className="h-3 w-1/4 bg-[#F5F7FA] rounded" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (() => {
                  const filtered = searchTerm.trim()
                    ? files.filter((f) =>
                        f.name.toLowerCase().includes(searchTerm.trim().toLowerCase()),
                      )
                    : files;

                  if (filtered.length === 0) {
                    return (
                      <div className="border border-dashed border-[#D5DBE3] rounded-xl px-4 py-8 text-center space-y-1">
                        <p className="text-sm font-medium text-[#0F172A]">No matching spreadsheets</p>
                        <p className="text-xs text-[#5A6474]">
                          Try Browse Google Drive, paste a link below, or create a new Payment Log.
                        </p>
                      </div>
                    );
                  }

                  return (
                    <div className="border border-[#E2E7EF] rounded-xl divide-y divide-[#EDF0F5] overflow-hidden">
                      {filtered.map((file) => {
                        const isActive = currentSelection?.spreadsheetId === file.id;
                        const updatedText = file.modifiedTime
                          ? new Date(file.modifiedTime).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })
                          : 'Google Sheet';
                        return (
                          <button
                            key={file.id}
                            type="button"
                            onClick={() => void handleChooseSpreadsheetId(file.id)}
                            className={`w-full min-h-[58px] px-4 py-3 flex items-center gap-3 text-left transition-colors ${
                              isActive ? 'bg-[#E7F3EF]/60' : 'bg-white hover:bg-[#F5F7FA]'
                            }`}
                          >
                            <div
                              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                                isActive
                                  ? 'bg-[#0F6E56] text-white'
                                  : 'bg-[#EEF1F6] text-[#0F6E56]'
                              }`}
                            >
                              <Table2 className="w-4 h-4" aria-hidden="true" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-sm font-medium text-[#0F172A] truncate">
                                {file.name}
                              </div>
                              <div className="text-xs text-[#7B8596] truncate">
                                Updated {updatedText}
                                {isActive ? ' · Current sheet' : ''}
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-[#7B8596] shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  );
                })()}
            </div>

            {/* Paste Sheet URL fallback */}
            <form onSubmit={handlePasteSubmit} className="pt-4 border-t border-[#EDF0F5] space-y-2">
              <label htmlFor="sheet-url-input" className="text-xs font-semibold text-[#5A6474]">
                Or paste Google Sheet URL / ID
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Link2
                    className="w-4 h-4 text-[#7B8596] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="sheet-url-input"
                    type="text"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/..."
                    className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-[#E2E7EF] bg-white focus:border-[#0F6E56] focus:outline-none focus:ring-2 focus:ring-[#0F6E56]/15 text-sm text-[#0F172A]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!urlInput.trim() || isLoadingMeta}
                  className="min-h-[44px] px-5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-sm font-medium disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                >
                  Open
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );

  if (isInitialSetup) {
    return (
      <div className="min-h-dvh bg-[#F5F7FA] flex items-center justify-center p-4 pt-safe pb-safe">
        {content}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/45 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div className="w-full flex justify-center" onClick={(e) => e.stopPropagation()}>
        {content}
      </div>
    </div>
  );
}
