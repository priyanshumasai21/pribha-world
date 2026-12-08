/** YouTube IFrame API (official embed — nothing is drawn over it). */
export interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(s: number, allow: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  setPlaybackRate(r: number): void;
  getVolume(): number;
  setVolume(v: number): void;
  loadVideoById(id: string): void;
  getSphericalProperties(): { yaw?: number; pitch?: number; roll?: number; fov?: number };
  setSphericalProperties(p: { yaw?: number; pitch?: number; roll?: number; fov?: number; enableOrientationSensor?: boolean }): void;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  destroy(): void;
}
export type YTNS = { Player: new (el: HTMLElement, opts: unknown) => YTPlayer };

let ytPromise: Promise<YTNS> | null = null;
export function loadYT(): Promise<YTNS> {
  const w = window as unknown as { YT?: YTNS & { loaded?: number }; onYouTubeIframeAPIReady?: () => void };
  if (w.YT?.Player) return Promise.resolve(w.YT);
  if (!ytPromise)
    ytPromise = new Promise((resolve, reject) => {
      w.onYouTubeIframeAPIReady = () => resolve(w.YT!);
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = () => {
        ytPromise = null;
        reject(new Error('blocked'));
      };
      document.head.appendChild(s);
      window.setTimeout(() => reject(new Error('timeout')), 15000);
    });
  return ytPromise;
}

export const YT_PLAYING = 1;
