import { useQuery } from "@tanstack/react-query";
import { mockDiscoverApi } from "@/services/mock/discover";

export function useEvents() {
  return useQuery({
    queryKey: ["discover", "events"],
    queryFn: mockDiscoverApi.getEvents,
  });
}
