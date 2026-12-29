"use client";

import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, Pagination, Navigation } from "swiper/modules";
import "swiper/css";
import "swiper/css/pagination";
import "swiper/css/navigation";
import styles from "./avis.module.css";
import { fallbackReviews } from "../../lib/fallbackData";

export default function Avis({ reviews = fallbackReviews }) {
    if (!reviews.length) return null;
    return (
        <section className={styles.avisSection} id="avis">
            <h2 className={styles.avisTitle}>Avis Clients</h2>
            <Swiper
                modules={[Autoplay, Pagination, Navigation]}
                spaceBetween={20}
                slidesPerView={1}
                loop={reviews.length > 1}
                autoplay={{ delay: 3000, disableOnInteraction: false }}
                pagination={{ clickable: true }}
                navigation
                className={styles.swiper}
            >
                {reviews.map((avis) => (
                    <SwiperSlide key={avis.id} className={styles.avisSlide}>
                        <div className={styles.avisCard}>
                            <p className={styles.note}>{"⭐".repeat(Math.min(5, Math.max(1, avis.rating || 5)))}</p>
                            <p className={styles.commentaire}>"{avis.text_fr}"</p>
                            <p className={styles.auteur}>- {avis.author}</p>
                        </div>
                    </SwiperSlide>
                ))}
            </Swiper>
        </section>
    );
}
