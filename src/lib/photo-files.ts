import { Directory, File, Paths } from 'expo-file-system';

/** Dossier privé de l'application : ni la galerie du téléphone ni les autres applications n'y ont accès. */
const folder = () => new Directory(Paths.document, 'photos');

/** Range la photo dans le dossier privé et renvoie ce qu'il faut garder pour la retrouver. */
export async function keepPhoto(id: string, uri: string): Promise<string> {
  const dir = folder();
  if (!dir.exists) dir.create({ intermediates: true });
  const name = `${id}.jpg`;
  await new File(uri).copy(new File(dir, name));
  return name;
}
// Le chemin complet change à chaque mise à jour sur iOS : seul le nom est gardé.
export const photoUri = (name: string) => new File(folder(), name).uri;

export function dropPhoto(name: string) {
  const f = new File(folder(), name);
  if (f.exists) f.delete();
}
export function dropAllPhotos() {
  const dir = folder();
  if (dir.exists) dir.delete();
}
