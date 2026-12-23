import React from 'react';
import { useLinStore } from '../../store/useLinStore';
import { LIN_BRAND_ORANGE } from '../../core/designsystem/theme';

export const LinLaunchOverlay: React.FC = () => {
  const { isBooting, dismissSplash } = useLinStore();
  if (!isBooting) return null;

  return (
    <div
      onClick={dismissSplash}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black text-white select-none cursor-pointer"
    >
      <img
        src="/icons/ic_launcher_foreground.png"
        alt="LIN logo"
        className="w-24 h-24 object-contain mb-3"
      />
      <div
        className="text-3xl font-bold tracking-[0.28em]"
        style={{ color: LIN_BRAND_ORANGE }}
      >
        LIN
      </div>
      <div className="mt-2 text-[11px] tracking-[0.2em] text-neutral-400">
        zero radius · oled audio client
      </div>
      <div className="mt-6 w-48 h-[2px] bg-white/10 overflow-hidden relative">
        <div
          className="h-full w-20 lin-launch-bar"
          style={{ backgroundColor: LIN_BRAND_ORANGE }}
        />
      </div>
    </div>
  );
};
