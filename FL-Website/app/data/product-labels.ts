export const productLabelOptions = ['Trending', 'Most popular', 'New', 'Featured', 'Free'] as const;
export type ProductLabel = typeof productLabelOptions[number];

// Defaults for static previews only. Live catalogue labels are saved in Admin.
// Labels are editorial choices; they are never assigned from usage or price.
export const productLabels: Partial<Record<string, ProductLabel>> = {
  xxx4: 'Free', // Warm of Kiss
  xxx3: 'Free', // Hold Me Close
  xxx5: 'Free', // Promises I made
};
