const mealImageCache = new Map<string, string>()

const SLOT_FALLBACKS: Record<string, string> = {
  Breakfast: '/images/meal-breakfast.png',
  Lunch: '/images/meal-lunch.png',
  Snack: '/images/meal-snack.png',
  Dinner: '/images/meal-dinner.png',
}

/**
 * Resolves a real culinary photograph dynamically for a generated meal name via Wikipedia PageImages API,
 * caching results in memory and falling back gracefully if offline or unavailable.
 */
export async function resolveMealImage(
  params: { name: string; imageQuery?: string; slot: string },
  usedUrls?: Set<string>,
): Promise<string> {
  const rawQuery = (params.imageQuery || params.name || '').trim()
  const fallback = SLOT_FALLBACKS[params.slot] || '/images/meal-lunch.png'
  if (!rawQuery) return fallback

  // Use concise primary dish keywords without generic "food dish" bias that can match unrelated pages
  const query = rawQuery
    .replace(/\b(with|and|mild|comforting|warm|spiced|healthy|home|homemade|light|indian)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .slice(0, 3)
    .join(' ')

  if (!query) return fallback

  const cacheKey = `${params.slot}:${query.toLowerCase()}`
  const cached = mealImageCache.get(cacheKey)
  if (cached && (!usedUrls || !usedUrls.has(cached))) {
    usedUrls?.add(cached)
    return cached
  }

  try {
    const url = new URL('https://en.wikipedia.org/w/api.php')
    url.searchParams.set('action', 'query')
    url.searchParams.set('generator', 'search')
    url.searchParams.set('gsrsearch', query)
    url.searchParams.set('gsrlimit', '3')
    url.searchParams.set('prop', 'pageimages')
    url.searchParams.set('pithumbsize', '640')
    url.searchParams.set('format', 'json')

    const resp = await fetch(url.toString(), {
      headers: { 'User-Agent': 'HealixHealthcare/1.0' },
      signal: AbortSignal.timeout(1000),
    })
    if (resp.ok) {
      const data = (await resp.json()) as {
        query?: {
          pages?: Record<string, { title?: string; thumbnail?: { source?: string } }>
        }
      }
      const pages = Object.values(data.query?.pages || {})
      for (const page of pages) {
        const src = page.thumbnail?.source
        if (
          src &&
          !/\.svg/i.test(src) &&
          !/flag|map|icon|logo|jahrmarkt|festival|person|portrait|projection|Medizinal/i.test(src) &&
          (!usedUrls || !usedUrls.has(src))
        ) {
          mealImageCache.set(cacheKey, src)
          usedUrls?.add(src)
          return src
        }
      }
    }
  } catch {
    // Graceful fallback handled below
  }

  return fallback
}
