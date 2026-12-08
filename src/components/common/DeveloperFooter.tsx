import React from 'react';
import { ArrowUpRight, Linkedin, MessageCircle, Sparkles } from 'lucide-react';
import { CAFE_CONFIG } from '../../config/cafeConfig';

export const DeveloperFooter: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  return (
    <footer className={`w-full ${compact ? 'mt-6 pt-2' : 'mt-12 pt-4'}`}>
      <div
        className={`relative overflow-hidden rounded-[24px] bg-white/80 backdrop-blur-xl border border-white/95 shadow-[0_12px_36px_-14px_rgba(49,59,102,0.12)] px-4 sm:px-5 py-3.5 flex flex-wrap items-center gap-3 ${
          compact ? 'justify-center text-center' : 'justify-center sm:justify-between'
        }`}
      >
        {/* Subtle ambient accent glow */}
        <div className="pointer-events-none absolute -left-8 -top-8 h-24 w-24 rounded-full bg-[#8DB9F0]/25 blur-2xl" />
        <div className="pointer-events-none absolute -right-8 -bottom-8 h-24 w-24 rounded-full bg-[#F5B69E]/25 blur-2xl" />

        <div className="relative z-10 flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#E9E8F8] via-[#8DB9F0]/35 to-[#F5B69E]/40 border border-white flex items-center justify-center text-[#1C1B29] shadow-xs shrink-0">
            <Sparkles className="h-4 w-4 text-[#4E7FD9]" />
          </div>
          <div className="text-left min-w-0">
            <p className="text-[9px] uppercase tracking-[0.16em] font-bold text-[#7B7894]">
              Designed &amp; Engineered
            </p>
            <p className="text-xs sm:text-sm font-display font-extrabold text-[#1C1B29] tracking-tight truncate">
              Developed by {CAFE_CONFIG.developer.name}
            </p>
          </div>
        </div>

        {/* Polished Hover-Effect CTA Buttons (wrap cleanly on narrow cards, never clip) */}
        <div className="relative z-10 flex flex-wrap items-center justify-center gap-2">
          <a
            href={CAFE_CONFIG.developer.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Connect on WhatsApp"
            className="group relative overflow-hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold text-white bg-gradient-to-r from-[#1FA952] to-[#128C7E] shadow-[0_8px_20px_-6px_rgba(31,169,82,0.5)] hover:shadow-[0_12px_24px_-6px_rgba(31,169,82,0.65)] hover:-translate-y-0.5 transition-all duration-200"
          >
            <span className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/25 to-transparent" />
            <MessageCircle className="h-3.5 w-3.5 shrink-0" />
            <span>WhatsApp</span>
            <ArrowUpRight className="h-3 w-3 opacity-80 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
          </a>

          <a
            href={CAFE_CONFIG.developer.linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Connect on LinkedIn"
            className="group relative overflow-hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold text-white bg-gradient-to-r from-[#0A66C2] to-[#2B82DC] shadow-[0_8px_20px_-6px_rgba(10,102,194,0.45)] hover:shadow-[0_12px_24px_-6px_rgba(10,102,194,0.6)] hover:-translate-y-0.5 transition-all duration-200"
          >
            <span className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/25 to-transparent" />
            <Linkedin className="h-3.5 w-3.5 shrink-0" />
            <span>LinkedIn</span>
            <ArrowUpRight className="h-3 w-3 opacity-80 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
          </a>
        </div>
      </div>
    </footer>
  );
};
