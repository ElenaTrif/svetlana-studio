"use client";

import { useState, useEffect } from "react";
import Header from "./header/header";
import Footer from "./footer/footer";
import Services from "./services/services";
import Photos from "./photos/photos";
import Contact from "./contact/contact";
import styles from "./page.module.css";
import Avis from "./avis/avis";
import { usePublicData, formatPrice } from "../lib/usePublicData";

const BOOKING_URL =
  "https://booking.setmore.com/scheduleappointment/735eb74d-0c35-4462-8d0e-e8ccec04489b";

export default function Home() {
  const [isLoading, setIsLoading] = useState(true);
  const { categories, photos, reviews, announcement } = usePublicData();

  useEffect(() => {
    // Письма Supabase (приглашение в админку, восстановление пароля)
    // ведут на корень сайта с hash вида #access_token=...&type=invite,
    // а форма задания пароля живёт на /admin. Перенаправляем туда,
    // сохраняя hash целиком; истёкшие ссылки приходят с error в hash
    // (часто без type) — их тоже отправляем в админку, где показывается
    // понятная ошибка. Обычных посетителей и якоря (#tarifs и т.п.)
    // это не затрагивает.
    const hash = window.location.hash;
    if (hash.length > 1) {
      const params = new URLSearchParams(hash.replace(/^#/, ""));
      const linkType = params.get("type");
      if (
        linkType === "invite" ||
        linkType === "recovery" ||
        params.has("error") ||
        params.has("error_description")
      ) {
        window.location.replace("/admin" + hash);
        return;
      }
    }
    const timer = setTimeout(() => setIsLoading(false), 1500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className={styles.page}>
      {isLoading && (
        <div className={styles.loadingScreen}>
          <div className={styles.spinner} aria-label="Chargement en cours"></div>
        </div>
      )}
      <Header />
      <main className={styles.main}>
        <section className={styles.welcomeSection}>
          <img
            src="/left-image.webp"
            alt="Les yeux avec des cils après l'extenstion"
            className={styles.welcomeImage}
            loading="lazy"
          />
          <div className={styles.welcomeContent}>
            <h1 className={styles.title}>Bienvenue chez Svetlana Studio</h1>
            <p className={styles.texte}>
              Spécialiste en extension des cils et architecture des sourcils à Ychoux.
            </p>
          </div>
          <img
            src="/right-image.webp"
            alt="Le processus de pose d'extension de cils : client et spécialiste"
            className={styles.welcomeImage}
            loading="lazy"
          />
        </section>

        {/* Texte défilant sous le bouton */}
        <div className={styles.scrollingText}>
          Réservation simple et rapide – Pas de paiement à l’avance
        </div>

        {/* CTA Section */}
        <div className={styles.ctas1} id="appointment">
          <a
            href={BOOKING_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.primary}
            aria-label="Prendre rendez-vous en ligne chez Svetlana Studio"
          >
            Prendre rendez-vous
          </a>
        </div>

        {/* Optional promo / announcement, managed from /admin */}
        {announcement && (
          <section className={styles.announcement} aria-label="Offre en cours">
            {announcement.title_fr && (
              <h2 className={styles.announcementTitle}>{announcement.title_fr}</h2>
            )}
            {announcement.text_fr && (
              <p className={styles.announcementText}>{announcement.text_fr}</p>
            )}
            {announcement.button_label_fr && announcement.button_url && (
              <a
                href={announcement.button_url}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.announcementButton}
              >
                {announcement.button_label_fr}
              </a>
            )}
          </section>
        )}

        <Avis reviews={reviews} />

        <Photos photos={photos} />

        {/* Section Tarifs */}
        <section className={styles.tarifsSection} id="tarifs">
          <h2 className={styles.tarifsTitle}>Nos Tarifs</h2>

          {categories.map((category) => (
            <div key={category.id}>
              <h3 className={styles.tarifsSubtitle}>{category.title_fr}</h3>
              <ul className={styles.tarifsText}>
                {category.services.map((service) => (
                  <li key={service.id}>
                    <span className={styles.bullet}>•</span>
                    <em style={{ textDecoration: "underline" }}>{service.title_fr}</em>
                    {" – "}
                    <strong>{formatPrice(service.price_eur)}</strong>
                    {service.duration_min ? ` – ${service.duration_min} min` : ""}
                    {service.note_fr ? ` · ${service.note_fr}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        {/* CTA Section */}
        <div className={styles.ctas} id="appointment">
          <a
            href={BOOKING_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.primary}
            aria-label="Prendre rendez-vous en ligne chez Svetlana Studio"
          >
            Prenez RDV maintenant !
          </a>
        </div>
        <Services />
        <Contact />
      </main>
      <Footer />
    </div>
  );
}
