import { useResumeImpact } from "@/hooks/useCareer";
import { Download, RefreshCw } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export function ResumeImpact() {
  const { data, isLoading, refetch, isFetching } = useResumeImpact();

  if (isLoading) return <div className="text-white">Loading resume insights...</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h3 className="text-xl font-bold text-white tracking-wide">Resume Impact & Growth</h3>
          <p className="text-xs font-semibold text-slate-400">
            Holistic evaluation of your technical footprint and market velocity.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`h-3.5 w-3.5 mr-2 ${isFetching ? "animate-spin" : ""}`} />
            Refresh Analysis
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-[#161F33] border-white/5">
          <CardHeader>
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-400">Strength Score</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center">
            <div className="text-4xl font-mono font-extrabold text-white">{(data as any)?.strengthScore || 0}</div>
            <span className="text-[8px] font-bold uppercase tracking-widest text-brand-blue mt-1">TOP 5%</span>
          </CardContent>
        </Card>

        <Card className="bg-[#161F33] border-white/5">
          <CardHeader>
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-400">Skill Credibility</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
             {(data as any)?.credibility?.map((skill: any) => (
                <div key={skill.name} className="space-y-1.5">
                  <div className="flex justify-between text-[10px] font-semibold text-slate-400">
                    <span>{skill.name}</span>
                    <span className="font-mono text-slate-300 font-bold">{skill.val}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden">
                    <div className="h-full bg-brand-blue rounded-full" style={{ width: `${skill.val}%` }} />
                  </div>
                </div>
              ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
