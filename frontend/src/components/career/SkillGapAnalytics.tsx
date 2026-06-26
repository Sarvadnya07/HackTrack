import { useState } from "react";
import { ShieldAlert, Download, Plus, ChevronRight, Lock } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export function SkillGapAnalytics() {
  const [criticalPythonAdded, setCriticalPythonAdded] = useState(false);
  const [criticalSolidityAdded, setCriticalSolidityAdded] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h3 className="text-xl font-bold text-white tracking-wide">Skill Gap Analytics</h3>
          <p className="text-xs font-semibold text-slate-400">
            Real-time analysis of your technical stack against current market demands.
          </p>
        </div>
        <Button variant="outline" size="sm" className="bg-slate-900 text-slate-300">
          <Download className="h-3.5 w-3.5 mr-2" />
          Export Report
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <Card className="lg:col-span-8 bg-gradient-to-b from-[#161F33] to-[#0B1020] border-white/5">
          <CardHeader>
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-400">Market Demand vs Current Stack</CardTitle>
          </CardHeader>
          <CardContent className="h-64 flex items-end justify-center">
            <p className="text-slate-500">Visual chart placeholder (de-duplicated from monolith)</p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-4 bg-gradient-to-br from-[#0c1328] to-[#070a13] border-white/5">
          <CardHeader>
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-brand-pink" />
              Critical Gaps
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
             <div className="p-3 bg-[#090e19] border border-white/5 rounded-xl flex items-center justify-between">
                <div className="space-y-0.5">
                  <h4 className="text-xs font-bold text-slate-200">Python (AI/ML)</h4>
                  <span className="text-[9px] font-bold text-brand-pink uppercase tracking-wider">↳ 75% gap</span>
                </div>
                <Button size="icon" variant="ghost" onClick={() => setCriticalPythonAdded(!criticalPythonAdded)}>
                  <Plus className={`h-4 w-4 ${criticalPythonAdded ? "rotate-45" : ""}`} />
                </Button>
              </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
