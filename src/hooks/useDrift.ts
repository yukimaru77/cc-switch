import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { driftApi, type DriftReport } from "@/lib/api/drift";

export const driftKeys = {
  report: ["drift", "report"] as const,
};

export function useDriftReport() {
  return useQuery<DriftReport>({
    queryKey: driftKeys.report,
    queryFn: () => driftApi.getReport(),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
}

export function useRunDriftCheck() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (fix: boolean) => driftApi.runCheck(fix),
    onSuccess: (report) => {
      queryClient.setQueryData(driftKeys.report, report);
    },
  });
}
