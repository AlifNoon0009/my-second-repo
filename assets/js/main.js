(function ($) {
  const STORAGE_KEY = "mehfil-manager-events";
  const DEFAULT_FILTERS = {
    text: "",
    category: "all",
    status: "all",
  };
  let filters = { ...DEFAULT_FILTERS };
  let highlightEventId = null;

  const DATE_FORMATTER = new Intl.DateTimeFormat("en-PK", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const TIME_FORMATTER = new Intl.DateTimeFormat("en-PK", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Karachi",
  });

  let events = [];
  let storage = null;

  function initStorage() {
    if (typeof window === "undefined" || !window.localStorage) {
      return;
    }

    try {
      const testKey = "__mehfil_test__";
      window.localStorage.setItem(testKey, "1");
      window.localStorage.removeItem(testKey);
      storage = window.localStorage;
    } catch (error) {
      storage = null;
      console.warn("Local storage is not accessible:", error);
    }
  }

  function createEventId() {
    return `evt-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
  }

  function loadEvents() {
    if (!storage) {
      return [];
    }

    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) {
        return [];
      }

      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return [];
      }

      return parsed
        .filter((event) => event && event.id && event.dateTime)
        .map((event) => ({
          ...event,
          dateTime: new Date(event.dateTime),
          isManualCompleted: Boolean(event.isManualCompleted),
        }));
    } catch (error) {
      console.warn("Unable to parse events from storage:", error);
      return [];
    }
  }

  function persistEvents() {
    if (!storage) {
      return;
    }

    try {
      const serialisable = events.map((event) => ({
        ...event,
        dateTime: event.dateTime.toISOString(),
      }));
      storage.setItem(STORAGE_KEY, JSON.stringify(serialisable));
    } catch (error) {
      console.warn("Unable to save events:", error);
    }
  }

  function createSampleEvent({ title, description, category, daysFromToday, time }) {
    const [hours, minutes] = time.split(":").map(Number);
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() + daysFromToday);
    date.setHours(hours, minutes, 0, 0);

    return {
      id: createEventId(),
      title,
      description,
      category,
      dateTime: date,
      isManualCompleted: false,
      createdAt: new Date().toISOString(),
    };
  }

  function seedSampleEvents() {
    if (events.length) {
      return;
    }

    const samples = [
      createSampleEvent({
        title: "Mehndi Night – Khan Family",
        description: "Colourful mehndi in Gulberg, Lahore with live dhol and bespoke décor.",
        category: "shaadi",
        daysFromToday: 2,
        time: "19:30",
      }),
      createSampleEvent({
        title: "Tech Innovation Summit Karachi",
        description: "Corporate summit at Beach Luxury Hotel featuring Pakistan's top founders.",
        category: "corporate",
        daysFromToday: 5,
        time: "10:00",
      }),
      createSampleEvent({
        title: "Chand Raat Bazaar – Clifton",
        description: "Late-night Eid shopping experience with food stalls and live qawwali.",
        category: "cultural",
        daysFromToday: -3,
        time: "18:00",
      }),
      createSampleEvent({
        title: "Community Iftar Drive",
        description: "Collaborative charity iftar for 400 guests at Faisal Mosque lawns.",
        category: "community",
        daysFromToday: 10,
        time: "17:30",
      }),
    ];

    events = samples;
    persistEvents();
  }

  function formatDate(date) {
    return DATE_FORMATTER.format(date);
  }

  function formatTime(date) {
    return TIME_FORMATTER.format(date);
  }

  function getCategoryLabel(category) {
    const labels = {
      shaadi: "Shaadi & Celebrations",
      corporate: "Corporate",
      cultural: "Cultural & Festivals",
      community: "Community & Charity",
    };

    return labels[category] || "Other";
  }

  function getEventStatus(event) {
    if (event.isManualCompleted) {
      return "completed";
    }

    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    const endOfToday = new Date(startOfToday);
    endOfToday.setHours(23, 59, 59, 999);

    if (event.dateTime < startOfToday) {
      return "completed";
    }

    if (event.dateTime <= endOfToday) {
      return "today";
    }

    const diff = event.dateTime - startOfToday;
    if (diff <= 7 * 24 * 60 * 60 * 1000) {
      return "this-week";
    }

    return "upcoming";
  }

  function createStatusBadge(status) {
    const badgeConfig = {
      upcoming: { text: "Upcoming", className: "text-bg-success" },
      "this-week": { text: "This Week", className: "text-bg-warning" },
      today: { text: "Today", className: "text-bg-info" },
      completed: { text: "Completed", className: "text-bg-secondary" },
    };

    const config = badgeConfig[status] || badgeConfig.upcoming;
    const $badge = $("<span>")
      .addClass(`badge rounded-pill badge-status ${config.className}`)
      .text(config.text);

    return $badge;
  }

  function formatCount(count) {
    return count.toString().padStart(2, "0");
  }

  function updateDashboardStats() {
    const stats = {
      total: events.length,
      upcoming: 0,
      thisWeek: 0,
      completed: 0,
    };

    events.forEach((event) => {
      const status = getEventStatus(event);
      if (status === "completed") {
        stats.completed += 1;
        return;
      }

      stats.upcoming += 1;
      if (status === "this-week" || status === "today") {
        stats.thisWeek += 1;
      }
    });

    $("#total-count").text(formatCount(stats.total));
    $("#upcoming-count").text(formatCount(stats.upcoming));
    $("#this-week-count").text(formatCount(stats.thisWeek));
    $("#completed-count").text(formatCount(stats.completed));
  }

  function applyFilters(event) {
    const status = getEventStatus(event);

    if (filters.category !== "all" && event.category !== filters.category) {
      return false;
    }

    if (filters.status !== "all" && status !== filters.status) {
      return false;
    }

    if (filters.text) {
      const text = filters.text.toLowerCase();
      const haystack = `${event.title} ${event.description} ${getCategoryLabel(event.category)}`.toLowerCase();
      return haystack.includes(text);
    }

    return true;
  }

  function resetFiltersToDefaults() {
    filters = { ...DEFAULT_FILTERS };
    $("#event-search").val("");
    $("#category-filter").val("all");
    $("#status-filter").val("all");
  }

  function renderEvents() {
    const $tbody = $("#events-body");
    const $emptyRow = $("#no-events-row");

    $tbody.find("tr").not($emptyRow).remove();

    const filteredEvents = events
      .slice()
      .sort((a, b) => a.dateTime - b.dateTime)
      .filter(applyFilters);

    if (!filteredEvents.length) {
      const message = events.length
        ? "No events match your filters just yet."
        : "No events added yet. Create your first mehfil!";
      $emptyRow.find("td").text(message);
      $emptyRow.removeClass("d-none");
    } else {
      $emptyRow.addClass("d-none");
    }

    filteredEvents.forEach((event) => {
      const status = getEventStatus(event);
      const $row = $("<tr>").attr("data-id", event.id);

      const $titleCell = $("<td>");
      const $title = $("<div>").addClass("fw-semibold mb-1").text(event.title);
      const $category = $("<span>")
        .addClass("badge-category")
        .text(getCategoryLabel(event.category));
      $titleCell.append($title, $category);

      const $descriptionCell = $("<td>").addClass("text-muted small");
      $descriptionCell.text(event.description);

      const $dateCell = $("<td>").text(formatDate(event.dateTime));
      const $timeCell = $("<td>").text(formatTime(event.dateTime));

      const $statusCell = $("<td>").append(createStatusBadge(status));

      const $actionsCell = $("<td>").addClass("text-end");
      const $actionGroup = $("<div>").addClass("btn-group");

      const $completeButton = $("<button>")
        .attr({ type: "button" })
        .addClass("btn btn-sm btn-outline-success btn-complete")
        .text(status === "completed" ? "Completed" : "Mark Completed")
        .prop("disabled", status === "completed");

      const $deleteButton = $("<button>")
        .attr({ type: "button" })
        .addClass("btn btn-sm btn-outline-danger btn-delete")
        .text("Remove");

      $actionGroup.append($completeButton, $deleteButton);
      $actionsCell.append($actionGroup);

      $row.append($titleCell, $descriptionCell, $dateCell, $timeCell, $statusCell, $actionsCell);
      $tbody.append($row);
    });

    updateDashboardStats();

    if (highlightEventId) {
      const $highlightedRow = $tbody.find(`tr[data-id="${highlightEventId}"]`);
      if ($highlightedRow.length) {
        const rowElement = $highlightedRow.get(0);
        $highlightedRow.addClass("row-flash");
        if (rowElement && typeof rowElement.scrollIntoView === "function") {
          rowElement.scrollIntoView({ behavior: "smooth", block: "center" });
        }

        setTimeout(() => {
          $highlightedRow.removeClass("row-flash");
        }, 2400);
      }

      highlightEventId = null;
    }
  }

  function resetForm($form) {
    $form[0].reset();
    $form.removeClass("was-validated");
  }

  function showToast(message, variant = "success") {
    const toastId = `toast-${Date.now()}`;
    const safeMessage = $("<div>").text(message).html();
    const $toast = $(
      `<div class="toast align-items-center text-bg-${variant} border-0" role="alert" aria-live="assertive" aria-atomic="true" id="${toastId}">
        <div class="d-flex">
          <div class="toast-body">${safeMessage}</div>
          <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
        </div>
      </div>`
    );

    const $container = $("#toast-container");
    $container.append($toast);
    const toast = new bootstrap.Toast($toast[0], { delay: 3200 });
    toast.show();

    $toast.on("hidden.bs.toast", function () {
      $(this).remove();
    });
  }

  function markEventCompleted(id) {
    const event = events.find((item) => item.id === id);
    if (!event || event.isManualCompleted) {
      return;
    }

    event.isManualCompleted = true;
    persistEvents();
    renderEvents();
    showToast("Event marked as completed. Mubarak ho!", "success");
  }

  function removeEvent(id) {
    const previousLength = events.length;
    events = events.filter((event) => event.id !== id);

    if (events.length === previousLength) {
      return;
    }

    persistEvents();
    renderEvents();
    showToast("Event removed from your dashboard.", "info");
  }

  function initEventForm() {
    const $form = $("#event-form");

    $form.on("submit", function (event) {
      event.preventDefault();
      event.stopPropagation();

      if (!this.checkValidity()) {
        $form.addClass("was-validated");
        showToast("Please fill in all required fields.", "danger");
        return;
      }

      const title = $("#event-title").val().trim();
      const description = $("#event-description").val().trim();
      const category = $("#event-category").val();
      const date = $("#event-date").val();
      const time = $("#event-time").val();

      const dateTime = new Date(`${date}T${time}`);
      if (Number.isNaN(dateTime.getTime())) {
        $form.addClass("was-validated");
        showToast("Please provide a valid date and time.", "danger");
        return;
      }

      const newEvent = {
        id: createEventId(),
        title,
        description,
        category,
        dateTime,
        isManualCompleted: false,
        createdAt: new Date().toISOString(),
      };

      events.push(newEvent);
      persistEvents();
      highlightEventId = newEvent.id;
      resetFiltersToDefaults();
      renderEvents();
      resetForm($form);
      showToast("Event added successfully!", "success");
    });
  }

  function initContactForm() {
    const $form = $("#contact-form");

    $form.on("submit", function (event) {
      event.preventDefault();
      event.stopPropagation();

      if (!this.checkValidity()) {
        $form.addClass("was-validated");
        return;
      }

      showToast("Shukriya! Our team will connect with you soon.", "info");
      resetForm($form);
    });
  }

  function initFilters() {
    $("#event-search").on("input", function () {
      filters.text = $(this).val().trim();
      renderEvents();
    });

    $("#category-filter").on("change", function () {
      filters.category = $(this).val();
      renderEvents();
    });

    $("#status-filter").on("change", function () {
      filters.status = $(this).val();
      renderEvents();
    });
  }

  function initRowActions() {
    $("#events-body")
      .on("click", ".btn-complete", function () {
        const id = $(this).closest("tr").data("id");
        markEventCompleted(id);
      })
      .on("click", ".btn-delete", function () {
        const id = $(this).closest("tr").data("id");
        removeEvent(id);
      });
  }

  function initYear() {
    $("#year").text(new Date().getFullYear());
  }

  $(function () {
    initStorage();
    events = loadEvents();
    seedSampleEvents();
    initEventForm();
    initContactForm();
    initFilters();
    initRowActions();
    initYear();
    renderEvents();
  });
})(jQuery);
