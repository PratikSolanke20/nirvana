import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Code2,
  Linkedin,
  MessageCircle,
  X,
} from 'lucide-react';
import { CAFE_CONFIG } from '../../config/cafeConfig';

interface DeveloperWatermarkProps {
  /** Raises the watermark neatly above the sticky Place Order bar when items are in cart */
  hasBottomCartBar?: boolean;
}

export const DeveloperWatermark: React.FC<DeveloperWatermarkProps> = ({
  hasBottomCartBar = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [isOpen]);

  return (
    <div
      ref={containerRef}
      className={`fixed right-3 sm:right-5 z-40 flex flex-col items-end transition-all duration-300 ease-out ${
        hasBottomCartBar ? 'bottom-[86px] sm:bottom-[90px]' : 'bottom-4'
      }`}
    >
      {/* High-Contrast Compact Popover Card (never fills screen, stands out cleanly over white cards) */}
      {isOpen && (
        <div className="mb-2.5 w-[278px] rounded-[24px] bg-white border-2 border-[#8DB9F0]/60 shadow-[0_24px_54px_-10px_rgba(38,46,82,0.45)] overflow-hidden">
          {/* Rich Theme-Matched Indigo-to-Powder-Blue Header */}
          <div className="bg-gradient-to-r from-[#262E52] via-[#3A5394] to-[#4A78D0] px-4 py-3.5 text-white flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-2xl bg-gradient-to-br from-[#8DB9F0] to-[#F5B69E] text-[#1C1B29] flex items-center justify-center shadow-md shrink-0">
                <Code2 className="h-4 w-4 stroke-[2.5]" />
              </div>
              <div>
                <p className="text-[9px] font-extrabold uppercase tracking-[0.18em] text-[#FCE2D5]">
                  Developed By
                </p>
                <h4 className="font-display font-extrabold text-[15px] leading-tight text-white">
                  {CAFE_CONFIG.developer.name}
                </h4>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer transition-colors"
              aria-label="Close developer card"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Crisp Frosted Body */}
          <div className="p-4 bg-gradient-to-b from-[#F7F8FD] to-white space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E9E8F8] border border-[#D4DAF5] text-[11px] font-bold text-[#262E52]">
              <span className="h-2 w-2 rounded-full bg-[#4A78D0]" />
              <span>Full-Stack App Developer</span>
            </div>

            {/* Compact WhatsApp & LinkedIn CTA Pills (raw phone & URL hidden) */}
            <div className="grid grid-cols-2 gap-2">
              <a
                href={CAFE_CONFIG.developer.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp Pratik Solanke"
                className="group relative overflow-hidden inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full text-[11px] font-bold text-white bg-gradient-to-r from-[#1FA952] to-[#128C7E] shadow-[0_8px_18px_-6px_rgba(31,169,82,0.55)] hover:-translate-y-0.5 transition-all"
              >
                <span className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/25 to-transparent" />
                <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                <span>WhatsApp</span>
                <ArrowUpRight className="h-3 w-3 opacity-80" />
              </a>

              <a
                href={CAFE_CONFIG.developer.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn Pratik Solanke"
                className="group relative overflow-hidden inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full text-[11px] font-bold text-white bg-gradient-to-r from-[#0A66C2] to-[#2B82DC] shadow-[0_8px_18px_-6px_rgba(10,102,194,0.5)] hover:-translate-y-0.5 transition-all"
              >
                <span className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/25 to-transparent" />
                <Linkedin className="h-3.5 w-3.5 shrink-0" />
                <span>LinkedIn</span>
                <ArrowUpRight className="h-3 w-3 opacity-80" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* High-Contrast Floating Developer Pill (Pops cleanly off white dish cards) */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className={`group inline-flex items-center gap-2 pl-1.5 pr-3.5 py-1.5 rounded-full text-[11px] font-extrabold tracking-wide border-[1.5px] transition-all duration-200 cursor-pointer ring-2 ring-white/90 ${
          isOpen
            ? 'bg-[#4A78D0] text-white border-[#8DB9F0] shadow-[0_14px_32px_-6px_rgba(74,120,208,0.65)]'
            : 'bg-[#262E52]/95 hover:bg-[#1C2342] text-white border-[#8DB9F0]/70 backdrop-blur-xl shadow-[0_14px_32px_-6px_rgba(38,46,82,0.55)] hover:-translate-y-0.5'
        }`}
      >
        <span className="h-6 w-6 rounded-full bg-gradient-to-br from-[#8DB9F0] to-[#F5B69E] text-[#1C1B29] flex items-center justify-center shadow-xs shrink-0">
          <Code2 className="h-3.5 w-3.5 stroke-[2.4]" />
        </span>
        <span>Developer</span>
        {isOpen ? (
          <ChevronDown className="h-3.5 w-3.5 text-[#FCE2D5] shrink-0" />
        ) : (
          <ChevronUp className="h-3.5 w-3.5 text-[#8DB9F0] group-hover:-translate-y-0.5 transition-transform shrink-0" />
        )}
      </button>
    </div>
  );
};
