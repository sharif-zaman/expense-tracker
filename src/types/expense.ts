export interface ExpenseRow {
  /** 1-based row number in the Google Sheet */
  rowNumber: number;
  /** ISO date string YYYY-MM-DD when parseable, otherwise original string */
  date: string;
  /** Original raw date text from column A */
  rawDate: string;
  /** Numeric amount value */
  amount: number;
  /** Invoice / merchant / description text from column C */
  invoice: string;
  /** Category label from column D */
  category: string;
}

export interface ExpenseInput {
  date: string; // YYYY-MM-DD
  amount: number;
  invoice: string;
  category: string;
}

export interface DriveSpreadsheetFile {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface SpreadsheetTab {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl?: string;
  tabs: SpreadsheetTab[];
}

export interface ColumnMapping {
  dateCol: number; // 0-based index within A:D
  amountCol: number;
  invoiceCol: number;
  categoryCol: number;
}

export interface SelectedSheetConfig {
  spreadsheetId: string;
  spreadsheetTitle: string;
  sheetName: string;
  spreadsheetUrl?: string;
}

export interface BudgetPreferences {
  currencySymbol: string;
  monthlyBudget: number;
  categoryBudgets: Record<string, number>;
}

export type ActiveTab = 'overview' | 'add' | 'log' | 'charts';

export interface ConfirmDialogState {
  isOpen: boolean;
  title: string;
  description: string;
  details?: Array<{ label: string; value: string }>;
  confirmLabel: string;
  variant: 'primary' | 'danger';
  onConfirm: () => Promise<void> | void;
}
