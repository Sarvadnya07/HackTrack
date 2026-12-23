export interface ResumeImpactData {
  strengthScore: number;
  credibility: Array<{ name: string; val: number }>;
}

export const mockCareerApi = {
  getDemandMatrix: async () => {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve([
          { industry: "FinTech", React: 40, Python: 85, Rust: 95, AWS: 70, Docker: 75, Go: 80 },
          { industry: "SaaS", React: 85, Python: 70, Rust: 60, AWS: 90, Docker: 80, Go: 75 },
          { industry: "EdTech", React: 90, Python: 60, Rust: 30, AWS: 65, Docker: 50, Go: 40 },
          { industry: "AutoTech", React: 50, Python: 75, Rust: 80, AWS: 75, Docker: 85, Go: 70 }
        ]);
      }, 400);
    });
  },

  getResumeImpact: async (): Promise<ResumeImpactData> => {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          strengthScore: 87,
          credibility: [
            { name: "Python / PyTorch", val: 94 },
            { name: "System Architecture", val: 88 },
            { name: "Distributed Systems", val: 82 },
            { name: "React / Next.js", val: 75 }
          ]
        });
      }, 400);
    });
  }
};
