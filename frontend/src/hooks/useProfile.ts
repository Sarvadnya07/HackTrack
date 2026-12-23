import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { recommendationKeys } from "@/hooks/useRecommendations";
import { userApi, type ProfileUpdatePayload } from "@/services/api";
import { useAppStore } from "@/store/useAppStore";
import type { User } from "@/types";

/** Profile data is keyed by account id so cached data cannot cross sessions. */
export const profileKeys = {
  all: ["profile"] as const,
  me: (userId: string) => [...profileKeys.all, "me", userId] as const,
};

/** Update the profile cache and auth summary, then mark recommendations stale. */
export function cacheProfile(queryClient: QueryClient, user: User) {
  queryClient.setQueryData(profileKeys.me(user.id), user);
  useAppStore.getState().setUser(user);
  void queryClient.invalidateQueries({ queryKey: recommendationKeys.account(user.id) });
}

export function useProfile() {
  const userId = useAppStore((state) => state.user?.id);
  return useQuery({
    queryKey: profileKeys.me(userId ?? "unknown"),
    queryFn: userApi.me,
    enabled: Boolean(userId),
  });
}

export function useProfileUpdate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (updates: ProfileUpdatePayload) => userApi.update(updates),
    onSuccess: (user) => {
      cacheProfile(queryClient, user);
    },
  });
}
