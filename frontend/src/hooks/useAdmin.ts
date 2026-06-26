import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { mockAdminApi } from "@/services/mock/admin";

export function useScrapers() {
  return useQuery({
    queryKey: ["admin", "scrapers"],
    queryFn: mockAdminApi.getScrapers,
  });
}

export function usePendingEvents() {
  return useQuery({
    queryKey: ["admin", "pendingEvents"],
    queryFn: mockAdminApi.getPendingEvents,
  });
}

export function useApproveEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: mockAdminApi.approveEvent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "pendingEvents"] });
    },
  });
}

export function useRejectEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: mockAdminApi.rejectEvent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "pendingEvents"] });
    },
  });
}
