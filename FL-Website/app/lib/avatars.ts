// Permanent IDs run left to right, top to bottom within each 5 × 2 sheet.
export const avatarNames = [
  'Café flowers', 'Starlit braid', 'Autumn leaves', 'Daisy crown', 'Pink sleeves',
  'Café curls', 'Starlit jacket', 'Autumn sweater', 'Single daisy', 'Golden hugs',
  'Pink bouquet', 'Red poppies', 'Ginger bangs', 'Sketchbook glasses', 'Surprised heart',
  'Spring flowers', 'Yellow coat', 'Plum glasses', 'Sketchbook smile', 'Pouting heart',
  'Silver blush', 'Bridal veil', 'Sky kiss in cream', 'Cherry glasses', 'Blue scarf',
  'Midnight blush', 'Bow tie', 'Sky kiss in black', 'Cherry fringe', 'Blue skies',
] as const;

export function isAvatarId(id: unknown): id is number {
  return typeof id === 'number' && Number.isInteger(id) && id >= 1 && id <= avatarNames.length;
}
