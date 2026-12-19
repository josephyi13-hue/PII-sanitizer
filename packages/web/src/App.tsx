import type { EntityCategory } from "@pii-sanitizer/core";
import { ENTITY_CATEGORIES } from "../../core/src/types.js";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from "react";
import { ACCEPTED_FILE_TYPES, sourceKindFromFileName } from "./lib/files.js";
import {
  getSampleById,
  parseSampleQuery,
  processSampleWithClient,
  sessionOptionsForSample,
  WORKSPACE_SAMPLES,
  type SampleId,
} from "./lib/samples.js";
import { SanitizerWorkerClient } from "./lib/workerClient.js";
import { OfflinePanel } from "./OfflinePanel.js";
import type { SanitizedPayload, SessionOptions, WorkerResponse } from "./worker/protocol.js";

const CATEGORY_LABELS: Record<EntityCategory, string> = {
  EMAIL: "Email",
  SSN: "SSN",
  PHONE: "Phone",
  CREDIT_CARD: "Credit card",
  IP_ADDRESS: "IP address",
  DATE: "Date",
  CUSTOM: "Custom",
};

function optionsFromState(
  enabled: Record<EntityCategory, boolean>,
  customDenyList: string[],
  scrubColumns: string[],
): SessionOptions {
  return {
    disabledCategories: ENTITY_CATEGORIES.filter((category) => !enabled[category]),
    customDenyList,
    scrubColumns,
  };
}

function allEnabled(): Record<EntityCategory, boolean> {
  return {
    EMAIL: true,
    SSN: true,
    PHONE: true,
    CREDIT_CARD: true,
    IP_ADDRESS: true,
    DATE: true,
    CUSTOM: true,
  };
}

async function copyText(value: string): Promise<boolean> {
  if (!value) {
    return false;
  }
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}

export function App() {
  const clientRef = useRef<SanitizerWorkerClient | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const autoSampleStarted = useRef(false);
  const [workerReady, setWorkerReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [enabled, setEnabled] = useState<Record<EntityCategory, boolean>>(allEnabled);
  const [denyDraft, setDenyDraft] = useState("");
  const [customDenyList, setCustomDenyList] = useState<string[]>([]);
  const [scrubColumns, setScrubColumns] = useState<string[]>([]);
  const [result, setResult] = useState<SanitizedPayload | null>(null);
  const [llmOutput, setLlmOutput] = useState("");
  const [fuzzyMatch, setFuzzyMatch] = useState(false);
  const [rehydrated, setRehydrated] = useState("");
  const [copyNotice, setCopyNotice] = useState<string | null>(null);

  const sessionOptions = useMemo(
    () => optionsFromState(enabled, customDenyList, scrubColumns),
    [enabled, customDenyList, scrubColumns],
  );

  useEffect(() => {
    const client = new SanitizerWorkerClient();
    clientRef.current = client;
    setWorkerReady(true);
    return () => {
      client.dispose();
      clientRef.current = null;
      setWorkerReady(false);
    };
  }, []);

  const applyResult = useCallback((payload: SanitizedPayload) => {
    setResult(payload);
    setError(null);
    setRehydrated("");
  }, []);

  const runWorker = useCallback(
    async (task: (client: SanitizerWorkerClient) => Promise<void>) => {
      const client = clientRef.current;
      if (!client) {
        setError("The sanitizer worker is not ready.");
        return;
      }
      setBusy(true);
      setError(null);
      try {
        await task(client);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Workspace request failed.");
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  const handleWorkerResponse = useCallback(
    (response: Awaited<ReturnType<SanitizerWorkerClient["resanitize"]>>) => {
      if (response.type === "error") {
        setError(response.message);
        return;
      }
      if (response.type === "result") {
        applyResult(response.payload);
      }
    },
    [applyResult],
  );

  const processFile = useCallback(
    async (file: File) => {
      if (!sourceKindFromFileName(file.name)) {
        setError("Use a .pdf, .docx, .csv, .txt, or .md file.");
        return;
      }

      setResult(null);
      setScrubColumns([]);
      setRehydrated("");
      await runWorker(async (client) => {
        const buffer = await file.arrayBuffer();
        const response = await client.processFile(file.name, buffer, {
          ...sessionOptions,
          scrubColumns: [],
        });
        new Uint8Array(buffer).fill(0);
        handleWorkerResponse(response);
      });
    },
    [handleWorkerResponse, runWorker, sessionOptions],
  );

  const loadSample = useCallback(
    async (sampleId: SampleId) => {
      const sample = getSampleById(sampleId);
      const options = sessionOptionsForSample(sample);

      setEnabled(allEnabled());
      setCustomDenyList([...sample.customDenyList]);
      setScrubColumns([]);
      setDenyDraft("");
      setPasteText(sample.kind === "prompt" ? sample.text : "");
      setResult(null);
      setLlmOutput("");
      setRehydrated("");
      setCopyNotice(null);

      await runWorker(async (client) => {
        const response = await processSampleWithClient<WorkerResponse>(
          client,
          sample,
          options,
        );
        handleWorkerResponse(response);
      });
    },
    [handleWorkerResponse, runWorker],
  );

  useEffect(() => {
    if (!workerReady || autoSampleStarted.current) {
      return;
    }
    const sampleId = parseSampleQuery(window.location.search);
    if (!sampleId) {
      return;
    }
    autoSampleStarted.current = true;
    void loadSample(sampleId);
  }, [loadSample, workerReady]);

  const processPaste = useCallback(async () => {
    const text = pasteText.trim();
    if (!text) {
      setError("Paste text or Markdown before sanitizing.");
      return;
    }

    setResult(null);
    setScrubColumns([]);
    setRehydrated("");
    await runWorker(async (client) => {
      const response = await client.processText(text, sessionOptions);
      handleWorkerResponse(response);
    });
  }, [handleWorkerResponse, pasteText, runWorker, sessionOptions]);

  const resanitize = useCallback(
    async (nextOptions: SessionOptions) => {
      if (!result) {
        return;
      }
      await runWorker(async (client) => {
        const response = await client.resanitize(nextOptions);
        handleWorkerResponse(response);
      });
    },
    [handleWorkerResponse, result, runWorker],
  );

  useEffect(() => {
    if (!result) {
      return;
    }
    void resanitize(sessionOptions);
    // Re-run when chips, deny-list, or CSV scrub columns change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, customDenyList, scrubColumns]);

  const onDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setDragActive(false);
      const file = event.dataTransfer.files[0];
      if (file) {
        void processFile(file);
      }
    },
    [processFile],
  );

  const onFilePicked = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (file) {
        void processFile(file);
      }
    },
    [processFile],
  );

  const toggleCategory = (category: EntityCategory) => {
    setEnabled((current) => ({
      ...current,
      [category]: !current[category],
    }));
  };

  const addDenyTerm = (event: FormEvent) => {
    event.preventDefault();
    const term = denyDraft.trim();
    if (!term || customDenyList.includes(term)) {
      setDenyDraft("");
      return;
    }
    setCustomDenyList((current) => [...current, term]);
    setDenyDraft("");
  };

  const toggleScrubColumn = (header: string) => {
    setScrubColumns((current) =>
      current.includes(header)
        ? current.filter((entry) => entry !== header)
        : [...current, header],
    );
  };

  const rehydrate = async () => {
    await runWorker(async (client) => {
      const response = await client.rehydrate(llmOutput, fuzzyMatch);
      if (response.type === "error") {
        setError(response.message);
        return;
      }
      if (response.type === "rehydrated") {
        setRehydrated(response.text);
      }
    });
  };

  const clearSession = async () => {
    await runWorker(async (client) => {
      await client.clear();
      setPasteText("");
      setDenyDraft("");
      setCustomDenyList([]);
      setScrubColumns([]);
      setEnabled(allEnabled());
      setResult(null);
      setLlmOutput("");
      setFuzzyMatch(false);
      setRehydrated("");
      setError(null);
      setCopyNotice(null);
    });
  };

  const copySanitized = async () => {
    const ok = await copyText(result?.sanitized ?? "");
    setCopyNotice(ok ? "Sanitized Markdown copied." : "Copy failed.");
  };

  const copyRehydrated = async () => {
    const ok = await copyText(rehydrated);
    setCopyNotice(ok ? "Rehydrated output copied." : "Copy failed.");
  };

  return (
    <div className="workspace">
      <header className="hero">
        <p className="eyebrow">Local vault · zero upload</p>
        <p className="nav-home">
          <a href="/">Back to overview</a>
        </p>
        <h1>PII Sanitizer Workspace</h1>
        <p className="lede">
          Parse documents and replace sensitive values in a dedicated Web Worker.
          Nothing is uploaded, and the session vault stays in memory only.
        </p>
      </header>

      <OfflinePanel />

      <section className="panel samples">
        <h2>Try a synthetic sample</h2>
        <p className="muted">
          These fixtures are generated in this browser. Clicking a sample makes no
          network requests and still runs through the local Web Worker.
        </p>
        <div className="row sample-actions">
          {WORKSPACE_SAMPLES.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => void loadSample(sample.id)}
              disabled={busy}
            >
              {sample.label}
            </button>
          ))}
        </div>
      </section>

      <section className="panel ingest">
        <div
          className={`dropzone${dragActive ? " is-active" : ""}`}
          onDragEnter={(event) => {
            event.preventDefault();
            setDragActive(true);
          }}
          onDragOver={(event) => {
            event.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={onDrop}
        >
          <p>Drop a PDF, DOCX, CSV, TXT, or Markdown file here.</p>
          <button type="button" onClick={() => fileInputRef.current?.click()}>
            Choose file
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_FILE_TYPES}
            onChange={onFilePicked}
            hidden
          />
        </div>

        <label className="stack">
          <span>Or paste text / Markdown</span>
          <textarea
            value={pasteText}
            onChange={(event) => setPasteText(event.target.value)}
            rows={7}
            placeholder="Paste a note, email draft, or Markdown excerpt."
          />
        </label>
        <div className="row">
          <button type="button" onClick={() => void processPaste()} disabled={busy}>
            Sanitize pasted text
          </button>
          <button type="button" className="danger" onClick={() => void clearSession()}>
            Clear Session / Wipe Vault
          </button>
        </div>
      </section>

      <section className="panel">
        <h2>Entity toggles</h2>
        <div className="chips">
          {ENTITY_CATEGORIES.map((category) => {
            const count = result?.counts[category] ?? 0;
            const isOn = enabled[category];
            return (
              <button
                key={category}
                type="button"
                className={`chip${isOn ? " is-on" : ""}`}
                aria-pressed={isOn}
                onClick={() => toggleCategory(category)}
              >
                <span>{CATEGORY_LABELS[category]}</span>
                <strong>{count}</strong>
              </button>
            );
          })}
        </div>

        <form className="deny-form" onSubmit={addDenyTerm}>
          <label className="stack">
            <span>Custom deny-list</span>
            <div className="row">
              <input
                value={denyDraft}
                onChange={(event) => setDenyDraft(event.target.value)}
                placeholder="Add a name, project, or phrase"
              />
              <button type="submit">Add term</button>
            </div>
          </label>
        </form>
        {customDenyList.length > 0 ? (
          <ul className="deny-list">
            {customDenyList.map((term) => (
              <li key={term}>
                <span>{term}</span>
                <button
                  type="button"
                  onClick={() =>
                    setCustomDenyList((current) => current.filter((entry) => entry !== term))
                  }
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">No custom terms yet.</p>
        )}

        {result?.sourceKind === "csv" && result.csvHeaders.length > 0 ? (
          <div className="csv-scrub">
            <h3>CSV column scrubbing</h3>
            <p className="muted">
              Selected columns are replaced with [REDACTED] before sanitization.
            </p>
            <div className="chips">
              {result.csvHeaders.map((header) => {
                const selected = scrubColumns.includes(header);
                return (
                  <button
                    key={header}
                    type="button"
                    className={`chip${selected ? " is-on" : ""}`}
                    aria-pressed={selected}
                    onClick={() => toggleScrubColumn(header)}
                  >
                    {header}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </section>

      {result?.isScannedWarning ? (
        <div className="warning" role="alert">
          This PDF looks scanned or image-only. No extractable text was found, so
          sanitization has nothing to replace. Run OCR locally before retrying.
        </div>
      ) : null}

      {error ? (
        <div className="error" role="alert">
          {error}
        </div>
      ) : null}

      {busy ? <p className="status">Worker is processing locally…</p> : null}
      {copyNotice ? <p className="status">{copyNotice}</p> : null}

      <section className="panel">
        <div className="row spread">
          <h2>Sanitized Markdown</h2>
          <button type="button" onClick={() => void copySanitized()} disabled={!result?.sanitized}>
            Copy sanitized Markdown
          </button>
        </div>
        <p className="muted">
          {result
            ? `${result.fileName ?? "Pasted text"} · ${result.vaultSize} vault ${
                result.vaultSize === 1 ? "entry" : "entries"
              }`
            : "Load a file or paste text to begin."}
        </p>
        <textarea readOnly value={result?.sanitized ?? ""} rows={12} />
      </section>

      <section className="panel">
        <h2>Local rehydration</h2>
        <p className="muted">
          Paste an LLM response that still contains tokens such as [EMAIL_1]. Rehydration
          uses the in-memory vault only.
        </p>
        <textarea
          value={llmOutput}
          onChange={(event) => setLlmOutput(event.target.value)}
          rows={7}
          placeholder="Paste the model response here."
        />
        <div className="row">
          <label className="toggle">
            <input
              type="checkbox"
              checked={fuzzyMatch}
              onChange={(event) => setFuzzyMatch(event.target.checked)}
            />
            Fuzzy match tokens
          </label>
          <button type="button" onClick={() => void rehydrate()} disabled={busy || !llmOutput}>
            Rehydrate locally
          </button>
          <button type="button" onClick={() => void copyRehydrated()} disabled={!rehydrated}>
            Copy rehydrated output
          </button>
        </div>
        <textarea readOnly value={rehydrated} rows={8} />
      </section>
    </div>
  );
}
