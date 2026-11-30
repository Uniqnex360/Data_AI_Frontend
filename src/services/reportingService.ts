import api from "../lib/api";
import {
  GeneratedReport,
  ReportFilterParams,
  ReportSchedule,
  ReportType,
} from "../types/business-rules.types";

export const reportingService = {
  async getFilterOptions(): Promise<{
    clients: string[];
    projects: Array<{ id: string; name: string; client?: string | null }>;
    brands: string[];
    categories: string[];
  }> {
    try {
      const { data } = await api.get("/reporting/filters");
      return (
        data || { clients: [], projects: [], brands: [], categories: [] }
      );
    } catch (error) {
      console.error("Failed to fetch report filter options:", error);
      return { clients: [], projects: [], brands: [], categories: [] };
    }
  },

  async generateReport(payload: {
    report_type: ReportType;
    filters: ReportFilterParams;
  }): Promise<GeneratedReport> {
    const { data } = await api.post<GeneratedReport>(
      "/reporting/generate",
      payload,
    );
    return data;
  },

  async getReportHistory(params?: {
    report_type?: ReportType | "";
    client?: string;
    project_id?: string;
    brand?: string;
    category?: string;
    search?: string;
    limit?: number;
  }): Promise<GeneratedReport[]> {
    try {
      const { data } = await api.get<GeneratedReport[]>("/reporting/history", {
        params,
      });
      return data || [];
    } catch (error) {
      console.error("Failed to fetch report history:", error);
      return [];
    }
  },

  async getReportById(reportId: string): Promise<GeneratedReport> {
    const { data } = await api.get<GeneratedReport>(
      `/reporting/history/${reportId}`,
    );
    return data;
  },

  async downloadReportPdf(reportId: string): Promise<Blob> {
    const { data } = await api.get(`/reporting/history/${reportId}/pdf`, {
      responseType: "blob",
    });
    return data;
  },

  async exportReportData(
    reportId: string,
    format: "xlsx" | "csv",
  ): Promise<Blob> {
    const { data } = await api.get(`/reporting/history/${reportId}/export`, {
      params: { format },
      responseType: "blob",
    });
    return data;
  },

  async getSchedules(): Promise<ReportSchedule[]> {
    try {
      const { data } = await api.get<ReportSchedule[]>("/reporting/schedules");
      return data || [];
    } catch (error) {
      console.error("Failed to fetch report schedules:", error);
      return [];
    }
  },

  async createSchedule(payload: {
    report_type: ReportType;
    frequency: "weekly" | "monthly";
    day_of_week?: number;
    day_of_month?: number;
    recipients: string[];
    filters: ReportFilterParams;
  }): Promise<ReportSchedule> {
    const { data } = await api.post<ReportSchedule>(
      "/reporting/schedules",
      payload,
    );
    return data;
  },

  async toggleSchedule(
    scheduleId: string,
    is_active: boolean,
  ): Promise<ReportSchedule> {
    const { data } = await api.patch<ReportSchedule>(
      `/reporting/schedules/${scheduleId}`,
      { is_active },
    );
    return data;
  },

  async deleteSchedule(scheduleId: string): Promise<void> {
    await api.delete(`/reporting/schedules/${scheduleId}`);
  },

  async runScheduleNow(scheduleId: string): Promise<GeneratedReport> {
    const { data } = await api.post<GeneratedReport>(
      `/reporting/schedules/${scheduleId}/run`,
    );
    return data;
  },
};
