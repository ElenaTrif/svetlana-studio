"use client";
import styles from "./photos.module.css";
import { fallbackPhotos } from "../../lib/fallbackData";

export default function Photos({ photos = fallbackPhotos }) {
  if (!photos.length) return null;
  return (
    <section className={styles.photos} id="photos">
      <h2 className={styles.sectionTitle}>Galérie</h2>
      <div className={styles.photoGrid}>
        {photos.map((photo, index) => (
          <div key={photo.id} className={styles.photoItem}>
            <img
              src={photo.image_url}
              alt={photo.alt_fr || `Photo ${index + 1}`}
              className={styles.photo}
              loading="lazy"
            />
          </div>
        ))}
      </div>
    </section>
  );
}
