import { useQuery } from "@tanstack/react-query";
import { mockCareerApi } from "@/services/mock/career";

export function useDemandMatrix() {
  return useQuery({
    queryKey: ["career", "demand"],
    queryFn: mockCareerApi.getDemandMatrix,
  });
}

export function useResumeImpact() {
  return useQuery({
    queryKey: ["career", "resume"],
    queryFn: mockCareerApi.getResumeImpact,
  });
}
