import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { recommendationKeys } from "@/hooks/useRecommendations";
import { savedEventsApi, type SavedEventListParams } from "@/services/api";
import { useAppStore } from "@/store/useAppStore";
import type { SavedEventApiRecord, SavedEventListApiResponse } from "@/types";

/** Saved-event caches are scoped by account id so data cannot cross sessions. */
export const savedEventKeys = {
  all: ["saved-events"] as const,
  account: (userId: string) => [...savedEventKeys.all, userId] as const,
  lists: (userId: string) => [...savedEventKeys.account(userId), "list"] as const,
  list: (userId: string, params: SavedEventListParams) =>
    [...savedEventKeys.lists(userId), params] as const,
  index: (userId: string) => [...savedEventKeys.account(userId), "index"] as const,
};

/** Fetch saved events page by page for accurate bookmark state on every card. */
export async function fetchSavedEventIndex(): Promise<SavedEventApiRecord[]> {
  const all: SavedEventApiRecord[] = [];
  let page = 1;
  while (page <= 1000) {
    const result = await savedEventsApi.list({ page, page_size: 100 });
    all.push(...result.data);
    if (!result.pagination.has_next) break;
    page += 1;
  }
  return all;
}

export function useSavedEvents(params: SavedEventListParams, enabled = true) {
  const userId = useAppStore((state) => state.user?.id);
  return useQuery({
    queryKey: savedEventKeys.list(userId ?? "unknown", params),
    queryFn: (): Promise<SavedEventListApiResponse> => savedEventsApi.list(params),
    enabled: Boolean(userId) && enabled,
  });
}

export function useSavedEventIndex(enabled = true) {
  const userId = useAppStore((state) => state.user?.id);
  return useQuery({
    queryKey: savedEventKeys.index(userId ?? "unknown"),
    queryFn: fetchSavedEventIndex,
    enabled: Boolean(userId) && enabled,
  });
}

export function useSavedEventState(eventId: string) {
  const userId = useAppStore((state) => state.user?.id);
  const indexQuery = useSavedEventIndex(Boolean(userId));
  const savedItem = indexQuery.data?.find((item) => item.event.id === eventId);
  return {
    userId,
    isSaved: Boolean(savedItem),
    savedItem,
    isPending: Boolean(userId) && indexQuery.isPending,
    isError: Boolean(userId) && indexQuery.isError,
    error: indexQuery.error as { message?: string } | null,
    refetch: indexQuery.refetch,
  };
}

function updateSavedIndex(
  queryClient: QueryClient,
  userId: string,
  eventId: string,
  item: SavedEventApiRecord | null,
) {
  queryClient.setQueryData<SavedEventApiRecord[]>(
    savedEventKeys.index(userId),
    (current) => {
      if (!current) return current;
      const remaining = current.filter((entry) => entry.event.id !== eventId);
      return item ? [item, ...remaining] : remaining;
    },
  );
}

export function invalidateSavedEventCaches(queryClient: QueryClient, userId: string) {
  void queryClient.invalidateQueries({ queryKey: savedEventKeys.lists(userId) });
  void queryClient.invalidateQueries({ queryKey: recommendationKeys.account(userId) });
}

export function useSaveSavedEvent() {
  const queryClient = useQueryClient();
  const userId = useAppStore((state) => state.user?.id);
  return useMutation({
    mutationFn: (eventId: string) => savedEventsApi.save(eventId),
    onSuccess: (saved, eventId) => {
      if (!userId) return;
      updateSavedIndex(queryClient, userId, eventId, saved);
      invalidateSavedEventCaches(queryClient, userId);
    },
  });
}

export function useRemoveSavedEvent() {
  const queryClient = useQueryClient();
  const userId = useAppStore((state) => state.user?.id);
  return useMutation({
    mutationFn: (eventId: string) => savedEventsApi.remove(eventId),
    onSuccess: (_result, eventId) => {
      if (!userId) return;
      updateSavedIndex(queryClient, userId, eventId, null);
      invalidateSavedEventCaches(queryClient, userId);
    },
  });
}
