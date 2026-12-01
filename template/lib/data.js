import storyboard from '@/data/storyboard.json';
import site from '@/data/site.json';

export { storyboard, site };

export const text = (v) => (v && typeof v === 'object' ? v.text : v) ?? '';
export const asset = (p) => (p ? `/${String(typeof p === 'object' ? p.file : p).replace(/^\/+/, '')}` : null);

export function pageBySlug(slug) {
  const entry = storyboard.pages.find((p) => p.slug === slug);
  if (!entry) return null;
  const page = site.pages.find((p) => p.slug === entry.source);
  return page ? { ...entry, page } : null;
}
