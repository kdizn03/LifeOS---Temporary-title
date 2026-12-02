"use client";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-[#F6F1EA] p-6 font-sans text-[#342D30]">
        <div className="w-full max-w-md rounded-lg border border-[#DED3CC] bg-white p-6">
          <h1 className="text-lg font-semibold">Application Error</h1>
          <p className="mt-2 text-sm text-[#756C68]">
            {error.message || "A critical error occurred while rendering LifeOS."}
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-4 rounded-md bg-[#632D40] px-4 py-2 text-sm font-medium text-[#F6F1EA]"
          >
            Reload view
          </button>
        </div>
      </body>
    </html>
  );
}
