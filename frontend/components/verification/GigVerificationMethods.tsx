"use client";

import { useEffect, useState } from "react";
import {
  Landmark,
  Smartphone,
  Video,
  CheckCircle2,
  RefreshCw,
  AlertTriangle,
  CalendarClock,
  Info,
  X,
} from "lucide-react";

/**
 * Verification methods for gig workers, who have no payslips:
 *  1. Bank account check: penny-drop (₹1 credit) or penny-less (UPI name lookup)
 *  2. Remote verification: a video call where a verifier checks ID and gig-app earnings live
 *
 * UI prototype only: nothing is sent to a bank, UPI network or verifier. Results are
 * simulated and kept in this browser so the flow can be demonstrated end to end.
 */

type Method = "bank" | "remote";
type BankMode = "penny_drop" | "penny_less";

interface BankResult {
  mode: BankMode;
  holderName: string;
  nameAtBank: string;
  maskedAccount: string;
  verifiedAt: string;
}

interface RemoteBooking {
  phone: string;
  language: string;
  date: string;
  slot: string;
  bookedAt: string;
}

interface Stored {
  bank?: BankResult;
  remote?: RemoteBooking;
}

const LANGUAGES = ["English", "Hindi", "Tamil", "Telugu", "Kannada", "Malayalam", "Bengali", "Marathi"];
const SLOTS = ["09:00 – 10:00", "11:00 – 12:00", "14:00 – 15:00", "17:00 – 18:00", "19:00 – 20:00"];

const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const UPI_RE = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/;

const inputCls =
  "w-full px-3 py-2 rounded-lg border border-[#E5E1D7] bg-[#F4F1E8]/40 text-[#252C29] focus:outline-none focus:border-[#183B32]";

function tomorrowISO() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function GigVerificationMethods({ walletAddress }: { walletAddress: string }) {
  const storageKey = `credchain:gigVerification:${walletAddress.toLowerCase()}`;

  const [method, setMethod] = useState<Method>("bank");
  const [stored, setStored] = useState<Stored>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      setStored(raw ? JSON.parse(raw) : {});
    } catch {
      setStored({});
    }
  }, [storageKey]);

  const save = (next: Stored) => {
    setStored(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {}
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="p-3 rounded-lg border border-[#B77B26]/30 bg-[#B77B26]/10 text-[11px] text-[#7A5418] flex items-start gap-2">
        <Info className="h-4 w-4 shrink-0 mt-px" />
        <span>
          Prototype: these checks are simulated in your browser. No money is sent, no bank or UPI app is
          contacted and no call is actually booked.
        </span>
      </div>

      {/* Method picker */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {(
          [
            {
              key: "bank",
              icon: Landmark,
              title: "Bank account check",
              body: "Penny-drop or penny-less UPI. Takes under a minute.",
              done: !!stored.bank,
              doneLabel: "Verified",
            },
            {
              key: "remote",
              icon: Video,
              title: "Remote verification",
              body: "Short video call. Show your gig app earnings live.",
              done: !!stored.remote,
              doneLabel: "Scheduled",
            },
          ] as const
        ).map((opt) => {
          const Icon = opt.icon;
          const active = method === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => setMethod(opt.key)}
              aria-pressed={active}
              className={`text-left p-3 rounded-xl border transition-colors flex items-start gap-2.5 ${
                active
                  ? "border-[#183B32] bg-[#183B32]/5 ring-1 ring-[#183B32]"
                  : "border-[#E5E1D7] hover:border-[#183B32]/40"
              }`}
            >
              <Icon className={`h-5 w-5 mt-0.5 shrink-0 ${active ? "text-[#183B32]" : "text-[#777B73]"}`} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-bold text-[#252C29]">{opt.title}</span>
                  {opt.done && (
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#34765A]/10 text-[#34765A] shrink-0">
                      {opt.doneLabel}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[#777B73] leading-snug">{opt.body}</div>
              </div>
            </button>
          );
        })}
      </div>

      {method === "bank" ? (
        <BankCheck
          result={stored.bank}
          onVerified={(bank) => save({ ...stored, bank })}
          onReset={() => save({ ...stored, bank: undefined })}
        />
      ) : (
        <RemoteVerification
          booking={stored.remote}
          onBooked={(remote) => save({ ...stored, remote })}
          onCancel={() => save({ ...stored, remote: undefined })}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Method 1: Penny-drop / penny-less UPI                               */
/* ------------------------------------------------------------------ */

function BankCheck({
  result,
  onVerified,
  onReset,
}: {
  result?: BankResult;
  onVerified: (r: BankResult) => void;
  onReset: () => void;
}) {
  const [mode, setMode] = useState<BankMode>("penny_less");
  const [holderName, setHolderName] = useState("");
  const [account, setAccount] = useState("");
  const [accountConfirm, setAccountConfirm] = useState("");
  const [ifsc, setIfsc] = useState("");
  const [upiId, setUpiId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (result) {
    return (
      <div className="p-4 rounded-xl border border-[#34765A]/30 bg-[#34765A]/5 space-y-2.5">
        <div className="flex items-center gap-2 text-[#34765A] font-bold text-[13px]">
          <CheckCircle2 className="h-4 w-4" />
          Bank account verified ({result.mode === "penny_drop" ? "penny-drop" : "penny-less UPI"})
        </div>
        <Row label="Name you entered" value={result.holderName} />
        <Row label="Name on account" value={result.nameAtBank} />
        <Row label={result.mode === "penny_drop" ? "Account" : "UPI ID"} value={result.maskedAccount} mono />
        <Row label="Checked" value={new Date(result.verifiedAt).toLocaleString()} />
        <button
          type="button"
          onClick={onReset}
          className="text-[11px] font-semibold text-[#183B32] hover:underline"
        >
          Verify a different account
        </button>
      </div>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const name = holderName.trim();
    if (name.length < 2) return setError("Enter your name as it appears on your bank account.");

    if (mode === "penny_drop") {
      if (!/^\d{9,18}$/.test(account)) return setError("Account number should be 9 to 18 digits.");
      if (account !== accountConfirm) return setError("Account numbers don't match.");
      if (!IFSC_RE.test(ifsc)) return setError("IFSC looks wrong. It's 11 characters, like SBIN0001234.");
    } else if (!UPI_RE.test(upiId.trim())) {
      return setError("Enter a valid UPI ID, like name@okbank.");
    }

    setBusy(true);
    // Simulated network round-trip; a real integration would call the bank / NPCI via the backend.
    await new Promise((r) => setTimeout(r, 1400));
    setBusy(false);

    onVerified({
      mode,
      holderName: name,
      nameAtBank: name.toUpperCase(),
      maskedAccount:
        mode === "penny_drop"
          ? `XXXX${account.slice(-4)} • ${ifsc}`
          : upiId.trim().replace(/^(.{2}).*(@.*)$/, "$1•••$2"),
      verifiedAt: new Date().toISOString(),
    });
  };

  return (
    <form onSubmit={submit} className="p-4 rounded-xl border border-[#E5E1D7] space-y-3">
      <div className="flex gap-1.5 p-1 rounded-lg bg-[#F4F1E8]">
        {(
          [
            { key: "penny_less", icon: Smartphone, label: "Penny-less (UPI ID)" },
            { key: "penny_drop", icon: Landmark, label: "Penny-drop (bank a/c)" },
          ] as const
        ).map((m) => {
          const Icon = m.icon;
          return (
            <button
              key={m.key}
              type="button"
              onClick={() => {
                setMode(m.key);
                setError(null);
              }}
              aria-pressed={mode === m.key}
              className={`flex-1 py-1.5 rounded-md text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                mode === m.key ? "bg-white text-[#183B32] shadow-sm" : "text-[#777B73] hover:text-[#252C29]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {m.label}
            </button>
          );
        })}
      </div>

      <p className="text-[11px] text-[#777B73] leading-relaxed">
        {mode === "penny_less"
          ? "We look up the name linked to your UPI ID. No money moves. Use the UPI ID your gig platform pays into."
          : "We send ₹1 to your account and read back the registered name. Use the account your gig platform pays into."}
      </p>

      <div className="space-y-1">
        <label className="text-[#777B73] font-medium">Name on bank account</label>
        <input value={holderName} onChange={(e) => setHolderName(e.target.value)} className={inputCls} />
      </div>

      {mode === "penny_less" ? (
        <div className="space-y-1">
          <label className="text-[#777B73] font-medium">UPI ID</label>
          <input
            value={upiId}
            onChange={(e) => setUpiId(e.target.value)}
            placeholder="yourname@okbank"
            className={`${inputCls} font-mono`}
            autoComplete="off"
          />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[#777B73] font-medium">Account number</label>
              <input
                value={account}
                onChange={(e) => setAccount(e.target.value.replace(/\D/g, ""))}
                inputMode="numeric"
                className={`${inputCls} font-mono`}
                autoComplete="off"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[#777B73] font-medium">Re-enter account number</label>
              <input
                value={accountConfirm}
                onChange={(e) => setAccountConfirm(e.target.value.replace(/\D/g, ""))}
                inputMode="numeric"
                className={`${inputCls} font-mono`}
                autoComplete="off"
                onPaste={(e) => e.preventDefault()}
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-[#777B73] font-medium">IFSC code</label>
            <input
              value={ifsc}
              onChange={(e) => setIfsc(e.target.value.toUpperCase().slice(0, 11))}
              placeholder="SBIN0001234"
              className={`${inputCls} font-mono`}
            />
          </div>
        </>
      )}

      {error && <ErrorLine text={error} />}

      <button
        type="submit"
        disabled={busy}
        className="w-full py-2.5 rounded-lg bg-[#183B32] text-white font-semibold text-xs hover:bg-[#315B4C] disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
      >
        {busy ? (
          <>
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            {mode === "penny_drop" ? "Sending ₹1 and checking name..." : "Looking up UPI name..."}
          </>
        ) : mode === "penny_drop" ? (
          "Verify with ₹1 penny-drop"
        ) : (
          "Verify UPI ID"
        )}
      </button>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Method 2: Remote (video) verification                               */
/* ------------------------------------------------------------------ */

function RemoteVerification({
  booking,
  onBooked,
  onCancel,
}: {
  booking?: RemoteBooking;
  onBooked: (b: RemoteBooking) => void;
  onCancel: () => void;
}) {
  const [phone, setPhone] = useState("");
  const [language, setLanguage] = useState("English");
  const [date, setDate] = useState(tomorrowISO());
  const [slot, setSlot] = useState(SLOTS[0]);
  const [error, setError] = useState<string | null>(null);

  const checklist = (
    <ul className="space-y-1 text-[11px] text-[#252C29]">
      {[
        "A government photo ID (Aadhaar, PAN, voter ID or driving licence)",
        "Your gig app open on the earnings / payouts page",
        "Last 3 months of payouts visible in the app or your bank / UPI app",
        "Good light and a stable internet connection",
      ].map((t) => (
        <li key={t} className="flex items-start gap-1.5">
          <CheckCircle2 className="h-3.5 w-3.5 text-[#315B4C] shrink-0 mt-px" />
          {t}
        </li>
      ))}
    </ul>
  );

  if (booking) {
    return (
      <div className="p-4 rounded-xl border border-[#34765A]/30 bg-[#34765A]/5 space-y-3">
        <div className="flex items-center gap-2 text-[#34765A] font-bold text-[13px]">
          <CalendarClock className="h-4 w-4" />
          Video call scheduled
        </div>
        <Row
          label="When"
          value={`${new Date(booking.date + "T00:00:00").toLocaleDateString(undefined, {
            weekday: "short",
            day: "numeric",
            month: "short",
          })}, ${booking.slot}`}
        />
        <Row label="Language" value={booking.language} />
        <Row label="We'll send the link to" value={booking.phone} mono />
        <div className="pt-2 border-t border-[#E5E1D7] space-y-1.5">
          <div className="text-[11px] font-semibold text-[#777B73] uppercase tracking-wider">Keep ready</div>
          {checklist}
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="text-[11px] font-semibold text-[#B94B45] hover:underline flex items-center gap-1"
        >
          <X className="h-3 w-3" />
          Cancel or reschedule
        </button>
      </div>
    );
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 10) return setError("Enter a mobile number with at least 10 digits.");
    if (!date || date < tomorrowISO()) return setError("Pick a date from tomorrow onwards.");
    onBooked({ phone, language, date, slot, bookedAt: new Date().toISOString() });
  };

  return (
    <form onSubmit={submit} className="p-4 rounded-xl border border-[#E5E1D7] space-y-3">
      <p className="text-[11px] text-[#777B73] leading-relaxed">
        A verifier video-calls you for about 10 minutes. You show your ID and open your gig app so they can see
        your earnings history. Nothing to upload.
      </p>

      <ol className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
        {["Join the call from your phone", "Show your photo ID", "Open your gig app's earnings page"].map(
          (s, i) => (
            <li key={s} className="p-2 rounded-lg bg-[#F4F1E8]/60 border border-[#E5E1D7] flex items-start gap-1.5">
              <span className="h-4 w-4 rounded-full bg-[#183B32] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                {i + 1}
              </span>
              <span className="text-[#252C29]">{s}</span>
            </li>
          )
        )}
      </ol>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-[#777B73] font-medium">Mobile number</label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
            className={`${inputCls} font-mono`}
          />
        </div>
        <div className="space-y-1">
          <label className="text-[#777B73] font-medium">Language for the call</label>
          <select value={language} onChange={(e) => setLanguage(e.target.value)} className={inputCls}>
            {LANGUAGES.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-[#777B73] font-medium">Date</label>
          <input
            type="date"
            value={date}
            min={tomorrowISO()}
            onChange={(e) => setDate(e.target.value)}
            className={inputCls}
          />
        </div>
        <div className="space-y-1">
          <label className="text-[#777B73] font-medium">Time</label>
          <select value={slot} onChange={(e) => setSlot(e.target.value)} className={inputCls}>
            {SLOTS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold text-[#777B73] uppercase tracking-wider">Keep ready</div>
        {checklist}
      </div>

      {error && <ErrorLine text={error} />}

      <button
        type="submit"
        className="w-full py-2.5 rounded-lg bg-[#183B32] text-white font-semibold text-xs hover:bg-[#315B4C] transition-colors flex items-center justify-center gap-2"
      >
        <Video className="h-3.5 w-3.5" />
        Book video verification
      </button>
    </form>
  );
}

/* ------------------------------------------------------------------ */

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex justify-between gap-3 text-[11px]">
      <span className="text-[#777B73]">{label}</span>
      <span className={`text-right text-[#252C29] font-semibold break-all ${mono ? "font-mono" : ""}`}>{value}</span>
    </div>
  );
}

function ErrorLine({ text }: { text: string }) {
  return (
    <div className="p-2.5 rounded-lg border border-[#B94B45]/30 bg-[#B94B45]/10 text-[11px] text-[#B94B45] flex items-center gap-2">
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
      <span>{text}</span>
    </div>
  );
}
