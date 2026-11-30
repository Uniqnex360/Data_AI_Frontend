import { useEffect, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { qualityService } from "../services/qualityService";
import {
  FieldAssessmentStatus,
  ProductAttributeAssessment,
  ProductQualityAssessment,
} from "../types/business-rules.types";
import { notify } from "../lib/notifications";

interface Props {
  productId: string;
}

const STATUS_BADGES: Record<
  FieldAssessmentStatus,
  { bg: string; text: string; border: string; label: string }
> = {
  COMPLETE: {
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    border: "border-emerald-200",
    label: "COMPLETE",
  },
  MISSING: {
    bg: "bg-rose-50",
    text: "text-rose-700",
    border: "border-rose-200",
    label: "MISSING",
  },
  INVALID: {
    bg: "bg-red-50",
    text: "text-red-700",
    border: "border-red-200",
    label: "INVALID",
  },
  CONFLICT: {
    bg: "bg-amber-50",
    text: "text-amber-700",
    border: "border-amber-200",
    label: "CONFLICT",
  },
  UNVERIFIED: {
    bg: "bg-sky-50",
    text: "text-sky-700",
    border: "border-sky-200",
    label: "UNVERIFIED (0.5)",
  },
  NOT_APPLICABLE: {
    bg: "bg-slate-100",
    text: "text-slate-600",
    border: "border-slate-200",
    label: "N/A",
  },
  NOT_ASSESSED: {
    bg: "bg-purple-50",
    text: "text-purple-700",
    border: "border-purple-200",
    label: "NOT ASSESSED",
  },
};

export function ProductQualityReadinessPanel({ productId }: Props) {
  const [selectedProfile, setSelectedProfile] = useState("General Ecommerce");
  const [profiles, setProfiles] = useState<
    Array<{
      profile_name: string;
      profile_version: string;
      is_active: boolean;
      coming_soon?: boolean;
    }>
  >([]);
  const [assessment, setAssessment] = useState<ProductQualityAssessment | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [reassessing, setReassessing] = useState(false);

  const loadData = async (profile: string) => {
    setLoading(true);
    try {
      const [profList, res] = await Promise.all([
        qualityService.getReadinessProfiles(),
        qualityService.getProductAssessment(productId, profile),
      ]);
      setProfiles(profList);
      setAssessment(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (productId) {
      loadData(selectedProfile);
    }
  }, [productId, selectedProfile]);

  const handleReassess = async () => {
    setReassessing(true);
    try {
      const updated = await qualityService.assessProduct(
        productId,
        selectedProfile,
      );
      setAssessment(updated);
      notify.success("Product quality & readiness assessment updated");
    } catch (e: any) {
      notify.error(
        e?.response?.data?.detail || "Failed to run product quality assessment",
      );
    } finally {
      setReassessing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mb-2" />
        <p className="text-sm">Loading Quality & Readiness assessment...</p>
      </div>
    );
  }

  if (!assessment) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center space-y-3">
        <ShieldAlert className="w-10 h-10 text-slate-400 mx-auto" />
        <div>
          <h4 className="text-sm font-semibold text-slate-800">
            No Quality & Readiness Assessment Yet
          </h4>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            This product was processed prior to the Quality & Readiness Engine
            or has not been assessed under the{" "}
            <span className="font-medium text-slate-700">
              {selectedProfile}
            </span>{" "}
            profile yet.
          </p>
        </div>
        <button
          type="button"
          onClick={handleReassess}
          disabled={reassessing}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50"
        >
          {reassessing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          Run Quality & Readiness Assessment
        </button>
      </div>
    );
  }

  const issues = assessment.attribute_assessments
    .filter((a) =>
      ["MISSING", "INVALID", "CONFLICT", "UNVERIFIED"].includes(a.field_status),
    )
    .sort((a, b) => (b.potential_score_gain || 0) - (a.potential_score_gain || 0));

  const notAssessedFields = assessment.attribute_assessments.filter(
    (a) => a.field_status === "NOT_ASSESSED",
  );

  const dims = [
    { label: "Completeness (30%)", value: assessment.dimension_scores.completeness },
    { label: "Validity (25%)", value: assessment.dimension_scores.validity },
    {
      label: "Accuracy / Source Confidence (20%)",
      value: assessment.dimension_scores.accuracy_confidence,
    },
    { label: "Consistency (15%)", value: assessment.dimension_scores.consistency },
    { label: "Uniqueness (10%)", value: assessment.dimension_scores.uniqueness },
  ];

  return (
    <div className="space-y-5">
      {/* Profile Selector & Metadata Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-600">
            Readiness Profile:
          </span>
          <select
            value={selectedProfile}
            onChange={(e) => setSelectedProfile(e.target.value)}
            className="text-xs font-semibold bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-800"
          >
            {profiles.map((p) => (
              <option
                key={p.profile_name}
                value={p.profile_name}
                disabled={p.coming_soon}
              >
                {p.profile_name} {p.coming_soon ? "(Coming Soon)" : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3 text-[11px] text-slate-500">
          <span>
            Engine <strong className="text-slate-700">v{assessment.assessment_version}</strong>
          </span>
          <span>•</span>
          <span>
            Profile <strong className="text-slate-700">v{assessment.profile_version}</strong>
          </span>
          <button
            type="button"
            onClick={handleReassess}
            disabled={reassessing}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-slate-300 text-slate-700 font-medium hover:bg-slate-100 disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${reassessing ? "animate-spin" : ""}`} />
            Re-assess
          </button>
        </div>
      </div>

      {/* Critical Blocker Banner */}
      {assessment.is_blocked && assessment.critical_blockers?.length > 0 && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 p-3.5 flex items-start gap-3">
          <AlertOctagon className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-600 text-white uppercase tracking-wide">
                BLOCKED
              </span>
              <span className="text-xs font-semibold text-rose-900">
                Critical destination requirements missing or invalid
              </span>
            </div>
            <ul className="list-disc list-inside text-xs text-rose-800 space-y-0.5">
              {assessment.critical_blockers.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Score Cards: DQS & PRS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Data Quality Score (DQS)
            </span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700">
              {assessment.quality_status}
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">
              {assessment.quality_score.toFixed(1)}
            </span>
            <span className="text-xs text-slate-400">/ 100</span>
          </div>
          {assessment.dimension_scores.coverage?.is_provisional && (
            <p className="mt-1.5 text-[11px] text-amber-600 flex items-center gap-1">
              <HelpCircle className="w-3 h-3" />
              Provisional score (renormalized over assessed dimensions)
            </p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Product Readiness Score (PRS)
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                assessment.is_blocked
                  ? "bg-rose-100 text-rose-700"
                  : assessment.readiness_score >= 90
                  ? "bg-emerald-50 text-emerald-700"
                  : assessment.readiness_score >= 75
                  ? "bg-blue-50 text-blue-700"
                  : "bg-amber-50 text-amber-700"
              }`}
            >
              {assessment.is_blocked ? "BLOCKED" : assessment.readiness_status}
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">
              {assessment.readiness_score.toFixed(1)}
            </span>
            <span className="text-xs text-slate-400">/ 100</span>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500">
            Coverage: {assessment.assessed_fields_count} /{" "}
            {assessment.total_expected_fields} expected fields assessed
            {assessment.not_assessed_count > 0 &&
              ` (${assessment.not_assessed_count} NOT_ASSESSED)`}
          </p>
        </div>
      </div>

      {/* Dimension & Readiness Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <h5 className="text-xs font-semibold text-slate-800 uppercase tracking-wider">
            DQS Dimension Breakdown
          </h5>
          <div className="space-y-2.5">
            {dims.map((d) => (
              <div key={d.label}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600">{d.label}</span>
                  <span className="font-semibold text-slate-900">
                    {d.value.toFixed(1)}%
                  </span>
                </div>
                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 rounded-full"
                    style={{ width: `${Math.min(100, Math.max(0, d.value))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <h5 className="text-xs font-semibold text-slate-800 uppercase tracking-wider">
            Readiness Breakdown ({assessment.readiness_profile})
          </h5>
          <div className="space-y-2.5">
            {assessment.readiness_breakdown.map((grp) => (
              <div
                key={grp.group_name}
                className="flex items-center justify-between text-xs py-1 border-b border-slate-100 last:border-0"
              >
                <div>
                  <span className="font-medium text-slate-800">
                    {grp.group_name}
                  </span>
                  <span className="text-[11px] text-slate-400 ml-1.5">
                    ({Math.round(grp.weight * 100)}%)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 text-[11px]">
                    {grp.passed_checks}/{grp.total_checks}
                  </span>
                  {grp.status === "PASS" ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  ) : grp.status === "FAIL" ? (
                    <XCircle className="w-4 h-4 text-rose-500" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Prioritized Issue & Recommendation List */}
      {issues.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <h5 className="text-xs font-semibold text-slate-800 uppercase tracking-wider">
            Prioritized Issues & Recommendations ({issues.length})
          </h5>
          <div className="space-y-2">
            {issues.map((item, idx) => (
              <div
                key={item.id || idx}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-slate-900">
                      {item.attribute_name}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${
                        item.severity === "critical"
                          ? "bg-rose-100 text-rose-700"
                          : item.severity === "high"
                          ? "bg-orange-100 text-orange-700"
                          : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      {item.severity || "medium"}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {item.issue_reason || item.issue_type}
                    </span>
                  </div>
                  {item.recommendation && (
                    <p className="text-xs text-slate-700 flex items-center gap-1">
                      <ArrowRight className="w-3 h-3 text-indigo-600 shrink-0" />
                      {item.recommendation}
                    </p>
                  )}
                </div>
                {typeof item.potential_score_gain === "number" &&
                  item.potential_score_gain > 0 && (
                    <span className="shrink-0 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                      +{item.potential_score_gain.toFixed(1)} pts
                    </span>
                  )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Before-and-After Comparison */}
      {assessment.before_after && assessment.before_after.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <h5 className="text-xs font-semibold text-slate-800 uppercase tracking-wider">
            Before vs. After Pipeline Comparison
          </h5>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2 px-3 font-semibold">Attribute / Field</th>
                  <th className="py-2 px-3 font-semibold">Before (Original)</th>
                  <th className="py-2 px-3 font-semibold">After (Current)</th>
                  <th className="py-2 px-3 font-semibold">Stage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assessment.before_after.map((row, i) => (
                  <tr key={i}>
                    <td className="py-2 px-3 font-medium text-slate-800">
                      {row.field_name}
                    </td>
                    <td className="py-2 px-3 text-slate-500">
                      {row.before_value || <span className="italic text-slate-400">Empty</span>}
                    </td>
                    <td className="py-2 px-3 text-emerald-700 font-medium">
                      {row.after_value || "—"}
                    </td>
                    <td className="py-2 px-3 capitalize text-slate-600">
                      {row.stage}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Field-Level Assessment Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h5 className="text-xs font-semibold text-slate-800 uppercase tracking-wider">
            Field-Level Assessment ({assessment.attribute_assessments.length})
          </h5>
          <span className="text-[11px] text-slate-500">
            Assessed at {new Date(assessment.assessed_at).toLocaleString()}
          </span>
        </div>
        <div className="overflow-x-auto max-h-96">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 sticky top-0">
              <tr>
                <th className="py-2 px-3 font-semibold">Attribute</th>
                <th className="py-2 px-3 font-semibold">Value</th>
                <th className="py-2 px-3 font-semibold">Status</th>
                <th className="py-2 px-3 font-semibold">Source / Confidence</th>
                <th className="py-2 px-3 font-semibold">Issue & Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {assessment.attribute_assessments.map(
                (attr: ProductAttributeAssessment, i: number) => {
                  const badge =
                    STATUS_BADGES[attr.field_status] ||
                    STATUS_BADGES.NOT_ASSESSED;
                  return (
                    <tr key={attr.id || i} className="hover:bg-slate-50/70">
                      <td className="py-2 px-3 font-medium text-slate-800">
                        {attr.attribute_name}
                        <div className="text-[10px] text-slate-400">
                          Weight: {attr.importance_weight}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-slate-700 max-w-[180px] truncate">
                        {attr.extracted_value || "—"}
                      </td>
                      <td className="py-2 px-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded border text-[10px] font-semibold ${badge.bg} ${badge.text} ${badge.border}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-slate-600">
                        {attr.source_url ? (
                          <a
                            href={attr.source_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-indigo-600 hover:underline max-w-[140px] truncate"
                          >
                            <ExternalLink className="w-3 h-3 shrink-0" />
                            <span className="truncate">{attr.source_url}</span>
                          </a>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                        {typeof attr.source_confidence === "number" && (
                          <div className="text-[10px] text-slate-400">
                            Conf: {Math.round(attr.source_confidence * 100)}%
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-3 text-slate-600 max-w-[220px]">
                        {attr.issue_reason ? (
                          <div>
                            <div className="text-rose-700 font-medium">
                              {attr.issue_reason}
                            </div>
                            {attr.recommendation && (
                              <div className="text-[11px] text-slate-500">
                                {attr.recommendation}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-emerald-600 inline-flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5" /> Passed
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                },
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* NOT_ASSESSED Separate Section */}
      {notAssessedFields.length > 0 && (
        <div className="rounded-xl border border-purple-200 bg-purple-50/50 p-3 text-xs text-purple-900">
          <strong>Not Assessed ({notAssessedFields.length}):</strong>{" "}
          {notAssessedFields.map((f) => f.attribute_name).join(", ")} — excluded
          from assessed denominator and tracked in coverage reporting.
        </div>
      )}
    </div>
  );
}
