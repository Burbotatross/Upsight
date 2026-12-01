import React, { useEffect, useId, useRef, useState } from "react";
import type { Account } from "./types";

type DemoMembershipControlProps = {
  membership: Account["membership"];
  onMembershipChange: (membership: Account["membership"]) => Promise<boolean>;
  placement: "sidebar" | "profile";
  openRequest?: number;
};

export default function DemoMembershipControl({ membership, onMembershipChange, placement, openRequest = 0 }: DemoMembershipControlProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dialogId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const nextMembership = membership === "Free" ? "Premium" : "Free";

  useEffect(() => {
    if (openRequest > 0 && membership === "Free") { setError(""); setOpen(true); }
  }, [openRequest]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const close = () => {
    if (busy) return;
    setOpen(false);
    setError("");
  };

  const confirm = async () => {
    setBusy(true);
    setError("");
    try {
      const updated = await onMembershipChange(nextMembership);
      if (updated) setOpen(false);
      else setError("Your account changed before this update could finish. Please try again.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Your demo membership couldn’t be updated. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const openDialog = () => {
    setError("");
    setOpen(true);
  };

  return <>
    {membership === "Free"
      ? <button ref={triggerRef} className={placement === "sidebar" ? "membership-upgrade" : "secondary"} type="button" onClick={openDialog}>Upgrade to Premium</button>
      : <button ref={triggerRef} className="membership-switch" type="button" onClick={openDialog}>Switch back to Free demo</button>}
    <dialog
      ref={dialogRef}
      className="membership-dialog"
      aria-labelledby={`${dialogId}-title`}
      aria-describedby={`${dialogId}-description ${dialogId}-disclaimer`}
      onCancel={event => { event.preventDefault(); close(); }}
      onClose={() => { if (open) setOpen(false); }}
      onClick={event => { if (event.target === dialogRef.current) close(); }}
    >
      <div className="membership-dialog-inner">
        <div className="membership-kicker">UPSIGHT / DEMO MEMBERSHIP</div>
        <h2 id={`${dialogId}-title`}>{nextMembership === "Premium" ? "A wider daily secondhand edit." : "Return to the Free demo?"}</h2>
        <p id={`${dialogId}-description`}>
          {nextMembership === "Premium"
            ? <>Premium demo includes up to <strong>150 secondhand finds each day</strong> for <strong>CAD $9.99 per month</strong>.</>
            : "Switching to Free demo returns your daily secondhand selection to up to 5 finds."}
        </p>
        <p className="membership-availability">Finds depend on your saved preferences and available matching trial items. Your favourites stay with your account when switching plans.</p>
        <div id={`${dialogId}-disclaimer`} className="membership-disclaimer">
          <strong>This is a demo only.</strong>
          <span>No payment will be taken. There is no subscription, and no payment details are required.</span>
        </div>
        {error && <p className="error-box" role="alert">{error}</p>}
        <div className="membership-dialog-actions">
          <button className="secondary" type="button" onClick={close} disabled={busy} autoFocus>Cancel</button>
          <button className="primary" type="button" onClick={confirm} disabled={busy}>
            {busy ? "Updating demo…" : nextMembership === "Premium" ? "Confirm Premium demo" : "Confirm Free demo"}
          </button>
        </div>
      </div>
    </dialog>
  </>;
}
