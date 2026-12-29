"use client";

import { useEffect, useState } from "react";
import { supabase, isSupabaseConfigured } from "./supabaseClient";
import {
  fallbackAnnouncement,
  fallbackCategories,
  fallbackPhotos,
  fallbackReviews,
} from "./fallbackData";

function isAnnouncementActive(row) {
  if (!row || !row.is_enabled) return false;
  const today = new Date();
  const todayStr = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");
  if (row.starts_on && todayStr < row.starts_on) return false;
  if (row.ends_on && todayStr > row.ends_on) return false;
  return Boolean(row.title_fr || row.text_fr);
}

// Starts from the built-in fallback (identical to the pre-admin site, good
// for SEO and first paint), then swaps in Supabase content when configured.
// Any failed or empty query keeps the fallback for that section.
export function usePublicData() {
  const [data, setData] = useState({
    categories: fallbackCategories,
    photos: fallbackPhotos,
    reviews: fallbackReviews,
    announcement: fallbackAnnouncement,
  });

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let cancelled = false;

    async function load() {
      const [cats, services, photos, reviews, announcement] = await Promise.all([
        supabase
          .from("service_categories")
          .select("id,title_fr,sort_order")
          .eq("is_visible", true)
          .order("sort_order", { ascending: true }),
        supabase
          .from("services")
          .select("id,category_id,title_fr,price_eur,duration_min,note_fr,sort_order")
          .eq("is_visible", true)
          .order("sort_order", { ascending: true }),
        supabase
          .from("gallery_photos")
          .select("id,image_url,alt_fr,sort_order")
          .eq("is_visible", true)
          .order("sort_order", { ascending: true }),
        supabase
          .from("reviews")
          .select("id,author,rating,text_fr,sort_order")
          .eq("is_visible", true)
          .order("sort_order", { ascending: true }),
        supabase
          .from("announcement")
          .select("id,is_enabled,title_fr,text_fr,starts_on,ends_on,button_label_fr,button_url")
          .eq("id", 1)
          .maybeSingle(),
      ]);
      if (cancelled) return;

      setData((prev) => {
        const next = { ...prev };
        if (!cats.error && !services.error && cats.data?.length && services.data?.length) {
          const grouped = cats.data
            .map((cat) => ({
              ...cat,
              services: services.data.filter((s) => s.category_id === cat.id),
            }))
            .filter((cat) => cat.services.length > 0);
          if (grouped.length) next.categories = grouped;
        }
        if (!photos.error && photos.data?.length) next.photos = photos.data;
        if (!reviews.error && reviews.data?.length) next.reviews = reviews.data;
        if (!announcement.error) {
          next.announcement = isAnnouncementActive(announcement.data)
            ? announcement.data
            : null;
        }
        return next;
      });
    }

    load().catch(() => {
      // Network problem: the fallback content stays on screen.
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return data;
}

export function formatPrice(price) {
  const value = Number(price);
  if (!Number.isFinite(value)) return "";
  const text = Number.isInteger(value)
    ? String(value)
    : value.toFixed(2).replace(".", ",").replace(/0$/, "");
  return `${text} €`;
}
