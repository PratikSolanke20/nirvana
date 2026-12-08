import React from 'react';

interface NirvanaLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  monochrome?: boolean;
}

export const NirvanaLogo: React.FC<NirvanaLogoProps> = ({
  size = 'md',
  showText = true,
  monochrome = false,
}) => {
  const heightClass =
    size === 'sm' ? 'h-8 w-auto' : size === 'lg' ? 'h-12 w-auto' : 'h-10 w-auto';

  if (!showText) {
    return (
      <img
        src={monochrome ? '/images/assets/logo-print.png' : '/images/assets/logo.png'}
        alt="Cafe Nirvana"
        className={`${heightClass} object-contain select-none`}
      />
    );
  }

  return (
    <div className="inline-flex items-center gap-2.5 select-none shrink-0">
      <img
        src={monochrome ? '/images/assets/logo-print.png' : '/images/assets/logo.png'}
        alt="Cafe Nirvana Logo"
        className={`${heightClass} object-contain`}
      />
      <div className="leading-none hidden xs:block sm:block">
        <span className="font-display font-extrabold tracking-tight text-sm sm:text-base text-[#1C1B29]">
          CAFE <span className="text-[#E07A4D]">NIRVANA</span>
        </span>
      </div>
    </div>
  );
};
