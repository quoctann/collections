import { api, unwrap, type Media } from '@/shared/api/client';
import { prepareImage } from './prepareImage';

/** Shrinks the picture and stores it. Articles keep only the returned `/media/<id>`. */
export async function uploadImage(file: File): Promise<Media> {
  const form = new FormData();

  form.set('file', await prepareImage(file), file.name);

  return unwrap(api.POST('/admin/media', { body: { file: '' }, bodySerializer: () => form }));
}
