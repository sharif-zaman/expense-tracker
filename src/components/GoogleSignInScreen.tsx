import { BarChart3, PlusCircle, Table2 } from 'lucide-react';

interface GoogleSignInScreenProps {
  onSignIn: () => void;
  onSwitchAccount?: () => void;
  isSigningIn: boolean;
  notice: string | null;
  returningUserEmail?: string | null;
  returningSheetName?: string | null;
}

export function GoogleSignInScreen({
  onSignIn,
  onSwitchAccount,
  isSigningIn,
  notice,
  returningUserEmail,
  returningSheetName,
}: GoogleSignInScreenProps) {
  const isReturning = Boolean(returningUserEmail);

  return (
    <div className="min-h-dvh bg-[#F5F7FA] flex flex-col justify-between px-5 py-8 pt-safe pb-safe">
      <div className="w-full max-w-4xl mx-auto flex-1 flex items-center justify-center">
        {isReturning ? (
          <div className="w-full max-w-md bg-white border border-[#E2E7EF] rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#0F6E56] flex items-center justify-center shrink-0">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                  className="text-white"
                >
                  <path
                    d="M5 7h14M5 12h10M5 17h7"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <circle cx="18" cy="17" r="2.2" fill="currentColor" />
                </svg>
              </div>
              <span className="text-lg font-bold tracking-tight text-[#0F172A]">Payment Log</span>
            </div>

            <div className="space-y-1.5">
              <h1 className="text-xl font-semibold text-[#0F172A]">Reconnect Google Sheets</h1>
              <p className="text-sm leading-relaxed text-[#5A6474]">
                Signed in as <span className="font-medium text-[#0F172A]">{returningUserEmail}</span>
                {returningSheetName ? ` · ${returningSheetName}` : ''}. Tap below to refresh your
                sheet connection.
              </p>
            </div>

            {notice && (
              <div
                role="alert"
                className="bg-[#FEF3F2] border border-[#FECDCA] rounded-xl px-4 py-3 text-sm text-[#B42318] leading-snug"
              >
                {notice}
              </div>
            )}

            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="gsi-material-button"
            >
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                    style={{ display: 'block' }}
                    aria-hidden="true"
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                    <path fill="none" d="M0 0h48v48H0z" />
                  </svg>
                </div>
                <span className="gsi-material-button-contents">
                  {isSigningIn ? 'Reconnecting…' : 'Continue with Google'}
                </span>
              </div>
            </button>

            {onSwitchAccount && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={onSwitchAccount}
                  disabled={isSigningIn}
                  className="text-xs font-medium text-[#5A6474] hover:text-[#0F172A] transition-colors disabled:opacity-50"
                >
                  Use a different Google account
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Editorial Intro Column */}
            <div className="lg:col-span-7 space-y-6">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#0F6E56] flex items-center justify-center shrink-0">
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                    className="text-white"
                  >
                    <path
                      d="M5 7h14M5 12h10M5 17h7"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                    <circle cx="18" cy="17" r="2.2" fill="currentColor" />
                  </svg>
                </div>
                <span className="text-lg font-bold tracking-tight text-[#0F172A]">Payment Log</span>
              </div>

              <h1
                className="text-[clamp(2rem,4.5vw,3rem)] font-bold leading-[1.12] tracking-[-0.025em] text-[#0F172A]"
                style={{ textWrap: 'balance' }}
              >
                Daily expense logging built for your iPhone and Google Sheet.
              </h1>

              <p className="text-[15px] sm:text-base leading-relaxed text-[#5A6474] max-w-xl">
                Connect your Google account to open your Payment Log spreadsheet, add expenses in
                seconds with one hand, and track monthly budgets without disturbing your pivot table.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-2 border-t border-[#E2E7EF]">
                <div className="space-y-1.5">
                  <PlusCircle className="w-5 h-5 text-[#0F6E56]" aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-[#0F172A]">Fast entry</h2>
                  <p className="text-[13px] leading-snug text-[#5A6474]">
                    Numeric keypad, today shortcut, and category memory from your sheet.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Table2 className="w-5 h-5 text-[#0F6E56]" aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-[#0F172A]">Pivot-safe sync</h2>
                  <p className="text-[13px] leading-snug text-[#5A6474]">
                    Reads and writes only columns A through D so your summary tables stay intact.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <BarChart3 className="w-5 h-5 text-[#0F6E56]" aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-[#0F172A]">Budget charts</h2>
                  <p className="text-[13px] leading-snug text-[#5A6474]">
                    Monthly trends, category shares, and daily spend pace from your live rows.
                  </p>
                </div>
              </div>
            </div>

            {/* Action Card Column */}
            <div className="lg:col-span-5">
              <div className="bg-white border border-[#E2E7EF] rounded-2xl p-6 sm:p-8 space-y-6">
                <div className="space-y-1.5">
                  <h2 className="text-lg font-semibold text-[#0F172A]">Connect Google Sheets</h2>
                  <p className="text-sm leading-relaxed text-[#5A6474]">
                    Sign in with Google to choose your spreadsheet, view your logged rows, and add or
                    update daily entries with your permission.
                  </p>
                </div>

                {notice && (
                  <div
                    role="alert"
                    className="bg-[#FEF3F2] border border-[#FECDCA] rounded-xl px-4 py-3 text-sm text-[#B42318] leading-snug"
                  >
                    {notice}
                  </div>
                )}

                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={isSigningIn}
                  className="gsi-material-button"
                >
                  <div className="gsi-material-button-content-wrapper">
                    <div className="gsi-material-button-icon">
                      <svg
                        version="1.1"
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 48 48"
                        style={{ display: 'block' }}
                        aria-hidden="true"
                      >
                        <path
                          fill="#EA4335"
                          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                        />
                        <path
                          fill="#4285F4"
                          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                        />
                        <path
                          fill="#34A853"
                          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                        />
                        <path fill="none" d="M0 0h48v48H0z" />
                      </svg>
                    </div>
                    <span className="gsi-material-button-contents">
                      {isSigningIn ? 'Connecting…' : 'Sign in with Google'}
                    </span>
                  </div>
                </button>

                <p className="text-xs text-[#7B8596] leading-relaxed">
                  Accesses Google Sheets and Drive file list so you can select your expense log. Your
                  session stays in memory and no financial data is stored on external servers.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      <footer className="w-full max-w-4xl mx-auto pt-8 text-xs text-[#7B8596]">
        Payment Log · Personal Google Sheets expense companion
      </footer>
    </div>
  );
}
