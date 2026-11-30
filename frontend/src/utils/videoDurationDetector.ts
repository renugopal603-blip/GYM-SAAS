import api from './api';

/**
 * Utility to extract YouTube IDs, auto-detect video duration from YouTube or HTML5 video links,
 * and format durations into MM:SS or HH:MM:SS.
 */

// Helper to extract YouTube video ID from multiple URL formats
export const extractYouTubeId = (input: string): string => {
  if (!input) return '';
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }
  const regExp = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i;
  const match = trimmed.match(regExp);
  if (match && match[1]) {
    return match[1];
  }
  return '';
};

/**
 * Format total seconds to MM:SS or HH:MM:SS
 */
export const formatDurationFromSeconds = (totalSeconds: number): string => {
  if (!totalSeconds || isNaN(totalSeconds) || totalSeconds <= 0) return '';
  const rounded = Math.round(totalSeconds);
  const hrs = Math.floor(rounded / 3600);
  const mins = Math.floor((rounded % 3600) / 60);
  const secs = rounded % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');

  if (hrs > 0) {
    return `${hrs}:${pad(mins)}:${pad(secs)}`;
  }
  return `${mins}:${pad(secs)}`;
};

/**
 * Load YouTube IFrame API script tag safely
 */
let ytApiPromise: Promise<void> | null = null;
const loadYouTubeIframeApi = (): Promise<void> => {
  if (typeof window === 'undefined') return Promise.resolve();
  if ((window as any).YT && (window as any).YT.Player) {
    return Promise.resolve();
  }
  if (ytApiPromise) {
    return ytApiPromise;
  }

  ytApiPromise = new Promise((resolve) => {
    const existing = document.getElementById('youtube-iframe-api-script');
    if (!existing) {
      const tag = document.createElement('script');
      tag.id = 'youtube-iframe-api-script';
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      document.head.appendChild(tag);
    }

    const prevOnReady = (window as any).onYouTubeIframeAPIReady;
    (window as any).onYouTubeIframeAPIReady = () => {
      if (typeof prevOnReady === 'function') prevOnReady();
      resolve();
    };

    const interval = setInterval(() => {
      if ((window as any).YT && (window as any).YT.Player) {
        clearInterval(interval);
        resolve();
      }
    }, 100);

    // Timeout safety after 6 seconds
    setTimeout(() => {
      clearInterval(interval);
      resolve();
    }, 6000);
  });

  return ytApiPromise;
};

/**
 * Fetch YouTube duration in seconds using YouTube IFrame Player with active polling
 */
export const fetchYouTubeDuration = (videoId: string): Promise<number | null> => {
  if (!videoId || typeof window === 'undefined') return Promise.resolve(null);

  return new Promise((resolve) => {
    loadYouTubeIframeApi()
      .then(() => {
        if (!(window as any).YT || !(window as any).YT.Player) {
          resolve(null);
          return;
        }

        const div = document.createElement('div');
        div.id = 'temp_yt_' + Math.random().toString(36).slice(2, 9);
        div.style.position = 'fixed';
        div.style.bottom = '0px';
        div.style.right = '0px';
        div.style.width = '240px';
        div.style.height = '160px';
        div.style.opacity = '0.001';
        div.style.pointerEvents = 'none';
        div.style.zIndex = '-9999';
        document.body.appendChild(div);

        let resolved = false;
        let timeoutId: any = null;
        let pollInterval: any = null;
        let player: any = null;

        const cleanup = () => {
          if (timeoutId) clearTimeout(timeoutId);
          if (pollInterval) clearInterval(pollInterval);
          try {
            if (player && typeof player.destroy === 'function') {
              player.destroy();
            }
          } catch {}
          try {
            if (div.parentNode) {
              div.parentNode.removeChild(div);
            }
          } catch {}
        };

        const tryExtract = () => {
          try {
            const dur = player?.getDuration?.();
            if (dur && typeof dur === 'number' && dur > 0) {
              if (!resolved) {
                resolved = true;
                cleanup();
                resolve(Math.round(dur));
                return true;
              }
            }
          } catch {}
          return false;
        };

        timeoutId = setTimeout(() => {
          if (!resolved) {
            resolved = true;
            cleanup();
            resolve(null);
          }
        }, 6000);

        try {
          player = new (window as any).YT.Player(div.id, {
            videoId,
            playerVars: {
              autoplay: 0,
              controls: 0,
              mute: 1,
              disablekb: 1,
              fs: 0,
              playsinline: 1
            },
            events: {
              onReady: () => {
                if (tryExtract()) return;

                // Poll YouTube player up to 3 seconds for metadata initialization
                pollInterval = setInterval(() => {
                  if (tryExtract()) {
                    clearInterval(pollInterval);
                  }
                }, 150);
              },
              onStateChange: () => {
                tryExtract();
              },
              onError: () => {
                if (!resolved) {
                  resolved = true;
                  cleanup();
                  resolve(null);
                }
              }
            }
          });
        } catch {
          if (!resolved) {
            resolved = true;
            cleanup();
            resolve(null);
          }
        }
      })
      .catch(() => resolve(null));
  });
};

/**
 * Fetch direct HTML5 video duration (MP4, WebM, OGG)
 */
export const fetchDirectVideoDuration = (videoUrl: string): Promise<number | null> => {
  if (!videoUrl || typeof window === 'undefined') return Promise.resolve(null);

  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.src = videoUrl;

    let timer = setTimeout(() => {
      video.src = '';
      resolve(null);
    }, 5000);

    video.onloadedmetadata = () => {
      clearTimeout(timer);
      const dur = video.duration;
      video.src = '';
      if (dur && !isNaN(dur) && dur > 0) {
        resolve(Math.round(dur));
      } else {
        resolve(null);
      }
    };

    video.onerror = () => {
      clearTimeout(timer);
      video.src = '';
      resolve(null);
    };
  });
};

/**
 * Automatically detects and formats video duration from either YouTube URL or direct video URL.
 * Uses fast server-side extraction first, with instant client-side YouTube/HTML5 video fallback.
 */
export const autoDetectVideoDuration = async (
  input: string
): Promise<{ durationSeconds: number; formatted: string } | null> => {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();

  // 1. Try backend extraction (fastest & most reliable)
  try {
    const res = await api.get('/gym-exercise-videos/video-duration', {
      params: { url: trimmed }
    });
    if (res.data?.success && res.data?.formatted && res.data?.durationSeconds > 0) {
      return {
        durationSeconds: res.data.durationSeconds,
        formatted: res.data.formatted
      };
    }
  } catch {}

  // 2. Check YouTube ID / link client-side fallback
  const ytId = extractYouTubeId(trimmed);
  if (ytId) {
    const seconds = await fetchYouTubeDuration(ytId);
    if (seconds && seconds > 0) {
      return {
        durationSeconds: seconds,
        formatted: formatDurationFromSeconds(seconds)
      };
    }
  }

  // 3. Check direct video format
  if (trimmed.match(/\.(mp4|webm|ogg|mov)(\?.*)?$/i) || trimmed.startsWith('blob:')) {
    const seconds = await fetchDirectVideoDuration(trimmed);
    if (seconds && seconds > 0) {
      return {
        durationSeconds: seconds,
        formatted: formatDurationFromSeconds(seconds)
      };
    }
  }

  return null;
};
