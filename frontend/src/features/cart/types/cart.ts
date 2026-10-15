export type CartListingImage = {
  id: string
  image_url: string
  sort_order: number
  created_at: string
}

export type CartListing = {
  id: string
  title: string
  description: string | null
  price: number | string
  listing_type: 'sale' | 'free'
  item_condition: 'new' | 'like_new' | 'good' | 'fair'
  status: string
  category_name: string | null
  college_name: string
  images: CartListingImage[]
}

export type CartItem = {
  id: string
  added_at: string
  listing: CartListing
  is_available: boolean
}

export type Cart = {
  id: string
  items: CartItem[]
}