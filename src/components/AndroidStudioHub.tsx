import { useState } from 'react';
import { Check, Copy, Download, FileCode2 } from 'lucide-react';
import blueprintJson from '../../firebase-blueprint.json';
import { ANDROID_STUDIO_FILES } from '../data/androidStudioFiles';

function triggerDownload(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function AndroidStudioHub() {
  const [selectedId, setSelectedId] = useState(ANDROID_STUDIO_FILES[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeFile =
    ANDROID_STUDIO_FILES.find((f) => f.id === selectedId) ?? ANDROID_STUDIO_FILES[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedId(activeFile.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDownloadBlueprint = () => {
    triggerDownload(
      'firebase-blueprint.json',
      JSON.stringify(blueprintJson, null, 2),
      'application/json'
    );
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Android Studio Starter Kit
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Kotlin and Jetpack Compose files pre-wired to the same Firestore schema,
            named database ID, and Google Maps SDK for Android used in this live app.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadBlueprint}
          className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          Download Blueprint JSON
        </button>
      </div>

      {/* Main Split Code Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* File List */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
            <h2 className="text-xs font-semibold text-slate-700">
              Project Source Files ({ANDROID_STUDIO_FILES.length})
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {ANDROID_STUDIO_FILES.map((file) => {
              const selected = file.id === activeFile.id;
              return (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => setSelectedId(file.id)}
                  className={`w-full text-left px-4 py-3 transition-colors flex items-start gap-3 cursor-pointer ${
                    selected ? 'bg-orange-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <FileCode2
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      selected ? 'text-[#C2410C]' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-medium truncate ${
                        selected ? 'text-slate-900' : 'text-slate-700'
                      }`}
                    >
                      {file.filename}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500 truncate mt-0.5">
                      {file.path}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Code Viewer */}
        <section className="lg:col-span-8 bg-slate-950 border border-slate-800 rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-xs text-slate-200 truncate">
                {activeFile.path}
              </p>
              <p className="text-xs text-slate-400 mt-0.5">{activeFile.summary}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopy}
                className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-100 bg-slate-800 border border-slate-700 rounded-lg hover:bg-slate-700 transition-colors cursor-pointer"
              >
                {copiedId === activeFile.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Copy
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => triggerDownload(activeFile.filename, activeFile.content)}
                className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#C2410C] rounded-lg hover:bg-[#9A3412] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Download
              </button>
            </div>
          </div>

          <pre className="p-4 overflow-x-auto scroll-clean text-xs leading-relaxed font-mono text-slate-200 flex-1 max-h-[540px]">
            <code>{activeFile.content}</code>
          </pre>
        </section>
      </div>

      {/* Android Studio Setup Checklist */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-base font-semibold text-slate-900 mb-4">
          Import Checklist for Android Studio
        </h2>
        <ol className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm text-slate-700">
          <li>
            <p className="font-semibold text-slate-900 mb-1">
              01. Create Compose Project
            </p>
            <p className="text-slate-600 leading-relaxed">
              Open Android Studio and create an Empty Activity (Jetpack Compose)
              project with package <span className="font-mono text-xs">com.roadwatch.app</span>{' '}
              and minimum SDK 26.
            </p>
          </li>
          <li>
            <p className="font-semibold text-slate-900 mb-1">
              02. Add Keys &amp; Firebase Config
            </p>
            <p className="text-slate-600 leading-relaxed">
              Place <span className="font-mono text-xs">MAPS_API_KEY=your_key</span> in{' '}
              <span className="font-mono text-xs">local.properties</span> and add{' '}
              <span className="font-mono text-xs">google-services.json</span> from your
              Firebase console inside <span className="font-mono text-xs">app/</span>.
            </p>
          </li>
          <li>
            <p className="font-semibold text-slate-900 mb-1">
              03. Sync &amp; Enable APIs
            </p>
            <p className="text-slate-600 leading-relaxed">
              Paste the Kotlin files into their matching paths, sync Gradle, and confirm
              Maps SDK for Android is enabled with Android app restrictions on your{' '}
              <a
                href="https://developers.google.com/maps/documentation/android-sdk/start?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-slate-900 hover:text-[#C2410C]"
              >
                Google Cloud API key
              </a>
              .
            </p>
          </li>
        </ol>
      </section>
    </div>
  );
}
