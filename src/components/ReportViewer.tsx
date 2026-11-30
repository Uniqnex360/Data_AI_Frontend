import { useState } from "react";
import {
  ArrowLeft,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
} from "lucide-react";
import {
  Bar,
  BarChart,
  Cell,
  ComposedChart,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import logo from "../logo/logo.png";
import { GeneratedReport } from "../types/business-rules.types";
import { reportingService } from "../services/reportingService";
import { notify } from "../lib/notifications";

interface Props {
  report: GeneratedReport;
  onBack: () => void;
}

type ViewerTab =
  | "overview"
  | "pipeline"
  | "quality"
  | "brand"
  | "category"
  | "enrichment"
  | "issues";

const FUNNEL_COLORS = ["#4f46e5", "#7c3aed", "#06b6d4", "#10b981", "#22c55e"];

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

export function ReportViewer({ report, onBack }: Props) {
  const [activeTab, setActiveTab] = useState<ViewerTab>("overview");
  const [downloading, setDownloading] = useState<string | null>(null);
  const payload = report.payload || {};

  const handleDownloadPdf = async () => {
    setDownloading("pdf");
    try {
      const blob = await reportingService.downloadReportPdf(report.id);
      triggerBlobDownload(
        blob,
        `${report.report_type}_${report.period_label.replace(/\s+/g, "_")}.pdf`,
      );
    } catch (e: any) {
      notify.error(e?.response?.data?.detail || "Failed to download PDF");
    } finally {
      setDownloading(null);
    }
  };

  const handleExport = async (format: "xlsx" | "csv") => {
    setDownloading(format);
    try {
      const blob = await reportingService.exportReportData(report.id, format);
      triggerBlobDownload(
        blob,
        `${report.report_type}_${report.period_label.replace(/\s+/g, "_")}.${format}`,
      );
    } catch (e: any) {
      notify.error(
        e?.response?.data?.detail || `Failed to export ${format.toUpperCase()}`,
      );
    } finally {
      setDownloading(null);
    }
  };

  const kpis: Array<{ label: string; value: string | number; delta?: string }> =
    payload.executive_summary?.kpis || [];
  const sections: Array<{
    title: string;
    description?: string;
    columns?: string[];
    rows?: Array<Record<string, any>>;
    bullets?: string[];
    chart_data?: Array<{ name: string; value: number }>;
  }> = payload.sections || [];

  const filterSections = (tab: ViewerTab) => {
    if (tab === "overview") return sections;
    const kwMap: Record<ViewerTab, string[]> = {
      overview: [],
      pipeline: ["pipeline", "catalog", "source"],
      quality: ["quality", "issue"],
      brand: ["brand"],
      category: ["category"],
      enrichment: ["enrichment", "before"],
      issues: ["issue", "action", "recommendation"],
    };
    const kws = kwMap[tab];
    const matched = sections.filter((s) =>
      kws.some((k) => s.title.toLowerCase().includes(k)),
    );
    return matched.length > 0 ? matched : sections;
  };

  const pipelineSection = sections.find((s) =>
    s.title.toLowerCase().includes("pipeline"),
  );
  const chartData = pipelineSection?.chart_data || [];
  const monthlyTrend: Array<{
    month: string;
    products_processed: number;
    completeness?: number;
    quality_score: number;
  }> = payload.monthly_trend || [];

  const visibleSections = filterSections(activeTab);

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-indigo-600"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Reports
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={downloading !== null}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-xs font-semibold hover:opacity-95 disabled:opacity-50 shadow-sm"
          >
            {downloading === "pdf" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            Export PDF
          </button>
          <button
            type="button"
            onClick={() => handleExport("xlsx")}
            disabled={downloading !== null}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
          >
            {downloading === "xlsx" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileSpreadsheet className="w-3.5 h-3.5" />
            )}
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => handleExport("csv")}
            disabled={downloading !== null}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
          >
            {downloading === "csv" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileText className="w-3.5 h-3.5" />
            )}
            Export CSV
          </button>
        </div>
      </div>

      {/* Branded Purple-Accented Report Banner */}
      <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm">
        <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-700 px-6 py-5 text-white flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="bg-white rounded-xl p-2 shadow-sm">
              <img
                src={logo}
                alt="DataVio AI"
                className="h-8 w-auto object-contain"
              />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-100">
                DataVio AI • Product Data Intelligence
              </div>
              <h2 className="text-xl font-extrabold mt-0.5">
                {report.report_name}
              </h2>
              <p className="text-xs text-indigo-100 mt-0.5">
                {report.client ? `Client: ${report.client} · ` : ""}
                {report.project_name
                  ? `Project: ${report.project_name} · `
                  : "All Projects · "}
                {report.brand ? `Brand: ${report.brand} · ` : ""}
                {report.category ? `Category: ${report.category} · ` : ""}
                Period: {report.period_label}
              </p>
            </div>
          </div>
          <div className="text-right text-xs text-indigo-100">
            <div>Generated On</div>
            <div className="font-bold text-white">
              {new Date(report.generated_at).toLocaleString()}
            </div>
          </div>
        </div>

        {/* Report Section Tabs */}
        <div className="px-6 border-b border-slate-200 flex items-center gap-1 overflow-x-auto bg-slate-50/60">
          {(
            [
              { id: "overview", label: "Overview" },
              { id: "pipeline", label: "Pipeline Performance" },
              { id: "quality", label: "Data Quality" },
              { id: "brand", label: "Brand Performance" },
              { id: "category", label: "Category Performance" },
              { id: "enrichment", label: "Enrichment Impact" },
              { id: "issues", label: "Issues & Actions" },
            ] as Array<{ id: ViewerTab; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-3 text-xs font-bold border-b-2 whitespace-nowrap transition-colors ${
                activeTab === t.id
                  ? "border-indigo-600 text-indigo-600 bg-white"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-6 space-y-6">
          {/* Executive Summary KPIs */}
          {kpis.length > 0 && activeTab === "overview" && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                Executive Summary
              </h3>
              {payload.executive_summary?.narrative && (
                <p className="text-xs text-slate-600 leading-relaxed">
                  {payload.executive_summary.narrative}
                </p>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {kpis.map((k, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                  >
                    <div className="text-[11px] font-medium text-slate-500">
                      {k.label}
                    </div>
                    <div className="text-xl font-extrabold text-slate-900 mt-1">
                      {k.value}
                    </div>
                    {k.delta && (
                      <div className="text-[11px] font-semibold text-indigo-600 mt-1">
                        {k.delta}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Overview Visual Charts */}
          {activeTab === "overview" && (chartData.length > 0 || monthlyTrend.length > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {monthlyTrend.length > 0 && (
                <div className="rounded-xl border border-slate-200 p-4 bg-white lg:col-span-2">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">
                    Monthly Trend — Products Processed &amp; Quality Score
                  </h4>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={monthlyTrend}>
                        <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                        <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                        <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar
                          yAxisId="left"
                          dataKey="products_processed"
                          name="Products Processed"
                          fill="#818cf8"
                          radius={[6, 6, 0, 0]}
                        />
                        <Line
                          yAxisId="right"
                          type="monotone"
                          dataKey="quality_score"
                          name="Quality Score"
                          stroke="#10b981"
                          strokeWidth={2.5}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {chartData.length > 0 && (
                <div className="rounded-xl border border-slate-200 p-4 bg-white">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">
                    Pipeline Performance Breakdown
                  </h4>
                  <div className="h-52">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                          {chartData.map((_, i) => (
                            <Cell
                              key={i}
                              fill={FUNNEL_COLORS[i % FUNNEL_COLORS.length]}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {chartData.length > 0 && (
                <div className="rounded-xl border border-slate-200 p-4 bg-white">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">
                    Stage Distribution
                  </h4>
                  <div className="h-52">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={chartData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={45}
                          outerRadius={75}
                          paddingAngle={3}
                        >
                          {chartData.map((_, i) => (
                            <Cell
                              key={i}
                              fill={FUNNEL_COLORS[i % FUNNEL_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Data Quality Trend (Completeness vs Quality Score) */}
          {(activeTab === "quality" || activeTab === "overview") && (
            <div className="rounded-xl border border-slate-200 p-4 bg-white">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">
                Data Quality Trend — Completeness vs. Quality Score
              </h4>
              {monthlyTrend.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400 bg-slate-50 rounded-xl">
                  No historical trend points available for this filter.
                </div>
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={monthlyTrend}>
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="completeness"
                        name="Completeness %"
                        stroke="#3b82f6"
                        strokeWidth={2.5}
                      />
                      <Line
                        type="monotone"
                        dataKey="quality_score"
                        name="Quality Score"
                        stroke="#7c3aed"
                        strokeWidth={2.5}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          )}

          {/* Dynamic Tables & Sections */}
          {visibleSections.map((sec, sIdx) => (
            <div
              key={sIdx}
              className="pt-5 border-t border-slate-200 space-y-3"
            >
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {sec.title}
                </h3>
                {sec.description && (
                  <p className="text-xs text-slate-500 mt-0.5">
                    {sec.description}
                  </p>
                )}
              </div>

              {sec.rows && sec.rows.length > 0 && sec.columns && (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                      <tr>
                        {sec.columns.map((col) => (
                          <th key={col} className="py-2.5 px-3 font-semibold">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sec.rows.map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-slate-50/60">
                          {sec.columns!.map((col) => (
                            <td
                              key={col}
                              className="py-2.5 px-3 text-slate-700"
                            >
                              {row[col] ?? "—"}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {sec.bullets && sec.bullets.length > 0 && (
                <ul className="list-disc list-inside space-y-1 text-xs text-slate-700 bg-slate-50 rounded-xl p-3.5 border border-slate-200">
                  {sec.bullets.map((b, bIdx) => (
                    <li key={bIdx}>{b}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
