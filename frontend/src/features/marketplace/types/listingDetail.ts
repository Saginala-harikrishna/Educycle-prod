export type ListingImage = {
  id: string
  image_url: string
  sort_order: number
  created_at: string
}

export type ListingDetail = {
  id: string
  seller_id: string
  seller_name: string
  seller_telegram_username?: string | null
  college_id: string
  college_name: string
  category_id: string | null
  category_name: string | null
  title: string
  description: string | null
  price: number | string
  listing_type: 'sale' | 'free'
  item_condition: 'new' | 'like_new' | 'good' | 'fair'
  status: string
  created_at: string
  updated_at: string
  sold_at: string | null
  images: ListingImage[]
}

export const conditionLabels: Record<ListingDetail['item_condition'], string> = {
  new: 'New',
  like_new: 'Like new',
  good: 'Good condition',
  fair: 'Fair condition',
}