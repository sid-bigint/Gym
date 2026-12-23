/**
 * Exercise thumbnails (180x180 JPG) and animated GIFs are hosted in the public
 * hasaneyldrm/exercises-dataset repository and served through the jsDelivr CDN.
 *
 * Media is (c) Gym visual - https://gymvisual.com/ - redistributed with permission
 * under their terms. Keep the attribution visible wherever the media is shown.
 */
export const EXERCISE_MEDIA_BASE =
    'https://cdn.jsdelivr.net/gh/hasaneyldrm/exercises-dataset@main/';

export const EXERCISE_MEDIA_ATTRIBUTION = '© Gym visual — gymvisual.com';

/** Turn a dataset-relative media path into a full URL. Absolute URLs pass through. */
export function exerciseMediaUrl(path: string): string {
    if (!path) return '';
    if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('file:')) {
        return path;
    }
    return EXERCISE_MEDIA_BASE + path.replace(/^\/+/, '');
}

export const isGifUrl = (url: string) => /\.gif($|\?)/i.test(url);
