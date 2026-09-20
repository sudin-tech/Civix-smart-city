export const KTM_CENTER: [number, number] = [85.324, 27.7172];
export const KTM_ZOOM = 11;

export function kmtPoint(latOffset: number, lngOffset: number): [number, number] {
  return [85.324 + lngOffset, 27.7172 + latOffset];
}