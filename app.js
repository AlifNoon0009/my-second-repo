const steps = [
  {
    id: "cpu",
    title: "Choose your processor",
    description:
      "Pick the brain of your machine. Whether you're rendering or raiding, these CPUs deliver elite frame times.",
    options: [
      {
        name: "Intel Core i9-14900K",
        tagline: "Flagship",
        description: "24 cores, 6.0 GHz Thermal Velocity Boost, best-in-class gaming FPS.",
        price: 639,
        highlight: "Esports favorite",
      },
      {
        name: "AMD Ryzen 9 7950X3D",
        tagline: "Creator",
        description: "3D V-Cache infused for cinematic renders and responsive multitasking.",
        price: 699,
        highlight: "3D V-Cache",
      },
      {
        name: "Intel Core i7-14700KF",
        tagline: "Balanced",
        description: "20 cores with outstanding price-to-performance for hybrid workloads.",
        price: 429,
        highlight: "Value pick",
      },
      {
        name: "AMD Ryzen 7 7800X3D",
        tagline: "Gamer",
        description: "8 cores tuned for pure gaming domination with whisper-quiet thermals.",
        price: 449,
        highlight: "Ultra efficient",
      },
    ],
  },
  {
    id: "gpu",
    title: "Select your graphics powerhouse",
    description:
      "Ray tracing? AI workloads? VR worlds? Choose the GPU that brings your visuals to life.",
    options: [
      {
        name: "NVIDIA RTX 4090",
        tagline: "Prodigy",
        description: "24GB GDDR6X, DLSS 3.5 frame generation, studio-certified drivers.",
        price: 1599,
        highlight: "4K + AI",
      },
      {
        name: "NVIDIA RTX 4080 Super",
        tagline: "4K Sweet Spot",
        description: "4th-gen Tensor cores and AV1 encoding for creators and streamers.",
        price: 999,
        highlight: "Creator ready",
      },
      {
        name: "AMD Radeon RX 7900 XTX",
        tagline: "Performance",
        description: "24GB GDDR6, FSR 3 fluid motion frames, displayport 2.1 futureproofing.",
        price: 999,
        highlight: "High refresh",
      },
      {
        name: "NVIDIA RTX 4070 Ti Super",
        tagline: "Efficiency",
        description: "QHD excellence with 16GB VRAM for modern titles and generative tasks.",
        price: 799,
        highlight: "Power thrifty",
      },
    ],
  },
  {
    id: "memory",
    title: "Lock in your memory kit",
    description:
      "RAM sets the tone for responsiveness. Pick the capacity and speed for your multitasking style.",
    options: [
      {
        name: "32GB DDR5-6000",
        tagline: "Dual Channel",
        description: "Low latency Expo/XMP kit tuned for performance gaming.",
        price: 169,
        highlight: "Sweet spot",
      },
      {
        name: "64GB DDR5-6400",
        tagline: "Creator",
        description: "Headroom for 8K timelines, heavy Chrome sessions, and VMs.",
        price: 329,
        highlight: "Creator favorite",
      },
      {
        name: "48GB DDR5-5600",
        tagline: "Balanced",
        description: "Intel-optimized kit blending capacity with strong latency numbers.",
        price: 229,
        highlight: "Hybrid boost",
      },
      {
        name: "96GB DDR5-5600",
        tagline: "Workstation",
        description: "For simulation labs, data sets, and extreme multitaskers.",
        price: 459,
        highlight: "Pro grade",
      },
    ],
  },
  {
    id: "storage",
    title: "Choose your storage layout",
    description:
      "Configure blistering NVMe storage for OS and projects, plus expand for libraries.",
    options: [
      {
        name: "2TB PCIe 5.0 NVMe SSD",
        tagline: "OS Drive",
        description: "Up to 12,000 MB/s sequential reads with active copper heatsink.",
        price: 339,
        highlight: "Blazing fast",
      },
      {
        name: "1TB + 4TB NVMe Combo",
        tagline: "Hybrid",
        description: "Boot drive plus spacious project disk with dynamic thermal guard.",
        price: 389,
        highlight: "Best seller",
      },
      {
        name: "4TB PCIe 4.0 NVMe SSD",
        tagline: "Library",
        description: "One massive partition for game libraries and media.",
        price: 449,
        highlight: "All-in-one",
      },
      {
        name: "2TB NVMe + 8TB HDD",
        tagline: "Archive",
        description: "Tiered storage for active projects and deep archives with cache.",
        price: 379,
        highlight: "Content vault",
      },
    ],
  },
  {
    id: "cooling",
    title: "Select the cooling vibe",
    description:
      "Keep temps under control with liquid or air artistry tuned for silent operation.",
    options: [
      {
        name: "360mm ARGB Liquid Loop",
        tagline: "Liquid",
        description: "Infinity-mirror pump cap with zero-rpm fan mode under 50°C.",
        price: 249,
        highlight: "Silent flow",
      },
      {
        name: "280mm LCD Liquid Cooler",
        tagline: "Display",
        description: "Customizable screen with live system stats and animated gifs.",
        price: 319,
        highlight: "Live data",
      },
      {
        name: "Dual Tower Air Cooler",
        tagline: "Airflow",
        description: "Ceramic-coated fins and magnetic levitation fans for near-silent push-pull.",
        price: 149,
        highlight: "Budget ace",
      },
      {
        name: "Custom Hardline Loop",
        tagline: "Showpiece",
        description: "Distro-plate, chromed fittings, and addressable lighting for showcases.",
        price: 599,
        highlight: "Gallery build",
      },
    ],
  },
];

const state = {
  activeStep: 0,
  selections: {},
};

const stepNumberEl = document.getElementById("step-number");
const stepTitleEl = document.getElementById("step-title");
const stepDescriptionEl = document.getElementById("step-description");
const optionsGridEl = document.getElementById("options-grid");
const progressBarEl = document.getElementById("progress-bar");
const summaryListEl = document.getElementById("summary-list");
const summaryTotalEl = document.getElementById("summary-total");
const toastEl = document.getElementById("toast");
const nextButton = document.getElementById("next-button");
const prevButton = document.getElementById("prev-button");
const heroCta = document.querySelector(".hero__cta");

heroCta?.addEventListener("click", () => {
  document.getElementById("builder")?.scrollIntoView({
    behavior: "smooth",
  });
});

document.querySelector(".hero__scroll")?.addEventListener("click", (event) => {
  event.preventDefault();
  document.getElementById("builder")?.scrollIntoView({
    behavior: "smooth",
  });
});

prevButton.addEventListener("click", () => {
  if (state.activeStep > 0) {
    state.activeStep -= 1;
    render();
  }
});

nextButton.addEventListener("click", () => {
  const currentStep = steps[state.activeStep];
  if (!state.selections[currentStep.id]) {
    showToast(`Choose an option to continue.`);
    bounceButton(nextButton);
    return;
  }

  if (state.activeStep < steps.length - 1) {
    state.activeStep += 1;
    render();
  } else {
    celebrateBuild();
  }
});

function bounceButton(button) {
  button.classList.add("is-bouncing");
  setTimeout(() => button.classList.remove("is-bouncing"), 600);
}

function render() {
  const currentStep = steps[state.activeStep];
  const stepNumber = String(state.activeStep + 1).padStart(2, "0");

  stepNumberEl.textContent = stepNumber;
  stepTitleEl.textContent = currentStep.title;
  stepDescriptionEl.textContent = currentStep.description;
  progressBarEl.style.width = `${((state.activeStep + 1) / steps.length) * 100}%`;

  optionsGridEl.innerHTML = "";
  currentStep.options.forEach((option) => {
    const isSelected = state.selections[currentStep.id]?.name === option.name;
    const card = document.createElement("article");
    card.className = `option-card ${isSelected ? "option-card--selected" : ""}`;
    card.tabIndex = 0;
    card.innerHTML = `
      <div class="option-card__header">
        <span class="option-card__title">${option.name}</span>
        <span class="option-card__badge">${option.highlight}</span>
      </div>
      <p class="option-card__meta">${option.description}</p>
      <div class="option-card__footer">
        <span class="option-card__price">$${option.price}</span>
      </div>
      <button class="option-card__select" type="button">Select ${option.tagline}</button>
    `;

    const selectButton = card.querySelector(".option-card__select");
    selectButton.addEventListener("click", () => selectOption(currentStep.id, option));
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectOption(currentStep.id, option);
      }
    });

    card.style.animation = `slide-up 500ms var(--transition) both ${Math.random() * 0.25 + 0.05}s`;
    optionsGridEl.appendChild(card);
  });

  prevButton.style.visibility = state.activeStep === 0 ? "hidden" : "visible";
  nextButton.textContent = state.activeStep === steps.length - 1 ? "Finalize build" : "Next";

  renderSummary();
}

function selectOption(stepId, option) {
  state.selections = {
    ...state.selections,
    [stepId]: option,
  };
  render();
  showToast(`${option.name} locked in`);
}

function renderSummary() {
  summaryListEl.innerHTML = "";
  let total = 0;

  steps.forEach((step) => {
    const selection = state.selections[step.id];
    if (selection) {
      total += selection.price;
      const item = document.createElement("li");
      item.className = "summary__item";
      item.innerHTML = `
        <span class="summary__label">${step.title}</span>
        <span class="summary__value">${selection.name} · $${selection.price}</span>
      `;
      summaryListEl.appendChild(item);
    }
  });

  summaryTotalEl.textContent = `$${total.toLocaleString()}`;
}

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("toast--visible");
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => {
    toastEl.classList.remove("toast--visible");
  }, 2200);
}

function celebrateBuild() {
  const config = steps.map((step) => state.selections[step.id]);
  if (config.some((selection) => !selection)) {
    showToast("Complete each step to finalize your rig.");
    return;
  }

  const total = config.reduce((sum, part) => sum + part.price, 0);
  showToast(`Build finalized! Total: $${total.toLocaleString()}`);

  const celebration = document.createElement("div");
  celebration.className = "celebration";
  celebration.innerHTML = `
    <div class="celebration__content">
      <h3>Mission complete</h3>
      <p>Your custom rig is specced and ready for checkout.</p>
      <button class="builder__button" type="button">Send build summary</button>
    </div>
  `;

  document.body.appendChild(celebration);
  setTimeout(() => celebration.classList.add("celebration--visible"), 10);

  celebration
    .querySelector("button")
    .addEventListener("click", () => {
      celebration.classList.remove("celebration--visible");
      setTimeout(() => celebration.remove(), 400);
    });
}

render();
