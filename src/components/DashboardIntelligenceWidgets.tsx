import { useEffect, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Database,
  Info,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { qualityService } from "../services/qualityService";
import { dashboardService } from "../services/dashboardService";
import {
  JobMonitorItem,
  QualityRecommendationItem,
  QualityScorecardSummary,
} from "../types/business-rules.types";
import { notify } from "../lib/notifications";

interface Props {
  projectId?: string;
  startDate?: string;
  endDate?: string;
  userId?: string;
  onNavigate?: (tab: "aggregation" | "sources", filterStatus?: string) => void;
}

const READINESS_COLORS = ["#10b981", "#3b82f6", "#f59e0b", "#ef4444", "#9f1239"];

export function DashboardIntelligenceWidgets({
  projectId,
  startDate,
  endDate,
  userId,
  onNavigate,
}: Props) {
  const [profile, setProfile] = useState("General Ecommerce");
  const [scorecard, setScorecard] = useState<QualityScorecardSummary | null>(
    null,
  );
  const [recommendations, setRecommendations] = useState<
    QualityRecommendationItem[]
  >([]);
  const [jobs, setJobs] = useState<JobMonitorItem[]>([]);
  const [sourceIntel, setSourceIntel] = useState<{
    sources: Array<{ source_type: string; count: number; share_pct: number }>;
    identifiers: Array<{ name: string; count: number; match_rate: number }>;
  }>({ sources: [], identifiers: [] });
  const [conversion, setConversion] = useState<{
    stages: Array<{ stage: string; count: number; pct: number }>;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [showScoringRules, setShowScoringRules] = useState(false);
  const [retryingJobId, setRetryingJobId] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const params = {
        project_id: projectId || undefined,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        user_id: userId && userId !== "all" ? userId : undefined,
      };
      const [sc, recs, jobList, src, conv] = await Promise.all([
        qualityService.getScorecard({ ...params, profile }),
        qualityService.getRecommendations({ ...params, limit: 6 }),
        dashboardService.getJobMonitoring({
          project_id: params.project_id,
          user_id: params.user_id,
          limit: 8,
        }),
        dashboardService.getSourceIntelligence(params),
        dashboardService.getPipelineConversion(params),
      ]);
      setScorecard(sc);
      setRecommendations(recs);
      setJobs(jobList);
      setSourceIntel(src);
      setConversion(conv);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [projectId, startDate, endDate, userId, profile]);

  const handleRetryJob = async (jobId: string) => {
    setRetryingJobId(jobId);
    try {
      await dashboardService.retryJob(jobId);
      notify.success("Job retry queued");
      await loadAll();
    } catch (e: any) {
      notify.error(e?.response?.data?.detail || "Failed to retry job");
    } finally {
      setRetryingJobId(null);
    }
  };

  const readinessChartData = scorecard
    ? [
        { name: "Ready (90-100)", value: scorecard.ready_count },
        { name: "Almost Ready (75-89)", value: scorecard.almost_ready_count },
        {
          name: "Needs Improvement",
          value: scorecard.needs_improvement_count,
        },
        { name: "Not Ready (<50)", value: scorecard.not_ready_count },
        { name: "Blocked", value: scorecard.blocked_count },
      ].filter((d) => d.value > 0)
    : [];

  return (
    <div className="space-y-6 mt-6">
      {/* Row 1: Data Quality Scorecard + Product Readiness */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Data Quality Scorecard */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-indigo-600" />
                Data Quality Scorecard
              </h3>
              <p className="text-xs text-slate-500">
                Weighted 5-dimension quality model across{" "}
                {scorecard?.total_assessed ?? 0} assessed products
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowScoringRules((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg"
            >
              <Info className="w-3.5 h-3.5" />
              Scoring Rules
            </button>
          </div>

          {showScoringRules && (
            <div className="mb-4 rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700 space-y-1">
              <div className="font-semibold text-slate-900">
                Formula: DQS = 0.30C + 0.25V + 0.20A + 0.15K + 0.10U
              </div>
              <p>
                • <strong>Completeness (30%)</strong>: Weighted attribute
                completeness (COMPLETE=1, UNVERIFIED=0.5, MISSING/INVALID/CONFLICT=0)
              </p>
              <p>
                • <strong>Validity (25%)</strong>: Format, GTIN, URL, unit & type
                checks passed
              </p>
              <p>
                • <strong>Accuracy / Source Confidence (20%)</strong>:
                Manufacturer (1.00), Trusted Supplier (0.90), Verified Marketplace
                (0.85), Ecommerce (0.75), LLM-only (0.40)
              </p>
              <p>
                • <strong>Consistency (15%)</strong> &{" "}
                <strong>Uniqueness (10%)</strong>: Brand/title/unit agreement &
                duplicate checks
              </p>
            </div>
          )}

          {loading ? (
            <div className="py-10 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
            </div>
          ) : !scorecard || scorecard.total_assessed === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 bg-slate-50 rounded-xl">
              No products assessed with the new Quality Engine yet. Newly
              processed products will populate this scorecard automatically.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-baseline justify-between bg-indigo-50/60 border border-indigo-100 rounded-xl p-3.5">
                <div>
                  <span className="text-xs font-medium text-indigo-700">
                    Average Data Quality Score
                  </span>
                  <div className="text-3xl font-extrabold text-indigo-950">
                    {scorecard.avg_dqs.toFixed(1)}
                    <span className="text-sm font-normal text-indigo-500 ml-1">
                      / 100
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xs font-medium text-slate-500">
                    Weighted Completeness
                  </span>
                  <div className="text-xl font-bold text-slate-900">
                    {scorecard.avg_completeness.toFixed(1)}%
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                {[
                  {
                    label: "Completeness",
                    weight: scorecard.scoring_weights.completeness,
                    val: scorecard.dimensions.completeness,
                  },
                  {
                    label: "Validity",
                    weight: scorecard.scoring_weights.validity,
                    val: scorecard.dimensions.validity,
                  },
                  {
                    label: "Accuracy / Source Confidence",
                    weight: scorecard.scoring_weights.accuracy_confidence,
                    val: scorecard.dimensions.accuracy_confidence,
                  },
                  {
                    label: "Consistency",
                    weight: scorecard.scoring_weights.consistency,
                    val: scorecard.dimensions.consistency,
                  },
                  {
                    label: "Uniqueness",
                    weight: scorecard.scoring_weights.uniqueness,
                    val: scorecard.dimensions.uniqueness,
                  },
                ].map((d) => (
                  <div key={d.label}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-700 font-medium">
                        {d.label}{" "}
                        <span className="text-slate-400">
                          ({Math.round(d.weight * 100)}%)
                        </span>
                      </span>
                      <span className="font-bold text-slate-900">
                        {d.val.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-600 rounded-full"
                        style={{
                          width: `${Math.min(100, Math.max(0, d.val))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Product Readiness */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-emerald-600" />
                Product Readiness
              </h3>
              <p className="text-xs text-slate-500">
                Publishing readiness & critical blocker status
              </p>
            </div>
            <select
              value={profile}
              onChange={(e) => setProfile(e.target.value)}
              className="text-xs font-semibold border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white text-slate-700"
            >
              <option value="General Ecommerce">
                General Ecommerce (Phase 1)
              </option>
              <option value="Shopify" disabled>
                Shopify (Coming Soon)
              </option>
              <option value="Amazon" disabled>
                Amazon (Coming Soon)
              </option>
              <option value="Walmart" disabled>
                Walmart (Coming Soon)
              </option>
            </select>
          </div>

          {loading ? (
            <div className="py-10 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
            </div>
          ) : !scorecard || scorecard.total_assessed === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 bg-slate-50 rounded-xl">
              No readiness assessments available yet for{" "}
              <strong>{profile}</strong>.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={readinessChartData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={45}
                      outerRadius={72}
                      paddingAngle={3}
                    >
                      {readinessChartData.map((_, i) => (
                        <Cell
                          key={i}
                          fill={READINESS_COLORS[i % READINESS_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between p-2 rounded-lg bg-emerald-50 text-emerald-800">
                  <span className="font-medium">Ready (90–100)</span>
                  <span className="font-bold">{scorecard.ready_count}</span>
                </div>
                <div className="flex justify-between p-2 rounded-lg bg-blue-50 text-blue-800">
                  <span className="font-medium">Almost Ready (75–89)</span>
                  <span className="font-bold">
                    {scorecard.almost_ready_count}
                  </span>
                </div>
                <div className="flex justify-between p-2 rounded-lg bg-amber-50 text-amber-800">
                  <span className="font-medium">Needs Improvement (50–74)</span>
                  <span className="font-bold">
                    {scorecard.needs_improvement_count}
                  </span>
                </div>
                <div className="flex justify-between p-2 rounded-lg bg-slate-100 text-slate-700">
                  <span className="font-medium">Not Ready (&lt;50)</span>
                  <span className="font-bold">{scorecard.not_ready_count}</span>
                </div>
                <div className="flex justify-between p-2 rounded-lg bg-rose-50 text-rose-800 border border-rose-200">
                  <span className="font-semibold flex items-center gap-1">
                    <AlertOctagon className="w-3.5 h-3.5" /> BLOCKED
                  </span>
                  <span className="font-bold">{scorecard.blocked_count}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Row 2: Pipeline Conversion Chart + Recommendations Engine */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pipeline Conversion */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Product Data Processing Pipeline
              </h3>
              <p className="text-xs text-slate-500">
                Live stage throughput across catalog
              </p>
            </div>
          </div>
          {conversion?.stages && conversion.stages.length > 0 ? (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={conversion.stages}>
                  <XAxis dataKey="stage" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="py-12 text-center text-xs text-slate-400 bg-slate-50 rounded-xl">
              No pipeline conversion data for selected period.
            </div>
          )}
        </div>

        {/* Recommendations Engine */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Wrench className="w-5 h-5 text-amber-600" />
                Recommendations Engine
              </h3>
              <p className="text-xs text-slate-500">
                Prioritized actions ranked by critical blockers & score impact
              </p>
            </div>
          </div>

          {recommendations.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 bg-slate-50 rounded-xl">
              No pending quality recommendations found.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
              {recommendations.map((rec) => (
                <div
                  key={rec.id}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {rec.is_critical_blocker && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold uppercase">
                          Blocker
                        </span>
                      )}
                      <span className="text-xs font-bold text-slate-900">
                        {rec.field_name}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        • {rec.affected_products} products
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5 truncate flex items-center gap-1">
                      <ArrowRight className="w-3 h-3 text-indigo-600 shrink-0" />
                      {rec.recommended_action}
                    </p>
                  </div>
                  <span className="shrink-0 px-2 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                    +{rec.expected_score_gain.toFixed(1)} pts
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Row 3: Source & Identifier Intelligence + Job Monitoring */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Source & Identifier Intelligence */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Database className="w-5 h-5 text-blue-600" />
              Product Data by Source & Identifiers
            </h3>
            <p className="text-xs text-slate-500">
              Source contribution and identifier match rates
            </p>
          </div>

          {sourceIntel.sources.length === 0 &&
          sourceIntel.identifiers.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400 bg-slate-50 rounded-xl">
              No source or identifier telemetry for this filter.
            </div>
          ) : (
            <div className="space-y-4">
              {sourceIntel.sources.length > 0 && (
                <div className="space-y-2">
                  {sourceIntel.sources.map((s) => (
                    <div key={s.source_type}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-medium text-slate-700 capitalize">
                          {s.source_type}
                        </span>
                        <span className="font-bold text-slate-900">
                          {s.count} ({s.share_pct.toFixed(0)}%)
                        </span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-600 rounded-full"
                          style={{ width: `${Math.min(100, s.share_pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {sourceIntel.identifiers.length > 0 && (
                <div className="pt-2 border-t border-slate-100 grid grid-cols-3 gap-2">
                  {sourceIntel.identifiers.map((id) => (
                    <div
                      key={id.name}
                      className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-center"
                    >
                      <div className="text-[11px] font-semibold text-slate-500 uppercase">
                        {id.name}
                      </div>
                      <div className="text-sm font-bold text-slate-900 mt-0.5">
                        {id.match_rate.toFixed(1)}%
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {id.count} matched
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Job Monitoring */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-5 h-5 text-purple-600" />
                Job Monitoring
              </h3>
              <p className="text-xs text-slate-500">
                Running, failed, and recent pipeline jobs with retry actions
              </p>
            </div>
            <button
              type="button"
              onClick={loadAll}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
              title="Refresh jobs"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          {jobs.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400 bg-slate-50 rounded-xl">
              No active or recent pipeline jobs.
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {jobs.map((job) => (
                <div
                  key={job.id}
                  className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 truncate">
                        {job.project_name}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                          job.status === "completed"
                            ? "bg-emerald-50 text-emerald-700"
                            : job.status === "failed"
                            ? "bg-rose-50 text-rose-700"
                            : "bg-blue-50 text-blue-700"
                        }`}
                      >
                        {job.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {job.successful}/{job.total_products} succeeded •{" "}
                      {job.failed} failed
                      {typeof job.duration_seconds === "number" &&
                        ` • ${job.duration_seconds}s`}
                    </div>
                    {job.error_message && (
                      <div className="text-[11px] text-rose-600 mt-0.5 truncate flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        {job.error_message}
                      </div>
                    )}
                  </div>

                  {job.status === "failed" && (
                    <button
                      type="button"
                      onClick={() => handleRetryJob(job.id)}
                      disabled={retryingJobId === job.id}
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-semibold hover:bg-rose-700 disabled:opacity-50"
                    >
                      {retryingJobId === job.id ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <RotateCcw className="w-3 h-3" />
                      )}
                      Retry
                    </button>
                  )}
                  {job.status === "completed" && (
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-600 shrink-0 cursor-pointer"
                      onClick={() => onNavigate?.("aggregation", "completed")}
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
