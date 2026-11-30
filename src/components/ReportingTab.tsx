import { useEffect, useState } from "react";
import {
  Award,
  BarChart3,
  Calendar,
  CalendarClock,
  Database,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  History,
  Loader2,
  Mail,
  Pause,
  Play,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { reportingService } from "../services/reportingService";
import {
  GeneratedReport,
  ReportFilterParams,
  ReportSchedule,
  ReportType,
} from "../types/business-rules.types";
import { ReportViewer } from "./ReportViewer";
import { notify } from "../lib/notifications";

type SubTab = "library" | "schedules" | "history";

const REPORT_TYPES: Array<{
  type: ReportType;
  title: string;
  description: string;
  icon: React.ElementType;
  color: string;
}> = [
  {
    type: "brand_performance",
    title: "Brand Performance Report",
    description:
      "Product catalog size, completeness distribution, quality score, missing attributes & recommendations per brand.",
    icon: Award,
    color: "bg-indigo-50 text-indigo-600 border-indigo-200",
  },
  {
    type: "monthly_intelligence",
    title: "Monthly Product Intelligence Report",
    description:
      "Month-on-month comparison with percentage & count deltas, pipeline summary, issues & next month's priorities.",
    icon: Calendar,
    color: "bg-blue-50 text-blue-600 border-blue-200",
  },
  {
    type: "data_quality",
    title: "Data Quality Report",
    description:
      "Detailed quality audit: missing values, invalid formats, duplicates, inconsistent values & corrective actions.",
    icon: ShieldCheck,
    color: "bg-emerald-50 text-emerald-600 border-emerald-200",
  },
  {
    type: "category_performance",
    title: "Category Performance Report",
    description:
      "Product count, category coverage, attribute completeness, quality score & missing category-specific attributes.",
    icon: FolderKanban,
    color: "bg-purple-50 text-purple-600 border-purple-200",
  },
  {
    type: "enrichment_impact",
    title: "Enrichment Impact Report",
    description:
      "Before-and-after product data, attributes added, completeness & quality improvement, and publishing readiness.",
    icon: Sparkles,
    color: "bg-amber-50 text-amber-600 border-amber-200",
  },
  {
    type: "source_performance",
    title: "Source Performance Report",
    description:
      "Which data sources provide the most product matches, attribute coverage, successful matches & failed matches.",
    icon: Database,
    color: "bg-sky-50 text-sky-600 border-sky-200",
  },
];

const toYMD = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;

export default function ReportingTab() {
  const [activeSubTab, setActiveSubTab] = useState<SubTab>("library");
  const [selectedReport, setSelectedReport] = useState<GeneratedReport | null>(
    null,
  );

  // Filters
  const [filterOptions, setFilterOptions] = useState<{
    clients: string[];
    projects: Array<{ id: string; name: string; client?: string | null }>;
    brands: string[];
    categories: string[];
  }>({ clients: [], projects: [], brands: [], categories: [] });

  const [client, setClient] = useState("");
  const [projectId, setProjectId] = useState("");
  const [brand, setBrand] = useState("");
  const [category, setCategory] = useState("");
  const [startDate, setStartDate] = useState(() => {
    const now = new Date();
    return toYMD(new Date(now.getFullYear(), now.getMonth(), 1));
  });
  const [endDate, setEndDate] = useState(() => toYMD(new Date()));

  // Data
  const [history, setHistory] = useState<GeneratedReport[]>([]);
  const [schedules, setSchedules] = useState<ReportSchedule[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [loadingSchedules, setLoadingSchedules] = useState(false);
  const [generatingType, setGeneratingType] = useState<ReportType | null>(null);
  const [historySearch, setHistorySearch] = useState("");

  // Schedule Modal/Form state
  const [schedType, setSchedType] = useState<ReportType>("monthly_intelligence");
  const [schedFreq, setSchedFreq] = useState<"weekly" | "monthly">("monthly");
  const [schedDay, setSchedDay] = useState<number>(1);
  const [schedRecipients, setSchedRecipients] = useState("");
  const [creatingSchedule, setCreatingSchedule] = useState(false);

  const loadFiltersAndHistory = async () => {
    setLoadingHistory(true);
    try {
      const [opts, hist] = await Promise.all([
        reportingService.getFilterOptions(),
        reportingService.getReportHistory({ limit: 50 }),
      ]);
      setFilterOptions(opts);
      setHistory(hist);
    } finally {
      setLoadingHistory(false);
    }
  };

  const loadSchedules = async () => {
    setLoadingSchedules(true);
    try {
      const data = await reportingService.getSchedules();
      setSchedules(data);
    } finally {
      setLoadingSchedules(false);
    }
  };

  useEffect(() => {
    loadFiltersAndHistory();
  }, []);

  useEffect(() => {
    if (activeSubTab === "schedules") {
      loadSchedules();
    }
  }, [activeSubTab]);

  const currentFilters: ReportFilterParams = {
    client: client || undefined,
    project_id: projectId || undefined,
    brand: brand || undefined,
    category: category || undefined,
    start_date: startDate || undefined,
    end_date: endDate || undefined,
  };

  const handleGenerateReport = async (reportType: ReportType) => {
    setGeneratingType(reportType);
    try {
      const generated = await reportingService.generateReport({
        report_type: reportType,
        filters: currentFilters,
      });
      setHistory((prev) => [generated, ...prev]);
      setSelectedReport(generated);
      notify.success("Report generated successfully");
    } catch (e: any) {
      notify.error(e?.response?.data?.detail || "Failed to generate report");
    } finally {
      setGeneratingType(null);
    }
  };

  const handleDownloadQuick = async (
    report: GeneratedReport,
    format: "pdf" | "xlsx" | "csv",
  ) => {
    try {
      const blob =
        format === "pdf"
          ? await reportingService.downloadReportPdf(report.id)
          : await reportingService.exportReportData(report.id, format);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${report.report_type}_${report.period_label.replace(/\s+/g, "_")}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e: any) {
      notify.error(e?.response?.data?.detail || `Failed to export ${format}`);
    }
  };

  const handleCreateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    const emails = schedRecipients
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (emails.length === 0) {
      notify.error("Enter at least one recipient email address");
      return;
    }
    setCreatingSchedule(true);
    try {
      const created = await reportingService.createSchedule({
        report_type: schedType,
        frequency: schedFreq,
        day_of_week: schedFreq === "weekly" ? schedDay : undefined,
        day_of_month: schedFreq === "monthly" ? schedDay : undefined,
        recipients: emails,
        filters: currentFilters,
      });
      setSchedules((prev) => [created, ...prev]);
      setSchedRecipients("");
      notify.success("Scheduled report created (Resend delivery)");
    } catch (err: any) {
      notify.error(
        err?.response?.data?.detail || "Failed to create schedule",
      );
    } finally {
      setCreatingSchedule(false);
    }
  };

  const handleToggleSchedule = async (sched: ReportSchedule) => {
    try {
      const updated = await reportingService.toggleSchedule(
        sched.id,
        !sched.is_active,
      );
      setSchedules((prev) =>
        prev.map((s) => (s.id === sched.id ? updated : s)),
      );
      notify.success(updated.is_active ? "Schedule resumed" : "Schedule paused");
    } catch {
      notify.error("Failed to update schedule");
    }
  };

  const handleDeleteSchedule = async (id: string) => {
    try {
      await reportingService.deleteSchedule(id);
      setSchedules((prev) => prev.filter((s) => s.id !== id));
      notify.success("Schedule deleted");
    } catch {
      notify.error("Failed to delete schedule");
    }
  };

  const handleRunNow = async (id: string) => {
    try {
      const rep = await reportingService.runScheduleNow(id);
      setHistory((prev) => [rep, ...prev]);
      notify.success("Scheduled report executed and emailed via Resend");
    } catch (e: any) {
      notify.error(e?.response?.data?.detail || "Failed to run scheduled report");
    }
  };

  if (selectedReport) {
    return (
      <ReportViewer
        report={selectedReport}
        onBack={() => setSelectedReport(null)}
      />
    );
  }

  const filteredHistory = history.filter((r) => {
    if (!historySearch.trim()) return true;
    const q = historySearch.toLowerCase();
    return (
      r.report_name.toLowerCase().includes(q) ||
      (r.client || "").toLowerCase().includes(q) ||
      (r.project_name || "").toLowerCase().includes(q) ||
      (r.brand || "").toLowerCase().includes(q) ||
      r.period_label.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header & Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Reports</h1>
          <p className="text-sm text-slate-500">
            Generate, schedule, and export dynamic product intelligence reports
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 shadow-sm">
          {[
            { id: "library", label: "Report Library", icon: BarChart3 },
            { id: "schedules", label: "Scheduled Reports", icon: CalendarClock },
            { id: "history", label: "Report History", icon: History },
          ].map((tab) => {
            const active = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSubTab(tab.id as SubTab)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  active
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <tab.icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Client
            </label>
            <select
              value={client}
              onChange={(e) => setClient(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-white text-slate-800"
            >
              <option value="">All Clients</option>
              {filterOptions.clients.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Project
            </label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-white text-slate-800"
            >
              <option value="">All Projects</option>
              {filterOptions.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Brand
            </label>
            <select
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-white text-slate-800"
            >
              <option value="">All Brands</option>
              {filterOptions.brands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-white text-slate-800"
            >
              <option value="">All Categories</option>
              {filterOptions.categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Period Start
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-white text-slate-800"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Period End
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-white text-slate-800"
            />
          </div>
        </div>
      </div>

      {/* Sub-Tab 1: Report Library */}
      {activeSubTab === "library" && (
        <div className="space-y-6">
          <div>
            <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-3">
              Create a Report
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {REPORT_TYPES.map((rt) => {
                const isGen = generatingType === rt.type;
                return (
                  <div
                    key={rt.type}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4 hover:border-indigo-300 transition-colors"
                  >
                    <div className="space-y-2.5">
                      <div
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center ${rt.color}`}
                      >
                        <rt.icon className="w-5 h-5" />
                      </div>
                      <h3 className="text-sm font-bold text-slate-900">
                        {rt.title}
                      </h3>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        {rt.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleGenerateReport(rt.type)}
                      disabled={generatingType !== null}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {isGen ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Generating...
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          Generate Report
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recent Generated Reports Preview */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-slate-900">
                Recent Generated Reports
              </h2>
              <button
                type="button"
                onClick={() => setActiveSubTab("history")}
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                View All History →
              </button>
            </div>
            {loadingHistory ? (
              <div className="py-8 flex justify-center">
                <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
              </div>
            ) : history.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No reports generated yet. Select any report type above to create
                one from live catalog data.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">Report Name</th>
                      <th className="py-2.5 px-3 font-semibold">Scope</th>
                      <th className="py-2.5 px-3 font-semibold">Period</th>
                      <th className="py-2.5 px-3 font-semibold">Generated</th>
                      <th className="py-2.5 px-3 font-semibold text-right">
                        Export / Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {history.slice(0, 6).map((rep) => (
                      <tr key={rep.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 font-semibold text-slate-900">
                          {rep.report_name}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {[rep.client, rep.project_name, rep.brand]
                            .filter(Boolean)
                            .join(" • ") || "All Catalog"}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {rep.period_label}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500">
                          {new Date(rep.generated_at).toLocaleDateString()}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedReport(rep)}
                              className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50"
                              title="View Report"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadQuick(rep, "pdf")}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                              title="Download PDF"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadQuick(rep, "xlsx")}
                              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50"
                              title="Export Excel"
                            >
                              <FileSpreadsheet className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadQuick(rep, "csv")}
                              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                              title="Export CSV"
                            >
                              <FileText className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sub-Tab 2: Scheduled Reports */}
      {activeSubTab === "schedules" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleCreateSchedule}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
          >
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Mail className="w-4 h-4 text-indigo-600" />
                New Automated Schedule (Resend)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Uses the active filters above and emails PDF reports on
                schedule.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Report Type
              </label>
              <select
                value={schedType}
                onChange={(e) => setSchedType(e.target.value as ReportType)}
                className="w-full text-xs border border-slate-300 rounded-lg px-3 py-2 bg-white"
              >
                {REPORT_TYPES.map((rt) => (
                  <option key={rt.type} value={rt.type}>
                    {rt.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Frequency
                </label>
                <select
                  value={schedFreq}
                  onChange={(e) =>
                    setSchedFreq(e.target.value as "weekly" | "monthly")
                  }
                  className="w-full text-xs border border-slate-300 rounded-lg px-3 py-2 bg-white"
                >
                  <option value="monthly">Monthly</option>
                  <option value="weekly">Weekly</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {schedFreq === "monthly" ? "Day of Month" : "Day (0=Mon..6)"}
                </label>
                <input
                  type="number"
                  min={schedFreq === "monthly" ? 1 : 0}
                  max={schedFreq === "monthly" ? 28 : 6}
                  value={schedDay}
                  onChange={(e) => setSchedDay(Number(e.target.value))}
                  className="w-full text-xs border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Recipient Emails (comma-separated)
              </label>
              <textarea
                rows={2}
                placeholder="client@company.com, ops@company.com"
                value={schedRecipients}
                onChange={(e) => setSchedRecipients(e.target.value)}
                className="w-full text-xs border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>

            <button
              type="submit"
              disabled={creatingSchedule}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50"
            >
              {creatingSchedule ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              Save Schedule
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900 mb-4">
              Active & Paused Schedules
            </h3>
            {loadingSchedules ? (
              <div className="py-10 flex justify-center">
                <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
              </div>
            ) : schedules.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                No scheduled reports configured yet.
              </div>
            ) : (
              <div className="space-y-3">
                {schedules.map((s) => (
                  <div
                    key={s.id}
                    className="p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          {REPORT_TYPES.find((r) => r.type === s.report_type)
                            ?.title || s.report_type}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                            s.is_active
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {s.is_active ? "Active" : "Paused"}
                        </span>
                        <span className="text-[11px] text-slate-500 capitalize">
                          • {s.frequency}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Recipients: {s.recipients.join(", ")}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleRunNow(s.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-[11px] font-semibold hover:bg-indigo-100"
                      >
                        Run Now
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleSchedule(s)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                        title={s.is_active ? "Pause" : "Resume"}
                      >
                        {s.is_active ? (
                          <Pause className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSchedule(s.id)}
                        className="p-1.5 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sub-Tab 3: Report History & Export Center */}
      {activeSubTab === "history" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-slate-900">
              Report History & Export Center
            </h3>
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search reports..."
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {loadingHistory ? (
            <div className="py-10 flex justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
            </div>
          ) : filteredHistory.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No matching reports found in history.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Report Name</th>
                    <th className="py-2.5 px-3 font-semibold">Client / Scope</th>
                    <th className="py-2.5 px-3 font-semibold">Period</th>
                    <th className="py-2.5 px-3 font-semibold">Format</th>
                    <th className="py-2.5 px-3 font-semibold">Generated At</th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredHistory.map((rep) => (
                    <tr key={rep.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-semibold text-slate-900">
                        {rep.report_name}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">
                        {[rep.client, rep.project_name, rep.brand, rep.category]
                          .filter(Boolean)
                          .join(" • ") || "All Catalog"}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">
                        {rep.period_label}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[10px]">
                          {rep.format}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-500">
                        {new Date(rep.generated_at).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedReport(rep)}
                            className="px-2 py-1 rounded-md bg-indigo-50 text-indigo-700 font-semibold hover:bg-indigo-100"
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadQuick(rep, "pdf")}
                            className="px-2 py-1 rounded-md bg-rose-50 text-rose-700 font-semibold hover:bg-rose-100"
                          >
                            PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadQuick(rep, "xlsx")}
                            className="px-2 py-1 rounded-md bg-emerald-50 text-emerald-700 font-semibold hover:bg-emerald-100"
                          >
                            Excel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadQuick(rep, "csv")}
                            className="px-2 py-1 rounded-md bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200"
                          >
                            CSV
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
