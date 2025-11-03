(function ($) {
  const events = [];

  function renderEvents(filterText = "") {
    const $tbody = $("#events-body");
    $tbody.empty();

    const filtered = events.filter((event) => {
      if (!filterText) return true;
      const text = `${event.title} ${event.description}`.toLowerCase();
      return text.includes(filterText.toLowerCase());
    });

    if (!filtered.length) {
      $tbody.append(
        '<tr class="text-center text-muted"><td colspan="5">No events found.</td></tr>'
      );
      updateDashboardStats();
      return;
    }

    filtered
      .sort((a, b) => new Date(a.dateTime) - new Date(b.dateTime))
      .forEach((event) => {
        const date = event.dateTime.toLocaleDateString(undefined, {
          year: "numeric",
          month: "short",
          day: "numeric",
        });
        const time = event.dateTime.toLocaleTimeString(undefined, {
          hour: "2-digit",
          minute: "2-digit",
        });
        const statusBadge = getStatusBadge(event.dateTime);
        $tbody.append(`
          <tr>
            <td class="fw-semibold">${event.title}</td>
            <td>${event.description}</td>
            <td>${date}</td>
            <td>${time}</td>
            <td>${statusBadge}</td>
          </tr>
        `);
      });

    updateDashboardStats();
  }

  function getStatusBadge(date) {
    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    if (date < startOfToday) {
      return '<span class="badge rounded-pill text-bg-secondary badge-status">Completed</span>';
    }

    const eventDay = new Date(date);
    const diffTime = eventDay - now;
    const diffDays = diffTime / (1000 * 60 * 60 * 24);

    if (diffDays <= 7) {
      return '<span class="badge rounded-pill text-bg-warning badge-status">This Week</span>';
    }

    return '<span class="badge rounded-pill text-bg-success badge-status">Upcoming</span>';
  }

  function updateDashboardStats() {
    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    const completed = events.filter((event) => event.dateTime < startOfToday);
    const upcoming = events.filter((event) => event.dateTime >= startOfToday);
    const thisWeek = events.filter((event) => {
      const diff = event.dateTime - startOfToday;
      return diff >= 0 && diff <= 7 * 24 * 60 * 60 * 1000;
    });

    $("#completed-count").text(`${completed.length} ${completed.length === 1 ? "Event" : "Events"}`);
    $("#upcoming-count").text(`${upcoming.length} ${upcoming.length === 1 ? "Event" : "Events"}`);
    $("#this-week-count").text(`${thisWeek.length} ${thisWeek.length === 1 ? "Event" : "Events"}`);
  }

  function resetForm($form) {
    $form[0].reset();
    $form.removeClass("was-validated");
  }

  function showToast(message, type = "success") {
    const toastId = `toast-${Date.now()}`;
    const $toast = $(`
      <div class="toast align-items-center text-bg-${type} border-0" role="alert" aria-live="assertive" aria-atomic="true" id="${toastId}">
        <div class="d-flex">
          <div class="toast-body">${message}</div>
          <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
        </div>
      </div>
    `);

    const $toastContainer = $("#toast-container");
    $toastContainer.append($toast);
    const toast = new bootstrap.Toast($toast[0], { delay: 3000 });
    toast.show();

    $toast.on("hidden.bs.toast", function () {
      $(this).remove();
    });
  }

  function initFormValidation() {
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
      const date = $("#event-date").val();
      const time = $("#event-time").val();

      const dateTime = new Date(`${date}T${time}`);
      if (Number.isNaN(dateTime.getTime())) {
        $form.addClass("was-validated");
        showToast("Please provide a valid date and time.", "danger");
        return;
      }

      events.push({
        title,
        description,
        dateTime,
      });

      renderEvents($("#event-search").val());
      resetForm($form);
      showToast("Event added successfully!");
    });
  }

  function initSearch() {
    $("#event-search").on("input", function () {
      renderEvents($(this).val());
    });
  }

  function initContactForm() {
    $("#contact-form").on("submit", function (event) {
      event.preventDefault();
      showToast("Thanks for reaching out! We'll respond soon.", "info");
      this.reset();
    });
  }

  function initYear() {
    $("#year").text(new Date().getFullYear());
  }

  function ensureToastContainer() {
    if (!$("#toast-container").length) {
      $("body").append('<div class="toast-container position-fixed bottom-0 end-0 p-3" id="toast-container"></div>');
    }
  }

  $(function () {
    ensureToastContainer();
    initFormValidation();
    initSearch();
    initContactForm();
    initYear();
    renderEvents();
  });
})(jQuery);
