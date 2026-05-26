"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Clock, Award, Users, BarChart, MapPin, Compass, Play, Radio, ArrowLeft, CheckCircle, Car, RotateCw } from "lucide-react";
import { useState, useEffect } from "react";

export default function EventDetails() {
  const params = useParams();
  const [isRegistered, setIsRegistered] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [spotsRemaining, setSpotsRemaining] = useState(142);
  
  // High fidelity ticking countdown timer
  
  const [timeLeft, setTimeLeft] = useState({
    hours: 4,
    minutes: 12,
    seconds: 45
  });

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        let s = prev.seconds - 1;
        let m = prev.minutes;
        let h = prev.hours;

        if (s < 0) {
          s = 59;
          m -= 1;
        }
        if (m < 0) {
          m = 59;
          h -= 1;
        }
        if (h < 0) {
          clearInterval(timer);
          return { hours: 0, minutes: 0, seconds: 0 };
        }

        return { hours: h, minutes: m, seconds: s };
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const formatNum = (num: number) => num.toString().padStart(2, "0");

  const handleRegister = () => {
    if (isRegistered) return;
    setIsRegistering(true);
    setTimeout(() => {
      setIsRegistering(false);
      setIsRegistered(true);
      setSpotsRemaining((prev) => prev - 1);
    }, 1200);
  };

  return (
    <div className="min-h-screen pb-16">
      
      {/* Dynamic Header Banner with Terminal Aesthetic */}
      <div className="relative border-b border-white/5 bg-[#090e19] overflow-hidden py-16 md:py-24">
        
        {/* Background Code overlay grid */}
        <div className="absolute inset-0 opacity-[0.04] font-mono text-[9px] pointer-events-none select-none overflow-hidden leading-relaxed">
          {Array.from({ length: 15 }).map((_, i) => (
            <div key={i} className="whitespace-nowrap">
              {`import { ethers } from "ethers"; const provider = new ethers.providers.JsonRpcProvider(); async function syncBlocks() { const block = await provider.getBlockNumber(); console.log("Syncing index " + block); } syncBlocks();`}
            </div>
          ))}
        </div>
        
        {/* Banner Glowing Backdrops */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[250px] bg-gradient-to-r from-brand-blue/10 to-brand-purple/10 blur-[100px] pointer-events-none" />

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative space-y-6">
          
          {/* Breadcrumb Back Link */}
          <Link
            href="/discover"
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-white transition-colors uppercase tracking-wider"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to opportunities
          </Link>

          {/* Badges */}
          <div className="flex flex-wrap gap-2.5">
            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 bg-brand-blue/10 border border-brand-blue/20 text-brand-blue rounded">
              HACKATHON
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 bg-brand-purple/10 border border-brand-purple/20 text-brand-purple rounded animate-pulse-slow">
              IN-PERSON
            </span>
          </div>

          {/* Bold Header Title */}
          <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-none">
            Quantum FinTech Nexus 2024
          </h1>

          <p className="text-slate-400 text-base md:text-lg max-w-3xl font-normal leading-relaxed">
            Build the next generation of decentralized financial infrastructure. A 48-hour intensive technical challenge hosted by GlobalTech Innovations.
          </p>

        </div>
      </div>

      {/* Main Grid Content */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mt-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* LEFT SIDEBAR: Event Info & Timeline */}
          <div className="lg:col-span-8 space-y-8">
            
            {/* Event Overview */}
            <section className="glass-panel rounded-2xl p-6 md:p-8 space-y-6 border border-white/5">
              <h2 className="text-base font-bold uppercase tracking-wider text-slate-200 border-b border-white/5 pb-3">
                Event Overview
              </h2>
              <div className="text-slate-400 text-sm font-normal leading-relaxed space-y-4">
                <p>
                  The Quantum FinTech Nexus is an elite gathering of developers, cryptographers, and financial engineers. Over the course of 48 hours, teams will conceptualize and prototype solutions that bridge traditional finance with decentralized architectures.
                </p>
                <p>
                  Participants will have exclusive access to beta APIs from major financial institutions and mentorship from industry leaders. This isn't just a hackathon; it's a launchpad for enterprise-grade financial solutions.
                </p>
              </div>

              {/* Tech Stack badging */}
              <div className="space-y-3 pt-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                  Required Tech Stack
                </span>
                <div className="flex flex-wrap gap-2">
                  {["Solidity", "Rust", "React", "Web3.js", "PostgreSQL"].map((tech) => (
                    <span
                      key={tech}
                      className="text-xs bg-slate-900 border border-white/5 text-slate-300 font-mono px-3 py-1 rounded-md"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </div>
            </section>

            {/* Event Timeline */}
            <section className="glass-panel rounded-2xl p-6 md:p-8 border border-white/5">
              <h2 className="text-base font-bold uppercase tracking-wider text-slate-200 border-b border-white/5 pb-3 flex items-center gap-2">
                <Clock className="h-4.5 w-4.5 text-brand-blue" />
                Timeline
              </h2>
              
              <div className="relative mt-8 pl-8 space-y-8">
                
                {/* Visual Timeline Path */}
                <div className="absolute left-3.5 top-2.5 bottom-2.5 w-[2px] timeline-line" />

                {/* Timeline node 1 */}
                <div className="relative space-y-1">
                  <div className="absolute -left-8 top-1.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-brand-blue/20 ring-4 ring-[#070a13] border border-brand-blue">
                    <Play className="h-2 w-2 text-brand-blue fill-brand-blue" />
                  </div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Oct 15, 09:00 AM
                  </div>
                  <h4 className="font-semibold text-slate-200 text-sm">
                    Registration & Kickoff
                  </h4>
                  <p className="text-slate-400 text-xs font-normal max-w-xl">
                    Opening ceremony and team formation. API keys distributed.
                  </p>
                </div>

                {/* Timeline node 2 */}
                <div className="relative space-y-1">
                  <div className="absolute -left-8 top-1.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-brand-purple/20 ring-4 ring-[#070a13] border border-brand-purple animate-pulse-slow">
                    <Radio className="h-2.5 w-2.5 text-brand-purple" />
                  </div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Oct 16, 12:00 PM
                  </div>
                  <h4 className="font-semibold text-slate-200 text-sm">
                    Midpoint Check-in
                  </h4>
                  <p className="text-slate-400 text-xs font-normal max-w-xl">
                    Mandatory progress review with technical mentors.
                  </p>
                </div>

              </div>
            </section>

          </div>

          {/* RIGHT SIDEBAR: Actions & Specs */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* Live Registration Countdown Panel */}
            <div className="glass-panel rounded-2xl p-6 border border-white/5 space-y-6 bg-gradient-to-br from-[#0e162b] to-[#070a13] shadow-lg shadow-black/30">
              <div className="text-center space-y-2">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400 block">
                  Registration Closes In
                </span>
                
                {/* Glowing countdown numbers */}
                <div className="flex justify-center items-center gap-1 font-mono text-3xl md:text-4xl font-extrabold tracking-wider text-white text-neon-blue">
                  <span>{formatNum(timeLeft.hours)}</span>
                  <span className="animate-pulse">:</span>
                  <span>{formatNum(timeLeft.minutes)}</span>
                  <span className="animate-pulse">:</span>
                  <span>{formatNum(timeLeft.seconds)}</span>
                </div>
              </div>

              {/* Action Button */}
              <button
                onClick={handleRegister}
                disabled={isRegistering || isRegistered}
                className={`w-full py-3 px-4 rounded-xl text-sm font-semibold tracking-wider uppercase transition-all duration-300 flex items-center justify-center gap-2 ${
                  isRegistered 
                    ? "bg-brand-emerald/10 border border-brand-emerald/30 text-brand-emerald" 
                    : "bg-gradient-to-r from-brand-indigo to-brand-blue text-white shadow-md shadow-brand-indigo/25 hover:shadow-brand-indigo/35 hover:-translate-y-0.5"
                }`}
              >
                {isRegistering ? (
                  <>
                    <RotateCw className="h-4 w-4 animate-spin" />
                    Processing...
                  </>
                ) : isRegistered ? (
                  <>
                    <CheckCircle className="h-4.5 w-4.5 stroke-[2.5]" />
                    Registered
                  </>
                ) : (
                  <>
                    Register Now
                    <span>→</span>
                  </>
                )}
              </button>

              {/* Capacity details */}
              <div className="text-center text-xs font-semibold text-slate-400">
                <span className="text-slate-300 font-bold">{spotsRemaining}</span> spots remaining
              </div>
            </div>

            {/* Quick specifications grid */}
            <div className="glass-panel rounded-2xl p-6 border border-white/5 space-y-4">
              
              <div className="flex items-center justify-between py-2 border-b border-white/5 text-sm font-medium">
                <div className="flex items-center gap-2 text-slate-400">
                  <Award className="h-4.5 w-4.5 text-slate-500" />
                  <span>Prize Pool</span>
                </div>
                <span className="text-slate-100 font-bold">$25,000</span>
              </div>

              <div className="flex items-center justify-between py-2 border-b border-white/5 text-sm font-medium">
                <div className="flex items-center gap-2 text-slate-400">
                  <BarChart className="h-4.5 w-4.5 text-slate-500" />
                  <span>Difficulty</span>
                </div>
                <span className="text-xs font-extrabold uppercase px-2.5 py-0.5 bg-red-950/40 border border-red-500/20 text-red-400 rounded">
                  Advanced
                </span>
              </div>

              <div className="flex items-center justify-between py-2 text-sm font-medium">
                <div className="flex items-center gap-2 text-slate-400">
                  <Users className="h-4.5 w-4.5 text-slate-500" />
                  <span>Team Size</span>
                </div>
                <span className="text-slate-100 font-semibold">2 - 4 Members</span>
              </div>

            </div>

            {/* Venue & Location Visual Map Block */}
            <div className="glass-panel rounded-2xl p-6 border border-white/5 space-y-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                <MapPin className="h-4 w-4 text-brand-blue" />
                Location
              </span>
              
              {/* Miniature dark mockup map image representing Hinjewadi */}
              <div className="relative w-full h-32 rounded-xl bg-[#090f1d] border border-white/5 cyber-grid overflow-hidden flex items-center justify-center">
                <div className="absolute inset-0 bg-radial-gradient from-transparent via-[#090f1d]/40 to-[#090f1d] pointer-events-none" />
                {/* Neon Localizing Map Pin Pinpoint indicator */}
                <div className="relative flex flex-col items-center">
                  <span className="h-3 w-3 rounded-full bg-brand-blue shadow-[0_0_10px_rgba(59,130,246,1)] animate-pulse" />
                  <span className="h-2 w-2 rounded-full bg-brand-blue/30 animate-ping absolute -top-0.5" />
                </div>
              </div>

              {/* Text venue details */}
              <div className="space-y-1.5 text-xs font-medium">
                <h4 className="text-slate-200 tracking-wide">TechPark Convention Center</h4>
                <p className="text-slate-400">Hinjewadi Phase 1, Pune</p>
              </div>

              {/* Commute Tag */}
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#090e1a] border border-white/5 text-slate-400 text-xs font-medium w-full">
                <Car className="h-4 w-4 text-slate-500" />
                <span>~45 mins from Pune Station</span>
              </div>

            </div>

          </div>

        </div>
      </div>

    </div>
  );
}
