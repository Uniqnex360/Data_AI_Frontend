import { useEffect, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock,
  Database,
  Filter,
  Info,
  Layers,
  Loader2,
  Package,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Tag,
  Wrench,
  XCircle,
  ChevronRight,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { dashboardService, type DateField } from "../services/dashboardService";
import { qualityService } from "../services/qualityService";
import { productService } from "../services/productService";
import api from "../lib/api";
import ProjectsOverviewTab from "./ProjectsOverviewTab.tsx";
import { useAuth } from "../context/AuthContext.tsx";
import {
  DashboardStats,
  JobMonitorItem,
  ProjectOverview,
  QualityRecommendationItem,
  QualityScorecardSummary,
} from "../types/business-rules.types.ts";
import { notify } from "../lib/notifications";

interface Props {
  projectId?: string;
  onNavigate?: (
    tab: "aggregation" | "sources" | "cleaning" | "enrichment",
    filterStatus?: string,
  ) => void;
  onNavigateToProject?: (
    tab: "sources" | "aggregation" | "cleaning" | "enrichment",
    projectId: string,
  ) => void;
}

type Preset = "all" | "today" | "week" | "month" | "custom";
type Period = "day" | "week" | "month";
type DashboardMode =
  | "overview"
  | "aggregation"
  | "cleaning"
  | "enrichment"
  | "attributes";

const formatChartDate = (val: string) => {
  if (!val) return "";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

const toYMD = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;

const startOfDay = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate());
const startOfWeek = (d: Date) => {
  const date = startOfDay(d);
  const diff = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - diff);
  return date;
};
const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
const parseYMD = (s: string) => {
  const [yy, mm, dd] = s.split("-").map(Number);
  return new Date(yy, (mm || 1) - 1, dd || 1);
};
const shiftRangeBack = (startYmd: string, endYmd: string) => {
  const s = startOfDay(parseYMD(startYmd)).getTime();
  const e = startOfDay(parseYMD(endYmd)).getTime();
  const days = Math.max(1, Math.round((e - s) / (24 * 3600 * 1000)) + 1);
  const prevStart = parseYMD(startYmd);
  const prevEnd = parseYMD(endYmd);
  prevStart.setDate(prevStart.getDate() - days);
  prevEnd.setDate(prevEnd.getDate() - days);
  return { start: toYMD(prevStart), end: toYMD(prevEnd) };
};

const DONUT_COLORS = ["#10b981", "#3b82f6", "#f59e0b", "#ef4444"];
const BRAND_COLORS = ["#4f46e5", "#8b5cf6", "#06b6d4", "#f59e0b", "#ec4899"];
const KPI_CARDS_BY_MODE: Record<DashboardMode, string[]> = {
  overview: ["total", "aggregated", "enriched", "cleaned"],
  aggregation: ["total", "aggregated"],
  cleaning: ["total", "cleansed"],
  enrichment: ["total", "enriched"],
  attributes: [],
};

const PIPELINE_STAGES_BY_MODE: Record<DashboardMode, string[]> = {
  overview: [
    "Identified",
    "Aggregated",
    "Cleansed",
    "Enriched",
    "Ready",
  ],
  aggregation: ["Identified", "Aggregated", "Ready"],
  cleaning: ["Identified", "Cleansed", "Ready"],
  enrichment: ["Identified", "Enriched", "Ready"],
  attributes: [
    "Identified",
    "Aggregated",
    "Cleansed",
    "Enriched",
    "Ready",
  ],
};
export default function DashboardTab({
  projectId,
  onNavigate,
  onNavigateToProject,
}: Props) {
  const { user: loggedInUser } = useAuth();
  const isAdmin = loggedInUser?.role === "admin";

  const [activeMode, setActiveMode] = useState<DashboardMode>("overview");
  const [preset, setPreset] = useState<Preset>("all");
  const [period] = useState<Period>("week");
  const [dateField] = useState<DateField>("created_at");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [selectedUserId, setSelectedUserId] = useState<string>(
    () => localStorage.getItem("impersonated_user_id") || "all",
  );
  const [availableUsers, setAvailableUsers] = useState<
    Array<{ id: string; full_name: string }>
  >([]);

  const [loading, setLoading] = useState(true);
  const [globalStats, setGlobalStats] = useState<DashboardStats | null>(null);
  const [prevStats, setPrevStats] = useState<DashboardStats | null>(null);
  const [scorecard, setScorecard] = useState<QualityScorecardSummary | null>(
    null,
  );
  const [showScoringRules, setShowScoringRules] = useState(false);

  const [timeline, setTimeline] = useState<any[]>([]);
  const [brandFlow, setBrandFlow] = useState<any[]>([]);
  const [categoryFlow, setCategoryFlow] = useState<any[]>([]);
  const [sourceIntel, setSourceIntel] = useState<{
  sources: Array<{ source_type: string; count: number; share_pct: number }>;
  identifiers: Array<{ name: string; count: number; match_rate: number }>;
  overall_match_rate?: number;
}>({ sources: [], identifiers: [] });
  const [conversion, setConversion] = useState<{
    stages: Array<{ stage: string; count: number; pct: number }>;
  } | null>(null);
  const [recommendations, setRecommendations] = useState<
    QualityRecommendationItem[]
  >([]);
  const [jobs, setJobs] = useState<JobMonitorItem[]>([]);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [enrichmentCleansing, setEnrichmentCleansing] = useState<{
    ai_enrichment: {
      attributes_enriched: number;
      missing_attributes_filled: number;
      descriptions_enhanced: number;
      categories_assigned: number;
      enrichment_success_rate: number;
    };
    cleansing_dedup: {
      duplicates_detected: number;
      duplicates_removed: number;
      standardized_records: number;
      data_issues_resolved: number;
    };
  } | null>(null);
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const [qualityConfig, setQualityConfig] = useState<{
    dqs_weights: Record<string, number>;
    unverified_score: number;
    source_confidence: Record<string, number>;
    attribute_weights: Record<string, number>;
  } | null>(null);
  const [savingRules, setSavingRules] = useState(false);

  const [projectsOverview, setProjectsOverview] = useState<ProjectOverview[]>(
    [],
  );
  const [totalProjectCount, setTotalProjectCount] = useState(0);
  const [projectsPage, setProjectsPage] = useState(1);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [retryingJobId, setRetryingJobId] = useState<string | null>(null);

  // Attributes tab state
  const [taxonomies, setTaxonomies] = useState<
    Array<{ taxonomy: string; count: number }>
  >([]);
  const [selectedTaxonomy, setSelectedTaxonomy] = useState("");
  const [attrSummary, setAttrSummary] = useState<any[]>([]);

  // View All modal
  const [viewAllType, setViewAllType] = useState<
    "brands" | "categories" | null
  >(null);
  const [selectedBrand, setSelectedBrand] = useState<string | null>(null);
  const [brandProducts, setBrandProducts] = useState<any[]>([]);
  const [brandProductsLoading, setBrandProductsLoading] = useState(false);

  const handleBrandClick = async (brandName: string) => {
    setSelectedBrand(brandName);
    setBrandProductsLoading(true);
    try {
      const res = await api.get("/dashboard/drilldown-products", {
        params: {
          brand_name: brandName,
           project_id: projectId || undefined,
  start_date: startDate || undefined,
  end_date: endDate || undefined,
  date_field: dateField,
  mode: modeParam,
          limit: 1000,
        },
      });
      const items = Array.isArray(res.data)
        ? res.data
        : (res.data?.products ?? res.data?.items ?? res.data?.data ?? []);
      setBrandProducts(items);
    } catch {
      setBrandProducts([]);
    } finally {
      setBrandProductsLoading(false);
    }
  };

   const handleCategoryClick = async (fullPath: string, label?: string) => {
    setSelectedBrand(label || fullPath);
    setBrandProductsLoading(true);
    try {
      const res = await api.get("/dashboard/drilldown-products", {
        params: {
          category_1: fullPath,
          project_id: projectId || undefined,
          start_date: startDate || undefined,
          end_date: endDate || undefined,
          date_field: dateField,
          mode: modeParam,
          limit: 1000,
        },
      });
      const items = Array.isArray(res.data)
        ? res.data
        : (res.data?.products ?? res.data?.items ?? res.data?.data ?? []);
      setBrandProducts(items);
    } catch {
      setBrandProducts([]);
    } finally {
      setBrandProductsLoading(false);
    }
  };
  const [listSearch, setListSearch] = useState("");

  useEffect(() => {
    if (isAdmin) {
      dashboardService
        .getUsersList()
        .then(setAvailableUsers)
        .catch(() => {});
    }
  }, [isAdmin]);

  const applyPreset = (p: Preset) => {
    setPreset(p);
    const now = new Date();
    if (p === "all") {
      setStartDate("");
      setEndDate("");
    } else if (p === "today") {
      setStartDate(toYMD(now));
      setEndDate(toYMD(now));
    } else if (p === "week") {
      setStartDate(toYMD(startOfWeek(now)));
      setEndDate(toYMD(now));
    } else if (p === "month") {
      setStartDate(toYMD(startOfMonth(now)));
      setEndDate(toYMD(now));
    }
  };
const modeParam =
        activeMode === "overview" || activeMode === "attributes"
          ? undefined
          : activeMode;
  const loadDashboard = async () => {
    setLoading(true);
    try {
      const uid =
        isAdmin && selectedUserId !== "all" ? selectedUserId : undefined;
      
      const baseParams = {
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        date_field: dateField,
        mode: modeParam,
        user_id: uid,
      };
      const prevRange =
        startDate && endDate ? shiftRangeBack(startDate, endDate) : null;
      const prevParams = prevRange
        ? {
            ...baseParams,
            start_date: prevRange.start,
            end_date: prevRange.end,
          }
        : null;

      const [
        curr,
        prev,
        sc,
        tl,
        bf,
        cf,
        src,
        conv,
        recs,
        jobList,
        activity,
        ecOverview,
      ] = await Promise.all([
        projectId
          ? dashboardService.getProjectMetrics(projectId, baseParams)
          : dashboardService.getGlobalMetrics(baseParams),
        prevParams
          ? projectId
            ? dashboardService.getProjectMetrics(projectId, prevParams)
            : dashboardService.getGlobalMetrics(prevParams)
          : Promise.resolve(null),
        qualityService.getScorecard({
          project_id: projectId,
          user_id: uid,
          mode:
            activeMode !== "overview" && activeMode !== "attributes"
              ? activeMode
              : undefined,
          ...baseParams,
        }),
        dashboardService.getTimeline({
          projectId,
          period,
          ...baseParams,
        }),
        dashboardService.getBrandFlow({ projectId, ...baseParams }, 20),
        dashboardService.getCategoryFlow({ projectId, ...baseParams }),
        dashboardService.getSourceIntelligence({
          project_id: projectId,
          user_id: uid,
          ...baseParams,
        }),
        dashboardService.getPipelineConversion({
          project_id: projectId,
          user_id: uid,
          mode:
            activeMode !== "overview" && activeMode !== "attributes"
              ? activeMode
              : undefined,
          ...baseParams,
        }),
        qualityService.getRecommendations({
          project_id: projectId,
          limit: 6,
          user_id: uid,
        }),
        dashboardService.getJobMonitoring({
          project_id: projectId,
          user_id: uid,
          limit: 6,
        }),
        dashboardService.getRecentActivity({
          projectId,
          limit: 6,
          ...baseParams,
        }),
        dashboardService.getEnrichmentCleansingOverview({
          project_id: projectId,
         ...baseParams,
        }),
      ]);

      setGlobalStats(curr);
      setPrevStats(prev);
      setScorecard(sc);
      setTimeline(Array.isArray(tl) ? tl : []);
      setBrandFlow(Array.isArray(bf) ? bf : []);
      setCategoryFlow(Array.isArray(cf) ? cf : []);
      setSourceIntel(src);
      setConversion(conv);
      setRecommendations(recs);
      setJobs(jobList);
      setRecentActivity(Array.isArray(activity) ? activity : []);
      setEnrichmentCleansing(ecOverview);
    } finally {
      setLoading(false);
    }
  };

  const loadProjectsOverview = async (page = 1) => {
    if (projectId) return;
    setProjectsLoading(true);
    try {
      const res = await dashboardService.getProjectsOverview({
        page,
        page_size: 5,
      });
      setProjectsOverview(res?.projects || []);
      setTotalProjectCount(res?.total || 0);
      setProjectsPage(page);
    } catch {
      setProjectsOverview([]);
    } finally {
      setProjectsLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [projectId, startDate, endDate, activeMode, selectedUserId]);

  useEffect(() => {
    loadProjectsOverview(1);
  }, [projectId, selectedUserId]);

  useEffect(() => {
    if (activeMode === "attributes") {
      dashboardService.getTaxonomiesList(projectId).then((list) => {
        setTaxonomies(list);
        if (list.length > 0 && !selectedTaxonomy) {
          setSelectedTaxonomy(list[0].taxonomy);
        }
      });
      dashboardService
        .getAttributeSummary({
          project_id: projectId,
          taxonomy: selectedTaxonomy || undefined,
        })
        .then(setAttrSummary)
        .catch(() => setAttrSummary([]));
    }
  }, [activeMode, projectId, selectedTaxonomy]);

  const handleRetryJob = async (jobId: string) => {
    setRetryingJobId(jobId);
    try {
      await dashboardService.retryJob(jobId);
      notify.success("Job retry queued");
      await loadDashboard();
    } catch (e: any) {
      notify.error(e?.response?.data?.detail || "Failed to retry job");
    } finally {
      setRetryingJobId(null);
    }
  };

  const total = globalStats?.totalProducts ?? 0;
  const prevTotal = prevStats?.totalProducts ?? 0;
  const totalDelta = total - prevTotal;

  const aggregated =
    (globalStats as any)?.aggregatedProducts ??
    (globalStats as any)?.aggregatedCount ??
    globalStats?.publishedProducts ??
    0;
  const enriched =
    (globalStats as any)?.enrichedProducts ??
    (globalStats as any)?.enrichedCount ??
    0;
  const cleansed =
    (globalStats as any)?.cleanedProducts ??
    (globalStats as any)?.enrichedCount ??
    0;

  const avgHealth = Math.round((globalStats?.catalogHealth ?? 0) * 10) / 10;
  const prevHealth = Math.round((prevStats?.catalogHealth ?? 0) * 10) / 10;
  const healthDeltaPp = Math.round((avgHealth - prevHealth) * 10) / 10;
  const totalBrands = (globalStats as any)?.totalBrands ?? brandFlow.length;
  const readyCount = scorecard
    ? scorecard.ready_count + scorecard.almost_ready_count
    : 0;

  // Quality Distribution Donut data
  const qualityBuckets = [
    {
      name: "100% Complete",
      value: scorecard?.ready_count ?? (avgHealth >= 90 ? aggregated : 0),
    },
    {
      name: "80–99%",
      value: scorecard?.almost_ready_count ?? 0,
    },
    {
      name: "50–79%",
      value: scorecard?.needs_improvement_count ?? 0,
    },
    {
      name: "< 50%",
      value:
        (scorecard?.not_ready_count ?? 0) + (scorecard?.blocked_count ?? 0),
    },
  ].filter((d) => d.value > 0);

  const stages = conversion?.stages || [
    { stage: "Identified", count: total, pct: 100 },
    {
      stage: "Aggregated",
      count: aggregated,
      pct: total ? Math.round((aggregated / total) * 100) : 0,
    },
    { stage: "Cleansed", count: 0, pct: 0 },
    {
      stage: "Enriched",
      count: enriched,
      pct: total ? Math.round((enriched / total) * 100) : 0,
    },
    {
      stage: "Ready",
      count: readyCount,
      pct: total ? Math.round((readyCount / total) * 100) : 0,
    },
  ];

  const openRulesModal = async () => {
    const cfg = await qualityService.getQualityConfig();
    if (cfg) setQualityConfig(cfg);
    setRulesModalOpen(true);
  };

  const handleSaveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qualityConfig) return;
    setSavingRules(true);
    try {
      await qualityService.updateQualityConfig(qualityConfig);
      notify.success("Scoring rules updated");
      setRulesModalOpen(false);
      await loadDashboard();
    } catch {
      notify.error("Failed to save scoring rules");
    } finally {
      setSavingRules(false);
    }
  };

  const topCategories = categoryFlow.slice(0, 5);
  const topBrands = brandFlow.slice(0, 5);
  const topBrandDonut = topBrands.map((b) => ({
    name: b.brand || "Unknown",
    value: b.totalProducts ?? b.count ?? 0,
  }));

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500">
            Your product data pipeline at a glance — aggregation, cleansing,
            standardization, and enrichment.
          </p>
        </div>

        <div className="flex flex-col items-end gap-2 ml-auto">
          <div className="flex flex-wrap items-center justify-end gap-2.5">
            {isAdmin && availableUsers.length > 0 && (
              <select
                value={selectedUserId}
                onChange={(e) => {
                  setSelectedUserId(e.target.value);
                  localStorage.setItem("impersonated_user_id", e.target.value);
                }}
                className="text-xs font-semibold border border-slate-200 rounded-xl px-3 py-2 bg-white text-slate-700 shadow-sm"
              >
                <option value="all">All Customers</option>
                {availableUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name}
                  </option>
                ))}
              </select>
            )}

            <div className="inline-flex items-center bg-white border border-slate-200 rounded-xl p-1 shadow-sm">
              {(["all", "today", "week", "month", "custom"] as Preset[]).map(
                (p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => applyPreset(p)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg capitalize transition-colors ${
                      preset === p
                        ? "bg-indigo-600 text-white"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {p === "all" ? "All Time" : p}
                  </button>
                ),
              )}
            </div>

            <button
              type="button"
              onClick={loadDashboard}
              className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 shadow-sm"
              title="Refresh dashboard"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
              />
            </button>
          </div>

          {preset === "custom" && (
            <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 shadow-sm">
              <CalendarDays className="w-3.5 h-3.5 text-slate-400" />
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="text-xs text-slate-700 outline-none"
              />
              <span className="text-xs text-slate-400">–</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="text-xs text-slate-700 outline-none"
              />
            </div>
          )}
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="border-b border-slate-200 flex items-center gap-2 overflow-x-auto">
        {[
          { id: "overview", label: "Overview", icon: BarChart3 },
          { id: "aggregation", label: "Aggregation", icon: Layers },
          { id: "cleaning", label: "Cleansing", icon: ShieldCheck },
          { id: "enrichment", label: "Enrichment", icon: Sparkles },
          { id: "attributes", label: "Attributes", icon: Tag },
        ].map((tab) => {
          const active = activeMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveMode(tab.id as DashboardMode)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 whitespace-nowrap transition-colors ${
                active
                  ? "border-indigo-600 text-indigo-600"
                  : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeMode === "attributes" ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-slate-900">
              Attribute Intelligence by Category
            </h3>
            <select
              value={selectedTaxonomy}
              onChange={(e) => setSelectedTaxonomy(e.target.value)}
              className="text-xs border border-slate-300 rounded-lg px-3 py-1.5 bg-white"
            >
              <option value="">All Categories</option>
              {taxonomies.map((t) => (
                <option key={t.taxonomy} value={t.taxonomy}>
                  {t.taxonomy} ({t.count})
                </option>
              ))}
            </select>
          </div>
          {attrSummary.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              No attribute metrics available for this filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Attribute</th>
                    <th className="py-2.5 px-3 font-semibold">Products</th>
                    <th className="py-2.5 px-3 font-semibold">Unique Values</th>
                    <th className="py-2.5 px-3 font-semibold">UOMs</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {attrSummary.slice(0, 20).map((a: any, idx: number) => (
                    <tr key={idx}>
                      <td className="py-2.5 px-3 font-medium text-slate-800">
                        {a.attribute_name || a.name}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">
                        {a.product_count ?? 0}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">
                        {a.unique_values ?? a.count ?? 0}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-indigo-600">
                        {Array.isArray(a.uoms) && a.uoms.length > 0
                          ? a.uoms.join(", ")
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : loading ? (
        <div className="space-y-6 animate-pulse">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="h-3 w-24 bg-slate-200 rounded" />
                  <div className="w-8 h-8 rounded-lg bg-slate-100" />
                </div>
                <div className="h-7 w-16 bg-slate-200 rounded" />
                <div className="h-2.5 w-20 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-20 rounded-xl bg-slate-100" />
              ))}
            </div>
            <div className="lg:col-span-4 space-y-3">
              <div className="h-3 w-32 bg-slate-200 rounded" />
              <div className="h-2 w-full bg-slate-100 rounded-full" />
              <div className="h-2 w-4/5 bg-slate-100 rounded-full" />
              <div className="h-2 w-3/5 bg-slate-100 rounded-full" />
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm h-56 space-y-4"
              >
                <div className="h-4 w-40 bg-slate-200 rounded" />
                <div className="h-36 w-full bg-slate-100 rounded-xl" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* 6 KPI Cards Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            <div
              onClick={() => onNavigate?.("aggregation", "all")}
              className="bg-gradient-to-br from-blue-50/80 to-white rounded-2xl border border-blue-100 p-4 shadow-sm cursor-pointer hover:border-blue-300 transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  Total Products
                </span>
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Package className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-extrabold text-slate-900 mt-2">
                {total.toLocaleString()}
              </div>
              <div className="text-[11px] font-semibold text-emerald-600 mt-1">
                {totalDelta >= 0 ? `↑ +${totalDelta}` : `↓ ${totalDelta}`} vs
                prev
              </div>
            </div>

            {KPI_CARDS_BY_MODE[activeMode].includes("aggregated") && (
              <div
                onClick={() => onNavigate?.("aggregation", "completed")}
                className="bg-gradient-to-br from-emerald-50/80 to-white rounded-2xl border border-emerald-100 p-4 shadow-sm cursor-pointer hover:border-emerald-300 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">
                    Products Aggregated
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <Layers className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-slate-900 mt-2">
                  {aggregated.toLocaleString()}
                </div>
                <div className="text-[11px] font-semibold text-slate-500 mt-1">
                  {total ? `${Math.round((aggregated / total) * 100)}%` : "0%"}{" "}
                  of catalog
                </div>
              </div>
            )}

            {KPI_CARDS_BY_MODE[activeMode].includes("cleansed") && (
              <div
                onClick={() => onNavigate?.("cleaning", "all")}
                className="bg-gradient-to-br from-cyan-50/80 to-white rounded-2xl border border-cyan-100 p-4 shadow-sm cursor-pointer hover:border-cyan-300 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">
                    Products Cleansed
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-cyan-50 text-cyan-600 flex items-center justify-center">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-slate-900 mt-2">
                  {(
                    stages.find((s: any) => s.stage === "Cleansed")?.count ?? 0
                  ).toLocaleString()}
                </div>
                <div className="text-[11px] font-semibold text-slate-500 mt-1">
                  {total
                    ? `${Math.round(((stages.find((s: any) => s.stage === "Cleansed")?.count ?? 0) / total) * 100)}%`
                    : "0%"}{" "}
                  cleansed
                </div>
              </div>
            )}

            {KPI_CARDS_BY_MODE[activeMode].includes("enriched") && (
              <div
                onClick={() => onNavigate?.("enrichment", "all")}
                className="bg-gradient-to-br from-purple-50/80 to-white rounded-2xl border border-purple-100 p-4 shadow-sm cursor-pointer hover:border-purple-300 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">
                    Products Enriched
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
                    <Sparkles className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-slate-900 mt-2">
                  {(activeMode === "enrichment"
                    ? (stages.find((s: any) => s.stage === "Enriched")?.count ??
                      enriched)
                    : enriched
                  ).toLocaleString()}
                </div>
                <div className="text-[11px] font-semibold text-slate-500 mt-1">
                  {total
                    ? `${Math.round(
                        ((activeMode === "enrichment"
                          ? (stages.find((s: any) => s.stage === "Enriched")
                              ?.count ?? enriched)
                          : enriched) /
                          total) *
                          100,
                      )}%`
                    : "0%"}{" "}
                  enriched
                </div>
              </div>
            )}
            {KPI_CARDS_BY_MODE[activeMode].includes("cleaned") && (
              <div
                onClick={() => onNavigate?.("cleaning", "all")}
                className="bg-gradient-to-br from-purple-50/80 to-white rounded-2xl border border-purple-100 p-4 shadow-sm cursor-pointer hover:border-purple-300 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">
                    Products Cleaned
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-slate-900 mt-2">
                  {cleansed.toLocaleString()}
                </div>
                <div className="text-[11px] font-semibold text-slate-500 mt-1">
                  {total ? `${Math.round((cleansed / total) * 100)}%` : "0%"}{" "}
                  cleansed
                </div>
              </div>
            )}

            <div className="bg-gradient-to-br from-green-50/80 to-white rounded-2xl border border-green-100 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  Data Quality Score
                </span>
                <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-extrabold text-slate-900 mt-2">
                {scorecard && scorecard.total_assessed > 0
                  ? `${scorecard.avg_dqs.toFixed(1)}%`
                  : `${avgHealth}%`}
              </div>
              <div className="text-[11px] font-semibold text-emerald-600 mt-1">
                {healthDeltaPp >= 0
                  ? `↑ +${healthDeltaPp}`
                  : `↓ ${healthDeltaPp}`}{" "}
                pp
              </div>
            </div>

            <div className="bg-gradient-to-br from-indigo-50/80 to-white rounded-2xl border border-indigo-100 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  Identifier Match Rate
                </span>
                <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
                  <Database className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-extrabold text-slate-900 mt-2">
                {sourceIntel.overall_match_rate ?? 0}%
              </div>
              <div className="text-[11px] font-semibold text-slate-500 mt-1">
                {totalBrands.toLocaleString()} brands • {categoryFlow.length}{" "}
                categories
              </div>
            </div>

            <div className="bg-gradient-to-br from-violet-50/80 to-white rounded-2xl border border-violet-100 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  Ready for Publishing
                </span>
                <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-extrabold text-slate-900 mt-2">
                {readyCount.toLocaleString()}
              </div>
              <div className="text-[11px] font-semibold text-rose-600 mt-1">
                {scorecard?.blocked_count ?? 0} blocked
              </div>
            </div>
          </div>

          {/* Product Data Processing Pipeline + Conversion Summary */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-8 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">
                    Product Data Processing Pipeline
                  </h3>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  {stages
                    .filter((st: any) =>
                      PIPELINE_STAGES_BY_MODE[activeMode]?.includes(st.stage),
                    )
                    .map((st, idx, arr) => {
                      const stageThemes = [
                        {
                          box: "border-slate-200 from-slate-50 to-white",
                          pct: "text-slate-600",
                        },
                        {
                          box: "border-blue-100 from-blue-50/80 to-white",
                          pct: "text-blue-600",
                        },
                        {
                          box: "border-purple-100 from-purple-50/80 to-white",
                          pct: "text-purple-600",
                        },
                        {
                          box: "border-violet-100 from-violet-50/80 to-white",
                          pct: "text-violet-600",
                        },
                        {
                          box: "border-fuchsia-100 from-fuchsia-50/80 to-white",
                          pct: "text-fuchsia-600",
                        },
                        {
                          box: "border-emerald-100 from-emerald-50/80 to-white",
                          pct: "text-emerald-600",
                        },
                      ];
                      const theme = stageThemes[idx % stageThemes.length];
                      return (
                        <div
  key={st.stage}
  className={`flex-1 min-w-[110px] rounded-xl border ${theme.box} bg-gradient-to-br p-3 text-center relative`}
>
                          <div className="text-[11px] font-semibold text-slate-600">
                            {st.stage}
                          </div>
                          <div className="text-lg font-extrabold text-slate-900 mt-1">
                            {st.count.toLocaleString()}
                          </div>
                          <div
                            className={`text-[10px] font-semibold ${theme.pct}`}
                          >
                            {total
                              ? `${Math.round((st.count / total) * 100)}%`
                              : "0%"}
                          </div>
                          {idx < arr.length - 1 && (
                            <ArrowRight className="hidden sm:block w-3.5 h-3.5 text-indigo-300 absolute -right-2.5 top-1/2 -translate-y-1/2 z-10 bg-white rounded-full" />
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>

              <div className="lg:col-span-4 space-y-2.5 border-t lg:border-t-0 lg:border-l border-slate-200 pt-4 lg:pt-0 lg:pl-6">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Conversion Summary
                </h4>
                {[
                  ...(activeMode === "overview" || activeMode === "aggregation"
                    ? [
                        {
                          label: "Identified → Aggregated",
                          pct: total
                            ? Math.round((aggregated / total) * 100)
                            : 0,
                        },
                        {
                          label: "Aggregated → Enriched",
                          pct: aggregated
                            ? Math.round(
                                ((stages.find(
                                  (s: any) => s.stage === "Enriched",
                                )?.count ?? enriched) /
                                  aggregated) *
                                  100,
                              )
                            : 0,
                        },
                      ]
                    : []),
                  {
                    label: "Catalog → Ready",
                    pct: total
                      ? Math.round(
                          ((stages.find((s: any) => s.stage === "Ready")
                            ?.count ?? readyCount) /
                            total) *
                            100,
                        )
                      : 0,
                  },
                ].map((c) => (
                  <div key={c.label}>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-slate-600">{c.label}</span>
                      <span className="font-bold text-slate-900">{c.pct}%</span>
                    </div>
                    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full"
                        style={{ width: `${Math.min(100, c.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 3-Column Charts Row: Quality Distribution + Quality Improvement + Pipeline Trend */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Quality Distribution */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900 mb-3">
                Data Quality Distribution
              </h3>
              {qualityBuckets.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400 bg-slate-50 rounded-xl">
                  Assess products with the Quality Engine to populate
                  distribution.
                </div>
              ) : (
                <div className="grid grid-cols-2 items-center gap-2">
                  <div className="h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={qualityBuckets}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={40}
                          outerRadius={64}
                          paddingAngle={3}
                        >
                          {qualityBuckets.map((_, i) => (
                            <Cell
                              key={i}
                              fill={DONUT_COLORS[i % DONUT_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-2 text-xs">
                    {qualityBuckets.map((b, i) => (
                      <div
                        key={b.name}
                        className="flex items-center justify-between"
                      >
                        <span className="flex items-center gap-1.5 text-slate-600">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{
                              backgroundColor:
                                DONUT_COLORS[i % DONUT_COLORS.length],
                            }}
                          />
                          {b.name}
                        </span>
                        <span className="font-bold text-slate-900">
                          {b.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Data Quality Improvement Trend */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900 mb-3">
                Data Quality Improvement
              </h3>
              {timeline.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400 bg-slate-50 rounded-xl">
                  No timeline data for selected period.
                </div>
              ) : (
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={timeline}>
                      <XAxis
                        dataKey="period"
                        tickFormatter={formatChartDate}
                        tick={{ fontSize: 10 }}
                      />
                      <YAxis tick={{ fontSize: 10 }} domain={[0, 100]} />
                      <Tooltip
                        content={({ active, payload, label }) => {
                          if (!active || !payload?.length) return null;
                          const pt = payload[0]?.payload as any;
                          const cnt =
                            pt?.totalProducts ?? pt?.aggregatedProducts ?? 0;
                          return (
                            <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-md text-xs">
                              <div className="font-bold text-slate-800">
                                {formatChartDate(String(label ?? ""))}
                              </div>
                              <div className="text-emerald-600 font-semibold mt-0.5">
                                Quality Score: {payload[0]?.value ?? 0}% (
                                {cnt.toLocaleString()} products)
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="avgQuality"
                        name="Quality Score %"
                        stroke="#10b981"
                        fill="#d1fae5"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Pipeline Trend */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900 mb-3">
                Pipeline Trend
              </h3>
              {timeline.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400 bg-slate-50 rounded-xl">
                  No pipeline trend data for selected period.
                </div>
              ) : (
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={timeline}>
                      <XAxis
                        dataKey="period"
                        tickFormatter={formatChartDate}
                        tick={{ fontSize: 10 }}
                      />
                      <YAxis tick={{ fontSize: 10 }} />
                      <Tooltip
                        labelFormatter={(val: any) =>
                          formatChartDate(String(val ?? ""))
                        }
                      />
                      <Line
                        type="monotone"
                        dataKey="aggregatedProducts"
                        name="Aggregated"
                        stroke="#4f46e5"
                        strokeWidth={2}
                      />
                      <Line
                        type="monotone"
                        dataKey="totalProducts"
                        name="Total"
                        stroke="#8b5cf6"
                        strokeWidth={2}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* 3-Column Mockup Row: Product Data by Source + Identifier Intelligence + AI Enrichment Overview */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* 1. Product Data by Source */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Database className="w-4 h-4 text-indigo-600" />
                Product Data by Source
              </h3>
              {sourceIntel.sources.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  No source records yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {sourceIntel.sources.slice(0, 4).map((s) => (
                    <div key={s.source_type}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="capitalize text-slate-700 font-medium">
                          {s.source_type.replace(/_/g, " ")}
                        </span>
                        <span className="font-bold text-slate-900">
                          {s.count} ({s.share_pct}%)
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-600 rounded-full"
                          style={{ width: `${Math.min(100, s.share_pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 2. Identifier Intelligence */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Tag className="w-4 h-4 text-emerald-600" />
                Identifier Intelligence
              </h3>
              {sourceIntel.identifiers.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  No identifier telemetry yet.
                </p>
              ) : (
                <div className="space-y-3.5">
                  {sourceIntel.identifiers.map((id) => (
                    <div key={id.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700">
                          {id.name}
                        </span>
                        <span className="text-slate-500">
                          <strong className="text-slate-900 mr-2">
                            {id.count.toLocaleString()}
                          </strong>
                          <span className="text-emerald-600 font-bold">
                            {id.match_rate}%
                          </span>
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-emerald-400 to-teal-500 rounded-full"
                          style={{ width: `${Math.min(100, id.match_rate)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 3. AI Enrichment Overview */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-purple-600" />
                  AI Enrichment Overview
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-[11px] font-bold shadow-sm">
                  {enrichmentCleansing?.ai_enrichment.enrichment_success_rate ??
                    0}
                  %
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  {
                    label: "Attributes Enriched",
                    value:
                      enrichmentCleansing?.ai_enrichment.attributes_enriched ??
                      0,
                  },
                  {
                    label: "Missing Filled",
                    value:
                      enrichmentCleansing?.ai_enrichment
                        .missing_attributes_filled ?? 0,
                  },
                  {
                    label: "Descriptions Enhanced",
                    value:
                      enrichmentCleansing?.ai_enrichment
                        .descriptions_enhanced ?? 0,
                  },
                  {
                    label: "Categories Assigned",
                    value:
                      enrichmentCleansing?.ai_enrichment.categories_assigned ??
                      0,
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl border border-indigo-100 bg-gradient-to-br from-indigo-50/70 to-purple-50/70 p-2.5"
                  >
                    <div className="text-[10px] text-slate-500">
                      {item.label}
                    </div>
                    <div className="text-base font-extrabold text-slate-900 mt-0.5">
                      {item.value.toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 3-Column Quality & Cleansing Row: DQS Scorecard + Product Readiness + Data Cleansing & Deduplication */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Data Quality Scorecard */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Data Quality Scorecard
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowScoringRules((v) => !v)}
                    className="text-[11px] font-semibold text-indigo-600 inline-flex items-center gap-1"
                  >
                    <Info className="w-3.5 h-3.5" /> Rules
                  </button>
                  <button
                    type="button"
                    onClick={openRulesModal}
                    className="text-[11px] font-semibold text-slate-600 hover:text-indigo-600 bg-slate-100 px-2 py-0.5 rounded"
                  >
                    Configure
                  </button>
                </div>
              </div>
              {showScoringRules && (
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
                  DQS = 0.30C + 0.25V + 0.20A + 0.15K + 0.10U
                </div>
              )}
              {!scorecard || scorecard.total_assessed === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  Newly processed products will populate the 5-dimension
                  scorecard.
                </p>
              ) : (
                <div className="space-y-2">
                  {[
                    {
                      label: "Completeness (30%)",
                      val: scorecard.dimensions.completeness,
                    },
                    {
                      label: "Validity (25%)",
                      val: scorecard.dimensions.validity,
                    },
                    {
                      label: "Accuracy / Source (20%)",
                      val: scorecard.dimensions.accuracy_confidence,
                    },
                    {
                      label: "Consistency (15%)",
                      val: scorecard.dimensions.consistency,
                    },
                    {
                      label: "Uniqueness (10%)",
                      val: scorecard.dimensions.uniqueness,
                    },
                  ].map((d) => (
                    <div key={d.label}>
                      <div className="flex justify-between text-[11px] mb-0.5">
                        <span className="text-slate-600">{d.label}</span>
                        <span className="font-bold text-slate-900">
                          {d.val.toFixed(1)}%
                        </span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full"
                          style={{ width: `${Math.min(100, d.val)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Product Readiness */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  Product Readiness
                </h3>
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between p-2 rounded-lg bg-emerald-50 text-emerald-800">
                  <span>Ready (90–100)</span>
                  <span className="font-bold">
                    {scorecard?.ready_count ?? 0}
                  </span>
                </div>
                <div className="flex justify-between p-2 rounded-lg bg-blue-50 text-blue-800">
                  <span>Almost Ready (75–89)</span>
                  <span className="font-bold">
                    {scorecard?.almost_ready_count ?? 0}
                  </span>
                </div>
                <div className="flex justify-between p-2 rounded-lg bg-amber-50 text-amber-800">
                  <span>Needs Improvement</span>
                  <span className="font-bold">
                    {scorecard?.needs_improvement_count ?? 0}
                  </span>
                </div>
                <div className="flex justify-between p-2 rounded-lg bg-rose-50 text-rose-800 border border-rose-200">
                  <span className="font-semibold flex items-center gap-1">
                    <AlertOctagon className="w-3.5 h-3.5" /> BLOCKED
                  </span>
                  <span className="font-bold">
                    {scorecard?.blocked_count ?? 0}
                  </span>
                </div>
              </div>
            </div>
            {/* Data Cleansing & Deduplication */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-indigo-600" />
                Data Cleansing &amp; Deduplication
              </h3>
              <div className="space-y-2.5 text-xs">
                {[
                  {
                    label: "Duplicates Detected",
                    value:
                      enrichmentCleansing?.cleansing_dedup
                        .duplicates_detected ?? 0,
                  },
                  {
                    label: "Duplicates Removed",
                    value:
                      enrichmentCleansing?.cleansing_dedup.duplicates_removed ??
                      0,
                  },

                  {
                    label: "Data Issues Resolved",
                    value:
                      enrichmentCleansing?.cleansing_dedup
                        .data_issues_resolved ?? 0,
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200"
                  >
                    <span className="text-slate-600 font-medium">
                      {item.label}
                    </span>
                    <span className="font-extrabold text-slate-900">
                      {item.value.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Top 5 Categories & Top 5 Brands */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-slate-900">
                  Products by Category (Top 5)
                </h3>
                {categoryFlow.length > 5 && (
                  <button
                    type="button"
                    onClick={() => setViewAllType("categories")}
                    className="text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    View All →
                  </button>
                )}
              </div>
              {topCategories.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  No category data available.
                </p>
              ) : (
                <div className="grid grid-cols-2 items-center gap-2">
                  <div className="h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={topCategories.map((c: any) => ({
                            name:
                              String(c.category).split(">").pop()?.trim() ||
                              "Unknown",
                            value: c.totalProducts ?? c.count ?? 0,
                          }))}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={40}
                          outerRadius={64}
                          paddingAngle={3}
                        >
                          {topCategories.map((_: any, i: number) => (
                            <Cell
                              key={i}
                              fill={BRAND_COLORS[i % BRAND_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {topCategories.map((c: any, i: number) => {
                      const catCount = c.totalProducts ?? c.count ?? 0;
                      const catName =
                        String(c.category).split(">").pop()?.trim() ||
                        "Unknown";
                      return (
                        <button
                          type="button"
                          key={c.category}
                          onClick={() => handleCategoryClick(c.category, catName)}
                          className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-indigo-50/70 transition-colors text-left group"
                        >
                          <span className="flex items-center gap-1.5 text-slate-600 group-hover:text-indigo-700 truncate max-w-[115px]">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{
                                backgroundColor:
                                  BRAND_COLORS[i % BRAND_COLORS.length],
                              }}
                            />
                            {catName}
                          </span>
                          <span className="flex items-center gap-1 font-bold text-slate-900">
                            {catCount}
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600" />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-slate-900">
                  Products by Brand (Top 5)
                </h3>
                {brandFlow.length > 5 && (
                  <button
                    type="button"
                    onClick={() => setViewAllType("brands")}
                    className="text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    View All →
                  </button>
                )}
              </div>
              {topBrandDonut.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  No brand data available.
                </p>
              ) : (
                <div className="grid grid-cols-2 items-center gap-2">
                  <div className="h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={topBrandDonut}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={40}
                          outerRadius={64}
                          paddingAngle={3}
                        >
                          {topBrandDonut.map((_, i) => (
                            <Cell
                              key={i}
                              fill={BRAND_COLORS[i % BRAND_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {topBrandDonut.map((b, i) => (
                      <button
                        type="button"
                        key={b.name}
                        onClick={() => handleBrandClick(b.name)}
                        className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-indigo-50/70 transition-colors text-left group"
                      >
                        <span className="flex items-center gap-1.5 text-slate-600 group-hover:text-indigo-700 truncate max-w-[115px]">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{
                              backgroundColor:
                                BRAND_COLORS[i % BRAND_COLORS.length],
                            }}
                          />
                          {b.name}
                        </span>
                        <span className="flex items-center gap-1 font-bold text-slate-900">
                          {b.value}
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600" />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Recommendations Engine + Job Monitoring + Recent Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Recommendations Engine */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Wrench className="w-4 h-4 text-amber-600" />
                Recommendations Engine
              </h3>
              {recommendations.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  No pending recommendations.
                </p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {recommendations.map((rec) => (
                    <div
                      key={rec.id}
                      className="p-2.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">
                          {rec.field_name} ({rec.affected_products})
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {rec.recommended_action}
                        </div>
                      </div>
                      <span className="shrink-0 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                        +{rec.expected_score_gain.toFixed(1)} pts
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Job Monitoring */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-purple-600" />
                Job Monitoring
              </h3>
              {jobs.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  No pipeline jobs recorded yet.
                </p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {jobs.map((job) => (
                    <div
                      key={job.id}
                      className="p-2.5 rounded-xl border border-slate-200 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">
                          {job.project_name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {job.successful}/{job.total_products} ok •{" "}
                          {job.failed} failed
                          {typeof job.duration_seconds === "number" &&
                            ` • ${job.duration_seconds}s`}
                        </div>
                        {job.error_message && (
                          <div className="text-[10px] text-rose-600 truncate flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            {job.error_message}
                          </div>
                        )}
                      </div>
                      {job.status === "failed" ? (
                        <button
                          type="button"
                          onClick={() => handleRetryJob(job.id)}
                          disabled={retryingJobId === job.id}
                          className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-semibold"
                        >
                          <RotateCcw className="w-3 h-3" /> Retry
                        </button>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-semibold uppercase">
                          {job.status}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Activity */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                Recent Activity
              </h3>
              {recentActivity.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  No recent activity.
                </p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto text-xs">
                  {recentActivity.map((act: any, idx: number) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl border border-slate-100 bg-slate-50/50 flex items-center justify-between gap-2"
                    >
                      <span className="text-slate-700 truncate">
                        {act.message ||
                          act.title ||
                          act.product_name ||
                          "Pipeline update"}
                      </span>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {act.timestamp
                          ? new Date(act.timestamp).toLocaleTimeString()
                          : ""}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Projects Overview */}
          {!projectId &&
            (projectsLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
              </div>
            ) : (
              <ProjectsOverviewTab
                projects={projectsOverview}
                totalCount={totalProjectCount}
                page={projectsPage}
                totalPages={Math.max(1, Math.ceil(totalProjectCount / 5))}
                onPageChange={(p) => loadProjectsOverview(p)}
                onOpenProject={(id) => {
                  const proj = projectsOverview.find((p: any) => p.id === id);
                  const op = (proj?.operation_mode || "sources").toLowerCase();
                  const tab =
                    op === "aggregation" ||
                    op === "cleaning" ||
                    op === "enrichment"
                      ? op
                      : "sources";
                  onNavigateToProject?.(tab, id);
                }}
                onSelectProject={(id) => {
                  const proj = projectsOverview.find((p: any) => p.id === id);
                  const op = (proj?.operation_mode || "sources").toLowerCase();
                  const tab =
                    op === "aggregation" ||
                    op === "cleaning" ||
                    op === "enrichment"
                      ? op
                      : "sources";
                  onNavigateToProject?.(tab, id);
                }}
              />
            ))}
        </>
      )}

      {/* View All Modal */}
      {viewAllType && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[80vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 capitalize">
                All {viewAllType}
              </h3>
              <button type="button" onClick={() => setViewAllType(null)}>
                <XCircle className="w-6 h-6 text-slate-400 hover:text-rose-500" />
              </button>
            </div>
            <div className="p-4 border-b border-slate-100">
              <div className="relative">
                <Filter className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={listSearch}
                  onChange={(e) => setListSearch(e.target.value)}
                  placeholder={`Search ${viewAllType}...`}
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {(viewAllType === "brands" ? brandFlow : categoryFlow)
                .filter((r: any) =>
                  (viewAllType === "brands" ? r.brand : r.category)
                    ?.toLowerCase()
                    .includes(listSearch.toLowerCase()),
                )
                .map((r: any, i: number) => {
                  const label = viewAllType === "brands" ? r.brand : r.category;
                  const isBrand = viewAllType === "brands";
                  return (
                    <div
                      key={i}
                      onClick={() => {
                        if (label) {
                          setViewAllType(null);
                          if (isBrand) handleBrandClick(label);
                          else
                            handleCategoryClick(
  label,
  String(label).split(">").pop()?.trim() || label,
);
                        }
                      }}
                      className="p-3 rounded-xl border border-slate-200 flex items-center justify-between text-xs cursor-pointer hover:border-indigo-300 hover:bg-indigo-50/40 transition-colors"
                    >
                      <span className="font-semibold text-slate-800">
                        {label}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 font-bold">
                          {r.count}
                        </span>
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      </span>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* Brand Products Drill-down Modal */}
      {selectedBrand && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[80vh] flex flex-col shadow-2xl">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {selectedBrand} — Products
                </h3>
                <p className="text-xs text-slate-500">
                  {brandProductsLoading
                    ? "Loading..."
                    : `${brandProducts.length} product(s)`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBrand(null)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {brandProductsLoading ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  Loading products...
                </div>
              ) : brandProducts.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  No products found for {selectedBrand}.
                </div>
              ) : (
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3">Product Name</th>
                      <th className="py-2 px-3">SKU / MPN</th>
                      <th className="py-2 px-3">Category</th>
                      <th className="py-2 px-3">Project Name</th>
                      <th className="py-2 px-3">Completeness</th>
                      <th className="py-2 px-3">Quality</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {brandProducts.map((p: any) => (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-semibold text-slate-800">
                          {p.product_name || p.name || p.title || "—"}
                        </td>
                        <td className="py-2 px-3 text-slate-600">
                          {p.sku || p.mpn || p.product_code || "—"}
                        </td>
                        <td className="py-2 px-3 text-slate-600">
                          {p.taxonomy || p.category_1 || "—"}
                        </td>
                        <td className="py-2 px-3 text-slate-600">
  {p.project_name || "—"}
</td>
                        <td className="py-2 px-3 font-semibold text-indigo-600">
                          {p.completeness_score != null
                            ? `${Math.round(p.completeness_score)}%`
                            : "—"}
                        </td>
                        <td className="py-2 px-3 font-semibold text-emerald-600">
                          {p.data_quality_score != null
                            ? `${Math.round(p.data_quality_score)}%`
                            : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Configurable Scoring Rules Modal */}
      {rulesModalOpen && qualityConfig && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveRules}
            className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Configure DQS &amp; Scoring Rules
              </h3>
              <button type="button" onClick={() => setRulesModalOpen(false)}>
                <XCircle className="w-5 h-5 text-slate-400 hover:text-rose-500" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="font-semibold text-slate-700">
                DQS Dimension Weights (sum = 1.0)
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {Object.entries(qualityConfig.dqs_weights).map(([k, v]) => (
                  <div key={k}>
                    <label className="block text-[11px] text-slate-500 capitalize mb-1">
                      {k.replace("_", " ")}
                    </label>
                    <input
                      type="number"
                      step="0.05"
                      min="0"
                      max="1"
                      value={v}
                      onChange={(e) =>
                        setQualityConfig({
                          ...qualityConfig,
                          dqs_weights: {
                            ...qualityConfig.dqs_weights,
                            [k]: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  UNVERIFIED Status Policy Score (default 0.5)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="1"
                  value={qualityConfig.unverified_score}
                  onChange={(e) =>
                    setQualityConfig({
                      ...qualityConfig,
                      unverified_score: Number(e.target.value),
                    })
                  }
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setRulesModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingRules}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50"
              >
                {savingRules ? "Saving..." : "Save Rules"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
