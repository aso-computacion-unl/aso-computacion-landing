// The photo of a story in the Novedades section (S3). The admin's cover always wins, so changing or removing it in the
// admin is what the page shows. Without one the story shows a landing demo photo, one per position of the list so the
// stories next to each other differ. Pure: the demo photos are passed in.
import type { NewsItem, Photo } from './model';

export function newsPhoto(
	item: Pick<NewsItem, 'cover'>,
	index: number,
	demo: readonly Photo[],
): { photo: Photo; demo: boolean } {
	if (item.cover) return { photo: item.cover, demo: false };
	return { photo: demo[index % demo.length], demo: true };
}
