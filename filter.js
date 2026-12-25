(() => {
  "use strict";
  if (document.getElementById("avf-panel")) return;

  const LEVELS = [50, 45, 40, 35, 30, 25, 20, 15, 10, 5];
  const KEY = "alzaCouponFilterV1";
  const BENEFIT_KEY = "alzaCouponBenefitOnlyV1";
  const HIDDEN = "avf-hidden";
  const CODE = /\bVYPRODEJ(50|45|40|35|30|25|20|15|10|5)CZ\b/gi;

  let selected = new Set();
  let benefitOnly = false;
  let benefitSort = false;
  let benefitButton, benefitBadgeCount, benefitSortButton;
  const SORT_CLASS = "avf-benefit-order";
  const SORT_PROPERTY = "--avf-benefit-order";
  let styledCards = new Set();
  let fallbackSort = null;
  let panel, root, stats, hint, more, moreFive, stop, allButton;
  const chips = new Map();
  const presets = new Map();
  let scheduled = false;
  let ready = false;
  let loading = false;
  let stopRequested = false;
  let loadMessage = "";
  let catalogButton, catalogStatus, catalogProgress, catalogSection;
  let batch = null;
  let cardCache = new WeakMap();
  const MIN_REQUEST_GAP = 1000;
  const POLL_INTERVAL = 125;
  const STABLE_TIME = 250;
  const CARD_SELECTOR = ".js-box[data-id], .box[data-code], .js-box";
  const numberFormat = new Intl.NumberFormat("cs-CZ");

  function normalize(values) {
    return new Set(Array.isArray(values) ? values.filter(v => LEVELS.includes(v)) : []);
  }

  function boxes() {
    return document.querySelector("#boxes, .js-boxes");
  }

  function cards(list = boxes()) {
    if (!list) return [];
    const direct = Array.from(list.children).filter(el => el.matches(".js-box[data-id], .box[data-code], .js-box"));
    return direct.length ? direct : Array.from(list.querySelectorAll(".js-box[data-id], .box[data-code]"))
      .filter(el => !el.parentElement.closest(".js-box[data-id], .box[data-code]"));
  }

  function discounts(card) {
    const found = new Set();
    for (const node of card.querySelectorAll("[data-coupon-code], .coupon-block__label--code")) {
      const value = node.getAttribute("data-coupon-code") || node.textContent || "";
      for (const match of value.matchAll(CODE)) found.add(Number(match[1]));
    }
    return found;
  }

  function benefitLabel(card) {
    // Match the actual price-box title on this product, not arbitrary product text.
    for (const header of card.querySelectorAll('.ads-pb__header, [data-slot="pb-title"]')) {
      const label = (header.textContent || "").replace(/\s+/g, " ").trim();
      if (/^Benefit\s+Sleva\b/i.test(label)) return label;
    }
    return "";
  }

  function benefitPercent(label) {
    // Match the magnitude, not the signed price reduction or the coupon code.
    // Alza uses e.g. "Benefit Sleva -38 %" (including NBSP and comma decimals).
    const match = label.match(/^Benefit\s+Sleva\s*[-−–—]?\s*(\d{1,3}(?:[.,]\d+)?)\s*%/i);
    if (!match) return null;
    const value = Number(match[1].replace(",", "."));
    return Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
  }

  function clearStyledCards(keep = new Set()) {
    for (const card of styledCards) {
      if (keep.has(card)) continue;
      card.classList.remove(SORT_CLASS);
      card.style.removeProperty(SORT_PROPERTY);
    }
    styledCards = keep;
  }

  function sameOrder(a, b) {
    return a.length === b.length && a.every((card, i) => card === b[i]);
  }

  // In case Alza uses a legacy non-flex/grid layout, remember the site's
  // native order and move existing DOM nodes only while no batch is running.
  function nativeOrder(state, current) {
    const currentSet = new Set(current);
    const previousSet = new Set(state.applied);
    const known = current.filter(card => previousSet.has(card));
    if (!sameOrder(known, state.applied.filter(card => currentSet.has(card)))) {
      return current; // the website itself reordered or replaced the list
    }
    return state.native.filter(card => currentSet.has(card)).concat(current.filter(card => !previousSet.has(card)));
  }

  function placeCards(parent, current, desired) {
    if (sameOrder(current, desired)) return;
    const set = new Set(current);
    let index = 0;
    // Keep every non-product child in its original slot, including text
    // nodes, ads, headings or lazy-load markers. Move, never clone, products.
    const all = Array.from(parent.childNodes).map(node => set.has(node) ? desired[index++] : node);
    let anchor = null;
    for (let i = all.length - 1; i >= 0; i--) {
      const node = all[i];
      if (node.nextSibling !== anchor) parent.insertBefore(node, anchor);
      anchor = node;
    }
  }

  function restoreFallback() {
    if (!fallbackSort) return;
    const state = fallbackSort;
    fallbackSort = null;
    if (!state.parent.isConnected) return;
    const current = Array.from(state.parent.children).filter(el => el.matches(CARD_SELECTOR));
    const original = nativeOrder(state, current);
    placeCards(state.parent, current, original);
  }

  function applyBenefitSort(items) {
    const current = items.map(item => item.card);
    const parent = current[0]?.parentElement;
    const supported = !!parent && current.every(card => card.parentElement === parent);
    if (!benefitSort || !supported) {
      clearStyledCards();
      restoreFallback();
      return supported ? "" : "Tento výpis nelze bezpečně seřadit.";
    }
    if (fallbackSort && fallbackSort.parent !== parent) restoreFallback();

    // CSS order leaves Alza's DOM untouched, so its native append routine
    // can keep working even while the visual ordering is active.
    const display = getComputedStyle(parent).display;
    const cssOrder = /(?:^|[- ])(?:flex|grid)(?:$| )/.test(display);
    if (cssOrder) {
      restoreFallback();
      const keep = new Set(current);
      clearStyledCards(keep);
      for (const { card, percent } of items) {
        const order = String(percent === null ? 0 : -Math.round(percent * 1000) - 1);
        if (card.style.getPropertyValue(SORT_PROPERTY) !== order) card.style.setProperty(SORT_PROPERTY, order);
        if (!card.classList.contains(SORT_CLASS)) card.classList.add(SORT_CLASS);
      }
      return "";
    }

    clearStyledCards();
    if (loading) {
      restoreFallback();
      return "Řazení Benefit se použije po dokončení nebo pozastavení načítání.";
    }
    const original = fallbackSort ? nativeOrder(fallbackSort, current) : current;
    const values = new Map(items.map(item => [item.card, item.percent ?? -1]));
    // Stable sort over the native order: ties and unknown percentages keep
    // their original relative position.
    const desired = original.slice().sort((a,b) => values.get(b) - values.get(a));
    placeCards(parent, current, desired);
    fallbackSort = { parent, native: original, applied: desired };
    return "";
  }

  function couponMatches(levels, requireCoupon = false) {
    const values = Array.from(levels);
    return selected.size === 0
      ? !requireCoupon || values.length > 0
      : values.some(level => selected.has(level));
  }

  function productMatches(levels, benefit) {
    return couponMatches(levels, benefitOnly) && (!benefitOnly || !!benefit);
  }

  function isSalePage() {
    const path = location.pathname.toLowerCase();
    return path.includes("mega-vyprodej") || /(?:^|\/)e50(?:[-.]|$)/.test(path);
  }

  function getMore() {
    const candidate = document.querySelector("#loadmoreInner .js-button-more, .loadmoreInner .js-button-more, .js-button-more");
    if (!candidate || !candidate.isConnected || candidate.getAttribute("aria-disabled") === "true"
        || candidate.matches(":disabled, .disabled") || candidate.getClientRects().length === 0) return null;
    return candidate;
  }

  function totalProducts() {
    const text = document.querySelector("#lblNumberItem, #lblNumberItem0 .numberItem")?.textContent || "";
    return Number(text.replace(/[^0-9]/g, "")) || 0;
  }

  function hasNextPage() {
    const pager = document.querySelector("#pagerbottom, .cpager.bottom");
    const link = pager?.querySelector('a.next, a[aria-label="Další stránka"]');
    return !!(link && link.isConnected && link.getAttribute("aria-disabled") !== "true" &&
      !link.matches(".disabled, :disabled"));
  }

  function cardInfo(card) {
    let info = cardCache.get(card);
    if (!info) {
      const benefit = benefitLabel(card);
      info = { card, levels: discounts(card), benefit, percent: benefitPercent(benefit) };
      cardCache.set(card, info);
    }
    return info;
  }

  function equalSet(a, b) {
    return a.size === b.size && Array.from(a).every(x => b.has(x));
  }

  function setSelection(values) {
    selected = normalize(values);
    render();
    chrome.storage.local.set({ [KEY]: Array.from(selected) }).catch(() => {});
  }

  function setBenefit(value) {
    benefitOnly = !!value;
    render();
    chrome.storage.local.set({ [BENEFIT_KEY]: benefitOnly }).catch(() => {});
  }

  function makePanel() {
    panel = document.createElement("section");
    panel.id = "avf-panel";
    panel.setAttribute("aria-label", "Filtr výprodejových kupónů");
    root = panel.attachShadow({ mode: "open" });
    root.innerHTML = `
      <style>
        :host { font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #17212b; font-size: 13px; line-height: 1.4; }
        *, *::before, *::after { box-sizing: border-box; }
        .wrap { background: #fff; border: 1px solid #dce5df; border-radius: 12px; padding: 14px 16px; box-shadow: 0 2px 6px #213c2810; }
        .head, .actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
        .head { justify-content: space-between; margin-bottom: 12px; }
        .heading { display: flex; align-items: center; gap: 9px; font-size: 16px; font-weight: 750; }
        .symbol { display: inline-grid; place-items: center; color: white; background: #167747; border-radius: 7px; width: 27px; height: 27px; font-size: 16px; font-weight: 800; }
        .stats { font-variant-numeric: tabular-nums; color: #53645a; font-size: 12px; text-align: right; }
        .chips { display: grid; grid-template-columns: repeat(auto-fit, minmax(74px, 1fr)); gap: 7px; }
        button { font: inherit; cursor: pointer; border: 1px solid #dce4df; color: #223b2c; background: #f7faf8; border-radius: 7px; min-height: 34px; padding: 6px 11px; font-weight: 650; transition: background .12s, border-color .12s; }
        button:hover:not(:disabled) { background: #e8f4ec; border-color: #8dbba0; }
        button:focus-visible { outline: 2px solid #23834e; outline-offset: 2px; }
        button:disabled { cursor: default; opacity: .48; }
        button[hidden] { display: none !important; }
        .chip { display: flex; align-items: center; justify-content: center; gap: 4px; padding: 7px 4px; white-space: nowrap; }
        .chip span { font-size: 11px; font-weight: 500; color: #68786d; font-variant-numeric: tabular-nums; }
        button[aria-pressed="true"] { border-color: #167747; background: #167747; color: white; }
        button[aria-pressed="true"]:hover:not(:disabled) { background: #11633b; }
        button[aria-pressed="true"] span { color: #e0f3e7; }
        .actions { margin-top: 11px; }
        .benefit { background: #fff8e8; border-color: #e8ca91; color: #825717; white-space: nowrap; }
        .benefit:hover:not(:disabled) { background: #fff0cf; border-color: #d3a454; }
        .benefit[aria-pressed="true"] { background: #946016; border-color: #946016; color: white; }
        .benefit[aria-pressed="true"]:hover:not(:disabled) { background: #80510e; }
        .benefit-sort { background: #fffaf0; color: #825717; border-color: #e8ca91; white-space: nowrap; }
        .benefit-sort[aria-pressed="true"] { background: #946016; border-color: #946016; color: white; }
        .benefit-sort[aria-pressed="true"]:hover:not(:disabled) { background: #80510e; }
        .benefit-count { font-size: 11px; font-weight: 500; margin-left: 4px; font-variant-numeric: tabular-nums; }
        .grow { flex: 1; }
        .more { background: #fff; }
        .stop { background: #fff3f0; border-color: #eac5bd; color: #993e2d; }
        .hint { margin: 9px 0 0; color: #68786d; font-size: 12px; }
        .hint.empty { color: #9c4c18; font-weight: 600; }
        .catalog-start { background: #e8f4ec; border-color: #9bc4aa; }
        .catalog-section { margin-top: 12px; padding: 12px; background: #f7faf8; border: 1px solid #dce5df; border-radius: 9px; }
        .catalog-section[hidden], progress[hidden] { display: none !important; }
        .catalog-status { color: #53645a; font-size: 12px; }
        progress { display: block; width: 100%; height: 9px; margin: 8px 0; accent-color: #167747; }
        @media (max-width: 500px) { .wrap { padding: 11px; } .chips { grid-template-columns: repeat(5, 1fr); } .chip { font-size: 12px; } .chip span { font-size: 10px; } }
      </style>
      <div class="wrap">
        <div class="head">
          <div class="heading"><span class="symbol" aria-hidden="true">%</span>Filtr výprodejových kupónů</div>
          <div class="stats" role="status" aria-live="polite"></div>
        </div>
        <div class="chips" role="group" aria-label="Výše slevy podle kupónu"></div>
        <div class="actions">
          <button type="button" class="all" aria-pressed="true" title="Zrušit výběr procent; Benefit filtr zůstává samostatný">Vše</button>
          <button type="button" data-preset="30" aria-pressed="false">30 % a více</button>
          <button type="button" data-preset="40" aria-pressed="false">40 % a více</button>
          <button type="button" class="benefit" aria-pressed="false" title="Pouze produkty s výprodejovým kupónem a zároveň označením Benefit Sleva">S extra Benefit slevou <span class="benefit-count" aria-hidden="true">0</span></button>
          <button type="button" class="benefit-sort" aria-pressed="false" title="Seřadit načtené produkty podle výše Benefit slevy od nejvyšší. Dalším kliknutím obnovíte původní pořadí.">Řadit Benefit ↓</button>
          <span class="grow"></span>
          <button type="button" class="more" data-load="1">Načíst další</button>
          <button type="button" class="more" data-load="5">Načíst až 5×</button>
          <button type="button" class="stop" hidden>Zastavit načítání</button>
          <button type="button" class="catalog-start">Načíst vše</button>
        </div>
        <p class="hint" role="status"></p>
        <section class="catalog-section" hidden>
          <div class="catalog-status" role="status" aria-live="polite"></div>
          <progress hidden value="0" max="1" aria-label="Průběh načítání katalogu"></progress>
        </section>
      </div>`;
    stats = root.querySelector(".stats");
    hint = root.querySelector(".hint");
    more = root.querySelector('[data-load="1"]');
    moreFive = root.querySelector('[data-load="5"]');
    stop = root.querySelector(".stop");
    allButton = root.querySelector(".all");
    benefitButton = root.querySelector(".benefit");
    benefitBadgeCount = root.querySelector(".benefit-count");
    benefitButton.addEventListener("click", () => setBenefit(!benefitOnly));
    benefitSortButton = root.querySelector(".benefit-sort");
    benefitSortButton.addEventListener("click", () => {
      benefitSort = !benefitSort;
      render();
    });
    catalogButton = root.querySelector(".catalog-start");
    catalogSection = root.querySelector(".catalog-section");
    catalogStatus = root.querySelector(".catalog-status");
    catalogProgress = root.querySelector("progress");
    catalogButton.addEventListener("click", () => loadBatch(Infinity));
    root.addEventListener("keydown", event => {
      if (event.key === "Escape" && loading) {
        event.preventDefault();
        event.stopPropagation();
        requestStop();
      }
    });
    allButton.addEventListener("click", () => setSelection([]));
    root.querySelectorAll("[data-preset]").forEach(button => {
      const min = Number(button.dataset.preset);
      const values = LEVELS.filter(v => v >= min);
      presets.set(min, { button, values });
      button.addEventListener("click", () => setSelection(equalSet(selected, new Set(values)) ? [] : values));
    });
    more.addEventListener("click", () => loadBatch(1));
    moreFive.addEventListener("click", () => loadBatch(5));
    stop.addEventListener("click", requestStop);
    const chipContainer = root.querySelector(".chips");
    for (const level of LEVELS) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "chip";
      button.dataset.percent = String(level);
      button.setAttribute("aria-pressed", "false");
      button.title = "VYPRODEJ" + level + "CZ";
      button.append(document.createTextNode(level + " %"));
      const count = document.createElement("span");
      count.textContent = "0";
      count.setAttribute("aria-hidden", "true");
      button.append(count);
      button.addEventListener("click", () => {
        const next = new Set(selected);
        if (next.has(level)) next.delete(level);
        else next.add(level);
        setSelection(Array.from(next));
      });
      chipContainer.append(button);
      chips.set(level, { button, count });
    }
  }

  function updateFilterControls(counts, benefitCount) {
    for (const [level, { button, count }] of chips) {
      const pressed = selected.has(level);
      button.setAttribute("aria-pressed", String(pressed));
      count.textContent = String(counts[level]);
      button.setAttribute("aria-label", level + " %, " + counts[level] + " načtených produktů");
    }
    allButton.setAttribute("aria-pressed", String(selected.size === 0));
    benefitButton.setAttribute("aria-pressed", String(benefitOnly));
    benefitSortButton.setAttribute("aria-pressed", String(benefitSort));
    benefitBadgeCount.textContent = numberFormat.format(benefitCount);
    benefitButton.setAttribute("aria-label", "S extra Benefit slevou, " + benefitCount + " odpovídajících produktů");
    for (const { button, values } of presets.values()) {
      button.setAttribute("aria-pressed", String(equalSet(selected, new Set(values))));
    }
  }

  function ensurePanel(list) {
    if (!panel) makePanel();
    if (list && (panel.parentElement !== list.parentElement || panel.nextElementSibling !== list)) list.before(panel);
  }

  function requestStop() {
    if (!loading) return;
    stopRequested = true;
    loadMessage = "Načítání se pozastaví po dokončení aktuálního kroku.";
    render();
  }

  function renderProgress(count, total) {
    const active = !!batch;
    catalogSection.hidden = !active;
    if (!active) return;
    const prefix = numberFormat.format(count) +
      (total ? " z cca " + numberFormat.format(total) : "") + " načtených produktů";
    const steps = batch.done ? " · " + batch.done + " dalších načtení" : "";
    let eta = "";
    if (loading && batch.max === Infinity && batch.done >= 3 && count > batch.initialCount && total > count) {
      const rate = (count - batch.initialCount) / Math.max(1, Date.now() - batch.startedAt);
      const seconds = Math.ceil((total - count) / rate / 1000);
      eta = " Odhad zbývající doby: " +
        (seconds >= 60 ? Math.ceil(seconds / 60) + " min." : seconds + " s.");
    }
    catalogStatus.textContent = prefix + steps + ". " + loadMessage + eta +
      (loading ? " Neměňte řazení ani filtry Alzy." : "");
    catalogProgress.hidden = !total && !loading;
    if (total) {
      catalogProgress.max = Math.max(total, count, 1);
      catalogProgress.value = count;
    } else {
      catalogProgress.removeAttribute("value");
    }
  }

  function render() {
    if (!ready) return;
    const list = boxes();
    if (!list) {
      clearStyledCards();
      restoreFallback();
      panel?.remove();
      if (!loading) batch = null;
      return;
    }
    const items = cards(list).map(cardInfo);
    // A legacy-layout fallback may temporarily change DOM order. Compare
    // the native first card instead so our own sort does not reset progress.
    const originalFirst = fallbackSort && fallbackSort.parent === items[0]?.card.parentElement
      ? nativeOrder(fallbackSort, items.map(item => item.card))[0] : items[0]?.card;
    // Prevent stale progress after normal category changes, sorting or paging.
    if (!loading && batch && (batch.list !== list ||
        batch.path !== location.pathname || items.length < batch.lastCount ||
        (items.length && batch.firstKey !== cardKey(originalFirst)))) {
      batch = null;
      loadMessage = "";
    }
    const counts = Object.fromEntries(LEVELS.map(level => [level, 0]));
    let benefitCount = 0, couponCount = 0, shown = 0;
    for (const { levels, benefit } of items) {
      if (levels.size) couponCount++;
      if (benefit && couponMatches(levels, true)) benefitCount++;
      if (!benefitOnly || benefit) for (const level of levels) counts[level]++;
    }
    // Only show the filter in the campaign or where a relevant coupon exists.
    if (!isSalePage() && !couponCount) {
      for (const { card } of items) card.classList.remove(HIDDEN);
      clearStyledCards();
      restoreFallback();
      panel?.remove();
      return;
    }
    ensurePanel(list);
    for (const { card, levels, benefit } of items) {
      const match = productMatches(levels, benefit);
      if (card.classList.contains(HIDDEN) === match) card.classList.toggle(HIDDEN, !match);
      if (match) shown++;
    }
    updateFilterControls(counts, benefitCount);
    stats.textContent = `Zobrazeno ${shown} z ${items.length} načtených`;
    const available = !!getMore();
    more.disabled = loading || !available;
    moreFive.disabled = loading || !available;
    catalogButton.disabled = loading || !available;
    catalogButton.textContent = loading && batch?.max === Infinity
      ? "Načítám vše…" : batch?.paused && available ? "Pokračovat v načítání" : "Načíst vše";
    stop.hidden = !loading;
    stop.disabled = stopRequested;
    stop.textContent = "Pozastavit načítání";
    hint.classList.toggle("empty", (selected.size > 0 || benefitOnly) && shown === 0 && !loading);
    hint.textContent = (selected.size > 0 || benefitOnly) && shown === 0
      ? benefitOnly ? "Mezi načtenými produkty není odpovídající kombinace kupónu a Benefit slevy. Zkuste načíst další nebo změnit filtr."
        : "Mezi načtenými produkty není vybraný kupón. Zkuste načíst další nebo změnit filtr."
      : "Počty platí pro načtené produkty. Filtr zůstane aktivní při stránkování.";
    // Existing coupons and Benefit intersection are unaffected by sorting.
    const sortNote = applyBenefitSort(items);
    if (benefitSort && sortNote) hint.textContent += " " + sortNote;
    renderProgress(items.length, totalProducts());
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(() => {
      scheduled = false;
      render();
    }, 100);
  }

  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  const cardKey = card => card && (card.getAttribute("data-id") || card.getAttribute("data-code") || card);

  async function waitForAppend(before, previousCount, path) {
    const deadline = Date.now() + 18000;
    let lastKeys = null, stableSince = 0;
    while (Date.now() < deadline) {
      await pause(POLL_INTERVAL);
      if (location.pathname !== path) return false;
      const current = cards();
      const keys = current.map(cardKey);
      const currentKeys = new Set(keys);
      const added = keys.some(key => !before.has(key));
      // Native 'load more' must preserve the previous cards and append new ones.
      if (added && current.length > previousCount && Array.from(before).every(key => currentKeys.has(key))) {
        if (!lastKeys || keys.length !== lastKeys.length || keys.some((key,i) => key !== lastKeys[i])) {
          lastKeys = keys;
          stableSince = Date.now();
        } else if (Date.now() - stableSince >= STABLE_TIME) return true;
      } else {
        lastKeys = null;
        stableSince = 0;
      }
    }
    return false;
  }

  async function loadBatch(max) {
    if (loading || !getMore()) return;
    // Legacy-layout fallback restores Alza's actual native sequence before
    // clicking the load-more control. CSS ordering needs no restoration.
    restoreFallback();
    const list = boxes();
    const initial = cards(list);
    if (!list || !initial.length) return;
    loading = true;
    stopRequested = false;
    batch = { max, initialCount: initial.length, done: 0, startedAt: Date.now(),
      list, path: location.pathname, lastCount: initial.length, firstKey: cardKey(initial[0]), paused: false };
    let failed = false, navigated = false, lastClickAt = 0, exhausted = false;
    try {
      while (batch.done < max && !stopRequested) {
        const remaining = lastClickAt ? MIN_REQUEST_GAP - (Date.now() - lastClickAt) : 0;
        if (remaining > 0) await pause(remaining);
        if (stopRequested) break;
        if (location.pathname !== batch.path || boxes() !== batch.list) { navigated = true; break; }
        let control = getMore();
        // After the new cards appear Alza may still be updating the button.
        if (!control && hasNextPage()) {
          const deadline = Date.now() + 2000;
          while (!stopRequested && !control && Date.now() < deadline) {
            await pause(POLL_INTERVAL);
            control = getMore();
          }
        }
        if (stopRequested) break;
        if (location.pathname !== batch.path || boxes() !== batch.list) { navigated = true; break; }
        if (!control) { exhausted = true; break; }
        const previous = cards();
        // Don't continue another catalog if the user sorted/filtered/replaced the old list.
        if (previous.length < batch.lastCount || cardKey(previous[0]) !== batch.firstKey) {
          navigated = true;
          break;
        }
        const before = new Set(previous.map(cardKey));
        loadMessage = max === Infinity
          ? `Načítám další produkty (${batch.done + 1}. krok)…`
          : `Načítám další produkty (${batch.done + 1}/${max})…`;
        render();
        lastClickAt = Date.now();
        // Exactly the same native "Načíst další" control for all three buttons.
        control.click();
        if (!await waitForAppend(before, previous.length, batch.path)) {
          failed = true;
          break;
        }
        batch.done++;
        const current = cards();
        batch.list = boxes();
        batch.lastCount = current.length;
        batch.firstKey = cardKey(current[0]);
        render();
      }
    } catch (error) {
      console.warn("Alza coupon filter: native loading stopped.", error);
      failed = true;
    } finally {
      loading = false;
      const count = cards().length;
      const total = totalProducts();
      batch.paused = max === Infinity && stopRequested && !failed && !navigated;
      loadMessage = failed
        ? "Další produkty se nepodařilo načíst. Načítání bylo zastaveno; dosavadní karty zůstávají na stránce."
        : navigated
          ? "Výpis Alzy se změnil. Načítání bylo ukončeno."
          : stopRequested
            ? "Načítání pozastaveno. Již načtené produkty zůstávají na stránce."
            : exhausted || !getMore()
              ? (total && count >= total ? "Počet načtených produktů odpovídá počtu Alzy."
                : hasNextPage() || (total && count < total)
                  ? "Alza již nenabízí průběžné načtení dalších karet. Výpis nemusí obsahovat celý katalog."
                  : "Alza již nenabízí další produkty k načtení.")
              : `Hotovo: ${batch.done}× načteny další produkty.`;
      stopRequested = false;
      // Preserve progress after a full run / pause; a changed list is handled by render().
      if (navigated || failed) {
        batch.list = boxes();
        batch.path = location.pathname;
        const current = cards();
        batch.firstKey = current.length ? cardKey(current[0]) : null;
        batch.lastCount = current.length;
      }
      render();
    }
  }

  // Invalidate only the metadata of cards whose contents changed. Appending
  // thousands of cards does not require querying the coupon markup of old cards.
  const observer = new MutationObserver(records => {
    if (!records) cardCache = new WeakMap(); // also supports a full refresh
    else for (const record of records) {
      const element = record.target.nodeType === 1 ? record.target : record.target.parentElement;
      const card = element?.closest?.(CARD_SELECTOR);
      if (card) cardCache.delete(card);
    }
    // The batch already refreshes the counts following each successful append.
    // Avoid re-running filtering on every unrelated animation/mutation mid-load.
    if (!loading) schedule();
  });
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["data-coupon-code", "data-slot", "aria-disabled", "data-id", "data-code"]
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || (!changes[KEY] && !changes[BENEFIT_KEY])) return;
    if (changes[KEY]) selected = normalize(changes[KEY].newValue);
    if (changes[BENEFIT_KEY]) benefitOnly = changes[BENEFIT_KEY].newValue === true;
    schedule();
  });
  chrome.storage.local.get([KEY, BENEFIT_KEY]).then(result => {
    selected = normalize(result[KEY]);
    benefitOnly = result[BENEFIT_KEY] === true;
  }).catch(() => {}).finally(() => {
    ready = true;
    render();
  });
})();
