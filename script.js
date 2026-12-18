(() => {
  "use strict";

  const CONFIG = {
    BOOKS_CSV_URL:
      "https://docs.google.com/spreadsheets/d/e/2PACX-1vQnvm5oVmKkn2ooJyz1hzvTOoDapMhtFlnq0bAtrKI_RB2FBdmVvw2Q2W4DS4QbDabA6lHDdVJR7Inj/pub?gid=0&single=true&output=csv",
    EVENTS_CSV_URL:
      "https://docs.google.com/spreadsheets/d/e/2PACX-1vQnvm5oVmKkn2ooJyz1hzvTOoDapMhtFlnq0bAtrKI_RB2FBdmVvw2Q2W4DS4QbDabA6lHDdVJR7Inj/pub?gid=1968799427&single=true&output=csv",
    REGISTER_FORM_URL:
      "https://docs.google.com/forms/d/e/1FAIpQLScujYTGhTPI5K5qSzURN6AFy1p6p4Sq0XT4Rogw0zu412PI2A/viewform?usp=dialog",
    BOOKING_FORM_URL:
      "https://docs.google.com/forms/d/e/1FAIpQLSdKZEUU5qNMIqa55RWLOtfgvSGRCZiL139up4mO9o0FwVVhig/viewform?usp=publish-editor",
    BOOKING_ENTRY_IDS: {
      ID_книги: "",
      Назва_книги: "",
      ПІБ_читача: "",
      Номер_квитка: "",
    },
  };

  const BOOK_FIELDS = ["ID", "Назва", "Автор", "Жанр", "Рік", "Опис", "URL_обкладинки", "Статус", "Новинка"];
  const EVENT_FIELDS = ["ID", "Назва_події", "Дата", "Час", "Місце", "Опис", "URL_банера"];

  const state = {
    books: [],
    events: [],
    viewMode: "grid",
    activeBook: null,
    qrInstance: null,
  };

  const el = {
    statTotalBooks: document.getElementById("statTotalBooks"),
    statNewBooks: document.getElementById("statNewBooks"),
    statFreeBooks: document.getElementById("statFreeBooks"),
    newArrivalsGrid: document.getElementById("newArrivalsGrid"),
    catalogContainer: document.getElementById("catalogContainer"),
    eventsContainer: document.getElementById("eventsContainer"),
    catalogCount: document.getElementById("catalogCount"),
    searchInput: document.getElementById("searchInput"),
    genreFilter: document.getElementById("genreFilter"),
    statusFilter: document.getElementById("statusFilter"),
    sortSelect: document.getElementById("sortSelect"),
    resetFiltersBtn: document.getElementById("resetFiltersBtn"),
    refreshCatalogBtn: document.getElementById("refreshCatalogBtn"),
    refreshEventsBtn: document.getElementById("refreshEventsBtn"),
    viewGridBtn: document.getElementById("viewGridBtn"),
    viewListBtn: document.getElementById("viewListBtn"),
    burgerBtn: document.getElementById("burgerBtn"),
    navMenu: document.getElementById("navMenu"),
    backToTopBtn: document.getElementById("backToTopBtn"),
    toastContainer: document.getElementById("toastContainer"),

    bookModal: document.getElementById("bookModal"),
    modalBookCover: document.getElementById("modalBookCover"),
    modalBookBadges: document.getElementById("modalBookBadges"),
    modalBookTitle: document.getElementById("modalBookTitle"),
    modalBookAuthor: document.getElementById("modalBookAuthor"),
    modalBookId: document.getElementById("modalBookId"),
    modalBookGenre: document.getElementById("modalBookGenre"),
    modalBookYear: document.getElementById("modalBookYear"),
    modalBookDesc: document.getElementById("modalBookDesc"),
    modalReserveBtn: document.getElementById("modalReserveBtn"),

    reserveModal: document.getElementById("reserveModal"),
    reserveBookTitle: document.getElementById("reserveBookTitle"),
    reserveBookId: document.getElementById("reserveBookId"),
    reserveReaderName: document.getElementById("reserveReaderName"),
    reserveTicketNum: document.getElementById("reserveTicketNum"),
    openBookingFormBtn: document.getElementById("openBookingFormBtn"),

    ticketForm: document.getElementById("ticketForm"),
    ticketName: document.getElementById("ticketName"),
    ticketClass: document.getElementById("ticketClass"),
    ticketNumberInput: document.getElementById("ticketNumberInput"),
    regenTicketIdBtn: document.getElementById("regenTicketIdBtn"),
    previewName: document.getElementById("previewName"),
    previewClass: document.getElementById("previewClass"),
    previewDate: document.getElementById("previewDate"),
    previewNumber: document.getElementById("previewNumber"),
    ticketQrContainer: document.getElementById("ticketQrContainer"),
    downloadTicketBtn: document.getElementById("downloadTicketBtn"),
    printTicketBtn: document.getElementById("printTicketBtn"),
    copyTicketNumBtn: document.getElementById("copyTicketNumBtn"),
  };

  function cleanHeader(str) {
    return String(str || "")
      .replace(/^\uFEFF/, "")
      .replace(/[\u200B-\u200D\uFEFF]/g, "")
      .replace(/\s+/g, "_")
      .trim();
  }

  function cleanValue(str) {
    return String(str ?? "")
      .replace(/[\u200B-\u200D\uFEFF]/g, "")
      .trim();
  }

  function normalizeText(str) {
    return cleanValue(str).toLowerCase().replace(/\s+/g, " ");
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(message, isError = false) {
    const toast = document.createElement("div");
    toast.className = `toast${isError ? " error" : ""}`;
    toast.textContent = message;
    el.toastContainer.appendChild(toast);
    setTimeout(() => toast.remove(), 3500);
  }

  function waitForPapa(timeoutMs = 7000) {
    if (typeof Papa !== "undefined") return Promise.resolve();
    return new Promise((resolve, reject) => {
      const start = Date.now();
      const timer = setInterval(() => {
        if (typeof Papa !== "undefined") {
          clearInterval(timer);
          resolve();
        } else if (Date.now() - start > timeoutMs) {
          clearInterval(timer);
          reject(new Error("Бібліотека PapaParse не завантажилася."));
        }
      }, 100);
    });
  }

  function mapHeaderName(rawHeader) {
    const cleaned = cleanHeader(rawHeader).toLowerCase();
    const aliases = {
      id: "ID",
      назва: "Назва",
      автор: "Автор",
      жанр: "Жанр",
      рік: "Рік",
      опис: "Опис",
      url_обкладинки: "URL_обкладинки",
      статус: "Статус",
      новинка: "Новинка",
      назва_події: "Назва_події",
      дата: "Дата",
      час: "Час",
      місце: "Місце",
      url_банера: "URL_банера",
    };
    return aliases[cleaned] || cleanHeader(rawHeader);
  }

  async function fetchAndParseCSV(url) {
    await waitForPapa();

    const separator = url.includes("?") ? "&" : "?";
    const requestUrl = `${url}${separator}t=${Date.now()}`;
    const response = await fetch(requestUrl, { redirect: "follow" });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: не вдалося отримати CSV.`);
    }

    const buffer = await response.arrayBuffer();
    const rawText = new TextDecoder("utf-8").decode(buffer).replace(/^\uFEFF/, "");

    if (!rawText.trim()) {
      throw new Error("Отримано порожню відповідь від Google Таблиці.");
    }

    if (/^\s*<!doctype html|<html[\s>]/i.test(rawText)) {
      throw new Error("Google повернув HTML замість CSV.");
    }

    const parsed = Papa.parse(rawText, {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: mapHeaderName,
      transform: cleanValue,
    });

    const headers = (parsed.meta && parsed.meta.fields) || [];
    const rows = parsed.data.filter((row) => Object.values(row).some((val) => val !== ""));

    return { headers, rows };
  }

  function createCoverPlaceholder(title) {
    const box = document.createElement("div");
    box.className = "cover-placeholder";
    box.innerHTML = `<span class="cover-placeholder-icon" aria-hidden="true">✦</span><span class="cover-placeholder-title">${escapeHtml(title)}</span>`;
    return box;
  }

  function renderCoverElement(container, url, title, isNew = false) {
    container.innerHTML = "";
    if (url && /^https?:\/\//i.test(url)) {
      const img = document.createElement("img");
      img.src = url;
      img.alt = `Обкладинка книги «${title}»`;
      img.loading = "lazy";
      img.onerror = () => img.replaceWith(createCoverPlaceholder(title));
      container.appendChild(img);
    } else {
      container.appendChild(createCoverPlaceholder(title));
    }

    if (isNew) {
      const badge = document.createElement("span");
      badge.className = "badge-new";
      badge.textContent = "Новинка";
      container.appendChild(badge);
    }
  }

  function isReserved(book) {
    return normalizeText(book.Статус).includes("забронь");
  }

  function isNewArrival(book) {
    return normalizeText(book.Новинка) === "так";
  }

  function createBookCard(book) {
    const reserved = isReserved(book);
    const isNew = isNewArrival(book);

    const card = document.createElement("article");
    card.className = "book-card";

    const cover = document.createElement("div");
    cover.className = "book-cover";
    renderCoverElement(cover, book.URL_обкладинки, book.Назва, isNew);

    const body = document.createElement("div");
    body.className = "book-body";
    body.innerHTML = `
      <div class="book-meta-row">
        <span class="book-genre">${escapeHtml(book.Жанр || "Без жанру")}</span>
        <span class="status-badge ${reserved ? "status-reserved" : "status-free"}">${escapeHtml(book.Статус || "Вільна")}</span>
      </div>
      <h3 class="book-title">${escapeHtml(book.Назва || "Без назви")}</h3>
      <p class="book-author">${escapeHtml(book.Автор || "Автор не вказаний")}</p>
      <p class="book-year">Рік видання: ${escapeHtml(book.Рік || "—")}</p>
      <p class="book-desc">${escapeHtml(book.Опис || "Опис відсутній.")}</p>
      <div class="book-actions">
        <button type="button" class="btn btn-outline btn-sm js-details">Детальніше</button>
        <button type="button" class="btn btn-primary btn-sm js-reserve" ${reserved ? "disabled" : ""}>
          ${reserved ? "Заброньована" : "Забронювати"}
        </button>
      </div>
    `;

    body.querySelector(".js-details").addEventListener("click", () => openBookModal(book));
    if (!reserved) {
      body.querySelector(".js-reserve").addEventListener("click", () => openReserveModal(book));
    }

    card.append(cover, body);
    return card;
  }

  function updateStats() {
    el.statTotalBooks.textContent = state.books.length;
    el.statNewBooks.textContent = state.books.filter(isNewArrival).length;
    el.statFreeBooks.textContent = state.books.filter((b) => !isReserved(b)).length;
  }

  function populateGenreFilter() {
    const current = el.genreFilter.value;
    const genres = [...new Set(state.books.map((b) => b.Жанр).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, "uk")
    );

    el.genreFilter.innerHTML = '<option value="all">Усі жанри</option>';
    genres.forEach((genre) => {
      const opt = document.createElement("option");
      opt.value = genre;
      opt.textContent = genre;
      el.genreFilter.appendChild(opt);
    });

    if (genres.includes(current)) el.genreFilter.value = current;
  }

  function renderNewArrivals() {
    const newBooks = state.books.filter(isNewArrival);
    el.newArrivalsGrid.innerHTML = "";

    if (newBooks.length === 0) {
      el.newArrivalsGrid.innerHTML =
        '<div class="state-box"><h3>Новинки скоро з\'являться</h3><p>Наразі у таблиці немає книг із позначкою «Новинка: Так».</p></div>';
      return;
    }

    newBooks.forEach((book) => el.newArrivalsGrid.appendChild(createBookCard(book)));
  }

  function getFilteredBooks() {
    const query = normalizeText(el.searchInput.value);
    const genre = el.genreFilter.value;
    const status = el.statusFilter.value;
    const sort = el.sortSelect.value;

    const result = state.books.filter((book) => {
      if (query) {
        const haystack = normalizeText(`${book.Назва} ${book.Автор} ${book.Жанр} ${book.ID}`);
        if (!haystack.includes(query)) return false;
      }
      if (genre !== "all" && book.Жанр !== genre) return false;
      if (status === "Вільна" && isReserved(book)) return false;
      if (status === "Заброньована" && !isReserved(book)) return false;
      return true;
    });

    if (sort === "title-asc") result.sort((a, b) => a.Назва.localeCompare(b.Назва, "uk"));
    else if (sort === "title-desc") result.sort((a, b) => b.Назва.localeCompare(a.Назва, "uk"));
    else if (sort === "year-desc") result.sort((a, b) => (parseInt(b.Рік, 10) || 0) - (parseInt(a.Рік, 10) || 0));
    else if (sort === "year-asc") result.sort((a, b) => (parseInt(a.Рік, 10) || 0) - (parseInt(b.Рік, 10) || 0));

    return result;
  }

  function renderCatalog() {
    const filtered = getFilteredBooks();
    el.catalogContainer.className = state.viewMode === "list" ? "books-list" : "books-grid";
    el.catalogContainer.innerHTML = "";
    el.catalogCount.textContent = `Знайдено книг: ${filtered.length} із ${state.books.length}`;

    if (filtered.length === 0) {
      el.catalogContainer.innerHTML = `
        <div class="state-box">
          <h3>Нічого не знайдено</h3>
          <p>Спробуйте змінити запит або скинути фільтри.</p>
          <button type="button" class="btn btn-outline btn-sm" id="inlineResetBtn">Скинути всі фільтри</button>
        </div>
      `;
      const btn = document.getElementById("inlineResetBtn");
      if (btn) btn.addEventListener("click", resetFilters);
      return;
    }

    filtered.forEach((book) => el.catalogContainer.appendChild(createBookCard(book)));
  }

  function resetFilters() {
    el.searchInput.value = "";
    el.genreFilter.value = "all";
    el.statusFilter.value = "all";
    el.sortSelect.value = "default";
    renderCatalog();
  }

  function normalizeBookRow(row) {
    const out = {};
    BOOK_FIELDS.forEach((f) => {
      out[f] = cleanValue(row[f]);
    });
    return out;
  }

  function normalizeEventRow(row) {
    const out = {};
    EVENT_FIELDS.forEach((f) => {
      out[f] = cleanValue(row[f]);
    });
    return out;
  }

  async function loadBooks(showNotification = false) {
    el.catalogContainer.innerHTML =
      '<div class="state-box"><div class="spinner"></div><p>Завантаження книг із Google Таблиці…</p></div>';
    el.newArrivalsGrid.innerHTML =
      '<div class="state-box"><div class="spinner"></div><p>Завантаження новинок…</p></div>';

    try {
      const { headers, rows } = await fetchAndParseCSV(CONFIG.BOOKS_CSV_URL);
      const hasBookCols = headers.includes("Назва") || headers.includes("Автор");
      if (!hasBookCols) {
        throw new Error(`CSV книг не містить стовпців Назва/Автор (знайдено: ${headers.join(", ")})`);
      }

      state.books = rows.map(normalizeBookRow);
      updateStats();
      populateGenreFilter();
      renderNewArrivals();
      renderCatalog();
      if (showNotification) showToast(`Каталог оновлено: ${state.books.length} книг.`);
    } catch (err) {
      console.error("[БібліоСвіт] Помилка завантаження книг:", err);
      el.catalogContainer.innerHTML = `
        <div class="state-box">
          <h3>Не вдалося завантажити каталог</h3>
          <p>${escapeHtml(err.message)}</p>
          <button type="button" class="btn btn-primary btn-sm" id="retryBooksBtn">Спробувати ще раз</button>
        </div>
      `;
      el.newArrivalsGrid.innerHTML =
        '<div class="state-box"><p>Новинки з\'являться після завантаження бази книг.</p></div>';
      el.catalogCount.textContent = "Помилка завантаження даних";
      const retryBtn = document.getElementById("retryBooksBtn");
      if (retryBtn) retryBtn.addEventListener("click", () => loadBooks(true));
      if (showNotification) showToast("Помилка завантаження каталогу.", true);
    }
  }

  async function loadEvents(showNotification = false) {
    el.eventsContainer.innerHTML =
      '<div class="state-box"><div class="spinner"></div><p>Завантаження подій…</p></div>';

    try {
      const { headers, rows } = await fetchAndParseCSV(CONFIG.EVENTS_CSV_URL);
      const hasEventCols = headers.includes("Назва_події") || headers.includes("Дата");

      if (!hasEventCols) {
        el.eventsContainer.innerHTML =
          '<div class="state-box"><h3>Афіша подій очікує налаштування аркуша Events</h3><p>Перевірте публікацію аркуша Events у Google Таблиці (зараз CSV віддає заголовки: ' +
          escapeHtml(headers.join(", ")) +
          ').</p></div>';
        return;
      }

      state.events = rows.map(normalizeEventRow);
      el.eventsContainer.innerHTML = "";

      if (state.events.length === 0) {
        el.eventsContainer.innerHTML =
          '<div class="state-box"><h3>Подій поки немає</h3><p>Слідкуйте за оновленнями афіші ліцею.</p></div>';
        return;
      }

      state.events.forEach((ev, idx) => {
        const card = document.createElement("article");
        card.className = "event-card";

        const banner = document.createElement("div");
        banner.className = "event-banner";

        if (ev.URL_банера && /^https?:\/\//i.test(ev.URL_банера)) {
          const img = document.createElement("img");
          img.src = ev.URL_банера;
          img.alt = `Банер події «${ev.Назва_події}»`;
          img.loading = "lazy";
          img.onerror = () => img.remove();
          banner.appendChild(img);
        }

        if (idx === 0) {
          const badge = document.createElement("span");
          badge.className = "event-badge-upcoming";
          badge.textContent = "Найближча подія";
          banner.appendChild(badge);
        }

        const body = document.createElement("div");
        body.className = "event-body";
        body.innerHTML = `
          <div class="event-date-row">${escapeHtml(ev.Дата)} • ${escapeHtml(ev.Час)}</div>
          <h3 class="event-title">${escapeHtml(ev.Назва_події)}</h3>
          <p class="event-place">📍 ${escapeHtml(ev.Місце)}</p>
          <p class="event-desc">${escapeHtml(ev.Опис)}</p>
        `;

        card.append(banner, body);
        el.eventsContainer.appendChild(card);
      });

      if (showNotification) showToast(`Події оновлено (${state.events.length}).`);
    } catch (err) {
      console.error("[БібліоСвіт] Помилка завантаження подій:", err);
      el.eventsContainer.innerHTML = `
        <div class="state-box">
          <h3>Не вдалося завантажити події</h3>
          <p>${escapeHtml(err.message)}</p>
          <button type="button" class="btn btn-primary btn-sm" id="retryEventsBtn">Спробувати ще раз</button>
        </div>
      `;
      const retryBtn = document.getElementById("retryEventsBtn");
      if (retryBtn) retryBtn.addEventListener("click", () => loadEvents(true));
      if (showNotification) showToast("Помилка завантаження подій.", true);
    }
  }

  function openModal(modal) {
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeModal(modal) {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  function openBookModal(book) {
    state.activeBook = book;
    const reserved = isReserved(book);

    renderCoverElement(el.modalBookCover, book.URL_обкладинки, book.Назва, false);
    el.modalBookBadges.innerHTML = `
      <span class="status-badge ${reserved ? "status-reserved" : "status-free"}">${escapeHtml(book.Статус || "Вільна")}</span>
      ${isNewArrival(book) ? '<span class="status-badge" style="background: var(--gold); color: var(--green-900);">Новинка</span>' : ""}
    `;
    el.modalBookTitle.textContent = book.Назва;
    el.modalBookAuthor.textContent = book.Автор;
    el.modalBookId.textContent = book.ID;
    el.modalBookGenre.textContent = book.Жанр;
    el.modalBookYear.textContent = book.Рік;
    el.modalBookDesc.textContent = book.Опис || "Опис відсутній.";

    el.modalReserveBtn.disabled = reserved;
    el.modalReserveBtn.textContent = reserved ? "Вже заброньована" : "Забронювати книгу";
    el.modalReserveBtn.onclick = () => {
      closeModal(el.bookModal);
      if (!reserved) openReserveModal(book);
    };

    openModal(el.bookModal);
  }

  function openReserveModal(book) {
    state.activeBook = book;
    el.reserveBookTitle.textContent = book.Назва;
    el.reserveBookId.textContent = book.ID;
    el.reserveReaderName.value = el.ticketName.value.trim();
    el.reserveTicketNum.value = el.ticketNumberInput.value.trim();
    openModal(el.reserveModal);
  }

  function buildBookingFormUrl() {
    const book = state.activeBook;
    if (!book) return CONFIG.BOOKING_FORM_URL;

    const ids = CONFIG.BOOKING_ENTRY_IDS;
    const params = new URLSearchParams();
    if (ids.ID_книги) params.set(ids.ID_книги, book.ID);
    if (ids.Назва_книги) params.set(ids.Назва_книги, book.Назва);
    if (ids.ПІБ_читача && el.reserveReaderName.value.trim()) {
      params.set(ids.ПІБ_читача, el.reserveReaderName.value.trim());
    }
    if (ids.Номер_квитка && el.reserveTicketNum.value.trim()) {
      params.set(ids.Номер_квитка, el.reserveTicketNum.value.trim());
    }

    const qs = params.toString();
    return qs ? `${CONFIG.BOOKING_FORM_URL}${CONFIG.BOOKING_FORM_URL.includes("?") ? "&" : "?"}${qs}` : CONFIG.BOOKING_FORM_URL;
  }

  function generateTicketId() {
    const num = String(Math.floor(1 + Math.random() * 999)).padStart(3, "0");
    return `LIB-2026-${num}`;
  }

  function renderQrCode(text) {
    el.ticketQrContainer.innerHTML = "";
    if (typeof QRCode === "undefined") {
      el.ticketQrContainer.textContent = "QR";
      return;
    }
    state.qrInstance = new QRCode(el.ticketQrContainer, {
      text,
      width: 96,
      height: 96,
      colorDark: "#163026",
      colorLight: "#ffffff",
      correctLevel: QRCode.CorrectLevel.M,
    });
  }

  function updateTicketPreview() {
    el.previewName.textContent = el.ticketName.value.trim() || "Ваше ПІБ";
    el.previewClass.textContent = el.ticketClass.value.trim() || "—";
    el.previewNumber.textContent = el.ticketNumberInput.value.trim() || "LIB-2026-001";
    el.previewDate.textContent = new Date().toLocaleDateString("uk-UA");
    renderQrCode(el.previewNumber.textContent);
  }

  function downloadTicketAsPng() {
    const width = 900;
    const height = 520;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");

    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, "#163026");
    grad.addColorStop(1, "#244a3b");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = "#c4a058";
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, width - 40, height - 40);

    ctx.fillStyle = "#c4a058";
    ctx.font = "bold 52px Georgia, serif";
    ctx.fillText("БібліоСвіт", 56, 98);

    ctx.fillStyle = "#ede6d9";
    ctx.font = "600 18px sans-serif";
    ctx.fillText("ЕЛЕКТРОННИЙ ЧИТАЦЬКИЙ КВИТОК", 56, 132);

    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fillRect(56, 155, width - 112, 2);

    ctx.fillStyle = "rgba(248,245,239,0.7)";
    ctx.font = "16px sans-serif";
    ctx.fillText("ПІБ ЧИТАЧА", 56, 208);
    ctx.fillText("КЛАС", 56, 290);
    ctx.fillText("ДАТА ВИДАЧІ", 260, 290);
    ctx.fillText("НОМЕР КВИТКА", 56, 372);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 28px sans-serif";
    ctx.fillText(el.previewName.textContent.slice(0, 34), 56, 244);
    ctx.fillText(el.previewClass.textContent, 56, 326);
    ctx.fillText(el.previewDate.textContent, 260, 326);

    ctx.fillStyle = "#c4a058";
    ctx.font = "bold 32px monospace";
    ctx.fillText(el.previewNumber.textContent, 56, 410);

    const qrCanvas = el.ticketQrContainer.querySelector("canvas");
    const qrImg = el.ticketQrContainer.querySelector("img");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(width - 246, 195, 190, 190);
    if (qrCanvas) ctx.drawImage(qrCanvas, width - 231, 210, 160, 160);
    else if (qrImg && qrImg.complete) ctx.drawImage(qrImg, width - 231, 210, 160, 160);

    ctx.fillStyle = "rgba(248,245,239,0.75)";
    ctx.font = "15px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Ліцейна бібліотека «БібліоСвіт» • Дійсний після реєстрації в Google Формі", width / 2, 472);

    const link = document.createElement("a");
    link.download = `${el.previewNumber.textContent}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    showToast("Електронний квиток збережено у PNG.");
  }

  function initEvents() {
    el.searchInput.addEventListener("input", renderCatalog);
    el.genreFilter.addEventListener("change", renderCatalog);
    el.statusFilter.addEventListener("change", renderCatalog);
    el.sortSelect.addEventListener("change", renderCatalog);
    el.resetFiltersBtn.addEventListener("click", resetFilters);
    el.refreshCatalogBtn.addEventListener("click", () => loadBooks(true));
    el.refreshEventsBtn.addEventListener("click", () => loadEvents(true));

    el.viewGridBtn.addEventListener("click", () => {
      state.viewMode = "grid";
      el.viewGridBtn.classList.add("active");
      el.viewListBtn.classList.remove("active");
      renderCatalog();
    });

    el.viewListBtn.addEventListener("click", () => {
      state.viewMode = "list";
      el.viewListBtn.classList.add("active");
      el.viewGridBtn.classList.remove("active");
      renderCatalog();
    });

    el.burgerBtn.addEventListener("click", () => {
      const open = el.navMenu.classList.toggle("open");
      el.burgerBtn.setAttribute("aria-expanded", String(open));
    });

    el.navMenu.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        el.navMenu.classList.remove("open");
        el.burgerBtn.setAttribute("aria-expanded", "false");
      });
    });

    document.querySelectorAll("[data-close]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const modal = document.getElementById(btn.dataset.close);
        if (modal) closeModal(modal);
      });
    });

    document.querySelectorAll(".modal-overlay").forEach((overlay) => {
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) closeModal(overlay);
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal-overlay.open").forEach(closeModal);
      }
    });

    el.openBookingFormBtn.addEventListener("click", () => {
      window.open(buildBookingFormUrl(), "_blank", "noopener,noreferrer");
      showToast("Відкрито Google Форму бронювання.");
    });

    el.regenTicketIdBtn.addEventListener("click", () => {
      el.ticketNumberInput.value = generateTicketId();
      updateTicketPreview();
    });

    el.ticketForm.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!el.ticketName.value.trim() || !el.ticketClass.value.trim()) {
        showToast("Будь ласка, введіть ПІБ та клас.", true);
        return;
      }
      updateTicketPreview();
      showToast("Макет електронного квитка оновлено!");
    });

    el.downloadTicketBtn.addEventListener("click", downloadTicketAsPng);
    el.printTicketBtn.addEventListener("click", () => window.print());
    el.copyTicketNumBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(el.previewNumber.textContent);
        showToast("Номер квитка скопійовано.");
      } catch {
        showToast("Не вдалося скопіювати номер.", true);
      }
    });

    window.addEventListener("scroll", () => {
      el.backToTopBtn.classList.toggle("visible", window.scrollY > 400);
    });

    el.backToTopBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    document.querySelectorAll(".reveal").forEach((node) => observer.observe(node));
  }

  document.addEventListener("DOMContentLoaded", () => {
    el.ticketNumberInput.value = generateTicketId();
    updateTicketPreview();
    initEvents();
    loadBooks();
    loadEvents();
  });
})();
