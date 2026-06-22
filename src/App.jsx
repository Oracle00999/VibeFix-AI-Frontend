import { useEffect, useMemo, useState } from "react";
import vibefixLogo from "./assets/vibefix-logo.svg";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5055";

function App() {
  const [url, setUrl] = useState("");
  const [audits, setAudits] = useState([]);
  const [activeAudit, setActiveAudit] = useState(null);
  const [isAuditing, setIsAuditing] = useState(false);
  const [isGeneratingPreview, setIsGeneratingPreview] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [deletingAuditId, setDeletingAuditId] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [screenshotViewer, setScreenshotViewer] = useState(null);
  const [codePreview, setCodePreview] = useState(null);

  const scoreTone = useMemo(() => getScoreTone(activeAudit?.score), [activeAudit]);
  const highPriorityCount = getSeverityCount(activeAudit?.issues, "high");
  const mediumPriorityCount = getSeverityCount(activeAudit?.issues, "medium");

  async function loadAudits() {
    try {
      const data = await apiRequest("/api/audits");
      setAudits(data.audits);
      setActiveAudit((current) => current || data.audits[0] || null);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  useEffect(() => {
    const loadTimer = window.setTimeout(() => {
      loadAudits();
    }, 0);

    return () => window.clearTimeout(loadTimer);
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setCopied(false);
    setIsAuditing(true);

    try {
      const data = await apiRequest("/api/audits", {
        method: "POST",
        body: JSON.stringify({ url }),
      });

      setActiveAudit(data.audit);
      setAudits((current) => [data.audit, ...current.filter((audit) => audit.id !== data.audit.id)]);
      setUrl("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsAuditing(false);
    }
  }

  async function handleGenerateCode() {
    if (!activeAudit) return;

    setError("");
    setCopied(false);
    setIsGenerating(true);

    try {
      const data = await apiRequest(`/api/audits/${activeAudit.id}/generate-code`, {
        method: "POST",
        body: JSON.stringify({ format: "react-tailwind" }),
      });

      setActiveAudit(data.audit);
      setAudits((current) => current.map((audit) => (audit.id === data.audit.id ? data.audit : audit)));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleGeneratePreview() {
    if (!activeAudit) return;

    setError("");
    setIsGeneratingPreview(true);

    try {
      const data = await apiRequest(`/api/audits/${activeAudit.id}/generate-preview`, {
        method: "POST",
      });

      setActiveAudit(data.audit);
      setAudits((current) => current.map((audit) => (audit.id === data.audit.id ? data.audit : audit)));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsGeneratingPreview(false);
    }
  }

  async function handleDeleteAudit(auditId) {
    const shouldDelete = window.confirm("Delete this saved report?");

    if (!shouldDelete) {
      return;
    }

    setError("");
    setDeletingAuditId(auditId);

    try {
      await apiRequest(`/api/audits/${auditId}`, {
        method: "DELETE",
      });

      const remainingAudits = audits.filter((audit) => audit.id !== auditId);
      setAudits(remainingAudits);

      if (activeAudit?.id === auditId) {
        setActiveAudit(remainingAudits[0] || null);
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setDeletingAuditId("");
    }
  }

  async function handleCopyCode() {
    if (!activeAudit?.generatedCode?.code) return;

    await navigator.clipboard.writeText(activeAudit.generatedCode.code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  function openScreenshotViewer(label, src) {
    setScreenshotViewer({ label, src });
  }

  function closeScreenshotViewer() {
    setScreenshotViewer(null);
  }

  function openCodePreview() {
    if (!activeAudit?.generatedCode?.code) return;
    setCodePreview({
      title: getHostname(activeAudit.url),
      html: getGeneratedPreviewHtml(activeAudit),
    });
  }

  function closeCodePreview() {
    setCodePreview(null);
  }

  return (
    <main className="min-h-screen overflow-x-hidden bg-black text-white lg:grid lg:grid-cols-[320px_minmax(0,1fr)]">
      <aside className="border-b border-white/10 bg-zinc-950 px-4 py-4 lg:sticky lg:top-0 lg:h-screen lg:overflow-auto lg:border-r lg:border-b-0">
        <div className="flex items-center gap-4">
          <img
            className="h-12 w-12 shrink-0 rounded-lg shadow-[0_0_42px_rgba(255,255,255,0.14)]"
            src={vibefixLogo}
            alt="VibeFix logo"
          />
          <div className="min-w-0">
            <p className={eyebrowClass}>VibeFix</p>
            <h1 className="mt-1 text-xl font-semibold leading-tight tracking-tight text-white">
              Polish command center
            </h1>
          </div>
        </div>

        <form className="mt-7 rounded-lg border border-white/10 bg-white/[0.04] p-3 shadow-2xl shadow-black/30" onSubmit={handleSubmit}>
          <label className="text-xs font-bold uppercase text-zinc-400" htmlFor="website-url">
            Website URL
          </label>
          <div className="mt-3 grid grid-cols-[minmax(0,1fr)_76px] gap-2">
            <input
              className="h-11 min-w-0 rounded-md border border-white/10 bg-black px-3 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-white/35 focus:ring-4 focus:ring-white/10 disabled:cursor-not-allowed disabled:opacity-60"
              id="website-url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://example.com"
              disabled={isAuditing}
            />
            <button className={primaryButtonClass} type="submit" disabled={isAuditing || !url.trim()}>
              {isAuditing ? "Scan" : "Fix"}
            </button>
          </div>
        </form>

        {error ? (
          <div className="mt-4 rounded-lg border border-red-400/25 bg-red-500/10 p-3 text-sm leading-6 text-red-100">
            {error}
          </div>
        ) : null}

        <div className="mt-5 grid grid-cols-3 gap-2" aria-label="Current report progress">
          <StatusTile label="Audit" value={activeAudit ? "Done" : "Waiting"} />
          <StatusTile label="Preview" value={activeAudit?.improvedPreview ? "Ready" : "Manual"} />
          <StatusTile label="Code" value={activeAudit?.generatedCode ? "Built" : "Optional"} />
        </div>

        <section className="mt-7" aria-label="Saved reports">
          <SectionHeading title="Saved Reports" meta={audits.length} light />

          <div className="mt-3 grid gap-2">
            {audits.length === 0 ? (
              <p className="rounded-lg border border-dashed border-white/10 p-4 text-sm text-zinc-500">No reports yet.</p>
            ) : (
              audits.map((audit) => (
                <div
                  className={`grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 rounded-lg border p-3 transition ${
                    activeAudit?.id === audit.id
                      ? "border-white/30 bg-white/[0.08]"
                      : "border-white/10 bg-white/[0.035] hover:border-white/20"
                  }`}
                  key={audit.id}
                >
                  <button
                    className="grid min-w-0 gap-1 text-left outline-none focus-visible:rounded-md focus-visible:ring-4 focus-visible:ring-white/15"
                    onClick={() => setActiveAudit(audit)}
                    type="button"
                  >
                    <span className="truncate text-sm font-semibold text-white">{getHostname(audit.url)}</span>
                    <small className="text-xs text-zinc-500">{formatDate(audit.createdAt)}</small>
                  </button>
                  <strong className="self-center text-xl font-black text-white">{audit.score || "--"}</strong>
                  <button
                    className="justify-self-start rounded-md border border-white/10 bg-black px-2.5 py-1.5 text-xs font-bold text-zinc-300 transition hover:border-red-300/40 hover:text-red-100 disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={deletingAuditId === audit.id}
                    onClick={() => handleDeleteAudit(audit.id)}
                    type="button"
                  >
                    {deletingAuditId === audit.id ? "Deleting" : "Delete"}
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </aside>

      <section className="min-w-0 px-4 py-4 sm:px-5 lg:px-6">
        {!activeAudit ? (
          <div className="mx-auto grid min-h-[calc(100vh-32px)] max-w-6xl place-items-center rounded-lg border border-white/10 bg-zinc-950 p-6 shadow-2xl shadow-black/30 sm:p-8">
            <div className="max-w-2xl text-center">
              <p className={eyebrowClass}>Ready</p>
              <h2 className="mt-3 text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                Paste a URL and let VibeFix clean up the visual mess.
              </h2>
              <p className="mx-auto mt-5 max-w-xl text-base leading-7 text-zinc-400">
                You get screenshots, scored issues, a before-and-after plan, and a manual path to generate an improved React + Tailwind component.
              </p>
            </div>
          </div>
        ) : (
          <div className="mx-auto grid w-full max-w-6xl gap-4">
            <header className="rounded-lg border border-white/10 bg-zinc-950 p-5 shadow-2xl shadow-black/25">
              <div className="flex min-w-0 flex-col gap-5 md:flex-row md:items-start md:justify-between">
                <div className="min-w-0">
                  <p className={eyebrowClass}>VibeFix Report</p>
                  <h2 className="mt-2 break-words text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                    {getHostname(activeAudit.url)}
                  </h2>
                  <a
                    className="mt-3 inline-block max-w-full break-words text-sm text-zinc-400 underline decoration-white/20 underline-offset-4 transition hover:text-white"
                    href={activeAudit.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {activeAudit.url}
                  </a>
                </div>
                <ScoreBadge score={activeAudit.score} tone={scoreTone} />
              </div>
            </header>

            <section className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Report status">
              <MetricCard label="Status" value={toTitleCase(activeAudit.status || "complete")} />
              <MetricCard label="Issues" value={activeAudit.issues?.length || 0} />
              <MetricCard label="High Priority" value={highPriorityCount} tone="danger" />
              <MetricCard label="Medium Priority" value={mediumPriorityCount} tone="warn" />
            </section>

            <section className={panelClass}>
              <SectionHeading title="Executive Summary" meta="Audit" />
              <p className="mt-4 max-w-5xl text-base leading-8 text-zinc-300">{activeAudit.summary}</p>
            </section>

            <section className="grid min-w-0 gap-4 xl:grid-cols-2" aria-label="Before and after preview">
              <ScreenshotPreview
                eyebrow="Before"
                label="Desktop"
                src={activeAudit.desktopScreenshot}
                onOpen={openScreenshotViewer}
              />

              <ScreenshotPreview
                eyebrow="Mobile"
                label="Responsive"
                src={activeAudit.mobileScreenshot}
                onOpen={openScreenshotViewer}
              />
            </section>

            <section className="grid min-w-0 gap-4 xl:grid-cols-2">
              <BeforeAfterCard title="Before" items={activeAudit.beforeAfter?.before} />
              <BeforeAfterCard title="After Plan" items={activeAudit.beforeAfter?.after} />
            </section>

            <section className="grid min-w-0 gap-3">
              <SectionHeading title="Design Issues" meta={activeAudit.issues?.length || 0} />

              <div className="grid gap-3">
                {(activeAudit.issues || []).map((issue, index) => (
                  <article className={panelClass} key={`${issue.title}-${index}`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className={getSeverityClass(issue.severity)}>{issue.severity}</span>
                        <h3 className="mt-3 text-lg font-semibold text-white">{issue.title}</h3>
                      </div>
                      <span className="rounded-full border border-white/10 px-3 py-1 text-xs font-bold uppercase text-zinc-500">
                        {issue.area}
                      </span>
                    </div>
                    <p className="mt-4 text-sm leading-7 text-zinc-400">{issue.explanation}</p>
                    <p className="mt-4 rounded-lg border border-emerald-300/15 bg-emerald-400/10 p-3 text-sm font-medium leading-6 text-emerald-100">
                      {issue.suggestion}
                    </p>
                  </article>
                ))}
              </div>
            </section>

            <section className={panelClass}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <SectionHeading
                  title="Improved Preview"
                  meta={activeAudit.improvedPreview ? activeAudit.improvedPreview.mode : "Manual"}
                />
                <button className={primaryButtonWideClass} type="button" onClick={handleGeneratePreview} disabled={isGeneratingPreview}>
                  {isGeneratingPreview
                    ? "Generating Preview"
                    : activeAudit.improvedPreview
                      ? "Regenerate Preview"
                      : "Generate Improved Preview"}
                </button>
              </div>

              {activeAudit.improvedPreview ? (
                <ImprovedPreview preview={activeAudit.improvedPreview} />
              ) : (
                <EmptyPanel text="Generate a preview before deciding whether to create code." />
              )}
            </section>

            <section className={panelClass}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <SectionHeading title="Improved Component" meta={activeAudit.generatedCode?.mode || "React + Tailwind"} />
                <div className="flex flex-wrap gap-2">
                  <button
                    className={primaryButtonWideClass}
                    type="button"
                    onClick={handleGenerateCode}
                    disabled={isGenerating || !activeAudit.improvedPreview}
                  >
                    {isGenerating ? "Generating" : "Generate Improved Version"}
                  </button>
                  <button
                    className={secondaryButtonClass}
                    type="button"
                    onClick={handleCopyCode}
                    disabled={!activeAudit.generatedCode?.code}
                  >
                    {copied ? "Copied" : "Copy Code"}
                  </button>
                  <button
                    className={secondaryButtonClass}
                    type="button"
                    onClick={openCodePreview}
                    disabled={!activeAudit.generatedCode?.code}
                  >
                    View Preview
                  </button>
                </div>
              </div>

              {activeAudit.generatedCode?.code ? (
                <pre className="mt-4 max-h-[420px] max-w-full overflow-auto rounded-lg border border-white/10 bg-black p-4 text-sm leading-7 text-zinc-100">
                  <code>{activeAudit.generatedCode.code}</code>
                </pre>
              ) : (
                <EmptyPanel
                  text={
                    activeAudit.improvedPreview
                      ? "No generated component yet."
                      : "Generate an improved preview before creating code."
                  }
                />
              )}
            </section>
          </div>
        )}
      </section>

      {screenshotViewer ? (
        <div
          className="fixed inset-0 z-30 grid bg-black/85 p-3 backdrop-blur-sm sm:p-6"
          aria-modal="true"
          role="dialog"
          aria-label={`${screenshotViewer.label} full screenshot`}
          onClick={closeScreenshotViewer}
        >
          <div
            className="grid h-[calc(100vh-24px)] w-full max-w-7xl grid-rows-[auto_minmax(0,1fr)] overflow-hidden rounded-lg border border-white/10 bg-zinc-950 shadow-2xl shadow-black sm:h-[calc(100vh-48px)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/10 p-4">
              <div>
                <p className={eyebrowClass}>Full Capture</p>
                <h2 className="mt-1 text-2xl font-semibold text-white">{screenshotViewer.label}</h2>
              </div>
              <button className={secondaryButtonClass} type="button" onClick={closeScreenshotViewer} aria-label="Close screenshot viewer">
                Close
              </button>
            </div>
            <div className="min-h-0 overflow-auto bg-black p-4">
              <img
                className="mx-auto block h-auto w-full max-w-[1440px] rounded-md bg-white"
                src={screenshotViewer.src}
                alt={`${screenshotViewer.label} full website screenshot`}
              />
            </div>
          </div>
        </div>
      ) : null}

      {codePreview ? (
        <div
          className="fixed inset-0 z-30 grid bg-black/85 p-3 backdrop-blur-sm sm:p-6"
          aria-modal="true"
          role="dialog"
          aria-label={`${codePreview.title} generated component preview`}
          onClick={closeCodePreview}
        >
          <div
            className="grid h-[calc(100vh-24px)] w-full max-w-7xl grid-rows-[auto_minmax(0,1fr)] overflow-hidden rounded-lg border border-white/10 bg-zinc-950 shadow-2xl shadow-black sm:h-[calc(100vh-48px)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/10 p-4">
              <div>
                <p className={eyebrowClass}>Local Preview</p>
                <h2 className="mt-1 text-2xl font-semibold text-white">{codePreview.title}</h2>
              </div>
              <button className={secondaryButtonClass} type="button" onClick={closeCodePreview} aria-label="Close generated component preview">
                Close
              </button>
            </div>
            <iframe
              className="h-full w-full bg-white"
              sandbox=""
              srcDoc={codePreview.html}
              title={`${codePreview.title} generated component preview`}
            />
          </div>
        </div>
      ) : null}
    </main>
  );
}

function StatusTile({ label, value }) {
  return (
    <div className="grid min-h-18 min-w-0 rounded-lg border border-white/10 bg-white/[0.035] p-3">
      <span className="text-[11px] font-bold uppercase text-zinc-500">{label}</span>
      <strong className="self-end truncate text-sm font-semibold text-white">{value}</strong>
    </div>
  );
}

function MetricCard({ label, value, tone = "default" }) {
  const toneClass =
    tone === "danger"
      ? "text-red-200"
      : tone === "warn"
        ? "text-amber-200"
        : "text-white";

  return (
    <div className="grid min-h-24 min-w-0 rounded-lg border border-white/10 bg-zinc-950 p-4 shadow-xl shadow-black/20">
      <span className="text-xs font-bold uppercase text-zinc-500">{label}</span>
      <strong className={`self-end truncate text-2xl font-black ${toneClass}`}>{value}</strong>
    </div>
  );
}

function ScoreBadge({ score, tone }) {
  const toneClass = {
    good: "border-emerald-300 text-emerald-100 shadow-emerald-400/10",
    fair: "border-amber-300 text-amber-100 shadow-amber-400/10",
    weak: "border-red-300 text-red-100 shadow-red-400/10",
    neutral: "border-zinc-500 text-white shadow-white/5",
  }[tone];

  return (
    <div className={`grid h-28 w-28 shrink-0 place-items-center rounded-full border-8 bg-black shadow-2xl ${toneClass}`}>
      <div className="text-center">
        <span className="block text-3xl font-black leading-none">{score || "--"}</span>
        <small className="mt-1 block text-xs font-bold uppercase text-zinc-500">Score</small>
      </div>
    </div>
  );
}

function SectionHeading({ title, meta, light = false }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3">
      <span className="min-w-0 truncate text-xs font-black uppercase text-white">{title}</span>
      <small className={`shrink-0 text-xs font-bold uppercase ${light ? "text-zinc-500" : "text-zinc-500"}`}>{meta}</small>
    </div>
  );
}

function ImprovedPreview({ preview }) {
  return (
    <div className="mt-4 grid min-w-0 gap-4">
      <div className="min-w-0 rounded-lg border border-white/10 bg-white/[0.04] p-4">
        <h3 className="text-xl font-semibold text-white">{preview.title}</h3>
        <p className="mt-2 text-sm leading-7 text-zinc-400">{preview.summary}</p>
      </div>

      <div className="grid min-h-44 min-w-0 grid-cols-1 gap-2 rounded-lg border border-white/10 bg-black p-3 sm:grid-cols-[1fr_1.2fr_0.8fr]">
        {(preview.wireframe?.desktop || []).map((item, index) => (
          <span
            className={`grid min-h-14 place-items-center rounded-md border border-white/10 bg-white/[0.055] p-3 text-center text-xs font-bold text-zinc-200 ${
              index === 0 || index === 4 ? "sm:col-span-3" : ""
            } ${index === 1 ? "bg-white/[0.1] sm:col-span-2" : ""}`}
            key={`${item}-${index}`}
          >
            {item}
          </span>
        ))}
      </div>

      <div className="grid min-w-0 gap-3 xl:grid-cols-2">
        {(preview.layout || []).map((item) => (
          <article className="min-w-0 rounded-lg border border-white/10 bg-white/[0.03] p-4" key={item.area}>
            <span className="text-xs font-black uppercase text-zinc-500">{item.area}</span>
            <p className="mt-2 text-sm leading-7 text-zinc-300">{item.after}</p>
          </article>
        ))}
      </div>

      <div className="grid min-w-0 gap-3 xl:grid-cols-2">
        {Object.entries(preview.visualDirection || {}).map(([label, value]) => (
          <div className="min-w-0 border-t border-white/10 pt-3" key={label}>
            <strong className="text-xs font-black uppercase text-white">{toTitleCase(label)}</strong>
            <p className="mt-2 text-sm leading-7 text-zinc-400">{value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function ScreenshotPreview({ eyebrow, label, src, onOpen }) {
  const screenshotSrc = resolveAssetUrl(src);

  return (
    <div className={panelClass}>
      <SectionHeading title={eyebrow} meta={label} />
      <button
        className="group relative mt-4 h-[280px] w-full overflow-hidden rounded-lg border border-white/10 bg-black text-left outline-none transition hover:border-white/25 focus-visible:ring-4 focus-visible:ring-white/15 sm:h-[340px] xl:h-[380px]"
        type="button"
        onClick={() => onOpen(label, screenshotSrc)}
      >
        <img className="block h-auto w-full" src={screenshotSrc} alt={`${label} website screenshot preview`} />
        <span className="absolute bottom-3 right-3 rounded-full border border-white/10 bg-black/85 px-3 py-2 text-xs font-bold text-white shadow-lg transition group-hover:bg-white group-hover:text-black">
          Open full capture
        </span>
      </button>
    </div>
  );
}

function BeforeAfterCard({ title, items = [] }) {
  return (
    <article className={panelClass}>
      <h3 className="text-lg font-semibold text-white">{title}</h3>
      <ul className="mt-4 grid gap-2 pl-4 text-sm leading-7 text-zinc-400">
        {items.map((item) => (
          <li className="list-disc break-words" key={item}>
            {item}
          </li>
        ))}
      </ul>
    </article>
  );
}

function EmptyPanel({ text }) {
  return (
    <p className="mt-4 rounded-lg border border-dashed border-white/10 bg-black/40 p-4 text-sm leading-6 text-zinc-500">
      {text}
    </p>
  );
}

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
    ...options,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Request failed");
  }

  return data;
}

function resolveAssetUrl(value) {
  if (!value) {
    return "";
  }

  try {
    const assetUrl = new URL(value);

    if ((assetUrl.hostname === "localhost" || assetUrl.hostname === "127.0.0.1") && assetUrl.pathname.startsWith("/screenshots/")) {
      return `${API_BASE_URL}${assetUrl.pathname}`;
    }

    return value;
  } catch {
    return value.startsWith("/") ? `${API_BASE_URL}${value}` : value;
  }
}

function getHostname(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function formatDate(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function getGeneratedPreviewHtml(audit) {
  if (audit.generatedCode?.previewHtml) {
    return audit.generatedCode.previewHtml;
  }

  const preview = audit.improvedPreview || {};
  const headline = escapeHtml(preview.title || "Make your website feel sharper in minutes");
  const summary = escapeHtml(
    preview.summary || audit.summary || "AI-backed design audit with clear fixes and improved component output.",
  );
  const primaryFixes = Array.isArray(preview.priorityFixes) ? preview.priorityFixes : [];
  const suggestedContent = Array.isArray(preview.suggestedContent) ? preview.suggestedContent : [];
  const cardItems = primaryFixes.length
    ? primaryFixes.map((item) => `${item.area}: ${item.change}`)
    : suggestedContent.length
      ? suggestedContent
      : audit.suggestions || [];
  const listItems = cardItems
    .slice(0, 4)
    .map((item) => `<li>${escapeHtml(item)}</li>`)
    .join("");

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <style>
      * { box-sizing: border-box; }
      body { margin: 0; font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #111827; color: #172026; }
      .frame { min-height: 100vh; padding: 32px; display: grid; place-items: center; }
      section { width: min(1120px, 100%); background: #f7f2ea; padding: 64px 40px; border-radius: 14px; box-shadow: 0 24px 80px rgba(0,0,0,.24); }
      .grid { display: grid; gap: 40px; grid-template-columns: 1.05fr .95fr; align-items: center; }
      .eyebrow { color: #2f6f73; font-size: 13px; font-weight: 800; text-transform: uppercase; }
      h1 { margin: 16px 0 0; max-width: 760px; font-size: clamp(42px, 6vw, 72px); line-height: .96; letter-spacing: -0.03em; }
      p { margin: 22px 0 0; max-width: 620px; color: #415058; font-size: 18px; line-height: 1.7; }
      .actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 32px; }
      a { border-radius: 8px; padding: 14px 18px; font-size: 14px; font-weight: 800; text-decoration: none; }
      .primary { background: #d9583b; color: #fff; }
      .secondary { border: 1px solid rgba(23,32,38,.2); color: #172026; }
      .card { display: grid; gap: 16px; border: 1px solid rgba(23,32,38,.1); border-radius: 12px; background: #fff; padding: 24px; box-shadow: 0 16px 40px rgba(23,32,38,.08); }
      .score { display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid rgba(23,32,38,.1); padding-bottom: 14px; }
      .score span:first-child { color: #415058; font-size: 14px; font-weight: 800; }
      .score span:last-child { font-size: 42px; font-weight: 900; }
      ul { display: grid; gap: 12px; margin: 0; padding-left: 20px; color: #415058; line-height: 1.6; }
      @media (max-width: 780px) { .frame { padding: 14px; } section { padding: 40px 22px; } .grid { grid-template-columns: 1fr; } }
    </style>
  </head>
  <body>
    <div class="frame">
      <section>
        <div class="grid">
          <div>
            <div class="eyebrow">Design audit result</div>
            <h1>${headline}</h1>
            <p>${summary}</p>
            <div class="actions">
              <a class="primary" href="#contact">Start improving</a>
              <a class="secondary" href="#report">View design notes</a>
            </div>
          </div>
          <div class="card">
            <div class="score"><span>Design score</span><span>${audit.score || 0}</span></div>
            <ul>${listItems}</ul>
          </div>
        </div>
      </section>
    </div>
  </body>
</html>`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function getScoreTone(score) {
  if (!score) return "neutral";
  if (score >= 80) return "good";
  if (score >= 65) return "fair";
  return "weak";
}

function getSeverityCount(issues = [], severity) {
  return issues.filter((issue) => issue.severity === severity).length;
}

function getSeverityClass(severity) {
  const base = "inline-flex rounded-full px-2.5 py-1 text-xs font-black uppercase";

  if (severity === "high") {
    return `${base} bg-red-400/15 text-red-200 ring-1 ring-red-300/20`;
  }

  if (severity === "medium") {
    return `${base} bg-amber-400/15 text-amber-200 ring-1 ring-amber-300/20`;
  }

  return `${base} bg-emerald-400/15 text-emerald-200 ring-1 ring-emerald-300/20`;
}

function toTitleCase(value) {
  return String(value).replace(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase());
}

const eyebrowClass = "text-xs font-black uppercase tracking-normal text-zinc-500";
const panelClass = "min-w-0 rounded-lg border border-white/10 bg-zinc-950 p-4 shadow-xl shadow-black/25";
const primaryButtonClass =
  "h-11 rounded-md bg-white px-4 text-sm font-black text-black transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-60";
const primaryButtonWideClass =
  "min-h-11 rounded-md bg-white px-4 text-sm font-black text-black transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-60";
const secondaryButtonClass =
  "min-h-11 rounded-md border border-white/10 bg-black px-4 text-sm font-black text-white transition hover:border-white/25 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60";

export default App;
