import type { BackendProduct } from './backend';

/** Public projection only: no profile contacts, Auth IDs or private order/custom details. */
export type PublicReview = {
  avatar_id?: number;
  id: string; product_id: string | null; product_title: string; attribution: string;
  rating: number; body: string; created_at: string; is_featured: boolean;
  verified_purchase?: boolean; helpful_count?: number; viewer_has_voted?: boolean;
};
export type ProductPresentation = BackendProduct & {
  tagline?: string; head_description?: string; sub_description?: string; personalization_description?: string;
  image_url?: string; image_alt?: string; demo_url?: string | null;
  feature_badges?: { label: string; icon: string }[]; search_keywords?: string; categories?: string[];
  detail_steps?: { title: string; description: string }[]; hosting_months?: number | null; template_version?: number;
};
