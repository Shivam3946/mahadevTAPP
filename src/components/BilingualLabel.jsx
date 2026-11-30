import React from 'react';

export default function BilingualLabel({
  en,
  hi,
  size = 'md',
  tone = 'dark',
  className = ''
}) {
  const isLightSurface = tone === 'light';

  const sizeMap = {
    xs: {
      en: isLightSurface
        ? 'text-[11px] font-bold text-slate-900'
        : 'text-[11px] font-bold text-slate-100',
      hi: isLightSurface
        ? 'text-[10px] font-medium text-slate-600'
        : 'text-[10px] font-normal text-slate-400'
    },
    sm: {
      en: isLightSurface
        ? 'text-xs font-bold text-slate-900'
        : 'text-xs font-bold text-slate-100',
      hi: isLightSurface
        ? 'text-[11px] font-medium text-slate-600'
        : 'text-[11px] font-normal text-slate-400'
    },
    md: {
      en: isLightSurface
        ? 'text-sm font-bold text-slate-900'
        : 'text-sm font-bold text-slate-100',
      hi: isLightSurface
        ? 'text-xs font-medium text-slate-600'
        : 'text-xs font-normal text-slate-400'
    },
    lg: {
      en: isLightSurface
        ? 'text-base font-extrabold text-slate-900'
        : 'text-base font-extrabold text-white',
      hi: isLightSurface
        ? 'text-xs font-medium text-slate-600'
        : 'text-xs font-normal text-slate-400'
    },
    xl: {
      en: isLightSurface
        ? 'text-xl font-black text-slate-950'
        : 'text-xl font-black text-white',
      hi: isLightSurface
        ? 'text-sm font-medium text-slate-600'
        : 'text-sm font-normal text-slate-400'
    }
  };

  const style = sizeMap[size] || sizeMap.md;

  return (
    <span className={`inline-flex flex-col leading-tight text-left ${className}`}>
      <span className={style.en}>{en}</span>
      <span className={style.hi}>{hi}</span>
    </span>
  );
}
