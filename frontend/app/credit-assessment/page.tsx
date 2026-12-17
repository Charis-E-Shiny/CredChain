"use client";

import { useState, useEffect, useRef } from "react";
import { useAccount } from "wagmi";
import Link from "next/link";
import { chainConfig } from "@/config/contracts";
import GigVerificationMethods from "@/components/verification/GigVerificationMethods";
import {
  CreditAssessmentResponse,
  VerificationStatusResponse,
  VerificationStatusType,
  DiscrepancyReport,
} from "@/types";
import {
  BrainCircuit,
  ShieldCheck,
  FileCheck2,
  AlertTriangle,
  CheckCircle2,
  Upload,
  FileText,
  Trash2,
  Sparkles,
  ChevronRight,
  RefreshCw,
  Info,
  Clock,
  ArrowRight,
  TrendingUp,
  Briefcase,
  Bike,
} from "lucide-react";

type EarnerProfile = "salaried" | "gig";

const GIG_PLATFORMS = [
  "Ride-hailing",
  "Food delivery",
  "Grocery / quick commerce",
  "Parcel & courier",
  "Online freelancing",
  "Home services",
  "Other gigs",
];

const EARNINGS_PATTERNS: Record<string, string> = {
  STEADY: "Fairly steady week to week",
  VARIABLE: "Goes up and down week to week",
  SEASONAL: "Seasonal (busy and slow months)",
};

// Gig workers don't get payslips, so they pick from evidence they actually have.
// Values map onto document types the backend already accepts.
const DOC_OPTIONS: Record<EarnerProfile, { value: string; label: string }[]> = {
  salaried: [
    { value: "salary_slip", label: "Salary Slip / Pay Stub" },
    { value: "bank_statement", label: "Bank Statement" },
    { value: "employment_letter", label: "Employment Contract" },
    { value: "tax_return", label: "Tax Return (W-2 / 1040)" },
    { value: "other", label: "Other Proof" },
  ],
  gig: [
    { value: "other", label: "Platform payout / earnings statement" },
    { value: "bank_statement", label: "Bank or UPI / wallet transaction history" },
    { value: "tax_return", label: "Tax return (if you file one)" },
  ],
};

const docTypeLabel = (profile: EarnerProfile, value: string) =>
  DOC_OPTIONS[profile].find((o) => o.value === value)?.label ||
  DOC_OPTIONS.salaried.find((o) => o.value === value)?.label ||
  value;

const STATUS_CONFIG: Record<
  VerificationStatusType,
  { label: string; bg: string; text: string; border: string; icon: any; description: string }
> = {
  UNVERIFIED: {
    label: "UNVERIFIED",
    bg: "bg-[#B77B26]/10",
    text: "text-[#B77B26]",
    border: "border-[#B77B26]/30",
    icon: Clock,
    description:
      "Financial figures are self-declared without supporting evidence. Upload payroll or bank records to progress to verified lending.",
  },
  EVIDENCE_CHECKED: {
    label: "EVIDENCE CHECKED",
    bg: "bg-[#315B4C]/10",
    text: "text-[#315B4C]",
    border: "border-[#315B4C]/30",
    icon: FileCheck2,
    description:
      "Supporting documents uploaded and parsed. Extracted income matches declarations within ±5% tolerance. Note: Document issuer is not independently authenticated.",
  },
  SOURCE_VERIFIED: {
    label: "SOURCE VERIFIED",
    bg: "bg-[#34765A]/10",
    text: "text-[#34765A]",
    border: "border-[#34765A]/30",
    icon: ShieldCheck,
    description:
      "Financial profile confirmed by an authorized protocol verifier or accredited institution.",
  },
  MANUAL_REVIEW: {
    label: "MANUAL REVIEW",
    bg: "bg-[#B94B45]/10",
    text: "text-[#B94B45]",
    border: "border-[#B94B45]/30",
    icon: AlertTriangle,
    description:
      "Extracted document values diverge from declared figures by >5% or automated OCR requires human evaluation.",
  },
};

export default function MergedAssessmentVerificationPage() {
  const { address } = useAccount();
  const activeAddress = address || "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";

  // Active view tab: "assessment", "verification", or "all"
  const [activeTab, setActiveTab] = useState<"all" | "ai" | "verification">("all");

  // Form State
  const [formData, setFormData] = useState({
    annual_income: "75000",
    monthly_debt: "800",
    employment_length_years: "4",
    home_ownership: "RENT",
    loan_amount: "2500",
    loan_purpose: "PERSONAL",
    credit_history_length_years: "6",
    num_open_accounts: "4",
    num_delinquencies: "0",
    debt_to_income_ratio: "0.15",
    consent: true,
  });

  // How the borrower earns. Gig workers get a form built around weekly
  // platform earnings instead of salary, payslips and employment years.
  const [profileType, setProfileType] = useState<EarnerProfile>("salaried");
  const [gigData, setGigData] = useState({
    platforms: [] as string[],
    weekly_earnings: "350",
    weeks_per_year: "48",
    months_active: "18",
    earnings_pattern: "VARIABLE",
    monthly_obligations: "150",
    no_credit_history: true,
  });
  const isGig = profileType === "gig";

  useEffect(() => {
    try {
      const saved = localStorage.getItem("credchain:earnerProfile");
      if (saved === "gig" || saved === "salaried") setProfileType(saved);
    } catch {}
  }, []);

  const switchProfile = (p: EarnerProfile) => {
    setProfileType(p);
    setDocType(DOC_OPTIONS[p][0].value);
    try {
      localStorage.setItem("credchain:earnerProfile", p);
    } catch {}
  };

  const toggleGigPlatform = (name: string) =>
    setGigData((prev) => ({
      ...prev,
      platforms: prev.platforms.includes(name)
        ? prev.platforms.filter((p) => p !== name)
        : [...prev.platforms, name],
    }));

  // Figures sent to the (unchanged) scoring and verification APIs.
  // For gig workers they are derived from weekly earnings and time on platforms.
  const gigAnnualIncome =
    (parseFloat(gigData.weekly_earnings) || 0) * (parseFloat(gigData.weeks_per_year) || 0);
  const effective = isGig
    ? {
        annual_income: gigAnnualIncome,
        monthly_debt: parseFloat(gigData.monthly_obligations) || 0,
        employment_length_years: (parseFloat(gigData.months_active) || 0) / 12,
        credit_history_length_years: gigData.no_credit_history
          ? 0
          : parseFloat(formData.credit_history_length_years) || 0,
      }
    : {
        annual_income: parseFloat(formData.annual_income) || 0,
        monthly_debt: parseFloat(formData.monthly_debt) || 0,
        employment_length_years: parseFloat(formData.employment_length_years) || 0,
        credit_history_length_years: parseFloat(formData.credit_history_length_years) || 0,
      };
  const declaredMonthly = effective.annual_income / 12;

  // AI Assessment State
  const [loadingAssessment, setLoadingAssessment] = useState(false);
  const [assessment, setAssessment] = useState<CreditAssessmentResponse | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  // Verification State
  const [loadingVer, setLoadingVer] = useState(true);
  const [verData, setVerData] = useState<VerificationStatusResponse | null>(null);
  const [discrepancy, setDiscrepancy] = useState<DiscrepancyReport | null>(null);
  const [verProcessing, setVerProcessing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingDocId, setDeletingDocId] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [docType, setDocType] = useState("salary_slip");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [verError, setVerError] = useState<string | null>(null);
  const [verSuccessMsg, setVerSuccessMsg] = useState<string | null>(null);

  // Fetch initial verification state and past assessment
  const fetchVerificationStatus = async () => {
    try {
      setLoadingVer(true);
      const res = await fetch(`${chainConfig.apiUrl}/api/verification/status/${activeAddress}`);
      if (res.ok) {
        const data: VerificationStatusResponse = await res.json();
        setVerData(data);
        if (data.declared_annual_income > 0) {
          setFormData((prev) => ({
            ...prev,
            annual_income: String(data.declared_annual_income),
            monthly_debt: String(data.declared_monthly_debt || prev.monthly_debt),
            employment_length_years: String(data.declared_employment_years || prev.employment_length_years),
          }));
          setGigData((prev) => {
            const weeks = parseFloat(prev.weeks_per_year) || 48;
            return {
              ...prev,
              weekly_earnings: String(Math.round(data.declared_annual_income / weeks)),
              monthly_obligations: String(data.declared_monthly_debt || prev.monthly_obligations),
              months_active: data.declared_employment_years
                ? String(Math.round(data.declared_employment_years * 12))
                : prev.months_active,
            };
          });
        }
      }
    } catch (e) {
      console.error("Failed to load verification status:", e);
    } finally {
      setLoadingVer(false);
    }
  };

  useEffect(() => {
    fetchVerificationStatus();

    // Check if prior assessment exists
    fetch(`${chainConfig.apiUrl}/api/credit/history/${activeAddress}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((history) => {
        const latest = history?.assessments?.[0];
        if (latest) {
          setAssessment({
            risk_score: latest.risk_score,
            risk_category: latest.risk_category,
            confidence: latest.confidence,
            contributing_factors: [],
            eligibility: `Loaded previous assessment (${latest.risk_category} Risk)`,
            model_version: "1.0.0",
            assessment_id: latest.assessment_id,
            timestamp: latest.created_at,
            disclaimer: "Academic prototype only.",
          });
        }
      })
      .catch(() => {});
  }, [activeAddress]);

  // Handle AI Assessment Submission
  const handleRunAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingAssessment(true);
    setAiError(null);

    const payload = {
      annual_income: effective.annual_income,
      monthly_debt: effective.monthly_debt,
      employment_length_years: effective.employment_length_years,
      home_ownership: formData.home_ownership,
      loan_amount: parseFloat(formData.loan_amount) || 0,
      loan_purpose: formData.loan_purpose,
      credit_history_length_years: effective.credit_history_length_years,
      num_open_accounts: isGig && gigData.no_credit_history ? 0 : parseInt(formData.num_open_accounts) || 0,
      num_delinquencies: parseInt(formData.num_delinquencies) || 0,
      debt_to_income_ratio:
        effective.annual_income > 0
          ? (effective.monthly_debt * 12) / effective.annual_income
          : 0.15,
      wallet_address: activeAddress,
      consent: formData.consent,
    };

    try {
      const res = await fetch(`${chainConfig.apiUrl}/api/credit/assess`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.detail || "Credit assessment evaluation failed.");
      }

      const data = await res.json();
      setAssessment(data);
    } catch (err: any) {
      setAiError(err.message || "Failed to connect to AI credit scoring backend.");
    } finally {
      setLoadingAssessment(false);
    }
  };

  // Handle Document Upload
  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setVerError("Please select a document (PDF, PNG, JPG) to upload.");
      return;
    }

    setUploading(true);
    setVerError(null);
    setVerSuccessMsg(null);

    const fd = new FormData();
    fd.append("file", selectedFile);
    fd.append("wallet_address", activeAddress);
    fd.append("document_type", docType);

    try {
      const res = await fetch(`${chainConfig.apiUrl}/api/verification/upload`, {
        method: "POST",
        body: fd,
      });

      if (!res.ok) {
        const errJ = await res.json();
        throw new Error(errJ.detail || "Document upload failed");
      }

      const resData = await res.json();
      setVerSuccessMsg(resData.message || "Document uploaded and parsed successfully.");
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      await fetchVerificationStatus();
    } catch (err: any) {
      setVerError(err.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  // Handle Document Deletion (Remove uploaded file)
  const handleDeleteDocument = async (docId: string, fileName: string) => {
    if (!confirm(`Are you sure you want to remove "${fileName}"?`)) return;

    setDeletingDocId(docId);
    setVerError(null);
    setVerSuccessMsg(null);

    try {
      const res = await fetch(
        `${chainConfig.apiUrl}/api/verification/document/${docId}?wallet_address=${activeAddress}`,
        {
          method: "DELETE",
        }
      );

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.detail || "Failed to remove document");
      }

      setVerSuccessMsg(`"${fileName}" was removed successfully.`);
      // Refresh verification state
      await fetchVerificationStatus();
      setDiscrepancy(null);
    } catch (err: any) {
      setVerError(err.message || "Failed to delete document.");
    } finally {
      setDeletingDocId(null);
    }
  };

  // Run Verification Reconciler
  const handleRunVerification = async () => {
    setVerProcessing(true);
    setVerError(null);
    setVerSuccessMsg(null);

    try {
      const payload = {
        wallet_address: activeAddress,
        declared_annual_income: effective.annual_income,
        declared_monthly_debt: effective.monthly_debt,
        declared_employment_years: effective.employment_length_years,
        tolerance_percentage: 5.0,
      };

      const res = await fetch(`${chainConfig.apiUrl}/api/verification/process`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.detail || "Verification analysis failed");
      }

      const report: DiscrepancyReport = await res.json();
      setDiscrepancy(report);
      setVerSuccessMsg(
        report.is_within_tolerance
          ? "Reconciliation passed: extracted values match declarations within 5% tolerance (EVIDENCE CHECKED)."
          : "Discrepancy detected: variance exceeds 5% threshold (flagged for MANUAL REVIEW)."
      );
      await fetchVerificationStatus();
    } catch (err: any) {
      setVerError(err.message || "Failed to execute verification analysis");
    } finally {
      setVerProcessing(false);
    }
  };

  const currentStatus: VerificationStatusType = verData?.status || "UNVERIFIED";
  const statusCfg = STATUS_CONFIG[currentStatus];
  const StatusIcon = statusCfg.icon;

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-14">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E5E1D7] pb-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#183B32]/10 text-[#183B32] text-xs font-semibold mb-2">
            <BrainCircuit className="h-3.5 w-3.5 text-[#183B32]" />
            Unified Credit Underwriting & Verification
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#252C29]">
            AI Assessment & Financial Verification
          </h1>
          <p className="text-sm text-[#777B73] mt-1">
            Machine learning default probability evaluation combined with automated documentary evidence reconciliation.
          </p>
        </div>

        {/* Unified Status Pill */}
        <div className="flex items-center gap-3">
          <div className={`p-3 rounded-xl border ${statusCfg.border} ${statusCfg.bg} flex flex-col items-end`}>
            <span className="text-[10px] uppercase font-bold text-[#777B73] tracking-wider">
              Verification Standing
            </span>
            <span className={`text-sm font-extrabold flex items-center gap-1.5 mt-0.5 ${statusCfg.text}`}>
              <StatusIcon className="h-4 w-4" />
              {statusCfg.label}
            </span>
          </div>
          {assessment && (
            <div className="p-3 rounded-xl border border-[#E5E1D7] bg-white shadow-sm flex flex-col items-end">
              <span className="text-[10px] uppercase font-bold text-[#777B73] tracking-wider">
                AI Risk Tier
              </span>
              <span
                className={`text-sm font-extrabold mt-0.5 ${
                  assessment.risk_category === "LOW"
                    ? "text-[#34765A]"
                    : assessment.risk_category === "MEDIUM"
                    ? "text-[#B77B26]"
                    : "text-[#B94B45]"
                }`}
              >
                {assessment.risk_category} RISK
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E5E1D7] pb-3 text-xs">
        <button
          onClick={() => setActiveTab("all")}
          className={`px-3.5 py-1.5 rounded-lg font-semibold transition-colors ${
            activeTab === "all"
              ? "bg-[#183B32] text-white"
              : "bg-[#F4F1E8] text-[#777B73] hover:text-[#252C29]"
          }`}
        >
          Unified View (Both)
        </button>
        <button
          onClick={() => setActiveTab("ai")}
          className={`px-3.5 py-1.5 rounded-lg font-semibold transition-colors ${
            activeTab === "ai"
              ? "bg-[#183B32] text-white"
              : "bg-[#F4F1E8] text-[#777B73] hover:text-[#252C29]"
          }`}
        >
          1. AI Risk Model
        </button>
        <button
          onClick={() => setActiveTab("verification")}
          className={`px-3.5 py-1.5 rounded-lg font-semibold transition-colors ${
            activeTab === "verification"
              ? "bg-[#183B32] text-white"
              : "bg-[#F4F1E8] text-[#777B73] hover:text-[#252C29]"
          }`}
        >
          2. Document Verification
        </button>
      </div>

      {/* Earner profile switch */}
      <div className="p-4 rounded-2xl border border-[#E5E1D7] bg-white shadow-sm space-y-3">
        <div className="text-xs font-bold text-[#777B73] uppercase tracking-wider">How do you earn?</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(
            [
              {
                key: "salaried",
                icon: Briefcase,
                title: "Salaried",
                body: "Fixed monthly salary with payslips from an employer.",
              },
              {
                key: "gig",
                icon: Bike,
                title: "Gig worker / Freelancer",
                body: "Paid per ride, delivery or task. No payslips or fixed monthly pay.",
              },
            ] as const
          ).map((opt) => {
            const Icon = opt.icon;
            const active = profileType === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => switchProfile(opt.key)}
                aria-pressed={active}
                className={`text-left p-3.5 rounded-xl border transition-colors flex items-start gap-3 ${
                  active
                    ? "border-[#183B32] bg-[#183B32]/5 ring-1 ring-[#183B32]"
                    : "border-[#E5E1D7] hover:border-[#183B32]/40"
                }`}
              >
                <Icon className={`h-5 w-5 mt-0.5 shrink-0 ${active ? "text-[#183B32]" : "text-[#777B73]"}`} />
                <div>
                  <div className="text-sm font-bold text-[#252C29]">{opt.title}</div>
                  <div className="text-[11px] text-[#777B73] leading-snug">{opt.body}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Unified Underwriting & Lending Eligibility Banner */}
      <div className="p-5 rounded-2xl border border-[#E5E1D7] bg-white shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-[#777B73] uppercase tracking-wider">
            <TrendingUp className="h-4 w-4 text-[#183B32]" />
            Consolidated Protocol Lending Eligibility
          </div>
          <div className="text-base font-extrabold text-[#252C29]">
            {currentStatus === "SOURCE_VERIFIED"
              ? "Source Verified: Eligible for Prime Uncollateralized Lending Route"
              : currentStatus === "EVIDENCE_CHECKED"
              ? "Evidence Checked: Eligible for Standard Loan Origination with Collateral"
              : currentStatus === "MANUAL_REVIEW"
              ? "Manual Review Flagged: Pending Compliance Officer Resolution"
              : "Unverified Declaration: Preliminary Scoring Only (Requires Document Evidence)"}
          </div>
          <p className="text-xs text-[#777B73]">
            Borrower Wallet: <span className="font-mono text-[#252C29]">{activeAddress}</span>
            {verData?.record_hash && ` • Hash: ${verData.record_hash.slice(0, 14)}...`}
          </p>
        </div>

        <Link
          href="/apply-loan"
          className="px-5 py-2.5 rounded-xl bg-[#183B32] text-white text-xs font-semibold hover:bg-[#315B4C] transition-colors flex items-center gap-1.5 self-start md:self-auto shrink-0 shadow-sm"
        >
          Proceed to Loan Application
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* ================= LEFT SECTION: AI CREDIT UNDERWRITING ================= */}
        {(activeTab === "all" || activeTab === "ai") && (
          <div className={`${activeTab === "all" ? "lg:col-span-6" : "lg:col-span-12"} space-y-6`}>
            <div className="p-6 rounded-2xl border border-[#E5E1D7] bg-white shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-[#E5E1D7] pb-3">
                <div>
                  <h2 className="text-base font-bold text-[#252C29] flex items-center gap-2">
                    <BrainCircuit className="h-5 w-5 text-[#183B32]" />
                    {isGig ? "1. Gig Earnings Profile & ML Assessment" : "1. Financial Profile & ML Assessment"}
                  </h2>
                  <p className="text-xs text-[#777B73]">
                    GradientBoosting calibrated default estimation.
                  </p>
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#F4F1E8] text-[#777B73]">
                  v1.0.0
                </span>
              </div>

              {aiError && (
                <div className="p-3 rounded-lg border border-[#B94B45]/30 bg-[#B94B45]/10 text-xs text-[#B94B45] flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{aiError}</span>
                </div>
              )}

              <form onSubmit={handleRunAssessment} className="space-y-4 text-xs">
                {isGig ? (
                  <div className="space-y-4">
                    <div className="p-3 rounded-lg border border-[#315B4C]/25 bg-[#315B4C]/5 text-[11px] text-[#315B4C] flex items-start gap-2">
                      <Info className="h-4 w-4 shrink-0 mt-px" />
                      <span>
                        No payslips or fixed salary needed. Tell us what you typically earn in a week from your
                        gig apps. We work out the rest.
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[#777B73] font-medium">Where do you work? (pick all that apply)</label>
                      <div className="flex flex-wrap gap-1.5">
                        {GIG_PLATFORMS.map((p) => {
                          const on = gigData.platforms.includes(p);
                          return (
                            <button
                              key={p}
                              type="button"
                              onClick={() => toggleGigPlatform(p)}
                              aria-pressed={on}
                              className={`px-2.5 py-1 rounded-full border text-[11px] font-medium transition-colors ${
                                on
                                  ? "bg-[#183B32] border-[#183B32] text-white"
                                  : "bg-[#F4F1E8]/40 border-[#E5E1D7] text-[#252C29] hover:border-[#183B32]/40"
                              }`}
                            >
                              {p}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[#777B73] font-medium">Typical weekly earnings ($)</label>
                        <input
                          type="number"
                          min="0"
                          value={gigData.weekly_earnings}
                          onChange={(e) => setGigData({ ...gigData, weekly_earnings: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg border border-[#E5E1D7] bg-[#F4F1E8]/40 font-mono text-[#252C29] focus:outline-none focus:border-[#183B32]"
                          required
                        />
                        <span className="text-[10px] text-[#777B73]">After platform fees, before your own costs</span>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[#777B73] font-medium">Weeks you work per year</label>
                        <input
                          type="number"
                          min="1"
                          max="52"
                          value={gigData.weeks_per_year}
                          onChange={(e) => setGigData({ ...gigData, weeks_per_year: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg border border-[#E5E1D7] bg-[#F4F1E8]/40 font-mono text-[#252C29] focus:outline-none focus:border-[#183B32]"
                          required
                        />
                        <span className="text-[10px] text-[#777B73]">Leave out weeks off, sick days, slow seasons</span>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-lg bg-[#F4F1E8]/60 border border-[#E5E1D7] flex justify-between text-[11px]">
                      <span className="text-[#777B73]">Estimated yearly earnings</span>
                      <span className="font-mono font-semibold text-[#252C29]">
                        ${gigAnnualIncome.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                        <span className="text-[#777B73] font-normal"> (≈ ${declaredMonthly.toFixed(0)}/mo avg)</span>
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[#777B73] font-medium">How steady is your income?</label>
                        <select
                          value={gigData.earnings_pattern}
                          onChange={(e) => setGigData({ ...gigData, earnings_pattern: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg border border-[#E5E1D7] bg-[#F4F1E8]/40 text-[#252C29] focus:outline-none focus:border-[#183B32]"
                        >
                          {Object.entries(EARNINGS_PATTERNS).map(([k, label]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[#777B73] font-medium">Months doing gig work</label>
                        <input
                          type="number"
                          min="0"
                          value={gigData.months_active}
                          onChange={(e) => setGigData({ ...gigData, months_active: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg border border-[#E5E1D7] bg-[#F4F1E8]/40 font-mono text-[#252C29] focus:outline-none focus:border-[#183B32]"
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[#777B73] font-medium">Fixed monthly payments ($)</label>
                      <input
                        type="number"
                        min="0"
                        value={gigData.monthly_obligations}
                        onChange={(e) => setGigData({ ...gigData, monthly_obligations: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-[#E5E1D7] bg-[#F4F1E8]/40 font-mono text-[#252C29] focus:outline-none focus:border-[#183B32]"
                        required
                      />
                      <span className="text-[10px] text-[#777B73]">
                        Vehicle or phone instalments, other loan repayments. Enter 0 if none.
                      </span>
                    </div>
                  </div>
                ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[#777B73] font-medium">Annual Income ($)</label>
                    <input
                      type="number"
                      value={formData.annual_income}
                      onChange={(e) => setFormData({ ...formData, annual_income: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#E5E1D7] bg-[#F4F1E8]/40 font-mono text-[#252C29] focus:outline-none focus:border-[#183B32]"
                      required
                    />
                    <span className="text-[10px] text-[#777B73]">
                      Monthly: ${(parseFloat(formData.annual_income || "0") / 12).toFixed(2)}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[#777B73] font-medium">Monthly Debt ($)</label>
                    <input
                      type="number"
                      value={formData.monthly_debt}
                      onChange={(e) => setFormData({ ...formData, monthly_debt: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#E5E1D7] bg-[#F4F1E8]/40 font-mono text-[#252C29] focus:outline-none focus:border-[#183B32]"
                      required
                    />
                  </div>
                </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[#777B73] font-medium">Requested Micro-Loan ($)</label>
                    <input
                      type="number"
                      value={formData.loan_amount}
                      onChange={(e) => setFormData({ ...formData, loan_amount: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#E5E1D7] bg-[#F4F1E8]/40 font-mono text-[#252C29] focus:outline-none focus:border-[#183B32]"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[#777B73] font-medium">Home Ownership</label>
                    <select
                      value={formData.home_ownership}
                      onChange={(e) => setFormData({ ...formData, home_ownership: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#E5E1D7] bg-[#F4F1E8]/40 text-[#252C29] focus:outline-none focus:border-[#183B32]"
                    >
                      <option value="RENT">Rent</option>
                      <option value="MORTGAGE">Mortgage</option>
                      <option value="OWN">Own (Outright)</option>
                    </select>
                  </div>
                </div>

                {isGig ? (
                  <div className="space-y-2">
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={gigData.no_credit_history}
                        onChange={(e) => setGigData({ ...gigData, no_credit_history: e.target.checked })}
                        className="mt-0.5 rounded border-[#E5E1D7] text-[#183B32]"
                      />
                      <span className="text-[#252C29] text-[11px] leading-tight">
                        I've never had a bank loan or credit card
                        <span className="block text-[10px] text-[#777B73]">That's fine. Your earnings record counts instead.</span>
                      </span>
                    </label>

                    <div className="grid grid-cols-2 gap-2">
                      {!gigData.no_credit_history && (
                        <div className="space-y-1">
                          <label className="text-[#777B73] font-medium">Years of credit history</label>
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            value={formData.credit_history_length_years}
                            onChange={(e) => setFormData({ ...formData, credit_history_length_years: e.target.value })}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E5E1D7] bg-[#F4F1E8]/40 font-mono text-[#252C29] focus:outline-none focus:border-[#183B32]"
                            required
                          />
                        </div>
                      )}
                      <div className="space-y-1">
                        <label className="text-[#777B73] font-medium">Missed repayments (any loan)</label>
                        <input
                          type="number"
                          min="0"
                          value={formData.num_delinquencies}
                          onChange={(e) => setFormData({ ...formData, num_delinquencies: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#E5E1D7] bg-[#F4F1E8]/40 font-mono text-[#252C29] focus:outline-none focus:border-[#183B32]"
                          required
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label className="text-[#777B73] font-medium">Employment (Yrs)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={formData.employment_length_years}
                      onChange={(e) => setFormData({ ...formData, employment_length_years: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#E5E1D7] bg-[#F4F1E8]/40 font-mono text-[#252C29] focus:outline-none focus:border-[#183B32]"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[#777B73] font-medium">Credit History</label>
                    <input
                      type="number"
                      step="0.5"
                      value={formData.credit_history_length_years}
                      onChange={(e) => setFormData({ ...formData, credit_history_length_years: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#E5E1D7] bg-[#F4F1E8]/40 font-mono text-[#252C29] focus:outline-none focus:border-[#183B32]"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[#777B73] font-medium">Past Delinquencies</label>
                    <input
                      type="number"
                      value={formData.num_delinquencies}
                      onChange={(e) => setFormData({ ...formData, num_delinquencies: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#E5E1D7] bg-[#F4F1E8]/40 font-mono text-[#252C29] focus:outline-none focus:border-[#183B32]"
                      required
                    />
                  </div>
                </div>
                )}

                <div className="pt-1">
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.consent}
                      onChange={(e) => setFormData({ ...formData, consent: e.target.checked })}
                      className="mt-0.5 rounded border-[#E5E1D7] text-[#183B32]"
                      required
                    />
                    <span className="text-[#777B73] text-[11px] leading-tight">
                      I consent to off-chain automated ML credit analysis for educational research purposes.
                    </span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={loadingAssessment}
                  className="w-full py-2.5 rounded-lg bg-[#183B32] text-white font-semibold text-xs hover:bg-[#315B4C] disabled:opacity-50 transition-colors shadow-sm flex items-center justify-center gap-2"
                >
                  {loadingAssessment ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      Evaluating Risk Vectors...
                    </>
                  ) : (
                    <>
                      <BrainCircuit className="h-3.5 w-3.5" />
                      Run AI Risk Assessment
                    </>
                  )}
                </button>
              </form>

              {/* Assessment Output Display */}
              {assessment && (
                <div className="pt-4 border-t border-[#E5E1D7] space-y-3 text-xs">
                  <div className="p-3.5 rounded-xl border border-[#E5E1D7] bg-[#F4F1E8]/40 flex items-center justify-between">
                    <div>
                      <div className="text-[10px] text-[#777B73] uppercase tracking-wider font-semibold">
                        Assessed Default Probability
                      </div>
                      <div className="text-2xl font-black font-mono text-[#252C29]">
                        {(assessment.risk_score * 100).toFixed(1)}%
                      </div>
                      {assessment.raw_risk_score !== undefined && assessment.raw_risk_score !== null && (
                        <div className="text-[10px] text-[#777B73]">
                          Base ML: {(assessment.raw_risk_score * 100).toFixed(1)}%
                          {assessment.verification_adjustment ? (
                            <span
                              className={`ml-1 font-semibold ${
                                assessment.verification_adjustment < 0
                                  ? "text-[#34765A]"
                                  : "text-[#B94B45]"
                              }`}
                            >
                              ({assessment.verification_adjustment > 0 ? "+" : ""}
                              {(assessment.verification_adjustment * 100).toFixed(1)}% verif)
                            </span>
                          ) : null}
                        </div>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] text-[#777B73] uppercase tracking-wider font-semibold">
                        Classification
                      </div>
                      <div
                        className={`text-xs font-bold px-2 py-0.5 rounded inline-block mt-0.5 ${
                          assessment.risk_category === "LOW"
                            ? "bg-[#34765A]/15 text-[#34765A] border border-[#34765A]/30"
                            : assessment.risk_category === "MEDIUM"
                            ? "bg-[#B77B26]/15 text-[#B77B26] border border-[#B77B26]/30"
                            : "bg-[#B94B45]/15 text-[#B94B45] border border-[#B94B45]/30"
                        }`}
                      >
                        {assessment.risk_category} RISK
                      </div>
                    </div>
                  </div>

                  {/* Verification Integration Status Card */}
                  <div className="p-3 rounded-lg border border-[#E5E1D7] bg-white space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-[#777B73] uppercase tracking-wider flex items-center gap-1.5">
                        <ShieldCheck className="h-3.5 w-3.5 text-[#183B32]" />
                        Verification Layer Impact
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          (assessment.verification_status || verData?.status) === "SOURCE_VERIFIED"
                            ? "bg-[#34765A]/10 text-[#34765A] border border-[#34765A]/30"
                            : (assessment.verification_status || verData?.status) === "EVIDENCE_CHECKED"
                            ? "bg-[#315B4C]/10 text-[#315B4C] border border-[#315B4C]/30"
                            : (assessment.verification_status || verData?.status) === "MANUAL_REVIEW"
                            ? "bg-[#B94B45]/10 text-[#B94B45] border border-[#B94B45]/30"
                            : "bg-[#B77B26]/10 text-[#B77B26] border border-[#B77B26]/30"
                        }`}
                      >
                        {assessment.verification_status || verData?.status || "UNVERIFIED"}
                      </span>
                    </div>

                    <p className="text-[11px] text-[#252C29] leading-relaxed">
                      {assessment.eligibility}
                    </p>

                    {(assessment.extracted_gross_monthly_income || verData?.extracted_gross_monthly_income) ? (
                      <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#E5E1D7] text-[10px]">
                        <div>
                          <span className="text-[#777B73]">{isGig ? "Declared Avg:" : "Declared Gross:"}</span>{" "}
                          <span className="font-mono font-semibold text-[#252C29]">
                            ${(assessment.declared_gross_monthly_income || declaredMonthly).toFixed(2)}/mo
                          </span>
                        </div>
                        <div>
                          <span className="text-[#777B73]">{isGig ? "From Evidence:" : "Extracted Gross:"}</span>{" "}
                          <span className="font-mono font-semibold text-[#34765A]">
                            ${(assessment.extracted_gross_monthly_income || verData?.extracted_gross_monthly_income || 0).toFixed(2)}/mo
                          </span>
                        </div>
                        {assessment.extracted_net_monthly_income ? (
                          <div>
                            <span className="text-[#777B73]">Extracted Net:</span>{" "}
                            <span className="font-mono font-medium text-[#252C29]">
                              ${assessment.extracted_net_monthly_income.toFixed(2)}/mo
                            </span>
                          </div>
                        ) : null}
                        {assessment.reconciliation_variance !== undefined && assessment.reconciliation_variance !== null ? (
                          <div>
                            <span className="text-[#777B73]">Variance:</span>{" "}
                            <span className="font-mono font-bold text-[#34765A]">
                              {assessment.reconciliation_variance.toFixed(2)}%
                            </span>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  {assessment.contributing_factors?.length > 0 && (
                    <div className="space-y-1">
                      <span className="text-[11px] font-semibold text-[#777B73] uppercase tracking-wider">
                        Risk Factor Contributions
                      </span>
                      <div className="space-y-1">
                        {assessment.contributing_factors.slice(0, 4).map((f, i) => (
                          <div
                            key={i}
                            className="flex justify-between items-center p-2 rounded-lg bg-[#F4F1E8]/30 border border-[#E5E1D7] text-[11px]"
                          >
                            <span className="font-mono text-[#252C29]">{f.feature_name}</span>
                            <span
                              className={`font-semibold ${
                                f.direction === "positive" ? "text-[#B94B45]" : "text-[#34765A]"
                              }`}
                            >
                              {(f.importance_value * 100).toFixed(1)}% ({f.direction === "negative" ? "risk discount" : "risk loading"})
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= RIGHT SECTION: DOCUMENT VERIFICATION LAYER ================= */}
        {(activeTab === "all" || activeTab === "verification") && (
          <div className={`${activeTab === "all" ? "lg:col-span-6" : "lg:col-span-12"} space-y-6`}>
            <div className="p-6 rounded-2xl border border-[#E5E1D7] bg-white shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-[#E5E1D7] pb-3">
                <div>
                  <h2 className="text-base font-bold text-[#252C29] flex items-center gap-2">
                    <FileCheck2 className="h-5 w-5 text-[#315B4C]" />
                    {isGig ? "2. Verify Your Earnings (No Payslips Needed)" : "2. Document Evidence & OCR Reconciliation"}
                  </h2>
                  <p className="text-xs text-[#777B73]">
                    {isGig
                      ? "Pick one: a quick bank / UPI account check, or a short video call with a verifier."
                      : "Upload payroll records or bank statements to reconcile declarations."}
                  </p>
                </div>
                {!isGig && (
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#F4F1E8] text-[#777B73]">
                    Tolerance: ±5.0%
                  </span>
                )}
              </div>

              {verError && (
                <div className="p-3 rounded-lg border border-[#B94B45]/30 bg-[#B94B45]/10 text-xs text-[#B94B45] flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{verError}</span>
                </div>
              )}

              {verSuccessMsg && (
                <div className="p-3 rounded-lg border border-[#34765A]/30 bg-[#34765A]/10 text-xs text-[#34765A] flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{verSuccessMsg}</span>
                </div>
              )}

              {isGig && <GigVerificationMethods walletAddress={activeAddress} />}

              {!isGig && (
              <>
              {/* Upload Form */}
              <form onSubmit={handleUploadDocument} className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[#777B73] font-medium">{isGig ? "What are you uploading?" : "Document Category"}</label>
                    <select
                      value={docType}
                      onChange={(e) => setDocType(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[#E5E1D7] bg-[#F4F1E8]/40 text-[#252C29] focus:outline-none focus:border-[#183B32]"
                    >
                      {DOC_OPTIONS[profileType].map((o) => (
                        <option key={o.label} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[#777B73] font-medium">Choose File (PDF/Image)</label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg"
                      onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                      className="w-full text-xs text-[#777B73] file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border file:border-[#E5E1D7] file:bg-[#183B32] file:text-white file:text-[11px] cursor-pointer"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={uploading || !selectedFile}
                    className="px-4 py-2 rounded-lg bg-[#183B32] text-white text-xs font-semibold hover:bg-[#315B4C] transition-colors disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {uploading ? (
                      <>
                        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                        Uploading & Scanning...
                      </>
                    ) : (
                      <>
                        <Upload className="h-3.5 w-3.5" />
                        Upload Evidence
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* Uploaded Documents List with DELETE / REMOVE BUTTON */}
              <div className="border-t border-[#E5E1D7] pt-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#252C29]">
                    Uploaded Evidence Documents ({verData?.documents?.length || 0})
                  </span>
                  <span className="text-[11px] text-[#777B73]">Stored off-chain</span>
                </div>

                {!verData?.documents?.length ? (
                  <div className="p-4 rounded-lg border border-dashed border-[#E5E1D7] text-center text-xs text-[#777B73]">
                    {isGig
                      ? "Nothing uploaded yet. A payout statement or screenshot of your weekly earnings from your gig app works. Covering the last 3 months gives the fairest average."
                      : "No documents uploaded yet. Upload a salary slip or bank statement to check reconciliation."}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {verData.documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="p-3 rounded-lg border border-[#E5E1D7] bg-[#F4F1E8]/30 flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 pr-2">
                          <FileText className="h-4 w-4 text-[#183B32] shrink-0" />
                          <div className="min-w-0">
                            <div className="font-medium text-[#252C29] truncate">{doc.file_name}</div>
                            <div className="text-[10px] text-[#777B73]">
                              {docTypeLabel(profileType, doc.document_type)} • {(doc.file_size_bytes / 1024).toFixed(1)} KB
                              {doc.extracted_income
                                ? ` • Extracted: $${doc.extracted_income.toLocaleString()}/mo`
                                : ""}
                            </div>
                          </div>
                        </div>

                        {/* Action buttons: Status badge + Remove button */}
                        <div className="flex items-center gap-2 shrink-0">
                          {doc.extracted_income ? (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#34765A]/10 text-[#34765A]">
                              OCR Ready
                            </span>
                          ) : (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#B77B26]/10 text-[#B77B26]">
                              Manual
                            </span>
                          )}

                          {/* REMOVE BUTTON */}
                          <button
                            type="button"
                            onClick={() => handleDeleteDocument(doc.id, doc.file_name)}
                            disabled={deletingDocId === doc.id}
                            title="Remove uploaded document"
                            className="p-1.5 rounded-lg border border-[#B94B45]/30 text-[#B94B45] hover:bg-[#B94B45]/10 transition-colors disabled:opacity-50 flex items-center gap-1 text-[11px]"
                          >
                            {deletingDocId === doc.id ? (
                              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                            <span className="hidden sm:inline">Remove</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Run Verification Reconciler */}
              <div className="border-t border-[#E5E1D7] pt-4 flex items-center justify-between">
                <span className="text-[11px] text-[#777B73]">
                  {isGig ? "Declared avg: " : "Declared: "}
                  <strong className="text-[#252C29]">${declaredMonthly.toFixed(2)}/mo</strong>
                </span>

                <button
                  onClick={handleRunVerification}
                  disabled={verProcessing || !verData?.documents?.length}
                  className="px-4 py-2 rounded-lg bg-[#315B4C] text-white text-xs font-semibold hover:bg-[#183B32] transition-colors disabled:opacity-50 flex items-center gap-2 shadow-sm"
                >
                  {verProcessing ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      Reconciling...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      Run Verification Analysis
                    </>
                  )}
                </button>
              </div>

              {/* Discrepancy Report Result */}
              {(discrepancy || (verData && verData.extracted_monthly_income > 0)) && (
                <div className="p-4 rounded-xl border border-[#E5E1D7] bg-[#F4F1E8]/40 space-y-2.5 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-[#777B73]">{isGig ? "Declared Avg Monthly Earnings:" : "Declared Gross Monthly:"}</span>
                    <span className="font-mono font-semibold text-[#252C29]">
                      ${(discrepancy ? discrepancy.declared_monthly_income : verData?.declared_monthly_income || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-[#777B73]">{isGig ? "Earnings Found in Evidence:" : "Extracted Gross Monthly:"}</span>
                    <span className="font-mono font-semibold text-[#34765A]">
                      ${((discrepancy ? (discrepancy.extracted_gross_monthly_income || discrepancy.extracted_monthly_income) : (verData?.extracted_gross_monthly_income || verData?.extracted_monthly_income)) || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                  </div>

                  {(discrepancy?.extracted_net_monthly_income || verData?.extracted_net_monthly_income) ? (
                    <div className="flex justify-between items-center">
                      <span className="text-[#777B73]">{isGig ? "Net Payouts Found:" : "Extracted Net Monthly:"}</span>
                      <span className="font-mono font-medium text-[#252C29]">
                        ${(discrepancy?.extracted_net_monthly_income || verData?.extracted_net_monthly_income || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  ) : null}

                  {/* Component Breakdown */}
                  {((discrepancy?.basic_salary || verData?.basic_salary) ||
                    (discrepancy?.allowances || verData?.allowances) ||
                    (discrepancy?.total_deductions || verData?.total_deductions)) && (
                    <div className="pt-2 border-t border-[#E5E1D7]/60 grid grid-cols-3 gap-2 text-[10px] text-center">
                      <div className="p-1 rounded bg-white border border-[#E5E1D7]">
                        <span className="text-[#777B73] block">{isGig ? "Base Payouts" : "Basic Salary"}</span>
                        <span className="font-mono font-bold text-[#252C29]">
                          ${(discrepancy?.basic_salary || verData?.basic_salary || 0).toLocaleString()}
                        </span>
                      </div>
                      <div className="p-1 rounded bg-white border border-[#E5E1D7]">
                        <span className="text-[#777B73] block">{isGig ? "Tips & Incentives" : "Allowances"}</span>
                        <span className="font-mono font-bold text-[#34765A]">
                          +${(discrepancy?.allowances || verData?.allowances || 0).toLocaleString()}
                        </span>
                      </div>
                      <div className="p-1 rounded bg-white border border-[#E5E1D7]">
                        <span className="text-[#777B73] block">{isGig ? "Fees & Deductions" : "Deductions"}</span>
                        <span className="font-mono font-bold text-[#B94B45]">
                          -${(discrepancy?.total_deductions || verData?.total_deductions || 0).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="border-t border-[#E5E1D7] pt-2 flex justify-between items-center">
                    <span className="text-[#777B73]">Reconciliation Variance:</span>
                    <span
                      className={`font-mono font-bold ${
                        (discrepancy ? discrepancy.is_within_tolerance : verData?.can_proceed_standard_lending)
                          ? "text-[#34765A]"
                          : "text-[#B94B45]"
                      }`}
                    >
                      {(discrepancy ? discrepancy.discrepancy_percentage : verData?.discrepancy_percentage || 0).toFixed(2)}% (Tolerance ±5.0%)
                    </span>
                  </div>

                  <div className="flex justify-between items-center text-[11px] pt-1 border-t border-[#E5E1D7]">
                    <span className="text-[#777B73]">Evidence Verification Status:</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        (discrepancy ? discrepancy.status : verData?.status) === "EVIDENCE_CHECKED"
                          ? "bg-[#315B4C]/10 text-[#315B4C]"
                          : (discrepancy ? discrepancy.status : verData?.status) === "SOURCE_VERIFIED"
                          ? "bg-[#34765A]/10 text-[#34765A]"
                          : "bg-[#B94B45]/10 text-[#B94B45]"
                      }`}
                    >
                      {discrepancy ? discrepancy.status : verData?.status}
                    </span>
                  </div>
                </div>
              )}
              </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}