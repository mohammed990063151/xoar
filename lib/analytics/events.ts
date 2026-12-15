import type catalog from "@/lib/analytics/catalog.json";

/**
 * GA4 item — the shape Google Analytics, Google Ads (dynamic remarketing) and
 * Merchant Center all understand. `item_id` matches the Merchant feed `g:id`.
 */
export interface AnalyticsItem {
  item_id: string;
  item_name: string;
  item_brand?: string;
  item_category?: string;
  item_category2?: string;
  item_category3?: string;
  item_variant?: string;
  item_list_id?: string;
  item_list_name?: string;
  location_id?: string;
  price?: number;
  quantity?: number;
  discount?: number;
  coupon?: string;
  index?: number;
  /** Required by Google Ads dynamic remarketing. */
  google_business_vertical?: "retail";
}

export type BookingType = "activity" | "event" | "equipment";
export type LeadType =
  | "contact"
  | "event_request"
  | "event_package"
  | "equipment_request"
  | "corporate_landing"
  | "activity_inquiry"
  | "partner_application";
export type ContactMethod = "whatsapp" | "phone" | "email";

export type PageType =
  | "home"
  | "activity_list"
  | "activity_detail"
  | "activity_booking"
  | "event_list"
  | "event_detail"
  | "equipment_list"
  | "equipment_detail"
  | "service_list"
  | "service_detail"
  | "works"
  | "blog_list"
  | "blog_post"
  | "about"
  | "contact"
  | "careers"
  | "partners"
  | "landing"
  | "legal"
  | "account"
  | "payment_success"
  | "payment_cancel"
  | "group_invite"
  | "other";

interface EcommerceBase {
  currency: string;
  value: number;
  items: AnalyticsItem[];
}

/** Every event and its parameters. Keys must equal catalog.json `events` keys. */
export interface AnalyticsEventParams {
  page_data: {
    page_type: PageType;
    page_locale: string;
    content_group: string;
    page_path: string;
    page_title: string;
    item_id?: string;
    logged_in: boolean;
  };
  view_item_list: { ecommerce: { item_list_id: string; item_list_name: string; items: AnalyticsItem[] } };
  select_item: { ecommerce: { item_list_id: string; item_list_name: string; items: AnalyticsItem[] } };
  view_item: { ecommerce: EcommerceBase; booking_type: BookingType };
  add_to_wishlist: { ecommerce: EcommerceBase };
  begin_checkout: {
    ecommerce: EcommerceBase & { coupon?: string };
    booking_type: BookingType;
    booking_date?: string;
    guests?: number;
    is_gift?: boolean;
    is_group?: boolean;
  };
  add_payment_info: {
    ecommerce: EcommerceBase & { payment_type: string; coupon?: string };
    booking_type: BookingType;
  };
  purchase: {
    ecommerce: EcommerceBase & {
      transaction_id: string;
      payment_type?: string;
      coupon?: string;
    };
    booking_type: BookingType;
    booking_date?: string;
    guests?: number;
    is_gift?: boolean;
    is_group?: boolean;
    payment_status?: string;
  };
  checkout_error: { booking_type: BookingType; error_stage: "submit" | "payment"; error_message: string };
  generate_lead: {
    lead_type: LeadType;
    form_id: string;
    item_id?: string;
    item_name?: string;
    value?: number;
    currency?: string;
  };
  form_start: { form_id: string };
  contact: { contact_method: ContactMethod; element_id: string; section: string; link_url: string };
  sign_up: { method: string };
  login: { method: string };
  search: { search_term: string; search_filters?: string };
  share: { method: string; content_type: string; item_id?: string };
  file_download: { file_name: string; file_extension: string; link_url: string };
  ui_click: {
    element_id: string;
    element_text: string;
    element_type: string;
    section: string;
    link_url?: string;
    outbound?: boolean;
  };
}

export type AnalyticsEventName = keyof AnalyticsEventParams;

/* Compile-time guarantee: the TypeScript map and catalog.json list the same events. */
type CatalogEventName = keyof (typeof catalog)["events"];
type Exact<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never;
export const CATALOG_IN_SYNC: Exact<AnalyticsEventName, CatalogEventName> = true;
