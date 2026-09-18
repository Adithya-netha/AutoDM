import React from 'react';

export interface PhoneFrameProps {
  children: React.ReactNode;
  /**
   * Theme controls the status bar text/icons and home bar colors:
   * - 'light': Dark text on light background (e.g. for light mode app screens)
   * - 'dark': White text on dark background (e.g. for reels, dark mode chat)
   * Defaults to 'dark'.
   */
  theme?: 'light' | 'dark';
  /**
   * Status bar time string. Defaults to '9:41'.
   */
  time?: string;
  /**
   * Whether to render the ambient colorful blur glow behind the device.
   * Defaults to false.
   */
  showGlow?: boolean;
  /**
   * Whether to render the titanium side hardware buttons (volume, power).
   * Defaults to true.
   */
  showButtons?: boolean;
  /**
   * Whether to render the bottom iOS home indicator bar.
   * Defaults to true.
   */
  showHomeIndicator?: boolean;
  /**
   * Custom classes applied to the outer container.
   */
  className?: string;
  /**
   * Custom classes applied to the chassis (outer titanium ring).
   */
  frameClassName?: string;
  /**
   * Custom classes applied to the inner display screen container.
   */
  screenClassName?: string;
}

export default function PhoneFrame({
  children,
  theme = 'dark',
  time = '9:41',
  showGlow = false,
  showButtons = true,
  showHomeIndicator = true,
  className = '',
  frameClassName = '',
  screenClassName = '',
}: PhoneFrameProps) {
  const isLight = theme === 'light';
  const hasWidthClass = /\b(w-|max-w-)/.test(className);

  return (
    <div className={`relative select-none ${hasWidthClass ? '' : 'w-full max-w-[320px] sm:max-w-[336px] mx-auto'} ${className}`}>
      {/* Ambient Glow */}
      {showGlow && (
        <div className="absolute -inset-2 bg-gradient-to-tr from-fuchsia-600/30 via-rose-500/20 to-amber-500/25 rounded-[3rem] blur-2xl opacity-70 pointer-events-none" />
      )}

      {/* Hardware Buttons */}
      {showButtons && (
        <>
          {/* Left: Action Button + Volume Up + Volume Down */}
          <div className="absolute -left-[3px] top-[108px] w-[3px] h-[24px] bg-[#3a393d] rounded-l-sm" />
          <div className="absolute -left-[3px] top-[148px] w-[3px] h-[45px] bg-[#3a393d] rounded-l-sm" />
          <div className="absolute -left-[3px] top-[204px] w-[3px] h-[45px] bg-[#3a393d] rounded-l-sm" />

          {/* Right: Power / Siri Button + Camera Control */}
          <div className="absolute -right-[3px] top-[160px] w-[3px] h-[68px] bg-[#3a393d] rounded-r-sm" />
          <div className="absolute -right-[3px] top-[300px] w-[3px] h-[48px] bg-[#3a393d] rounded-r-sm" />
        </>
      )}

      {/* Titanium Body Outer Ring */}
      <div
        className={`relative rounded-[52px] bg-gradient-to-b from-[#4a494e] via-[#2d2c30] to-[#424145] p-[3px] shadow-[0_30px_90px_-20px_rgba(0,0,0,0.65),0_0_0_1px_rgba(255,255,255,0.12)] ${frameClassName}`}
      >
        {/* Ultra-Thin 2.5px Black OLED Bezel */}
        <div className="w-full h-full rounded-[49px] bg-black p-[2.5px] relative overflow-hidden">
          {/* True iPhone 16 Pro Dynamic Island (Floats over display) */}
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 w-[96px] h-[26px] bg-black rounded-full z-30 flex items-center justify-between px-3 shadow-md pointer-events-none ring-1 ring-white/10">
            {/* Camera lens optical reflection */}
            <div className="w-2.5 h-2.5 rounded-full bg-[#0d0d12] ring-1 ring-blue-950/60" />
            {/* Proximity / light sensor */}
            <div className="w-2.5 h-2.5 rounded-full bg-[#080808]" />
          </div>

          {/* Dynamic Floating iOS Status Bar */}
          <div
            className={`absolute top-0 inset-x-0 h-10 px-6 pt-1 flex items-center justify-between text-[12px] font-semibold z-20 pointer-events-none transition-colors duration-300 ${
              isLight ? 'text-surface-900' : 'text-white'
            }`}
          >
            <span className="font-bold tracking-tight">{time}</span>
            <div className="flex items-center gap-1.5 text-[11px]">
              {/* Cellular signal bars */}
              <div className="flex items-end gap-[1.5px] h-2.5">
                <div className={`w-[2px] h-1 rounded-[0.5px] ${isLight ? 'bg-surface-900' : 'bg-white'}`} />
                <div className={`w-[2px] h-1.5 rounded-[0.5px] ${isLight ? 'bg-surface-900' : 'bg-white'}`} />
                <div className={`w-[2px] h-2 rounded-[0.5px] ${isLight ? 'bg-surface-900' : 'bg-white'}`} />
                <div className={`w-[2px] h-2.5 rounded-[0.5px] ${isLight ? 'bg-surface-900' : 'bg-white'}`} />
              </div>
              <span className="font-bold text-[10px]">5G</span>
              {/* Battery icon */}
              <div
                className={`w-5 h-2.5 border rounded-[3px] p-[1px] flex items-center relative ml-0.5 ${
                  isLight ? 'border-surface-900' : 'border-white'
                }`}
              >
                <div
                  className={`w-full h-full rounded-[1px] ${
                    isLight ? 'bg-surface-900' : 'bg-white'
                  }`}
                />
                <div
                  className={`absolute -right-[2.5px] top-1/2 -translate-y-1/2 w-[1.5px] h-1 rounded-r-sm ${
                    isLight ? 'bg-surface-900' : 'border-white bg-white'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Display Viewport */}
          <div className={`w-full h-full rounded-[46px] overflow-hidden relative ${screenClassName}`}>
            {children}
          </div>

          {/* iOS Home Indicator Bar */}
          {showHomeIndicator && (
            <div className="absolute bottom-1.5 inset-x-0 h-3 flex items-center justify-center pointer-events-none z-30">
              <div
                className={`w-28 h-1 rounded-full ${
                  isLight ? 'bg-surface-400' : 'bg-white/40'
                }`}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
