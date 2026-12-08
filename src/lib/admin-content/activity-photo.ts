// The photo of an activity in the Actividades track (S3). The admin's photo (the event's first photo, `image`) always wins,
// so changing or removing it in the admin is what the page shows. Without one the activity shows a landing demo photo:
// the one paired with that activity, else the one for its type, else the default. Pure: the demo photos are passed in.
import type { ActivityType, Photo, TimelineEntry } from './model';

export interface DemoPhotos {
	byId: Record<string, Photo>;
	byType: Partial<Record<ActivityType, Photo>>;
	fallback: Photo;
}

export function activityPhoto(
	entry: Pick<TimelineEntry, 'id' | 'type' | 'image'>,
	demo: DemoPhotos,
): { photo: Photo; demo: boolean } {
	if (entry.image) return { photo: entry.image, demo: false };
	const photo = demo.byId[entry.id] ?? (entry.type && demo.byType[entry.type]) ?? demo.fallback;
	return { photo, demo: true };
}
