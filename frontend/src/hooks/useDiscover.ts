import { useQuery } from "@tanstack/react-query";
import { eventsApi } from "@/services/api";
import type { EventListApiResponse } from "@/types";

export type EventListParams = Parameters<typeof eventsApi.list>[0];

export const eventKeys = {
  all: ["events"] as const,
  lists: () => [...eventKeys.all, "list"] as const,
  list: (params: EventListParams) => [...eventKeys.lists(), params] as const,
  details: () => [...eventKeys.all, "detail"] as const,
  detail: (id: string) => [...eventKeys.details(), id] as const,
};

export function useEvents(params: EventListParams, enabled = true) {
  return useQuery({
    queryKey: eventKeys.list(params),
    queryFn: (): Promise<EventListApiResponse> => eventsApi.list(params),
    enabled,
  });
}

export function useEvent(id: string, enabled = true) {
  return useQuery({
    queryKey: eventKeys.detail(id),
    queryFn: () => eventsApi.getById(id),
    enabled,
  });
}
