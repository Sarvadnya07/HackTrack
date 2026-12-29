"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SkillGapAnalytics } from "@/components/career/SkillGapAnalytics";
import { ResumeImpact } from "@/components/career/ResumeImpact";

export default function CareerAI() {
  const [activeTab, setActiveTab] = useState("gaps");

  return (
    <div className="space-y-8 max-w-6xl mx-auto p-4 md:p-8">
      <div role="note" className="rounded-xl border border-amber-400/20 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
        <strong>Preview — Static Demo UI:</strong> Skill-gap and resume-impact views currently display sample client-side content and are not yet connected to live backend analytics.
      </div>
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/5 pb-4">
        <div className="space-y-1">
          <h2 className="text-2xl font-bold tracking-tight text-white">Career Intelligence</h2>
          <p className="text-xs font-semibold text-slate-400 tracking-wide">
            Predictive skill trajectory modeling and localized demand indexing.
          </p>
        </div>

        <Tabs defaultValue="gaps" className="w-full sm:w-auto" onValueChange={setActiveTab}>
          <TabsList className="bg-[#090f1d] border border-white/5">
            <TabsTrigger value="gaps" className="data-[state=active]:bg-brand-blue/20 data-[state=active]:text-brand-blue">
              Skill Gaps
            </TabsTrigger>
            <TabsTrigger value="resume" className="data-[state=active]:bg-brand-blue/20 data-[state=active]:text-brand-blue">
              Resume Impact
            </TabsTrigger>
          </TabsList>

          <TabsContent value="gaps" className="mt-6">
            <SkillGapAnalytics />
          </TabsContent>

          <TabsContent value="resume" className="mt-6">
            <ResumeImpact />
          </TabsContent>
        </Tabs>
      </section>
    </div>
  );
}
