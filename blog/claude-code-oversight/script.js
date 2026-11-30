const contents = document.querySelector(".contents");
const progress = contents.querySelector(".reading-progress");
const percentage = contents.querySelector(".contents-percentage");
const indicator = contents.querySelector(".contents-indicator");
const items = [...contents.querySelectorAll("a")].map((link) => ({
  link,
  target: document.getElementById(link.hash.slice(1)),
  parent: link.closest(".contents-group")?.querySelector(":scope > a"),
}));

let activeItem;
let requestedItem;
let requestedPosition;
let frame = 0;

function setActive(item) {
  if (activeItem === item) return;

  activeItem?.link.classList.remove("is-active");
  activeItem?.link.removeAttribute("aria-current");
  activeItem?.parent?.classList.remove("is-parent-active");

  item.link.classList.add("is-active");
  item.link.setAttribute("aria-current", "location");
  if (item.parent !== item.link) {
    item.parent?.classList.add("is-parent-active");
  }
  activeItem = item;
}

function updateReadingState() {
  frame = 0;

  const viewportHeight = window.innerHeight;
  const scrollLimit = Math.max(0, document.documentElement.scrollHeight - viewportHeight);
  const position = Math.min(scrollLimit, Math.max(0, window.scrollY));
  const fraction = scrollLimit ? position / scrollLimit : 0;

  if (contents.offsetWidth) updateActiveItem(position, scrollLimit, viewportHeight);

  document.documentElement.style.setProperty("--reading-progress", fraction);
  const percent = String(Math.round(fraction * 100));
  if (progress.getAttribute("aria-valuenow") !== percent) {
    progress.setAttribute("aria-valuenow", percent);
    percentage.textContent = `${percent}%`;
  }
}

function updateActiveItem(position, scrollLimit, viewportHeight) {
  const readingLine = Math.min(250, viewportHeight * .32);
  let current = items[0];
  for (const item of items) {
    if (item.target.getBoundingClientRect().top > readingLine) break;
    current = item;
  }

  // References may never reach the reading line on a tall screen.
  if (scrollLimit > 0 && scrollLimit - position <= 2) current = items[items.length - 1];

  // A fragment near the bottom can share its scroll position with a later heading.
  if (requestedPosition !== undefined && Math.abs(position - requestedPosition) > 2) {
    requestedItem = undefined;
    requestedPosition = undefined;
  }
  if (requestedItem) {
    const { target } = requestedItem;
    const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
    const destination = Math.min(scrollLimit, Math.max(0, target.getBoundingClientRect().top + position - margin));
    if (Math.abs(position - destination) <= 2) {
      current = requestedItem;
      requestedPosition = position;
    }
  }

  const { link } = current;
  const center = link.offsetTop + link.offsetHeight / 2;
  indicator.style.setProperty("--indicator-center", `${center}px`);
  indicator.hidden = false;
  setActive(current);
}

function scheduleUpdate() {
  if (!frame) frame = requestAnimationFrame(updateReadingState);
}

function readFragment() {
  requestedItem = items.find(({ link }) => link.hash === window.location.hash);
  requestedPosition = undefined;
  scheduleUpdate();
}

if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(scheduleUpdate);
  for (const { target } of items) observer.observe(target);
}

// Scroll events also track fast jumps across headings and keep the progress rail in step.
window.addEventListener("scroll", scheduleUpdate, { passive: true });
window.addEventListener("resize", scheduleUpdate);
window.addEventListener("hashchange", readFragment);
contents.addEventListener("click", (event) => {
  if (event.target.closest("a")?.hash === window.location.hash) readFragment();
});
readFragment();
