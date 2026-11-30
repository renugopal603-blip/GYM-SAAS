import { Response } from 'express';
import GymExerciseVideo from '../models/GymExerciseVideo';
import Gym from '../models/Gym';
import { AuthRequest } from '../middlewares/auth';

// Helper to resolve gymId for current user
const resolveGymId = async (req: AuthRequest): Promise<string | undefined> => {
  if (req.user?.gymId) return req.user.gymId.toString();
  if (req.query.gymId) return req.query.gymId as string;
  const gym = await Gym.findOne().sort({ createdAt: -1 });
  return gym?._id?.toString();
};

// Helper to extract YouTube video ID
export const extractYouTubeId = (input?: string): string => {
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

// GET /api/gym-exercise-videos
export const getGymExerciseVideos = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const gymId = (await resolveGymId(req)) || req.user?.gymId;
    if (!gymId) {
      res.status(400).json({ success: false, message: 'Gym context required' });
      return;
    }

    const { category, language, search } = req.query;
    const query: any = { gymId };

    if (category && category !== 'All') {
      query.category = category;
    }
    if (language && language !== 'All') {
      query.language = language;
    }
    if (search && typeof search === 'string' && search.trim()) {
      const s = search.trim();
      query.$or = [
        { title: new RegExp(s, 'i') },
        { titleTamil: new RegExp(s, 'i') },
        { targetMuscle: new RegExp(s, 'i') },
        { equipment: new RegExp(s, 'i') }
      ];
    }

    const docs = await GymExerciseVideo.find(query).sort({ createdAt: -1 });

    const videos = docs.map(doc => {
      const obj = doc.toObject();
      return {
        ...obj,
        id: obj._id.toString(),
        _id: obj._id.toString()
      };
    });

    res.status(200).json({
      success: true,
      count: videos.length,
      videos
    });
  } catch (error: any) {
    console.error('Error fetching gym exercise videos:', error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
};

// POST /api/gym-exercise-videos
export const createGymExerciseVideo = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const gymId = (await resolveGymId(req)) || req.user?.gymId;
    if (!gymId) {
      res.status(400).json({ success: false, message: 'Gym context required' });
      return;
    }

    const {
      title,
      titleTamil,
      language,
      category,
      youtubeId,
      youtubeUrl,
      videoUrl,
      thumbnailUrl,
      duration,
      targetMuscle,
      equipment,
      level,
      description,
      descriptionTamil,
      tips,
      branchId
    } = req.body;

    if (!title || !String(title).trim()) {
      res.status(400).json({ success: false, message: 'Exercise Title is required' });
      return;
    }

    const rawUrl = videoUrl || youtubeUrl || '';
    const detectedYtId = youtubeId || extractYouTubeId(rawUrl);

    let finalThumbnail = thumbnailUrl ? String(thumbnailUrl).trim() : '';
    if (!finalThumbnail && detectedYtId) {
      finalThumbnail = `https://img.youtube.com/vi/${detectedYtId}/hqdefault.jpg`;
    }

    const newVideo = new GymExerciseVideo({
      gymId,
      branchId: branchId || req.user?.branchId,
      createdBy: req.user?.id,
      title: String(title).trim(),
      titleTamil: titleTamil ? String(titleTamil).trim() : undefined,
      language: language || 'English',
      category: category || 'Chest',
      youtubeId: detectedYtId || '',
      videoUrl: rawUrl.trim() || (detectedYtId ? `https://www.youtube.com/watch?v=${detectedYtId}` : ''),
      thumbnailUrl: finalThumbnail,
      duration: duration ? String(duration).trim() : '8:00',
      targetMuscle: targetMuscle ? String(targetMuscle).trim() : 'General Muscle Group',
      equipment: equipment ? String(equipment).trim() : 'Gym Equipment',
      level: level || 'Beginner',
      description: description ? String(description).trim() : '',
      descriptionTamil: descriptionTamil ? String(descriptionTamil).trim() : '',
      tips: Array.isArray(tips) ? tips.filter(Boolean) : [],
      isCustom: true
    });

    await newVideo.save();

    const obj = newVideo.toObject();
    const formattedVideo = {
      ...obj,
      id: obj._id.toString(),
      _id: obj._id.toString()
    };

    res.status(201).json({
      success: true,
      message: 'Exercise video added successfully',
      video: formattedVideo
    });
  } catch (error: any) {
    console.error('Error creating gym exercise video:', error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
};

// DELETE /api/gym-exercise-videos/:id
export const deleteGymExerciseVideo = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const gymId = (await resolveGymId(req)) || req.user?.gymId;
    const { id } = req.params;

    const deleted = await GymExerciseVideo.findOneAndDelete({
      _id: id,
      ...(gymId ? { gymId } : {})
    });

    if (!deleted) {
      res.status(404).json({ success: false, message: 'Exercise video not found' });
      return;
    }

    res.status(200).json({ success: true, message: 'Exercise video removed successfully' });
  } catch (error: any) {
    console.error('Error deleting gym exercise video:', error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
};

// Helper to parse ISO 8601 duration e.g. PT3M45S or PT1H2M10S
const parseISO8601Duration = (iso: string): number => {
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const hours = parseInt(match[1] || '0', 10);
  const minutes = parseInt(match[2] || '0', 10);
  const seconds = parseInt(match[3] || '0', 10);
  return hours * 3600 + minutes * 60 + seconds;
};

// GET /api/gym-exercise-videos/video-duration?url=...
export const getVideoDuration = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { url, videoId: rawVideoId } = req.query;
    const inputUrl = (url as string) || '';
    const videoId = (rawVideoId as string) || extractYouTubeId(inputUrl);

    if (videoId) {
      try {
        const https = await import('https');
        const ytUrl = `https://www.youtube.com/watch?v=${videoId}`;

        const fetchHtml = () => new Promise<string>((resolve, reject) => {
          const request = https.get(ytUrl, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
              'Accept-Language': 'en-US,en;q=0.9'
            }
          }, (resp) => {
            let data = '';
            resp.on('data', chunk => data += chunk);
            resp.on('end', () => resolve(data));
          });
          request.on('error', reject);
          request.setTimeout(5000, () => {
            request.destroy();
            reject(new Error('Timeout'));
          });
        });

        const html = await fetchHtml();
        let totalSeconds = 0;

        // 1. Try approxDurationMs in ytInitialPlayerResponse
        const msMatch = html.match(/approxDurationMs["\s]*:[\s"]*(\d+)/);
        if (msMatch && msMatch[1]) {
          totalSeconds = Math.round(parseInt(msMatch[1], 10) / 1000);
        }

        // 2. Try itemprop="duration" content="PT3M45S"
        if (!totalSeconds) {
          const isoMatch = html.match(/itemprop=["']duration["']\s+content=["']([^"']+)["']/i) ||
                           html.match(/content=["']([^"']+)["']\s+itemprop=["']duration["']/i);
          if (isoMatch && isoMatch[1]) {
            totalSeconds = parseISO8601Duration(isoMatch[1]);
          }
        }

        // 3. Try <meta property="og:video:duration" content="225">
        if (!totalSeconds) {
          const ogMatch = html.match(/property=["']og:video:duration["']\s+content=["'](\d+)["']/i);
          if (ogMatch && ogMatch[1]) {
            totalSeconds = parseInt(ogMatch[1], 10);
          }
        }

        if (totalSeconds > 0) {
          const hrs = Math.floor(totalSeconds / 3600);
          const mins = Math.floor((totalSeconds % 3600) / 60);
          const secs = totalSeconds % 60;
          const pad = (n: number) => n.toString().padStart(2, '0');
          const formatted = hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${mins}:${pad(secs)}`;

          res.status(200).json({
            success: true,
            durationSeconds: totalSeconds,
            formatted
          });
          return;
        }
      } catch (err: any) {
        console.warn('Backend YouTube duration fetch error:', err.message);
      }
    }

    res.status(200).json({ success: false, message: 'Could not auto-detect duration' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: 'Error checking duration', error: error.message });
  }
};
