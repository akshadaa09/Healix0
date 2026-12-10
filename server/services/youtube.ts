import { env } from '../config/env'
import { HttpError } from '../middleware/errorHandler'
import { YouTubeCache } from '../models/WellnessLibrary'

export type WellnessCategory = 'Yoga' | 'Stretching' | 'Walking' | 'Workouts' | 'Meditation' | 'Relaxation'

export interface YouTubeVideoItem {
  videoId: string
  title: string
  channelTitle: string
  thumbnail: string
  publishedAt: string
  description: string
}

const CATEGORY_DEFAULT_QUERIES: Record<WellnessCategory, string> = {
  Yoga: 'gentle beginner yoga flow wellness',
  Stretching: 'daily full body stretching mobility routine',
  Walking: 'guided indoor walking exercise low impact',
  Workouts: 'low impact home fitness workout beginners',
  Meditation: 'guided mindfulness meditation calm',
  Relaxation: 'progressive muscle relaxation breathing calm sleep',
}

function decodeHtml(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
}

export async function searchWellnessVideos(params: {
  category: WellnessCategory
  q?: string
}): Promise<{ videos: YouTubeVideoItem[]; cached: boolean }> {
  const cleanQ = (params.q || '').trim()
  const searchQuery = cleanQ
    ? `${cleanQ} ${params.category.toLowerCase()} health wellness`
    : CATEGORY_DEFAULT_QUERIES[params.category]
  const cacheKey = `${params.category}::${cleanQ.toLowerCase()}`

  const cached = await YouTubeCache.findOne({
    cacheKey,
    expiresAt: { $gt: new Date() },
  }).lean()

  if (cached && cached.videos?.length) {
    return { videos: cached.videos, cached: true }
  }

  if (!env.YOUTUBE_API_KEY) {
    throw new HttpError(
      503,
      'YouTube Data API key is not configured on the server. Set YOUTUBE_API in .env.',
      'YOUTUBE_NOT_CONFIGURED',
    )
  }

  const url = new URL('https://www.googleapis.com/youtube/v3/search')
  url.searchParams.set('part', 'snippet')
  url.searchParams.set('type', 'video')
  url.searchParams.set('videoEmbeddable', 'true')
  url.searchParams.set('safeSearch', 'strict')
  url.searchParams.set('maxResults', '9')
  url.searchParams.set('q', searchQuery)
  url.searchParams.set('key', env.YOUTUBE_API_KEY)

  const resp = await fetch(url.toString())
  const data = (await resp.json().catch(() => ({}))) as {
    items?: Array<{
      id?: { videoId?: string }
      snippet?: {
        title?: string
        channelTitle?: string
        publishedAt?: string
        description?: string
        thumbnails?: {
          high?: { url?: string }
          medium?: { url?: string }
          default?: { url?: string }
        }
      }
    }>
    error?: { message?: string; code?: number }
  }

  if (!resp.ok) {
    throw new HttpError(502, data.error?.message || `YouTube API error (${resp.status})`)
  }

  const videos: YouTubeVideoItem[] = (data.items || [])
    .filter((i) => i.id?.videoId && i.snippet?.title)
    .map((i) => ({
      videoId: i.id!.videoId!,
      title: decodeHtml(i.snippet!.title || ''),
      channelTitle: decodeHtml(i.snippet!.channelTitle || ''),
      thumbnail:
        i.snippet!.thumbnails?.high?.url ||
        i.snippet!.thumbnails?.medium?.url ||
        i.snippet!.thumbnails?.default?.url ||
        `https://i.ytimg.com/vi/${i.id!.videoId}/hqdefault.jpg`,
      publishedAt: i.snippet!.publishedAt || '',
      description: decodeHtml(i.snippet!.description || ''),
    }))

  if (videos.length > 0) {
    await YouTubeCache.findOneAndUpdate(
      { cacheKey },
      {
        $set: {
          category: params.category,
          query: searchQuery,
          videos,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      },
      { upsert: true },
    )
  }

  return { videos, cached: false }
}
