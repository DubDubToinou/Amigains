/** Sur le web il n'y a pas de dossier privé : l'image est gardée telle quelle avec les autres données. */
export async function keepPhoto(_id: string, uri: string): Promise<string> {
  if (uri.startsWith('data:')) return uri;
  const blob = await (await fetch(uri)).blob();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}
export const photoUri = (name: string) => name;
export const dropPhoto = (_name: string) => {};
export const dropAllPhotos = () => {};
