import { useQuery } from "@tanstack/react-query";
import { recommendationsApi, type RecommendationListParams } from "@/services/api";
import { useAppStore } from "@/store/useAppStore";
import type { RecommendationListApiResponse } from "@/types";

/** Recommendation caches are scoped by account id so data cannot cross sessions. */
export const recommendationKeys = {
  all: ["recommendations"] as const,
  account: (userId: string) => [...recommendationKeys.all, userId] as const,
  lists: (userId: string) => [...recommendationKeys.account(userId), "list"] as const,
  list: (userId: string, params: RecommendationListParams) =>
    [...recommendationKeys.lists(userId), params] as const,
};

export function useRecommendations(params: RecommendationListParams, enabled = true) {
  const userId = useAppStore((state) => state.user?.id);
  return useQuery({
    queryKey: recommendationKeys.list(userId ?? "unknown", params),
    queryFn: (): Promise<RecommendationListApiResponse> => recommendationsApi.list(params),
    enabled: Boolean(userId) && enabled,
  });
}
