"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase, isSupabaseConfigured } from "../../lib/supabaseClient";
import styles from "./admin.module.css";

const SETMORE_REMINDER =
  "Не забудьте продублировать цену и длительность в Setmore — админка меняет только сайт, запись в Setmore сама не обновится.";

function check(result) {
  if (result?.error) throw new Error(result.error.message);
  return result?.data;
}

function parsePrice(value) {
  const price = Number(String(value).replace(",", ".").trim());
  if (!Number.isFinite(price) || price < 0) {
    throw new Error("Цена должна быть числом, например 45 или 45,50.");
  }
  return price;
}

function parseDuration(value) {
  if (value === "" || value === null || value === undefined) return null;
  const duration = parseInt(value, 10);
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error("Длительность должна быть целым числом минут, например 90.");
  }
  return duration;
}

async function compressImage(file) {
  const bitmap = await createImageBitmap(file);
  const maxSide = 1600;
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d").drawImage(bitmap, 0, 0, width, height);
  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, "image/webp", 0.82)
  );
  if (blob && blob.type === "image/webp") return { blob, ext: "webp" };
  const jpeg = await new Promise((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.85)
  );
  if (!jpeg) throw new Error("Не удалось обработать фото. Попробуйте другое.");
  return { blob: jpeg, ext: "jpg" };
}

export default function AdminPage() {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [isAdmin, setIsAdmin] = useState(null); // null = ещё проверяем
  const [tab, setTab] = useState("services");
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  const [categories, setCategories] = useState([]);
  const [services, setServices] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [announcement, setAnnouncement] = useState(null);

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  // Ссылка-приглашение или восстановления пароля из письма Supabase:
  // сессия уже установлена, но пароль ещё нужно задать.
  const [needsPassword, setNeedsPassword] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [repeatPassword, setRepeatPassword] = useState("");
  const [showReset, setShowReset] = useState(false);
  const [resetEmail, setResetEmail] = useState("");

  const loadAll = useCallback(async () => {
    const [cats, servs, phots, revs, ann] = await Promise.all([
      supabase.from("service_categories").select("*").order("sort_order"),
      supabase.from("services").select("*").order("sort_order"),
      supabase.from("gallery_photos").select("*").order("sort_order"),
      supabase.from("reviews").select("*").order("sort_order"),
      supabase.from("announcement").select("*").eq("id", 1).maybeSingle(),
    ]);
    setCategories(check(cats) || []);
    setServices(check(servs) || []);
    setPhotos(check(phots) || []);
    setReviews(check(revs) || []);
    setAnnouncement(
      check(ann) || {
        id: 1,
        is_enabled: false,
        title_fr: "",
        text_fr: "",
        starts_on: null,
        ends_on: null,
        button_label_fr: "",
        button_url: "",
      }
    );
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    // Приглашение приходит как /admin#access_token=...&type=invite,
    // восстановление — type=recovery. Тип читаем из hash сразу, пока
    // supabase-js не убрал его из адресной строки после установки сессии.
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const linkType = hashParams.get("type");
    if (linkType === "invite" || linkType === "recovery") {
      setNeedsPassword(true);
    }
    const linkError = hashParams.get("error_description");
    if (linkError) {
      setMessage({
        type: "error",
        text: "Ссылка из письма недействительна или её срок истёк. Запросите новое письмо через «Забыли пароль?» ниже или попросите Елену отправить приглашение ещё раз.",
      });
    }
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user || null);
      setAuthChecked(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setNeedsPassword(true);
      setUser(session?.user || null);
      setAuthChecked(true);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setIsAdmin(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase.rpc("is_admin");
      if (cancelled) return;
      if (error || data !== true) {
        setIsAdmin(false);
        return;
      }
      setIsAdmin(true);
      try {
        await loadAll();
      } catch (e) {
        if (!cancelled) {
          setMessage({ type: "error", text: `Не удалось загрузить данные: ${e.message}` });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, loadAll]);

  async function run(action, successText) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      await loadAll();
      setMessage({ type: "ok", text: successText });
      return true;
    } catch (e) {
      setMessage({ type: "error", text: `Ошибка: ${e.message}` });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleLogin(event) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    const { error } = await supabase.auth.signInWithPassword({
      email: loginEmail.trim(),
      password: loginPassword,
    });
    setBusy(false);
    if (error) {
      setMessage({
        type: "error",
        text: "Не удалось войти. Проверьте email и пароль. Если пароль забыт, нажмите «Забыли пароль?» ниже — придёт письмо со ссылкой.",
      });
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setUser(null);
    setIsAdmin(null);
    setNeedsPassword(false);
    setMessage(null);
  }

  async function handleSetPassword(event) {
    event.preventDefault();
    if (newPassword.length < 8) {
      setMessage({ type: "error", text: "Пароль должен быть не короче 8 символов." });
      return;
    }
    if (newPassword !== repeatPassword) {
      setMessage({ type: "error", text: "Пароли не совпадают. Введите одинаковый пароль в оба поля." });
      return;
    }
    setBusy(true);
    setMessage(null);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setBusy(false);
    if (error) {
      setMessage({
        type: "error",
        text: `Не удалось задать пароль: ${error.message}. Возможно, срок ссылки истёк — запросите новое письмо через «Забыли пароль?» на экране входа.`,
      });
      return;
    }
    setNewPassword("");
    setRepeatPassword("");
    setNeedsPassword(false);
    // Убираем токены ссылки из адресной строки.
    window.history.replaceState(null, "", window.location.pathname);
    setMessage({
      type: "ok",
      text: "Пароль задан. Теперь вы в админке; в следующий раз входите с этим email и паролем.",
    });
  }

  async function handleResetPassword(event) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    const { error } = await supabase.auth.resetPasswordForEmail(resetEmail.trim(), {
      redirectTo: `${window.location.origin}/admin`,
    });
    setBusy(false);
    if (error) {
      setMessage({
        type: "error",
        text: "Не удалось отправить письмо. Проверьте адрес и попробуйте ещё раз через минуту.",
      });
      return;
    }
    setShowReset(false);
    setMessage({
      type: "ok",
      text: "Если такой аккаунт есть, письмо со ссылкой для задания нового пароля уже отправлено. Проверьте почту, в том числе папку «Спам».",
    });
  }

  // ---- общие операции -------------------------------------------------
  async function move(table, list, index, direction) {
    const target = index + direction;
    if (target < 0 || target >= list.length) return;
    const reordered = [...list];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    await run(async () => {
      for (let i = 0; i < reordered.length; i += 1) {
        const wanted = (i + 1) * 10;
        if (reordered[i].sort_order !== wanted) {
          check(
            await supabase.from(table).update({ sort_order: wanted }).eq("id", reordered[i].id)
          );
        }
      }
    }, "Порядок сохранён.");
  }

  async function toggleVisible(table, item) {
    await run(
      async () =>
        check(
          await supabase
            .from(table)
            .update({ is_visible: !item.is_visible })
            .eq("id", item.id)
        ),
      item.is_visible ? "Скрыто с сайта." : "Теперь видно на сайте."
    );
  }

  async function removeRow(table, item, label, afterDelete) {
    if (!window.confirm(`Удалить «${label}»? Это действие нельзя отменить.`)) return;
    await run(async () => {
      check(await supabase.from(table).delete().eq("id", item.id));
      if (afterDelete) await afterDelete();
    }, "Удалено.");
  }

  function nextSortOrder(list) {
    return list.length ? Math.max(...list.map((i) => i.sort_order || 0)) + 10 : 10;
  }

  // ---- экраны до входа ------------------------------------------------
  if (!isSupabaseConfigured) {
    return (
      <main className={styles.wrap}>
        <h1 className={styles.title}>Админка Svetlana Studio</h1>
        <div className={styles.notice}>
          <strong>База данных ещё не подключена.</strong> Сайт сейчас показывает
          прежнее содержимое из кода, а редактировать его пока нельзя.
        </div>
        <p className={styles.subtitle}>Чтобы включить админку, Елена делает шаги из файла <code className={styles.inline}>docs/admin-setup.md</code> в репозитории:</p>
        <ol className={styles.steps}>
          <li>Создать отдельный проект Supabase.</li>
          <li>Выполнить SQL из <code className={styles.inline}>supabase/migrations/0001_admin.sql</code>.</li>
          <li>Создать пользователей и вписать их email в таблицу <code className={styles.inline}>admin_users</code>.</li>
          <li>Добавить на Vercel переменные <code className={styles.inline}>NEXT_PUBLIC_SUPABASE_URL</code> и <code className={styles.inline}>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> и передеплоить сайт.</li>
        </ol>
      </main>
    );
  }

  if (!authChecked) {
    return (
      <main className={styles.wrap}>
        <h1 className={styles.title}>Админка Svetlana Studio</h1>
        <p className={styles.subtitle}>Проверяем вход…</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className={styles.wrap}>
        <h1 className={styles.title}>Админка Svetlana Studio</h1>
        <p className={styles.subtitle}>
          Вход только для Светы и Елены. Регистрации нет: аккаунт создаёт Елена в Supabase.
        </p>
        {message && (
          <div className={message.type === "ok" ? styles.messageOk : styles.messageError} role="alert">
            {message.text}
          </div>
        )}
        <form className={styles.card} onSubmit={handleLogin}>
          <label className={styles.label} htmlFor="login-email">Email</label>
          <input
            id="login-email"
            className={styles.input}
            type="email"
            autoComplete="username"
            required
            value={loginEmail}
            onChange={(e) => setLoginEmail(e.target.value)}
          />
          <label className={styles.label} htmlFor="login-password">Пароль</label>
          <input
            id="login-password"
            className={styles.input}
            type="password"
            autoComplete="current-password"
            required
            value={loginPassword}
            onChange={(e) => setLoginPassword(e.target.value)}
          />
          <div className={styles.buttons}>
            <button className={styles.btnPrimary} type="submit" disabled={busy}>
              {busy ? "Входим…" : "Войти"}
            </button>
            <button
              className={styles.btnGhost}
              type="button"
              disabled={busy}
              onClick={() => {
                setResetEmail(loginEmail);
                setShowReset((value) => !value);
                setMessage(null);
              }}
            >
              Забыли пароль?
            </button>
          </div>
        </form>
        {showReset && (
          <form className={styles.card} onSubmit={handleResetPassword}>
            <p className={styles.subtitle}>
              Укажите email, на который создан аккаунт, — придёт письмо со
              ссылкой, по которой можно задать новый пароль.
            </p>
            <label className={styles.label} htmlFor="reset-email">Email</label>
            <input
              id="reset-email"
              className={styles.input}
              type="email"
              autoComplete="username"
              required
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
            />
            <div className={styles.buttons}>
              <button className={styles.btnPrimary} type="submit" disabled={busy}>
                {busy ? "Отправляем…" : "Отправить письмо"}
              </button>
            </div>
          </form>
        )}
      </main>
    );
  }

  // Открыта ссылка-приглашение или восстановления: сначала задать пароль,
  // и только потом обычная проверка доступа в админку.
  if (needsPassword) {
    return (
      <main className={styles.wrap}>
        <h1 className={styles.title}>Админка Svetlana Studio</h1>
        {message && (
          <div className={message.type === "ok" ? styles.messageOk : styles.messageError} role="alert">
            {message.text}
          </div>
        )}
        <form className={styles.card} onSubmit={handleSetPassword}>
          <div className={styles.cardTitle}>Задайте пароль</div>
          <p className={styles.subtitle}>
            Вы открыли ссылку из письма для аккаунта {user.email}. Придумайте
            пароль, с которым будете входить в админку, — не короче 8 символов.
            Никому его не сообщайте.
          </p>
          <label className={styles.label} htmlFor="new-password">Новый пароль</label>
          <input
            id="new-password"
            className={styles.input}
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          <label className={styles.label} htmlFor="repeat-password">Повторите пароль</label>
          <input
            id="repeat-password"
            className={styles.input}
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={repeatPassword}
            onChange={(e) => setRepeatPassword(e.target.value)}
          />
          <div className={styles.buttons}>
            <button className={styles.btnPrimary} type="submit" disabled={busy}>
              {busy ? "Сохраняем…" : "Задать пароль и войти"}
            </button>
          </div>
        </form>
      </main>
    );
  }

  if (isAdmin === null) {
    return (
      <main className={styles.wrap}>
        <h1 className={styles.title}>Админка Svetlana Studio</h1>
        <p className={styles.subtitle}>Проверяем доступ…</p>
      </main>
    );
  }

  if (isAdmin === false) {
    return (
      <main className={styles.wrap}>
        <h1 className={styles.title}>Админка Svetlana Studio</h1>
        {message && (
          <div className={message.type === "ok" ? styles.messageOk : styles.messageError} role="alert">
            {message.text}
          </div>
        )}
        <div className={styles.messageError} role="alert">
          Вы вошли как {user.email}, но этого email нет в списке администраторов
          (таблица <code className={styles.inline}>admin_users</code> в Supabase).
          Попросите Елену добавить его — без этого редактирование недоступно.
        </div>
        <button className={styles.btn} type="button" onClick={handleLogout}>
          Выйти
        </button>
      </main>
    );
  }

  const tabs = [
    ["services", "Услуги и цены"],
    ["photos", "Фото"],
    ["reviews", "Отзывы"],
    ["announcement", "Акция"],
  ];

  return (
    <main className={styles.wrap}>
      <div className={styles.topBar}>
        <h1 className={styles.title}>Админка Svetlana Studio</h1>
        <button className={styles.btnGhost} type="button" onClick={handleLogout}>
          Выйти ({user.email})
        </button>
      </div>
      <p className={styles.subtitle}>
        Изменения появляются на сайте сразу после сохранения. Тексты для клиенток
        пишутся по-французски, как на сайте.
      </p>

      <nav className={styles.tabs} aria-label="Разделы админки">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={tab === key ? styles.tabActive : styles.tab}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </nav>

      {message && (
        <div
          className={message.type === "ok" ? styles.messageOk : styles.messageError}
          role="alert"
          aria-live="polite"
        >
          {message.text}
        </div>
      )}

      {tab === "services" && (
        <ServicesTab
          categories={categories}
          services={services}
          busy={busy}
          run={run}
          move={move}
          toggleVisible={toggleVisible}
          removeRow={removeRow}
          nextSortOrder={nextSortOrder}
        />
      )}
      {tab === "photos" && (
        <PhotosTab
          photos={photos}
          busy={busy}
          run={run}
          move={move}
          toggleVisible={toggleVisible}
          removeRow={removeRow}
          nextSortOrder={nextSortOrder}
        />
      )}
      {tab === "reviews" && (
        <ReviewsTab
          reviews={reviews}
          busy={busy}
          run={run}
          move={move}
          toggleVisible={toggleVisible}
          removeRow={removeRow}
          nextSortOrder={nextSortOrder}
        />
      )}
      {tab === "announcement" && announcement && (
        <AnnouncementTab
          key={JSON.stringify(announcement)}
          announcement={announcement}
          busy={busy}
          run={run}
        />
      )}
    </main>
  );
}

// ------------------------------------------------------------------ услуги
function RowButtons({ item, busy, onSave, onToggle, onDelete, onMoveUp, onMoveDown, saveLabel = "Сохранить" }) {
  return (
    <div className={styles.buttons}>
      <button className={styles.btnPrimary} type="button" disabled={busy} onClick={onSave}>
        {saveLabel}
      </button>
      <button className={styles.btn} type="button" disabled={busy} onClick={onToggle}>
        {item.is_visible ? "Скрыть с сайта" : "Показать на сайте"}
      </button>
      <button className={styles.btn} type="button" disabled={busy} onClick={onMoveUp} aria-label="Выше">
        ↑ Выше
      </button>
      <button className={styles.btn} type="button" disabled={busy} onClick={onMoveDown} aria-label="Ниже">
        ↓ Ниже
      </button>
      <button className={styles.btnDanger} type="button" disabled={busy} onClick={onDelete}>
        Удалить
      </button>
    </div>
  );
}

function VisibilityBadge({ item }) {
  return item.is_visible ? (
    <span className={styles.badge}>на сайте</span>
  ) : (
    <span className={styles.badgeHidden}>скрыто</span>
  );
}

function CategoryEditor({ category, index, total, busy, run, move, toggleVisible, removeRow, categories }) {
  const [title, setTitle] = useState(category.title_fr);
  return (
    <div className={`${styles.card} ${category.is_visible ? "" : styles.cardHidden}`}>
      <label className={styles.label}>
        Категория <VisibilityBadge item={category} />
      </label>
      <input className={styles.input} value={title} onChange={(e) => setTitle(e.target.value)} />
      <RowButtons
        item={category}
        busy={busy}
        onSave={() =>
          run(async () => {
            if (!title.trim()) throw new Error("Название категории не может быть пустым.");
            check(
              await supabase
                .from("service_categories")
                .update({ title_fr: title.trim() })
                .eq("id", category.id)
            );
          }, "Категория сохранена.")
        }
        onToggle={() => toggleVisible("service_categories", category)}
        onDelete={() =>
          removeRow(
            "service_categories",
            category,
            `${category.title_fr} (вместе со всеми её услугами)`
          )
        }
        onMoveUp={() => move("service_categories", categories, index, -1)}
        onMoveDown={() => move("service_categories", categories, index, 1)}
      />
      <span hidden>{total}</span>
    </div>
  );
}

function ServiceEditor({ service, categories, siblings, index, busy, run, move, toggleVisible, removeRow }) {
  const [title, setTitle] = useState(service.title_fr);
  const [price, setPrice] = useState(String(service.price_eur));
  const [duration, setDuration] = useState(service.duration_min ?? "");
  const [note, setNote] = useState(service.note_fr || "");
  const [categoryId, setCategoryId] = useState(service.category_id);
  return (
    <div className={`${styles.card} ${service.is_visible ? "" : styles.cardHidden}`}>
      <div className={styles.cardTitle}>
        {service.title_fr}
        <VisibilityBadge item={service} />
      </div>
      <label className={styles.label}>Название услуги (по-французски)</label>
      <input className={styles.input} value={title} onChange={(e) => setTitle(e.target.value)} />
      <div className={styles.grid2}>
        <div>
          <label className={styles.label}>Цена, €</label>
          <input
            className={styles.input}
            inputMode="decimal"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </div>
        <div>
          <label className={styles.label}>Длительность, минут</label>
          <input
            className={styles.input}
            inputMode="numeric"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
          />
        </div>
      </div>
      <label className={styles.label}>Категория</label>
      <select className={styles.select} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.title_fr}
          </option>
        ))}
      </select>
      <label className={styles.label}>Примечание (необязательно, по-французски)</label>
      <input className={styles.input} value={note} onChange={(e) => setNote(e.target.value)} />
      <RowButtons
        item={service}
        busy={busy}
        onSave={() =>
          run(async () => {
            if (!title.trim()) throw new Error("Название услуги не может быть пустым.");
            check(
              await supabase
                .from("services")
                .update({
                  title_fr: title.trim(),
                  price_eur: parsePrice(price),
                  duration_min: parseDuration(duration),
                  note_fr: note.trim() || null,
                  category_id: categoryId,
                })
                .eq("id", service.id)
            );
          }, `Услуга сохранена.\n${SETMORE_REMINDER}`)
        }
        onToggle={() => toggleVisible("services", service)}
        onDelete={() => removeRow("services", service, service.title_fr)}
        onMoveUp={() => move("services", siblings, index, -1)}
        onMoveDown={() => move("services", siblings, index, 1)}
      />
    </div>
  );
}

function ServicesTab({ categories, services, busy, run, move, toggleVisible, removeRow, nextSortOrder }) {
  const [newCategory, setNewCategory] = useState("");
  const [newService, setNewService] = useState({
    title: "",
    price: "",
    duration: "",
    categoryId: "",
  });

  async function addCategory() {
    const ok = await run(async () => {
      if (!newCategory.trim()) throw new Error("Введите название категории.");
      check(
        await supabase.from("service_categories").insert({
          title_fr: newCategory.trim(),
          sort_order: nextSortOrder(categories),
        })
      );
    }, "Категория добавлена.");
    if (ok) setNewCategory("");
  }

  async function addService() {
    const categoryId = newService.categoryId || categories[0]?.id;
    const ok = await run(async () => {
      if (!categoryId) throw new Error("Сначала создайте категорию.");
      if (!newService.title.trim()) throw new Error("Введите название услуги.");
      check(
        await supabase.from("services").insert({
          category_id: categoryId,
          title_fr: newService.title.trim(),
          price_eur: parsePrice(newService.price),
          duration_min: parseDuration(newService.duration),
          sort_order: nextSortOrder(services.filter((s) => s.category_id === categoryId)),
        })
      );
    }, `Услуга добавлена.\n${SETMORE_REMINDER}`);
    if (ok) setNewService({ title: "", price: "", duration: "", categoryId: "" });
  }

  return (
    <section>
      <div className={styles.notice}>{SETMORE_REMINDER}</div>

      <h2 className={styles.cardTitle}>Категории</h2>
      {categories.map((category, index) => (
        <CategoryEditor
          key={category.id}
          category={category}
          categories={categories}
          index={index}
          total={categories.length}
          busy={busy}
          run={run}
          move={move}
          toggleVisible={toggleVisible}
          removeRow={removeRow}
        />
      ))}
      <div className={styles.card}>
        <label className={styles.label}>Новая категория (по-французски)</label>
        <input
          className={styles.input}
          value={newCategory}
          onChange={(e) => setNewCategory(e.target.value)}
          placeholder="Например: LASH LIFT"
        />
        <div className={styles.buttons}>
          <button className={styles.btnPrimary} type="button" disabled={busy} onClick={addCategory}>
            Добавить категорию
          </button>
        </div>
      </div>

      <h2 className={styles.cardTitle}>Услуги и цены</h2>
      {categories.map((category) => {
        const siblings = services.filter((s) => s.category_id === category.id);
        return (
          <div key={category.id}>
            <h3 className={styles.label}>{category.title_fr}</h3>
            {siblings.length === 0 && <p className={styles.subtitle}>В этой категории пока нет услуг.</p>}
            {siblings.map((service, index) => (
              <ServiceEditor
                key={service.id}
                service={service}
                categories={categories}
                siblings={siblings}
                index={index}
                busy={busy}
                run={run}
                move={move}
                toggleVisible={toggleVisible}
                removeRow={removeRow}
              />
            ))}
          </div>
        );
      })}

      <div className={styles.card}>
        <div className={styles.cardTitle}>Новая услуга</div>
        <label className={styles.label}>Название (по-французски)</label>
        <input
          className={styles.input}
          value={newService.title}
          onChange={(e) => setNewService({ ...newService, title: e.target.value })}
        />
        <div className={styles.grid2}>
          <div>
            <label className={styles.label}>Цена, €</label>
            <input
              className={styles.input}
              inputMode="decimal"
              value={newService.price}
              onChange={(e) => setNewService({ ...newService, price: e.target.value })}
            />
          </div>
          <div>
            <label className={styles.label}>Длительность, минут</label>
            <input
              className={styles.input}
              inputMode="numeric"
              value={newService.duration}
              onChange={(e) => setNewService({ ...newService, duration: e.target.value })}
            />
          </div>
        </div>
        <label className={styles.label}>Категория</label>
        <select
          className={styles.select}
          value={newService.categoryId || categories[0]?.id || ""}
          onChange={(e) => setNewService({ ...newService, categoryId: e.target.value })}
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title_fr}
            </option>
          ))}
        </select>
        <div className={styles.buttons}>
          <button className={styles.btnPrimary} type="button" disabled={busy} onClick={addService}>
            Добавить услугу
          </button>
        </div>
      </div>
    </section>
  );
}

// -------------------------------------------------------------------- фото
function PhotoEditor({ photo, photos, index, busy, run, move, toggleVisible, removeRow }) {
  const [alt, setAlt] = useState(photo.alt_fr || "");
  return (
    <div className={`${styles.card} ${photo.is_visible ? "" : styles.cardHidden}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={styles.photoPreview} src={photo.image_url} alt={photo.alt_fr || ""} loading="lazy" />
      <div>
        <VisibilityBadge item={photo} />
      </div>
      <label className={styles.label}>Подпись фото (alt, по-французски)</label>
      <input className={styles.input} value={alt} onChange={(e) => setAlt(e.target.value)} />
      <RowButtons
        item={photo}
        busy={busy}
        onSave={() =>
          run(
            async () =>
              check(
                await supabase
                  .from("gallery_photos")
                  .update({ alt_fr: alt.trim() })
                  .eq("id", photo.id)
              ),
            "Подпись сохранена."
          )
        }
        onToggle={() => toggleVisible("gallery_photos", photo)}
        onDelete={() =>
          removeRow("gallery_photos", photo, photo.alt_fr || "фото", async () => {
            if (photo.storage_path) {
              await supabase.storage.from("gallery").remove([photo.storage_path]);
            }
          })
        }
        onMoveUp={() => move("gallery_photos", photos, index, -1)}
        onMoveDown={() => move("gallery_photos", photos, index, 1)}
      />
    </div>
  );
}

function PhotosTab({ photos, busy, run, move, toggleVisible, removeRow, nextSortOrder }) {
  const [file, setFile] = useState(null);
  const [alt, setAlt] = useState("");
  const [uploading, setUploading] = useState(false);

  async function upload() {
    if (!file) return;
    setUploading(true);
    const ok = await run(async () => {
      const { blob, ext } = await compressImage(file);
      const path = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from("gallery")
        .upload(path, blob, { contentType: blob.type });
      if (uploadError) throw new Error(uploadError.message);
      const { data } = supabase.storage.from("gallery").getPublicUrl(path);
      check(
        await supabase.from("gallery_photos").insert({
          image_url: data.publicUrl,
          storage_path: path,
          alt_fr: alt.trim() || "Photo Svetlana Studio",
          sort_order: nextSortOrder(photos),
        })
      );
    }, "Фото загружено и уже на сайте (в конце галереи). Порядок можно поменять стрелками.");
    setUploading(false);
    if (ok) {
      setFile(null);
      setAlt("");
      const input = document.getElementById("photo-file");
      if (input) input.value = "";
    }
  }

  return (
    <section>
      <div className={styles.card}>
        <div className={styles.cardTitle}>Добавить фото</div>
        <p className={styles.subtitle}>
          Фото само сожмётся перед загрузкой, можно прямо с телефона. Публикуйте
          только фото, на которые клиентка дала согласие.
        </p>
        <label className={styles.label} htmlFor="photo-file">Файл фото</label>
        <input
          id="photo-file"
          className={styles.input}
          type="file"
          accept="image/*"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
        />
        <label className={styles.label}>Подпись (alt, по-французски)</label>
        <input
          className={styles.input}
          value={alt}
          onChange={(e) => setAlt(e.target.value)}
          placeholder="Например: Volume russe, pose complète"
        />
        <div className={styles.buttons}>
          <button
            className={styles.btnPrimary}
            type="button"
            disabled={busy || uploading || !file}
            onClick={upload}
          >
            {uploading ? "Загружаем…" : "Загрузить фото"}
          </button>
        </div>
      </div>

      {photos.map((photo, index) => (
        <PhotoEditor
          key={photo.id}
          photo={photo}
          photos={photos}
          index={index}
          busy={busy}
          run={run}
          move={move}
          toggleVisible={toggleVisible}
          removeRow={removeRow}
        />
      ))}
    </section>
  );
}

// ------------------------------------------------------------------ отзывы
function ReviewEditor({ review, reviews, index, busy, run, move, toggleVisible, removeRow }) {
  const [author, setAuthor] = useState(review.author);
  const [rating, setRating] = useState(review.rating);
  const [text, setText] = useState(review.text_fr);
  const [source, setSource] = useState(review.source || "");
  return (
    <div className={`${styles.card} ${review.is_visible ? "" : styles.cardHidden}`}>
      <div className={styles.cardTitle}>
        {"⭐".repeat(review.rating)} {review.author}
        <VisibilityBadge item={review} />
      </div>
      <div className={styles.grid2}>
        <div>
          <label className={styles.label}>Имя автора</label>
          <input className={styles.input} value={author} onChange={(e) => setAuthor(e.target.value)} />
        </div>
        <div>
          <label className={styles.label}>Оценка</label>
          <select className={styles.select} value={rating} onChange={(e) => setRating(Number(e.target.value))}>
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>
                {"⭐".repeat(n)} ({n})
              </option>
            ))}
          </select>
        </div>
      </div>
      <label className={styles.label}>Текст отзыва (как написала клиентка)</label>
      <textarea className={styles.textarea} value={text} onChange={(e) => setText(e.target.value)} />
      <label className={styles.label}>Источник (для себя, на сайте не показывается)</label>
      <input
        className={styles.input}
        value={source}
        onChange={(e) => setSource(e.target.value)}
        placeholder="Например: Setmore, Google, Instagram"
      />
      <RowButtons
        item={review}
        busy={busy}
        onSave={() =>
          run(async () => {
            if (!author.trim() || !text.trim()) {
              throw new Error("Нужны имя автора и текст отзыва.");
            }
            check(
              await supabase
                .from("reviews")
                .update({
                  author: author.trim(),
                  rating,
                  text_fr: text.trim(),
                  source: source.trim() || null,
                })
                .eq("id", review.id)
            );
          }, "Отзыв сохранён.")
        }
        onToggle={() => toggleVisible("reviews", review)}
        onDelete={() => removeRow("reviews", review, `отзыв: ${review.author}`)}
        onMoveUp={() => move("reviews", reviews, index, -1)}
        onMoveDown={() => move("reviews", reviews, index, 1)}
      />
    </div>
  );
}

function ReviewsTab({ reviews, busy, run, move, toggleVisible, removeRow, nextSortOrder }) {
  const [draft, setDraft] = useState({ author: "", rating: 5, text: "", source: "" });

  async function addReview() {
    const ok = await run(async () => {
      if (!draft.author.trim() || !draft.text.trim()) {
        throw new Error("Нужны имя автора и текст отзыва.");
      }
      check(
        await supabase.from("reviews").insert({
          author: draft.author.trim(),
          rating: draft.rating,
          text_fr: draft.text.trim(),
          source: draft.source.trim() || null,
          sort_order: nextSortOrder(reviews),
        })
      );
    }, "Отзыв добавлен в карусель.");
    if (ok) setDraft({ author: "", rating: 5, text: "", source: "" });
  }

  return (
    <section>
      <div className={styles.notice}>
        Добавляйте только настоящие отзывы клиенток (например, из Setmore или
        Google) и указывайте источник для себя.
      </div>
      {reviews.map((review, index) => (
        <ReviewEditor
          key={review.id}
          review={review}
          reviews={reviews}
          index={index}
          busy={busy}
          run={run}
          move={move}
          toggleVisible={toggleVisible}
          removeRow={removeRow}
        />
      ))}
      <div className={styles.card}>
        <div className={styles.cardTitle}>Новый отзыв</div>
        <div className={styles.grid2}>
          <div>
            <label className={styles.label}>Имя автора</label>
            <input
              className={styles.input}
              value={draft.author}
              onChange={(e) => setDraft({ ...draft, author: e.target.value })}
            />
          </div>
          <div>
            <label className={styles.label}>Оценка</label>
            <select
              className={styles.select}
              value={draft.rating}
              onChange={(e) => setDraft({ ...draft, rating: Number(e.target.value) })}
            >
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {"⭐".repeat(n)} ({n})
                </option>
              ))}
            </select>
          </div>
        </div>
        <label className={styles.label}>Текст отзыва</label>
        <textarea
          className={styles.textarea}
          value={draft.text}
          onChange={(e) => setDraft({ ...draft, text: e.target.value })}
        />
        <label className={styles.label}>Источник (для себя)</label>
        <input
          className={styles.input}
          value={draft.source}
          onChange={(e) => setDraft({ ...draft, source: e.target.value })}
          placeholder="Например: Setmore"
        />
        <div className={styles.buttons}>
          <button className={styles.btnPrimary} type="button" disabled={busy} onClick={addReview}>
            Добавить отзыв
          </button>
        </div>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------- акция
function AnnouncementTab({ announcement, busy, run }) {
  const [form, setForm] = useState({
    is_enabled: announcement.is_enabled,
    title_fr: announcement.title_fr || "",
    text_fr: announcement.text_fr || "",
    starts_on: announcement.starts_on || "",
    ends_on: announcement.ends_on || "",
    button_label_fr: announcement.button_label_fr || "",
    button_url: announcement.button_url || "",
  });

  async function save() {
    await run(async () => {
      if (form.is_enabled && !form.title_fr.trim() && !form.text_fr.trim()) {
        throw new Error("Для включённой акции нужен заголовок или текст.");
      }
      if (form.starts_on && form.ends_on && form.ends_on < form.starts_on) {
        throw new Error("Дата окончания раньше даты начала.");
      }
      if (form.button_url && !/^https?:\/\//i.test(form.button_url.trim())) {
        throw new Error("Ссылка кнопки должна начинаться с https://");
      }
      check(
        await supabase.from("announcement").upsert({
          id: 1,
          is_enabled: form.is_enabled,
          title_fr: form.title_fr.trim(),
          text_fr: form.text_fr.trim(),
          starts_on: form.starts_on || null,
          ends_on: form.ends_on || null,
          button_label_fr: form.button_label_fr.trim(),
          button_url: form.button_url.trim(),
          updated_at: new Date().toISOString(),
        })
      );
    }, form.is_enabled
      ? "Акция сохранена. На сайте она видна только в указанные даты и сама исчезнет после окончания."
      : "Сохранено: блок акции выключен и на сайте не показывается.");
  }

  return (
    <section>
      <div className={styles.card}>
        <div className={styles.cardTitle}>Блок акции / объявления</div>
        <p className={styles.subtitle}>
          Показывается на главной странице под кнопкой записи. Подходит для акции,
          отпуска или временного закрытия. После даты окончания блок исчезает сам.
        </p>
        <label className={styles.checkboxRow}>
          <input
            type="checkbox"
            checked={form.is_enabled}
            onChange={(e) => setForm({ ...form, is_enabled: e.target.checked })}
          />
          Показывать блок на сайте
        </label>
        <label className={styles.label}>Заголовок (по-французски)</label>
        <input
          className={styles.input}
          value={form.title_fr}
          onChange={(e) => setForm({ ...form, title_fr: e.target.value })}
          placeholder="Например: -10% sur la première pose en janvier"
        />
        <label className={styles.label}>Текст (по-французски)</label>
        <textarea
          className={styles.textarea}
          value={form.text_fr}
          onChange={(e) => setForm({ ...form, text_fr: e.target.value })}
        />
        <div className={styles.grid2}>
          <div>
            <label className={styles.label}>Показывать с</label>
            <input
              className={styles.input}
              type="date"
              value={form.starts_on}
              onChange={(e) => setForm({ ...form, starts_on: e.target.value })}
            />
          </div>
          <div>
            <label className={styles.label}>Показывать по</label>
            <input
              className={styles.input}
              type="date"
              value={form.ends_on}
              onChange={(e) => setForm({ ...form, ends_on: e.target.value })}
            />
          </div>
        </div>
        <div className={styles.grid2}>
          <div>
            <label className={styles.label}>Текст кнопки (необязательно)</label>
            <input
              className={styles.input}
              value={form.button_label_fr}
              onChange={(e) => setForm({ ...form, button_label_fr: e.target.value })}
              placeholder="Prendre rendez-vous"
            />
          </div>
          <div>
            <label className={styles.label}>Ссылка кнопки</label>
            <input
              className={styles.input}
              inputMode="url"
              value={form.button_url}
              onChange={(e) => setForm({ ...form, button_url: e.target.value })}
              placeholder="https://…"
            />
          </div>
        </div>
        <div className={styles.buttons}>
          <button className={styles.btnPrimary} type="button" disabled={busy} onClick={save}>
            Сохранить акцию
          </button>
        </div>
      </div>
    </section>
  );
}
