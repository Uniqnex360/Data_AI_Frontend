import api from "../lib/api";
import {
  ProductQualityAssessment,
  QualityRecommendationItem,
  QualityScorecardSummary,
} from "../types/business-rules.types";

export const qualityService = {
  async getProductAssessment(
    productId: string,
    profile = "General Ecommerce",
  ): Promise<ProductQualityAssessment | null> {
    try {
      const { data } = await api.get<ProductQualityAssessment>(
        `/quality/products/${productId}`,
        { params: { profile } },
      );
      return data;
    } catch (error: any) {
      if (error?.response?.status === 404) return null;
      console.error("Failed to fetch product quality assessment:", error);
      return null;
    }
  },

  async assessProduct(
    productId: string,
    profile = "General Ecommerce",
  ): Promise<ProductQualityAssessment> {
    const { data } = await api.post<ProductQualityAssessment>(
      `/quality/products/${productId}/assess`,
      { profile },
    );
    return data;
  },

  async getReadinessProfiles(): Promise<
    Array<{
      profile_name: string;
      profile_version: string;
      is_active: boolean;
      coming_soon?: boolean;
    }>
  > {
    try {
      const { data } = await api.get("/quality/profiles");
      return data || [];
    } catch {
      return [
        { profile_name: "General Ecommerce", profile_version: "1.0.0", is_active: true },
        { profile_name: "Shopify", profile_version: "1.0.0", is_active: false, coming_soon: true },
        { profile_name: "Amazon", profile_version: "1.0.0", is_active: false, coming_soon: true },
        { profile_name: "Walmart", profile_version: "1.0.0", is_active: false, coming_soon: true },
      ];
    }
  },

  async getScorecard(params?: {
    project_id?: string;
    start_date?: string;
    end_date?: string;
    profile?: string;
    user_id?: string;
  }): Promise<QualityScorecardSummary | null> {
    try {
      const { data } = await api.get<QualityScorecardSummary>(
        "/quality/scorecard",
        { params },
      );
      return data;
    } catch (error) {
      console.error("Failed to fetch quality scorecard:", error);
      return null;
    }
  },

  async getRecommendations(params?: {
    project_id?: string;
    brand?: string;
    category?: string;
    limit?: number;
    user_id?: string;
  }): Promise<QualityRecommendationItem[]> {
    try {
      const { data } = await api.get<QualityRecommendationItem[]>(
        "/quality/recommendations",
        { params },
      );
      return data || [];
    } catch (error) {
      console.error("Failed to fetch recommendations:", error);
      return [];
    }
  },

  async getQualityConfig(): Promise<{
    dqs_weights: Record<string, number>;
    unverified_score: number;
    source_confidence: Record<string, number>;
    attribute_weights: Record<string, number>;
  } | null> {
    try {
      const { data } = await api.get("/quality/config");
      return data;
    } catch (error) {
      console.error("Failed to fetch quality config:", error);
      return null;
    }
  },

  async updateQualityConfig(payload: {
    dqs_weights: Record<string, number>;
    unverified_score: number;
    source_confidence: Record<string, number>;
    attribute_weights: Record<string, number>;
  }) {
    const { data } = await api.put("/quality/config", payload);
    return data;
  },
};
