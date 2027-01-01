// Everything only the writer needs. Loaded on its own, so readers never download the editor.
import { useParams } from 'react-router';
import { EditArticlePage } from '@/features/editor/compose/EditArticlePage';
import { uploadImage } from '@/features/media/uploadImage';

export { ArticlesPage } from '@/features/editor/list/ArticlesPage';

export function EditPage() {
  const { id = '' } = useParams();

  return <EditArticlePage key={id} id={id} uploadImage={uploadImage} />;
}
