import { useEffect, useState } from "react";
import api from "../services/api";

export function useProjectIdsByBrandCategory(brand?: string, category?: string) {
  const [matchingProjectIds, setMatchingProjectIds] = useState<Set<string> | null>(null);

  useEffect(() => {
    if (!brand && !category) {
      setMatchingProjectIds(null);
      return;
    }
    let cancelled = false;
    const params: Record<string, string> = {};
    if (brand) params.brand_name = brand;
    if (category) params.category_1 = category;

    api
      .get<Array<{ id: string }>>("/projects/", { params })
      .then(({ data }) => {
        if (!cancelled) {
          setMatchingProjectIds(new Set((data || []).map((p) => p.id)));
        }
      })
      .catch(() => {
        if (!cancelled) setMatchingProjectIds(new Set());
      });

    return () => {
      cancelled = true;
    };
  }, [brand, category]);

  return matchingProjectIds;
}
