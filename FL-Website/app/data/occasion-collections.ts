import type { BackendProduct } from '../lib/backend';
import { anniversaryGifts, anniversaryPath } from './anniversary-gifts.ts';
import { longDistanceGifts, longDistancePath } from './long-distance-gifts.ts';
import { valentineGifts, valentinePath } from './valentine-gifts.ts';

export const birthdayPath = '/occasions/birthday';
export const birthdayProducts = (products: BackendProduct[]) =>
  products.filter(product => product.published && product.categories?.includes('birthday'));

// Only link back to a collection that actually features this gift. Store
// categories such as Love and Anniversary contain a broader range of gifts.
export const occasionCollections = [
  { path: birthdayPath, label: 'Birthday gifts', name: 'birthday gifts', select: birthdayProducts },
  { path: valentinePath, label: 'Valentine’s Day gifts', name: 'Valentine’s Day gifts',
    select: (products: BackendProduct[]) => valentineGifts(products).map(choice => choice.product) },
  { path: anniversaryPath, label: 'Anniversary gifts', name: 'anniversary gifts',
    select: (products: BackendProduct[]) => anniversaryGifts(products).map(choice => choice.product) },
  { path: longDistancePath, label: 'Long-distance gifts', name: 'long-distance gifts',
    select: (products: BackendProduct[]) => longDistanceGifts(products).map(choice => choice.product) },
];

export function collectionLinks(products: BackendProduct[], current?: BackendProduct) {
  return occasionCollections.flatMap(({ path, label, name, select }) => {
    const gifts = select(products);
    if (!gifts.length || (current && !gifts.some(gift => gift.id === current.id))) return [];
    return [{ path, label: current ? (gifts.length > 1 ? 'Compare ' : 'Explore ') + name : label }];
  });
}
