import { localized } from '@/i18n';

/**
 * Catalogue de l'avatar. Un prix à 0 : compris dès le départ. Le corps, le visage et les couleurs sont toujours gratuits.
 * Les identifiants sont enregistrés sur le téléphone et en ligne : ne pas les renommer.
 */
/** `level` : article offert à partir de ce niveau. `premium` : compris dans Premium. Ni l'un ni l'autre ne s'achète. */
export type AvatarItem = { id: string; name: string; price: number; color?: string; level?: number; premium?: boolean };

const free = (id: string, name: string, color?: string): AvatarItem => ({ id, name, price: 0, color });
const paid = (id: string, name: string, price: number, color?: string): AvatarItem => ({ id, name, price, color });
const earned = (id: string, name: string, level: number, color?: string): AvatarItem => ({ id, name, price: 0, color, level });
const reserved = (id: string, name: string, color?: string): AvatarItem => ({ id, name, price: 0, color, premium: true });

const CLOTH: AvatarItem[] = [
  free('vert', 'Vert', '#0C7F4D'), free('noir', 'Noir', '#26302C'), free('blanc', 'Blanc', '#F3F5F2'), free('gris', 'Gris', '#8F9B95'),
  free('bleu', 'Bleu', '#2C5FA8'), free('rouge', 'Rouge', '#C23B33'), free('orange', 'Orange', '#E8823A'), free('rose', 'Rose', '#E58BA6'),
  free('violet', 'Violet', '#6E53A6'), free('sable', 'Sable', '#CDB994'),
  paid('nuit', 'Bleu nuit', 60, '#1D2F55'), paid('bordeaux', 'Bordeaux', 60, '#6E1F33'), paid('turquoise', 'Turquoise', 60, '#1FB5B0'),
  paid('lavande', 'Lavande', 60, '#B9A5E8'), paid('corail', 'Corail', 60, '#FF7A6E'), paid('menthe', 'Menthe', 60, '#9FE3C1'),
  paid('citron', 'Jaune fluo', 120, '#DDF23A'), paid('fuchsia', 'Rose fluo', 120, '#FF3D9A'), paid('neon', 'Vert fluo', 120, '#39F08A'), paid('or', 'Or', 300, '#F2C230'),
];

export const AVATAR = localized({
  shape: [free('epaules', 'Épaules larges'), free('hanches', 'Hanches marquées')],
  build: [
    free('mince', 'Mince'), free('naturel', 'Naturel'), free('fit', 'Fit'), free('muscle', 'Musclé'), free('massif', 'Massif'), free('rond', 'Rond'),
  ],
  skin: [
    free('s1', 'Très clair', '#FBDCC8'), free('s2', 'Clair', '#F1C3A0'), free('s3', 'Doré', '#DFA477'), free('s4', 'Mat', '#C2824F'),
    free('s5', 'Brun', '#935A35'), free('s6', 'Foncé', '#6A3F26'), free('s7', 'Très foncé', '#472A1C'),
  ],
  eyes: [free('marron', 'Marron', '#5B3A21'), free('noir', 'Noirs', '#231C18'), free('noisette', 'Noisette', '#93692F'), free('vert', 'Verts', '#3E8A57'), free('bleu', 'Bleus', '#3D7FB8'), free('gris', 'Gris', '#718089')],
  mood: [free('sourire', 'Sourire'), free('calme', 'Calme'), free('determine', 'Déterminé'), free('rire', 'Grand sourire')],
  hair: [
    free('chauve', 'Crâne nu'), free('rase', 'Rasé'), free('court', 'Court'), free('meche', 'Mèche de côté'), free('boucle', 'Bouclé'),
    free('carre', 'Carré'), free('long', 'Long'), free('queue', 'Queue de cheval'),
    paid('degrade', 'Dégradé', 80), paid('chignon', 'Chignon', 80), paid('afro', 'Afro', 120), paid('tresses', 'Tresses', 120),
    paid('dreads', 'Dreadlocks', 150), paid('crete', 'Crête', 180),
  ],
  hairColor: [
    free('noir', 'Noir', '#25201E'), free('brun', 'Brun', '#4A3022'), free('chatain', 'Châtain', '#7C5232'), free('blond', 'Blond', '#D9AC5C'),
    free('roux', 'Roux', '#B9542A'), free('gris', 'Gris', '#A9ADAD'),
    paid('platine', 'Platine', 60, '#EFE6CF'), paid('emeraude', 'Émeraude', 60, '#1C9C65'), paid('bleu', 'Bleu', 60, '#3B77D1'),
    paid('rose', 'Rose', 60, '#E77FA8'), paid('violet', 'Violet', 60, '#7F57C2'),
  ],
  beard: [
    free('aucune', 'Sans barbe'), free('naissante', 'Trois jours'), free('courte', 'Courte'), free('moustache', 'Moustache'), free('bouc', 'Bouc'),
    paid('guidon', 'Moustache en guidon', 80), paid('longue', 'Longue', 120), paid('viking', 'Viking', 200),
  ],
  glasses: [free('aucune', 'Sans lunettes'), free('vue', 'De vue'), free('rondes', 'Rondes'), paid('soleil', 'De soleil', 120), paid('sport', 'De sport', 180)],
  top: [
    free('tshirt', 'T-shirt'), free('debardeur', 'Débardeur'), free('manches', 'Manches longues'),
    paid('bicolore', 'Débardeur bicolore', 100), paid('marin', 'Débardeur rayé', 100), paid('basket', 'Débardeur de basket', 200),
    paid('raye', 'T-shirt rayé', 100), paid('stringer', 'Stringer', 150), paid('compression', 'Compression', 200),
    paid('capuche', 'Sweat à capuche', 250), paid('veste', 'Veste de survêtement', 300), paid('kimono', 'Kimono', 450),
    reserved('heros', 'Combinaison de héros'), reserved('cuirasse', 'Cuirasse'), reserved('spatial', 'Combinaison spatiale'),
  ],
  topColor: CLOTH,
  bottom: [
    free('short', 'Short'), free('jogging', 'Jogging'), free('legging', 'Legging'),
    paid('boxe', 'Short de boxe', 150), paid('bandes', 'Jogging à bandes', 180), paid('camouflage', 'Treillis', 220),
    reserved('heros', 'Collant de héros'), reserved('gladiateur', 'Jupe de gladiateur'), reserved('spatial', 'Pantalon spatial'),
  ],
  bottomColor: CLOTH,
  shoes: [free('baskets', 'Baskets'), paid('montantes', 'Montantes', 150), paid('haltero', 'Haltérophilie', 250), paid('dorees', 'Baskets d’or', 500),
    reserved('heros', 'Bottes de héros'), reserved('gladiateur', 'Sandales et jambières'), reserved('spatial', 'Bottes lunaires')],
  shoesColor: CLOTH,
  head: [
    free('aucun', 'Rien'), free('hijab', 'Hijab de sport'), paid('bandeau', 'Bandeau', 80), paid('casquette', 'Casquette', 120), paid('bonnet', 'Bonnet', 120),
    paid('casque', 'Casque audio', 200), paid('couronne', 'Couronne', 1000), earned('laurier', 'Couronne de laurier', 10),
    reserved('masque', 'Masque de héros'), reserved('gladiateur', 'Casque de gladiateur'), reserved('spatial', 'Casque spatial'),
  ],
  headColor: CLOTH,
  extra: [free('aucun', 'Rien'), paid('gants', 'Gants', 100), paid('ceinture', 'Ceinture de force', 200), paid('medaille', 'Médaille d’or', 350), paid('cape', 'Cape', 800),
    earned('serviette', 'Serviette', 3), earned('ailes', 'Ailes', 15),
    reserved('heros', 'Cape de héros'), reserved('ecu', 'Bouclier rond'), reserved('sac', 'Réserve d’oxygène')],
  decor: [
    free('menthe', 'Menthe', '#CBE9D8'), free('ciel', 'Ciel', '#C9E0F0'), free('sable', 'Sable', '#EFE2C8'), free('foret', 'Forêt', '#0B5A38'),
    paid('salle', 'La salle', 200, '#27413A'), paid('coucher', 'Coucher de soleil', 250, '#F6B27A'), paid('montagne', 'Montagne', 300, '#BFDDEA'), paid('podium', 'Podium', 400, '#0A4A30'),
    earned('etoiles', 'Nuit étoilée', 5, '#1B2A4E'), earned('olympe', 'Olympe', 20, '#F6E3B0'),
    reserved('ville', 'Ville de nuit', '#2A2350'), reserved('arene', 'Arène', '#F3C98B'), reserved('lune', 'Sur la Lune', '#0E1330'),
  ],
} satisfies Record<string, AvatarItem[]>, ['name']);

export type AvatarSlot = keyof typeof AVATAR;
/** Un choix par emplacement. */
export type Look = Record<AvatarSlot, string>;

/** Tenues complètes comprises dans Premium. Le corps, le visage et les couleurs non citées ne changent pas. */
export const OUTFITS: { id: string; name: string; look: Partial<Look> }[] = localized([
  { id: 'heros', name: 'Super-héros', look: { top: 'heros', topColor: 'bleu', bottom: 'heros', bottomColor: 'bleu', shoes: 'heros', shoesColor: 'rouge', head: 'masque', headColor: 'rouge', extra: 'heros', decor: 'ville' } },
  { id: 'gladiateur', name: 'Gladiateur', look: { top: 'cuirasse', bottom: 'gladiateur', bottomColor: 'rouge', shoes: 'gladiateur', head: 'gladiateur', headColor: 'rouge', extra: 'ecu', decor: 'arene' } },
  { id: 'spatial', name: 'Astronaute', look: { top: 'spatial', topColor: 'blanc', bottom: 'spatial', bottomColor: 'blanc', shoes: 'spatial', shoesColor: 'gris', head: 'spatial', headColor: 'orange', extra: 'sac', decor: 'lune' } },
], ['name']);

/** Une couleur de vêtement s'achète une fois et sert pour tous. */
export const CLOTH_SLOTS: AvatarSlot[] = ['topColor', 'bottomColor', 'shoesColor', 'headColor'];

export const SLOTS = Object.keys(AVATAR) as AvatarSlot[];

export const DEFAULT_LOOK: Look = {
  shape: 'epaules', build: 'naturel', skin: 's3', eyes: 'marron', mood: 'sourire', hair: 'court', hairColor: 'brun', beard: 'aucune', glasses: 'aucune',
  top: 'tshirt', topColor: 'vert', bottom: 'short', bottomColor: 'noir', shoes: 'baskets', shoesColor: 'blanc', head: 'aucun', headColor: 'rouge', extra: 'aucun', decor: 'menthe',
};
