import React, { useState, useRef, useCallback, useId } from "react";
import { formatBytes } from "./formatters";
import { uploadFile } from "./uploadApi";

// ─── Types ────────────────────────────────────────────────────────────────────

interface IdleState {
  status: "idle";
}
interface SelectedState {
  status: "selected";
  file: File;
  preview: string | null;
}
interface UploadingState {
  status: "uploading";
  file: File;
  preview: string | null;
  progress: number;
}
interface UploadedState {
  status: "uploaded";
  file: File;
  preview: string | null;
}

type FileState = IdleState | SelectedState | UploadingState | UploadedState;

// ─── Constants ────────────────────────────────────────────────────────────────

const ALLOWED_TYPES: string[] = ["application/pdf", "image/png", "image/jpeg"];

const ALLOWED_LABELS: Record<string, string> = {
  "application/pdf": "PDF",
  "image/png": "PNG",
  "image/jpeg": "JPG",
};

const MAX_SIZE = 5 * 1024 * 1024; // 5 MB

// ─── Helpers ──────────────────────────────────────────────────────────────────

function validateFile(file: File): string | null {
  if (!ALLOWED_TYPES.includes(file.type)) {
    return "File type not allowed. Please upload a PDF, PNG, or JPG file.";
  }
  if (file.size > MAX_SIZE) {
    return `File too large (${formatBytes(file.size)}). Maximum size is 5 MB.`;
  }
  return null;
}

function readFileAsDataURL(file: File): Promise<string | null> {
  if (!file.type.startsWith("image/")) return Promise.resolve(null);
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve((e.target?.result as string) ?? null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

// ─── Component ────────────────────────────────────────────────────────────────

export function FileUploadField(): React.ReactElement {
  const [fileState, setFileState] = useState<FileState>({ status: "idle" });
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const errorId = useId();

  // ── Derived state ────────────────────────────────────────────────────────────
  const isUploading: boolean = fileState.status === "uploading";
  const hasFile: boolean =
    fileState.status === "selected" ||
    fileState.status === "uploading" ||
    fileState.status === "uploaded";

  const currentFile: File | null =
    fileState.status !== "idle" ? (fileState as SelectedState | UploadingState | UploadedState).file : null;

  const currentPreview: string | null =
    fileState.status !== "idle" ? (fileState as SelectedState | UploadingState | UploadedState).preview : null;

  const progress: number =
    fileState.status === "uploading" ? (fileState as UploadingState).progress : 0;

  // ── Handlers ─────────────────────────────────────────────────────────────────

  const processFile = useCallback(async (file: File): Promise<void> => {
    const validationError = validateFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    const preview = await readFileAsDataURL(file);
    setFileState({ status: "selected", file, preview });
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>): void => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) void processFile(file);
    },
    [processFile]
  );

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>): void => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (): void => setIsDragging(false);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0];
    if (file) void processFile(file);
    e.target.value = "";
  };

  const handleRemove = (): void => {
    setFileState({ status: "idle" });
    setError(null);
  };

  const handleUpload = async (): Promise<void> => {
    if (fileState.status !== "selected") return;
    const { file, preview } = fileState as SelectedState;

    setFileState({ status: "uploading", file, preview, progress: 0 });

    let prog = 0;
    const interval = setInterval(() => {
      prog = Math.min(prog + 12, 90);
      setFileState((prev) =>
        prev.status === "uploading"
          ? { ...(prev as UploadingState), progress: prog }
          : prev
      );
    }, 80);

    try {
      await uploadFile(file);
      clearInterval(interval);
      setFileState({ status: "uploaded", file, preview });
    } catch {
      clearInterval(interval);
      setError("Upload failed. Please try again.");
      setFileState({ status: "selected", file, preview });
    }
  };

  const handleDropZoneKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      inputRef.current?.click();
    }
  };

  // ── Render ───────────────────────────────────────────────────────────────────

  const dropZoneClass = ["drop-zone", isDragging ? "dragging" : "", error ? "has-error" : ""]
    .filter(Boolean)
    .join(" ");

  const fileCardClass = ["file-card", fileState.status === "uploaded" ? "file-card--success" : ""]
    .filter(Boolean)
    .join(" ");

  const uploadBtnClass = ["btn btn--upload", isUploading ? "btn--uploading" : ""]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="upload-field">

      {/* ── Drop Zone ── */}
      {!hasFile && (
        <div
          className={dropZoneClass}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onKeyDown={handleDropZoneKeyDown}
          tabIndex={0}
          role="button"
          aria-label="File upload drop zone. Press Enter or Space to browse files."
          aria-describedby={error ? errorId : undefined}
          aria-invalid={error ? true : undefined}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg"
            onChange={handleInputChange}
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
          />

          <div className="drop-zone__icon">
            <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
              <path
                d="M24 6L24 32M24 6L16 14M24 6L32 14"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M8 34V40C8 41.1 8.9 42 10 42H38C39.1 42 40 41.1 40 40V34"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </div>

          <p className="drop-zone__headline">Drop your file here</p>
          <p className="drop-zone__sub">or</p>

          <button
            type="button"
            className="btn btn--browse"
            onClick={() => inputRef.current?.click()}
          >
            Browse Files
          </button>

          <p className="drop-zone__hint">PDF · PNG · JPG &nbsp;·&nbsp; Max 5 MB</p>
        </div>
      )}

      {/* ── File Card ── */}
      {hasFile && currentFile && (
        <div className={fileCardClass}>
          <div className="file-card__main">

            {/* Thumbnail or file icon */}
            <div className="file-card__thumb">
              {currentPreview ? (
                <img src={currentPreview} alt="File preview" className="file-card__img" />
              ) : (
                <div className="file-card__icon">
                  <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
                    <path
                      d="M6 4h14l8 8v18a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2z"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M20 4v8h8"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              )}
              <span className="file-card__badge">
                {ALLOWED_LABELS[currentFile.type] ?? "FILE"}
              </span>
            </div>

            {/* File info */}
            <div className="file-card__info">
              <p className="file-card__name">{currentFile.name}</p>
              <p className="file-card__meta">
                {formatBytes(currentFile.size)}&nbsp;·&nbsp;
                {ALLOWED_LABELS[currentFile.type] ?? "Unknown type"}
              </p>

              {isUploading && (
                <div
                  className="progress-bar"
                  role="progressbar"
                  aria-valuenow={progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Upload progress"
                >
                  <div className="progress-bar__fill" style={{ width: `${progress}%` }} />
                </div>
              )}

              {isUploading && (
                <p className="file-card__uploading">Uploading… {progress}%</p>
              )}

              {fileState.status === "uploaded" && (
                <p className="file-card__success">
                  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="inline-icon">
                    <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5" />
                    <path
                      d="M5 8l2 2 4-4"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  Uploaded successfully
                </p>
              )}
            </div>

            {/* Remove / clear button */}
            <div className="file-card__actions">
              <button
                type="button"
                className="btn btn--remove"
                onClick={handleRemove}
                disabled={isUploading}
                aria-label={
                  fileState.status === "uploaded" ? "Upload another file" : "Remove file"
                }
              >
                <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path
                    d="M4 4l8 8M12 4l-8 8"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Error message ── */}
      {error && (
        <p id={errorId} className="error-msg" role="alert">
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="inline-icon">
            <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5" />
            <path
              d="M8 5v3.5M8 11v.5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          {error}
        </p>
      )}

      {/* ── Upload button ── */}
      {(fileState.status === "selected" || isUploading) && (
        <button
          type="button"
          className={uploadBtnClass}
          onClick={() => void handleUpload()}
          disabled={isUploading}
          aria-busy={isUploading}
        >
          {isUploading ? (
            <>
              <span className="spinner" aria-hidden="true" />
              Uploading…
            </>
          ) : (
            <>
              <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="inline-icon">
                <path
                  d="M8 2v9M5 5L8 2l3 3"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M2 12v1a1 1 0 001 1h10a1 1 0 001-1v-1"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
              Upload File
            </>
          )}
        </button>
      )}
    </div>
  );
}

export default FileUploadField;