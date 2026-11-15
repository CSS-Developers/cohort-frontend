"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useAuth } from "./AuthProvider";
import { ApiError, apiDownload, apiRequest, isApiBaseConfigured } from "../lib/api";
import {
  buildLocalSnapshot,
  dataCategories,
  deletionConsequences,
  deletionReasons,
  demoDeletionReference,
  downloadFile,
  exportFilename,
  retentionNotes,
} from "../lib/security";
import { AlertTriangle, ArrowRight, Check, Download, Lock, Trash } from "./Icons";

const CONFIRM_WORD = "DELETE";

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

type ExportState = "idle" | "working" | "local" | "done";

export default function DataRightsPanel() {
  const { user, mode } = useAuth();
  const live = mode === "live" && isApiBaseConfigured();

  const [exportState, setExportState] = useState<ExportState>("idle");
  const [exportNote, setExportNote] = useState("");
  const [exportError, setExportError] = useState("");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [reason, setReason] = useState(deletionReasons[0]);
  const [detail, setDetail] = useState("");
  const [confirmWord, setConfirmWord] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [deleteResult, setDeleteResult] = useState<{ reference: string; live: boolean } | null>(null);

  const canDelete = confirmWord.trim().toUpperCase() === CONFIRM_WORD && acknowledged && !deleting;

  const grouped = useMemo(() => dataCategories, []);

  useEffect(() => {
    if (!dialogOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setDialogOpen(false);
    }
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [dialogOpen]);

  async function exportData() {
    setExportError("");
    setExportNote("");
    setExportState("working");
    try {
      if (live) {
        try {
          const blob = await apiDownload("/me/data-export");
          saveBlob(blob, exportFilename(user));
          setExportState("done");
          setExportNote("Downloaded. The file contains everything the API holds for your account.");
          return;
        } catch (requestError) {
          const status = requestError instanceof ApiError ? requestError.status : 0;
          const unavailable =
            status === 0 || status === 404 || status === 405 || status === 501 || status === 403;
          if (!unavailable) {
            setExportState("idle");
            setExportError(
              requestError instanceof ApiError
                ? requestError.message
                : "The export could not be prepared. Try again shortly.",
            );
            return;
          }
        }
      }
      const snapshot = buildLocalSnapshot(user, {
        data_categories: dataCategories.map(category => category.label),
        note: live
          ? "The server export endpoint is not switched on, so this file is a browser-side snapshot of cached account data."
          : "Preview mode: this file is a browser-side snapshot built from sample account data.",
      });
      downloadFile(exportFilename(user), JSON.stringify(snapshot, null, 2));
      setExportState("local");
      setExportNote(
        live
          ? "The server export endpoint is not switched on yet, so we built a snapshot from what this browser holds. Request a full export once it is enabled."
          : "Preview mode — this is a snapshot of sample data so you can see the format. Nothing left your browser.",
      );
    } finally {
      setExportState(current => (current === "working" ? "idle" : current));
    }
  }

  async function requestDeletion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDeleteError("");
    setDeleting(true);
    try {
      if (live) {
        const result = await apiRequest<{ reference?: string; status?: string }>(
          "/me/deletion-request",
          {
            method: "POST",
            body: JSON.stringify({ reason, detail: detail.trim() || undefined }),
          },
        );
        setDeleteResult({ reference: result?.reference || demoDeletionReference(), live: true });
      } else {
        setDeleteResult({ reference: demoDeletionReference(), live: false });
      }
      setDialogOpen(false);
      setReason(deletionReasons[0]);
      setDetail("");
      setConfirmWord("");
      setAcknowledged(false);
    } catch (requestError) {
      const status = requestError instanceof ApiError ? requestError.status : 0;
      if (status === 0 || status === 404 || status === 405 || status === 501) {
        setDeleteResult({ reference: demoDeletionReference(), live: false });
        setDialogOpen(false);
        setReason(deletionReasons[0]);
        setDetail("");
        setConfirmWord("");
        setAcknowledged(false);
      } else {
        setDeleteError(
          requestError instanceof ApiError
            ? requestError.message
            : "The deletion request could not be sent. Try again.",
        );
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="data-rights" id="data">
      <section className="security-card">
        <div className="security-card-head">
          <div>
            <span className="mono-label">YOUR DATA</span>
            <h2>Take a copy with you</h2>
          </div>
          <span className="security-state is-neutral">
            <Download /> Export
          </span>
        </div>
        <p className="security-lede">
          One file, in a readable format: your profile, learning progress, submissions, lab
          sessions, payments, notifications and certificates. No support ticket, no waiting for a
          human.
        </p>

        <div className="data-map">
          {grouped.map(category => (
            <div key={category.key}>
              <strong>{category.label}</strong>
              <small>{category.detail}</small>
              <em>{category.kept}</em>
            </div>
          ))}
        </div>

        <div className="data-actions">
          <button
            type="button"
            className="ui-button ui-button--primary"
            onClick={() => void exportData()}
            disabled={exportState === "working"}
          >
            <Download /> {exportState === "working" ? "Preparing…" : "Download my data"} <ArrowRight />
          </button>
          {exportState === "done" || exportState === "local" ? (
            <span className="data-result">
              <Check /> {exportState === "done" ? "Export downloaded" : "Snapshot downloaded"}
            </span>
          ) : null}
        </div>
        {exportNote ? (
          <p className={`account-note ${exportState === "local" ? "is-warning" : ""}`} role="status">
            {exportState === "local" ? <AlertTriangle /> : <Check />}
            {exportNote}
          </p>
        ) : null}
        {exportError ? (
          <p className="form-error" role="alert">
            {exportError}
          </p>
        ) : null}
      </section>

      <section className="security-card security-card--danger">
        <div className="security-card-head">
          <div>
            <span className="mono-label">DELETE ACCOUNT</span>
            <h2>Close your account</h2>
          </div>
          <span className="security-state is-danger">
            <Trash /> Permanent
          </span>
        </div>
        <p className="security-lede">
          Deletion removes your personal data and keeps anonymised records needed for certificates
          and statistics. Certificates already issued stay verifiable through their public ID,
          without your name.
        </p>

        <ul className="danger-list">
          {deletionConsequences.map(item => (
            <li key={item}>
              <AlertTriangle /> {item}
            </li>
          ))}
        </ul>

        {deleteResult ? (
          <div className="deletion-result" role="status">
            <strong>
              {deleteResult.live ? "Deletion request received." : "Request prepared locally."}
            </strong>
            <p>
              Reference <code>{deleteResult.reference}</code>.{" "}
              {deleteResult.live
                ? "Your data is reviewed and removed within 14 days. You will be signed out before then."
                : "The deletion endpoint is not switched on, so nothing was sent. Request it again once the backend enables account deletion."}
            </p>
          </div>
        ) : (
          <button
            type="button"
            className="ui-button ui-button--danger"
            onClick={() => setDialogOpen(true)}
          >
            <Trash /> Delete my account
          </button>
        )}
      </section>

      <section className="security-card">
        <div className="security-card-head">
          <div>
            <span className="mono-label">RETENTION</span>
            <h2>What is kept, and for how long</h2>
          </div>
          <span className="security-state is-neutral">
            <Lock /> Act 843
          </span>
        </div>
        <ul className="retention-list">
          {retentionNotes.map(item => (
            <li key={item}>
              <Check /> {item}
            </li>
          ))}
        </ul>
        <p className="billing-note">
          We never sell learner data. Sponsors see anonymised progress only, unless a learner opts
          in. ID photos and webcam snapshots are deleted on the schedule above, not kept indefinitely.
        </p>
      </section>

      {dialogOpen ? (
        <div className="ui-dialog-backdrop" role="presentation" onClick={() => setDialogOpen(false)}>
          <div
            className="ui-dialog deletion-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="deletion-title"
            onClick={event => event.stopPropagation()}
          >
            <div className="deletion-dialog-head">
              <div>
                <span className="mono-label">IRREVERSIBLE</span>
                <h2 id="deletion-title">Delete your account?</h2>
              </div>
              <button
                type="button"
                className="deletion-dialog-close"
                onClick={() => setDialogOpen(false)}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <form className="deletion-form" onSubmit={requestDeletion}>
              <p>
                Please take a copy of your data first. Once deletion is processed it cannot be
                undone, and a new account cannot reclaim past certificates.
              </p>

              <label>
                Why are you leaving? <span>Optional, used to improve the course</span>
                <select value={reason} onChange={event => setReason(event.target.value)}>
                  {deletionReasons.map(item => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </label>

              <label>
                Anything else? <span>Optional</span>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={detail}
                  onChange={event => setDetail(event.target.value)}
                  placeholder="What could we have done better?"
                />
              </label>

              <label className="deletion-confirm">
                Type <strong>{CONFIRM_WORD}</strong> to confirm
                <input
                  value={confirmWord}
                  onChange={event => setConfirmWord(event.target.value)}
                  autoComplete="off"
                  placeholder={CONFIRM_WORD}
                  required
                />
              </label>

              <label className="checkbox-label deletion-ack">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  onChange={event => setAcknowledged(event.target.checked)}
                />
                I understand this cannot be undone.
              </label>

              {deleteError ? (
                <p className="form-error" role="alert">
                  {deleteError}
                </p>
              ) : null}

              <div className="ui-dialog-actions">
                <button
                  type="button"
                  className="ui-button ui-button--secondary"
                  onClick={() => setDialogOpen(false)}
                >
                  Keep my account
                </button>
                <button type="submit" className="ui-button ui-button--danger" disabled={!canDelete}>
                  {deleting ? "Sending…" : "Delete permanently"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
