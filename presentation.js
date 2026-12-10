const deck = document.querySelector("#deck");
const slides = [...deck.querySelectorAll(".slide")];
const links = [...document.querySelectorAll(".slide-nav a")];
const stage = document.querySelector("#model-figure");
const stageFrame = stage.querySelector(".model-frame");
const stageHeader = stage.querySelector(".model-head");
const stageFooter = stage.querySelector(".model-footer");
const modelTitle = document.querySelector("#model-title");
const modelKey = document.querySelector("#model-key");
const modelStatus = document.querySelector("#model-status");
const modelStats = document.querySelector("#model-stats");
const network = stage.querySelector(".network");
const prevSlide = document.querySelector("#prev-slide");
const nextSlide = document.querySelector("#next-slide");
const slideCount = document.querySelector("#slide-count");
const sceneViews = [...stage.querySelectorAll("[data-scenes]")];
const modelIcon = document.querySelector("#model-icon");
const modelSummary = document.querySelector("#model-summary");
const loadMeter = document.querySelector("#load-meter");
const nextEvent = document.querySelector("#next-event");
const resetEvent = document.querySelector("#reset-demo");
const eventTitle = document.querySelector("#event-title");
const eventDetail = document.querySelector("#event-detail");
const day = document.querySelector("#day");
const received = document.querySelector("#received");
const gap = document.querySelector("#gap");
const gapLabel = document.querySelector("#gap-label");
const timeline = [...document.querySelectorAll(".timeline li")];
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const format = new Intl.NumberFormat("fa-IR");
const number = amount => format.format(amount);
const tons = amount => number(amount) + " تن";
const order = 100;
const backupCapacity = 30;
const days = [0, 2, 3, 4];

const scenes = {
  chain: ["جریان کارخانه و زنجیرهٔ فولاد", "جریان مواد", "تمرکز شبیه‌سازی بر تأمین مواد تا دریافت در کارخانه است.", "supply", "", "layers"],
  model: ["مسیر تأمین ورودی", "ثبت سفارش", "تأمین ب مواد اولیه را به کارخانه می‌رساند. پشتیبان محصول آماده مستقیماً به مرکز توزیع وصل است.", "order", "سفارش خرید", "layers"],
  events: ["ترتیب رویدادهای سفارش", "", "", "material", "", "clock"],
  equation: ["روابط شبیه‌سازی", "", "", "material", "", "file"],
  demo: ["ردیابی سفارش ۱۰۰ تنی", "", "", "order", "", "layers"],
  python: ["چرخهٔ سفارش در SimPy", "", "", "material", "", "file"],
  repo: ["نقشهٔ فایل‌های پروژه", "", "", "material", "", "folder"],
  experiment: ["نمونهٔ فرضی دریافت مواد", "", "", "material", "", "chart"]
};

let active = -1;
let pendingSlide = null;
let pendingTimer;
let step = 0;
let wheelUsed = false;
let wheelSum = 0;
let wheelTimer;
let fingerStart;
let stageAnimations = [];

function cancelStageAnimations() {
  stageAnimations.forEach(animation => animation.cancel());
  stageAnimations = [];
}

motion.addEventListener("change", () => {
  if (motion.matches) cancelStageAnimations();
});

function describeStage(title, key, status, flow, label) {
  modelTitle.textContent = title;
  modelKey.textContent = label || key;
  modelStatus.textContent = status;
  stage.dataset.flow = flow;
  modelKey.parentElement.hidden = !modelKey.textContent;

  for (const animation of network.getAnimations({ subtree: true })) {
    animation.currentTime = 0;
    animation.play();
  }
}

function renderDemo() {
  const initial = Number(document.querySelector("input[name=fulfillment]:checked").value);
  const dueGap = order - initial;
  const backup = Math.min(backupCapacity, dueGap);
  const finalGap = dueGap - backup;
  const delivered = step === 0 ? 0 : initial + (step === 3 ? backup : 0);

  const events = [
    {
      title: "سفارش ثبت شد",
      detail: "کارخانه ۱۰۰ تن سفارش می‌دهد. موعد دریافت روز سوم است.",
      flow: "order",
      label: "سفارش ۱۰۰ تن"
    },
    {
      title: dueGap ? "کسری آشکار شد" : "سفارش کامل رسید",
      detail: dueGap
        ? tons(initial) + " دریافت شد. کارخانه برای " + tons(backup) + " از تأمین ب سفارش جبرانی می‌دهد."
        : "تمام ۱۰۰ تن در روز دوم دریافت شد.",
      flow: initial ? "material" : "zero",
      label: initial ? "تحویل " + tons(initial) : "عدم تحویل"
    },
    {
      title: dueGap ? "موعد رسید" : "موعد بدون کسری",
      detail: dueGap
        ? "تا لحظهٔ موعد، " + tons(dueGap) + " کسری داریم. محمولهٔ جبرانی هنوز در راه است."
        : "تمام سفارش پیش از موعد در کارخانه دریافت شده است.",
      flow: dueGap ? "wait" : "complete",
      label: dueGap ? "محمولهٔ جبرانی در راه" : "تحویل به‌موقع"
    },
    {
      title: backup ? "محمولهٔ جبرانی رسید" : "سفارش بسته شد",
      detail: !backup
        ? "سفارش در روز دوم کامل شده است."
        : tons(backup) + " از تأمین ب رسید. " + (finalGap ? tons(finalGap) + " هنوز باقی‌ مانده است." : "سفارش یک روز پس از موعد کامل شد."),
      flow: backup ? "backup" : "complete",
      label: backup ? "دریافت جبرانی " + tons(backup) : "تحویل به‌موقع"
    }
  ];
  const event = events[step];
  modelStats.dataset.step = step;
  eventTitle.textContent = event.title;
  eventDetail.textContent = event.detail;
  day.textContent = "روز " + number(days[step]);
  received.textContent = tons(delivered);
  loadMeter.setAttribute("aria-valuenow", delivered);
  loadMeter.style.setProperty("--original", (step === 0 ? 0 : initial) + "%");
  loadMeter.style.setProperty("--recovery", (step === 3 ? backup : 0) + "%");
  gapLabel.textContent = step >= 2 ? "کسری در موعد" : "ماندهٔ سفارش";
  gap.textContent = tons(step >= 2 ? dueGap : order - delivered);
  nextEvent.setAttribute("aria-disabled", step === days.length - 1);

  timeline.forEach((point, index) => {
    if (index === step) point.setAttribute("aria-current", "step");
    else point.removeAttribute("aria-current");
  });

  if (slides[active]?.id === "demo") {
    describeStage("ردیابی سفارش ۱۰۰ تنی", event.flow === "order" ? "مسیر سفارش" : "مسیر محموله", event.title, event.flow, event.label);
  }
}

function activate(index, updateAddress = true) {
  if (index === active) return;
  const shift = Math.sign(index - active);
  const previousFrame = active >= 0 && !motion.matches
    ? stageFrame.getBoundingClientRect()
    : null;
  cancelStageAnimations();
  active = index;
  const current = slides[active];
  document.body.dataset.scene = current.id;
  current.style.setProperty("--slide-offset", 12 * shift + "px");
  slides.forEach((slide, position) => {
    slide.inert = index !== position;
    slide.classList.toggle("is-active", index === position);
  });
  links.forEach((link, position) => {
    if (index === position) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  prevSlide.setAttribute("aria-disabled", active === 0);
  nextSlide.setAttribute("aria-disabled", active === slides.length - 1);
  slideCount.textContent = number(active + 1) + " از " + number(slides.length);
  modelStats.hidden = current.id !== "demo";
  modelSummary.hidden = current.id !== "chain" && current.id !== "model";
  stageFooter.hidden = !["chain", "model", "demo"].includes(current.id);
  for (const view of sceneViews) {
    view.hidden = !view.dataset.scenes.split(" ").includes(current.id);
  }
  modelIcon.className = "glyph " + scenes[current.id][5];
  if (current.id === "demo") renderDemo();
  else describeStage(...scenes[current.id]);
  if (previousFrame) resizeStageFrame(previousFrame, shift);
  if (updateAddress && location.protocol !== "file:" && location.hash !== "#" + current.id) {
    history.replaceState(null, "", "#" + current.id);
  }
}

function resizeStageFrame(previousFrame, shift) {
  const frame = stageFrame.getBoundingClientRect();
  if (!frame.height || !previousFrame.height) return;
  const centerDelta = previousFrame.top + previousFrame.height / 2 - frame.top - frame.height / 2;
  const heightRatio = previousFrame.height / frame.height;
  const easing = "cubic-bezier(.22,.74,.24,1)";
  if (Math.abs(heightRatio - 1) > .005 || Math.abs(centerDelta) > 1) {
    stageAnimations.push(stageFrame.animate([
      { transform: "translateY(" + centerDelta + "px) scaleY(" + heightRatio + ")" },
      { transform: "none" }
    ], { duration: 460, easing }));
  }
  for (const layer of [stageHeader, ...sceneViews, stageFooter]) {
    if (layer.hidden) continue;
    stageAnimations.push(layer.animate([
      { opacity: .34, transform: "translateY(" + 9 * shift + "px)" },
      { opacity: 1, transform: "none" }
    ], { duration: 345, delay: 48, easing, fill: "backwards" }));
  }
}

function goTo(index, { instant = false, updateAddress = true } = {}) {
  const target = Math.min(slides.length - 1, Math.max(0, index));
  clearTimeout(pendingTimer);
  pendingSlide = target;
  activate(target, updateAddress);
  const destination = deck.clientHeight * target;
  const immediate = instant || motion.matches || Math.abs(deck.scrollTop - destination) < 2;
  deck.scrollTo({ top: destination, behavior: immediate ? "instant" : "smooth" });
  if (immediate) pendingSlide = null;
  else {
    pendingTimer = setTimeout(() => {
      if (pendingSlide === null) return;
      deck.scrollTo({ top: destination, behavior: "instant" });
      pendingSlide = null;
    }, 850);
  }
}

function getHashSlide() {
  return Math.max(0, slides.findIndex(slide => "#" + slide.id === location.hash));
}

deck.addEventListener("scroll", () => {
  if (!deck.clientHeight) return;
  const position = deck.scrollTop / deck.clientHeight;
  const nearest = Math.min(slides.length - 1, Math.max(0, Math.round(position)));
  if (pendingSlide === null) activate(nearest);
  else if (Math.abs(position - pendingSlide) < .002) {
    pendingSlide = null;
    clearTimeout(pendingTimer);
  }
}, { passive: true });

addEventListener("hashchange", () => goTo(getHashSlide(), { updateAddress: false }));
const resize = new ResizeObserver(() => goTo(Math.max(0, active), { instant: true, updateAddress: false }));
resize.observe(deck);

for (const link of [...links, document.querySelector(".brand")]) {
  link.addEventListener("click", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    goTo(slides.findIndex(slide => "#" + slide.id === link.hash));
  });
}
document.querySelectorAll("[data-goto]").forEach(button => button.addEventListener("click", () => {
  goTo(slides.findIndex(slide => slide.id === button.dataset.goto));
  nextSlide.focus({ preventScroll: true });
}));
prevSlide.addEventListener("click", () => { if (active > 0) goTo(active - 1); });
nextSlide.addEventListener("click", () => { if (active < slides.length - 1) goTo(active + 1); });

addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.target.closest("input, textarea, select, [contenteditable]")) return;
  const forward = ["ArrowDown", "ArrowLeft", "PageDown"];
  const backward = ["ArrowUp", "ArrowRight", "PageUp"];
  if (event.key === " " && event.target.closest("button, a")) return;
  const destinations = { Home: 0, End: slides.length - 1 };
  let target = destinations[event.key];
  if (forward.includes(event.key) || event.key === " ") target = active + 1;
  if (backward.includes(event.key)) target = active - 1;
  if (typeof target !== "number") return;
  event.preventDefault();
  goTo(target);
});

document.querySelector(".presentation").addEventListener("wheel", event => {
  if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY) || !event.deltaY) return;
  const content = event.target.closest(".slide-content, .exhibit");
  if (content && content.scrollHeight > content.clientHeight + 2) {
    const canScroll = event.deltaY > 0
      ? content.scrollTop + content.clientHeight < content.scrollHeight - 2
      : content.scrollTop > 2;
    if (canScroll) return;
  }
  if (event.cancelable) event.preventDefault();
  clearTimeout(wheelTimer);
  wheelTimer = setTimeout(() => {
    wheelSum = 0;
    wheelUsed = false;
  }, 200);
  if (wheelUsed) return;
  const scale = event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? deck.clientHeight : 1;
  wheelSum += event.deltaY * scale;
  if (Math.abs(wheelSum) < 21) return;
  wheelUsed = true;
  goTo(active + Math.sign(wheelSum));
}, { passive: false });

stage.addEventListener("touchstart", event => {
  if (event.touches.length === 1) fingerStart = event.touches[0].clientY;
}, { passive: true });
stage.addEventListener("touchend", event => {
  if (fingerStart === undefined) return;
  const distance = fingerStart - event.changedTouches[0].clientY;
  fingerStart = undefined;
  if (Math.abs(distance) > 48) goTo(active + Math.sign(distance));
}, { passive: true });
stage.addEventListener("touchcancel", () => { fingerStart = undefined; }, { passive: true });

nextEvent.addEventListener("click", () => {
  if (step === days.length - 1) return;
  step += 1;
  renderDemo();
});
function resetDemo() {
  step = 0;
  renderDemo();
}
resetEvent.addEventListener("click", resetDemo);
document.querySelectorAll("input[name=fulfillment]").forEach(input => input.addEventListener("change", resetDemo));

const libraryDetails = {
  numpy: "در <bdi>suppliers.py</bdi> تحقق و زمان تحویل را نمونه‌گیری می‌کنیم. فایل‌های آزمایش بذر و سناریوها را تنظیم می‌کنند.",
  simpy: "در <bdi>orders.py</bdi> چرخهٔ سفارش و موعد را پیاده می‌کنیم. در <bdi>suppliers.py</bdi> زمان تحویل و ظرفیت تأمین‌کننده را مدل می‌کنیم.",
  pandas: "در فایل‌های آزمایش، رویدادها را به جدول تبدیل می‌کنیم و شاخص‌های هر تکرار را در <bdi>results/tables/</bdi> می‌نویسیم.",
  pyomo: "فایل‌های <bdi>optimization/</bdi> مدل ریاضی را می‌سازند. <bdi>pareto.py</bdi> آزمایش سود و انتشار را هدایت می‌کند.",
  pytest: "تست‌ها کنترل می‌کنند که دریافت از مقدار سفارش و خرید جبرانی از ظرفیت آزاد عبور نکند."
};
const libraryButtons = [...document.querySelectorAll("[data-library]")];
const files = [...document.querySelectorAll("#repo-grid [data-tools]")];
const repoDescription = document.querySelector("#repo-description");

function highlightLibrary(library) {
  for (const button of libraryButtons) {
    button.setAttribute("aria-pressed", button.dataset.library === library);
  }
  for (const file of files) {
    const matches = file.dataset.tools.split(" ").includes(library);
    if (matches) file.dataset.match = library;
    else delete file.dataset.match;
  }
  repoDescription.innerHTML = libraryDetails[library];
}
for (const button of libraryButtons) {
  button.addEventListener("click", () => highlightLibrary(button.dataset.library));
}
highlightLibrary("simpy");

const full = document.querySelector("#fullscreen");
full.setAttribute("aria-label", "تمام‌صفحه");
if (!document.fullscreenEnabled) full.hidden = true;
full.addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    full.hidden = true;
  }
});
document.addEventListener("fullscreenchange", () => {
  const title = document.fullscreenElement ? "خروج از تمام‌صفحه" : "تمام‌صفحه";
  full.setAttribute("aria-label", title);
  full.querySelector("span").textContent = title;
});

if ("scrollRestoration" in history) history.scrollRestoration = "manual";
goTo(getHashSlide(), { instant: true });
