import { Loader2, Pause, Play, Square, Volume2 } from 'lucide-react';

interface AudioControlsProps {
  id: string;
  status: 'idle' | 'loading' | 'playing' | 'paused';
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  compact?: boolean;
}

export function AudioControls({
  status,
  onPlay,
  onPause,
  onStop,
  compact = true,
}: AudioControlsProps) {
  if (status === 'loading') {
    return (
      <button
        type="button"
        disabled
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DFE4EE] bg-white px-2.5 py-1.5 text-xs font-medium text-[#475569] dark:border-[#1E2D4A] dark:bg-[#131E35] dark:text-[#CBD5E1]"
      >
        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1D4ED8] dark:text-[#60A5FA]" />
        Loading audio…
      </button>
    );
  }

  if (status === 'playing' || status === 'paused') {
    return (
      <div
        role="group"
        aria-label="Audio playback controls"
        className="inline-flex items-center gap-1 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-0.5 dark:border-[#1E3A8A] dark:bg-[#16233E]"
      >
        {status === 'playing' ? (
          <button
            type="button"
            onClick={onPause}
            aria-label="Pause audio"
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium text-[#1D4ED8] hover:bg-white/70 dark:text-[#93C5FD] dark:hover:bg-[#1E2D4A] cursor-pointer"
          >
            <Pause className="h-3.5 w-3.5" />
            Pause
          </button>
        ) : (
          <button
            type="button"
            onClick={onPlay}
            aria-label="Resume audio"
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium text-[#1D4ED8] hover:bg-white/70 dark:text-[#93C5FD] dark:hover:bg-[#1E2D4A] cursor-pointer"
          >
            <Play className="h-3.5 w-3.5" />
            Play
          </button>
        )}
        <button
          type="button"
          onClick={onStop}
          aria-label="Stop audio"
          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium text-[#475569] hover:bg-white/70 hover:text-[#B91C1C] dark:text-[#CBD5E1] dark:hover:bg-[#1E2D4A] dark:hover:text-[#FCA5A5] cursor-pointer"
        >
          <Square className="h-3 w-3 fill-current" />
          Stop
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onPlay}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DFE4EE] bg-white font-medium text-[#334155] hover:bg-[#EDF1F7] dark:border-[#1E2D4A] dark:bg-[#131E35] dark:text-[#E2E8F0] dark:hover:bg-[#1B2B4B] transition-colors cursor-pointer ${
        compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-sm'
      }`}
    >
      <Volume2 className="h-3.5 w-3.5" />
      Listen
    </button>
  );
}
