    "use strict";

    function initUpdateBanner() {
      if (!HOSTED) return;
      const banner = document.getElementById("update-banner");
      if (!banner) return;
      const button = banner.querySelector("button"), workers = navigator.serviceWorker;
      let checking = false;

      async function checkVersion() {
        if (!navigator.onLine) { banner.hidden = true; return; }
        if (checking) return;
        checking = true;
        try {
          const response = await fetch("./version.json", { cache: "no-store" });
          const version = response.ok ? (await response.json())?.version : null;
          banner.hidden = !navigator.onLine || typeof version !== "string" || !version || version === VERSION;
        } catch (_) { banner.hidden = true; }
        finally { checking = false; }
      }

      async function updateWorker() {
        const registration = await workers?.getRegistration();
        if (!registration) return;
        await registration.update();
        if (!registration.installing && !registration.waiting) return;
        registration.waiting?.postMessage({ type: "SKIP_WAITING" });
        await new Promise(resolve => workers.addEventListener("controllerchange", resolve, { once: true }));
      }

      button.addEventListener("click", async () => {
        button.disabled = true;
        persistSave();
        let timer;
        try {
          await Promise.race([updateWorker(), new Promise(resolve => { timer = setTimeout(resolve, 2000); })]);
        } catch (_) { /* Перезагружаем, даже если обновить воркер не удалось. */ }
        finally { clearTimeout(timer); location.reload(); }
      });

      workers?.addEventListener("controllerchange", checkVersion);
      document.addEventListener("visibilitychange", () => { if (!document.hidden) checkVersion(); });
      window.addEventListener("focus", checkVersion);
      window.addEventListener("offline", checkVersion);
      setInterval(checkVersion, 60000);
      checkVersion();
    }
    document.addEventListener("DOMContentLoaded", initUpdateBanner);

    let overlayPress = null, suppressClick = false, lastCloseAt = -Infinity, pointerDownAfterClose = false;

    function lockOverlayInput() {
      suppressClick = true;
      overlayPress = null;
    }

    function noteOverlayClosed() {
      lastCloseAt = performance.now();
      pointerDownAfterClose = false;
    }

    function overlayPressTarget(el) {
      return el?.closest("button, #skill-shade, #artifact-find-overlay") ?? (el === ui.showcaseOverlay ? el : null);
    }

    function handleOverlayInput(event) {
      const { type, target, pointerId, clientX: x, clientY: y } = event;
      if (type === "click" && ((!pointerDownAfterClose && performance.now() - lastCloseAt < 600) || suppressClick)) {
        suppressClick = false;
        // Нативная активация с клавиатуры не продолжает жест указателя.
        if (!event.isTrusted || event.detail || event.pointerType) {
          event.preventDefault(); event.stopImmediatePropagation(); return;
        }
      }
      if (type === "pointerdown" || type === "click") {
        const button = target.closest?.(".overlay") && overlayPressTarget(target);
        if (type === "pointerdown") {
          suppressClick = false;
          pointerDownAfterClose = true;
          if (event.isPrimary && event.button === 0) overlayPress = button && !button.matches(":disabled, .skill-node") ? { button, pointerId, x, y } : null;
          return;
        }
        if (!button || button.matches(".skill-node")) return;
        event.preventDefault(); event.stopImmediatePropagation();
        // Keyboard and assistive tech still activate native buttons via click.
        if (!event.detail && !event.pointerType && !button.matches(":disabled")) button.dispatchEvent(new Event("overlaypress", { bubbles: true }));
        return;
      }
      if (!overlayPress || overlayPress.pointerId !== pointerId) return;
      const { button, x: startX, y: startY } = overlayPress;
      if (type === "pointermove" && Math.hypot(x - startX, y - startY) <= 12) return;
      overlayPress = null;
      if (type === "pointerup" && button.isConnected && !button.matches(":disabled") && !button.closest("[inert]")) button.dispatchEvent(new Event("overlaypress", { bubbles: true }));
    }

    function cancelVisual(el) {
      visualMotions.get(el)?.cancel();
      visualMotions.delete(el);
      el.style.willChange = "";
    }

    function animateVisual(el, frames, duration, delay = 0, spring = false, onFinish) {
      cancelVisual(el);
      if (reduceMotion) { onFinish?.(); return null; }
      el.style.willChange = frames.some(frame => frame.transform) ? "transform, opacity" : "opacity";
      const animation = el.animate(frames, {
        duration: typeof duration === "string" ? parseFloat(motionStyle.getPropertyValue(duration)) : duration,
        delay, easing: motionStyle.getPropertyValue(spring ? "--ease-spring" : "--ease-out").trim(), fill: "both"
      });
      visualMotions.set(el, animation);
      animation.finished.then(() => {
        if (visualMotions.get(el) !== animation) return;
        visualMotions.delete(el); el.style.willChange = "";
        onFinish?.(); animation.cancel();
      }).catch(() => {
        if (visualMotions.get(el) === animation) { visualMotions.delete(el); el.style.willChange = ""; }
      });
      return animation;
    }

    function cascadeDelay(index) {
      return index < 8 ? index * 25 : 0;
    }

    function revealItem(el, delay = 0) {
      cancelVisual(el);
      const style = getComputedStyle(el), resting = style.transform, opacity = style.opacity;
      animateVisual(el, [{ opacity: 0, transform: (resting === "none" ? "" : resting + " ") + "translateY(10px)" }, { opacity, transform: resting }], 300, delay);
    }

    function revealContents(el) {
      if (reduceMotion || el === ui.offlineOverlay || el === ui.prestigeOverlay || el === ui.settingsOverlay || el.id === "expedition-overlay") return;
      if (el === ui.artifactFindOverlay) {
        revealArtifactFind();
      } else if (el === ui.findOverlay) {
        animateVisual(ui.findStone, [{ opacity: 0, transform: "scale(0.9) rotate(-4deg)" }, { opacity: 1, transform: "none" }], 300, 0, true);
        revealItem(ui.findCard.querySelector(".find-info"), 60);
        [...ui.findCard.querySelectorAll("button")].filter(button => !button.closest("[hidden]")).forEach((button, index) => revealItem(button, 120 + cascadeDelay(index)));
        if (!ui.cutTitle.hidden) revealItem(ui.cutTitle, 60);
        if (!ui.cutHelp.hidden) revealItem(ui.cutHelp, 120);
      } else if (el === ui.treeOverlay) {
        revealItem(ui.treeWorld.querySelector(".tree-hub"));
        skillNodes.forEach((button, id) => {
          const point = nodeLayout.get(id), delay = Math.min(175, Math.hypot(point.x - 450, point.y - 450) * 0.35);
          revealItem(button, delay);
        });
        [...ui.treeLabels.children].forEach((label, index) => revealItem(label, cascadeDelay(index)));
      } else {
        const items = el === ui.museumOverlay ? ui.museumGrid.children : el === ui.achievementsOverlay ? ui.achievementGrid.children : el === ui.artifactsOverlay ? ui.artifactsGrid.children : el === ui.workshopOverlay ? ui.workshopGrid.children : ui.showcaseSlots.children;
        [...items].forEach((item, index) => {
          const delay = cascadeDelay(index);
          revealItem(item, delay);
          const shine = item.querySelector(".museum-shine");
          if (shine) animateVisual(shine, [{ opacity: 0, transform: "translateX(-110%)" }, { opacity: 0.7, offset: 0.35 }, { opacity: 0, transform: "translateX(110%)" }], 420, delay + 160);
        });
      }
    }

    function revealArtifactFind() {
      const orbit = ui.artifactOrbit.getBoundingClientRect(), scene = ui.scene.getBoundingClientRect();
      const origin = artifactOrigin || { x: scene.left + sceneWidth / 2, y: scene.top + sceneHeight * 0.49 };
      const dx = origin.x - orbit.left - orbit.width / 2, dy = origin.y - orbit.top - orbit.height / 2;
      const start = `translate(${dx}px, ${dy}px) scale(0.005)`;
      animateVisual(ui.artifactHalo, [{ opacity: 0, transform: start }, { opacity: 1, transform: "none" }], 400);
      animateVisual(ui.artifactSymbol, [{ opacity: 0, transform: "scale(0.6) rotate(-8deg)" }, { opacity: 1, transform: "none" }], 600, 50, true);
      ui.artifactOrbit.querySelectorAll(".artifact-ring").forEach((ring, index) => {
        animateVisual(ring, [{ opacity: 0.8, transform: start }, { opacity: 0, transform: `scale(${1.4 + index * 0.35})` }], 950, index * 130);
      });
      ui.artifactOrbit.querySelectorAll(".artifact-spark").forEach(spark => { cancelVisual(spark); spark.remove(); });
      for (let i = 0; i < 20; i++) {
        const angle = i / 20 * Math.PI * 2, radius = 110 + Math.random() * 80;
        const spark = document.createElement("span"); spark.className = "artifact-spark"; ui.artifactOrbit.append(spark);
        animateVisual(spark, [{ opacity: 1, transform: "scale(0.3)" },
          { opacity: 0, transform: `translate(${Math.cos(angle) * radius}px, ${Math.sin(angle) * radius}px) rotate(${i * 18}deg) scale(0.15)` }], 750 + Math.random() * 350, 80, false, () => spark.remove());
      }
      if (!ui.artifactChip.hidden) revealItem(ui.artifactChip);
      [ui.artifactName, ui.artifactFindOverlay.querySelector(".artifact-kind"), ui.artifactDescription, ui.artifactEffect,
        ui.artifactUpgrade, ui.artifactFindOverlay.querySelector(".artifact-level-block"), ui.collectArtifact]
        .filter(el => !el.hidden).forEach((el, index) => revealItem(el, 110 + index * 30));
    }

    function syncScreenShade() {
      const visible = screens.some(el => !el.hidden);
      if (ui.shade.classList.contains("visible") !== visible) {
        const opacity = getComputedStyle(ui.shade).opacity;
        ui.shade.classList.toggle("visible", visible);
        animateVisual(ui.shade, [{ opacity }, { opacity: visible ? 1 : 0 }], visible ? 200 : "--dur-out");
      }
      document.body.classList.toggle("screen-open", visible || screens.some(el => el.classList.contains("is-closing")));
    }

    function openScreen(el) {
      lockOverlayInput();
      const panel = el.firstElementChild, leaving = el.classList.contains("is-closing");
      const start = leaving ? { opacity: getComputedStyle(panel).opacity, transform: getComputedStyle(panel).transform } : { opacity: 0, transform: "translateY(14px) scale(0.985)" };
      el.hidden = false; el.inert = false; el.setAttribute("aria-hidden", "false");
      el.classList.remove("is-closing"); el.classList.add("is-open");
      if (el !== ui.offlineOverlay) screens.forEach(other => {
        if (other !== el && other !== ui.offlineOverlay && !other.hidden) closeScreen(other, true);
      });
      if (el === ui.treeOverlay) { scaleSkillTree(); resetSkillTree(true); treeLineElapsed = reduceMotion ? 0.4 : 0; drawTreeLines(); }
      animateVisual(panel, [start, { opacity: 1, transform: "none" }], "--dur-in", 0, true, positionAchievementToasts);
      revealContents(el); syncModalState();
    }

    function closeScreen(el, fast = false) {
      if (el.hidden && !el.classList.contains("is-closing")) return;
      noteOverlayClosed();
      if (el === ui.treeOverlay) { closeSkillSheet(true, false); clearTreePointers(); treeTween = null; }
      const panel = el.firstElementChild, style = getComputedStyle(panel);
      const start = { opacity: style.opacity, transform: style.transform };
      if (el.contains(document.activeElement)) document.activeElement.blur();
      el.hidden = true; el.inert = true; el.setAttribute("aria-hidden", "true");
      el.classList.remove("is-open"); el.classList.add("is-closing");
      animateVisual(panel, [start, { opacity: 0, transform: "translateY(14px) scale(0.985)" }], fast ? "--dur-fast" : "--dur-out", 0, false, () => {
        el.classList.remove("is-closing"); syncScreenShade();
      });
      syncModalState();
    }

    function openSettings() {
      if (worldPaused()) return;
      renderAutoSellSettings();
      openScreen(ui.settingsOverlay); ui.settingsOverlay.scrollTop = 0;
      ui.closeSettings.focus({ preventScroll: true });
    }

    function renderAutoSellSettings() {
      const section = document.createElement("fieldset");
      section.className = "settings-autosell"; section.disabled = !stats.autoSellUnlocked;
      section.innerHTML = `<legend>${t("settings.autoSellTitle")}</legend><p>${t("settings.autoSellRarities")}</p><div class="autosell-chips"></div>`;
      const chips = section.lastElementChild;
      for (const id of rarityOrder) {
        const { label, color } = CONFIG.rarities[id], chip = document.createElement("label"), input = document.createElement("input");
        chip.className = "autosell-chip"; chip.style.setProperty("--rarity", color);
        input.type = "checkbox"; input.checked = saveState.autoSellFilter[id];
        input.addEventListener("change", () => { saveState.autoSellFilter[id] = input.checked; persistSave(); });
        chip.append(input, label); chips.append(chip);
      }
      if (section.disabled) {
        const hint = document.createElement("p"); hint.className = "autosell-hint";
        hint.textContent = t("settings.unlockAutoSell");
        section.append(hint);
      }
      ui.settingsOverlay.querySelector(".settings-autosell")?.remove();
      ui.settingsOverlay.querySelector(".settings-saves").before(section);
    }

    function closeSettings() {
      closeScreen(ui.settingsOverlay); ui.openSettings.focus({ preventScroll: true });
    }

    document.getElementById("tutorial-restart").addEventListener("overlaypress", () => {
      closeSettings(); window.MineTutorial?.restart();
    });

    function snapshotFindPanel() {
      if (findGhost && !reduceMotion && !ui.findOverlay.hidden && Number(getComputedStyle(findGhost).opacity) > Number(getComputedStyle(ui.findCard).opacity)) return;
      if (findGhost) { cancelVisual(findGhost); findGhost.remove(); findGhost = null; }
      if (reduceMotion || ui.findOverlay.hidden) return;
      const rect = ui.findCard.getBoundingClientRect(), clone = ui.findCard.cloneNode(true);
      const sourceCanvases = ui.findCard.querySelectorAll("canvas");
      clone.querySelectorAll("canvas").forEach((canvas, index) => canvas.getContext("2d").drawImage(sourceCanvases[index], 0, 0));
      const sourceElements = ui.findCard.querySelectorAll("*");
      clone.querySelectorAll("*").forEach((el, index) => {
        el.removeAttribute("id"); el.style.willChange = "";
        if (visualMotions.has(sourceElements[index])) {
          const style = getComputedStyle(sourceElements[index]);
          el.style.opacity = style.opacity; el.style.transform = style.transform;
        }
      });
      clone.removeAttribute("id");
      clone.removeAttribute("role"); clone.removeAttribute("aria-modal"); clone.removeAttribute("aria-labelledby");
      clone.classList.add("screen-ghost"); clone.setAttribute("aria-hidden", "true"); clone.inert = true;
      Object.assign(clone.style, { left: rect.left + "px", top: rect.top + "px", width: ui.findCard.offsetWidth + "px", height: ui.findCard.offsetHeight + "px", opacity: "0", transform: `scale(${rect.width / ui.findCard.offsetWidth})`, willChange: "" });
      ui.findOverlay.append(clone); findGhost = clone;
      animateVisual(clone, [{ opacity: getComputedStyle(ui.findCard).opacity }, { opacity: 0 }], "--dur-fast", 0, false, () => {
        clone.remove(); if (findGhost === clone) findGhost = null;
      });
    }

    function flashGlow(el, duration = 220) {
      if (reduceMotion) return;
      let glow = el.querySelector(":scope > .micro-glow");
      if (!glow) { glow = document.createElement("span"); glow.className = "micro-glow"; glow.setAttribute("aria-hidden", "true"); el.append(glow); }
      animateVisual(glow, [{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 0 }], duration);
    }

    function pulseChip(el) {
      animateVisual(el.querySelector(".showcase-glyph"), [{ transform: "scale(1)", opacity: 0.8 }, { transform: "scale(1.16)", opacity: 1, offset: 0.4 }, { transform: "scale(1)", opacity: 1 }], 260);
      flashGlow(el, 260);
    }

    function tapRipple(point) {
      if (reduceMotion) return;
      const ripple = document.createElement("span"); ripple.className = "tap-ripple"; ripple.setAttribute("aria-hidden", "true");
      ripple.style.left = point.x + "px"; ripple.style.top = point.y + "px"; ui.stage.append(ripple);
      animateVisual(ripple, [{ transform: "translate(-50%, -50%) scale(0.2)", opacity: 0.65 }, { transform: "translate(-50%, -50%) scale(1.6)", opacity: 0 }], 250, 0, false, () => ripple.remove());
    }

    function flashEdge(color) {
      if (reduceMotion) return;
      ui.findEdge.style.setProperty("--flash", color);
      animateVisual(ui.findEdge, [{ opacity: 1 }, { opacity: 0 }], 550);
    }

    function animateBanner(el, text) {
      setMessage(el, text); el.classList.add("visible");
      animateVisual(el, [
        { opacity: 0, transform: "translate(-50%, 8px) scale(0.9)" },
        { opacity: 1, transform: "translate(-50%, 0) scale(1)", offset: 0.16 },
        { opacity: 1, transform: "translate(-50%, -5px) scale(1)", offset: 0.76 },
        { opacity: 0, transform: "translate(-50%, -22px) scale(1)" }
      ], 1500, 0, false, reduceMotion ? undefined : () => el.classList.remove("visible"));
    }

    function showLuckySale() {
      flashEdge("#ffe09377");
      animateBanner(ui.luckBanner, () => t("hud.luck")); luckRemaining = 1.5;
    }

    const drillPeriodFormatter = mineNumberFormat({ minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const cutMultiplierFormatter = mineNumberFormat({ minimumFractionDigits: 2, maximumFractionDigits: 2 });

    function formatWeight(grams) {
      const kg = grams >= 1000;
      const weight = grams < 1 ? effectFormatter.format(grams) : weightFormatter.format(kg ? grams / 1000 : grams);
      return t(kg ? "unit.kilograms" : "unit.grams", { value: weight });
    }

    function formatNumber(value) {
      if (!Number.isFinite(value)) return "∞";
      for (const [threshold, suffix] of [[1e12, "T"], [1e9, "B"], [1e6, "M"]]) {
        if (value >= threshold) return effectFormatter.format(value / threshold) + suffix;
      }
      return priceFormatter.format(Math.round(value));
    }

    function warnIfStorageUnavailable() {
      if (!storageWarningShown && !MineStorage.hasStorage()) {
        storageWarningShown = true;
        ui.storageWarning.hidden = false;
        setTimeout(() => { ui.storageWarning.hidden = true; }, 6500);
      }
    }

    function applyAudioSettings() {
      const { enabled, volume, music } = saveState.audio;
      MineAudio.setMusicEnabled(music);
      MineAudio.setMasterVolume(enabled ? volume : 0);
      ui.sound.setAttribute("aria-pressed", String(enabled));
      setMessage(ui.sound, () => t(enabled ? "settings.soundOn" : "settings.soundOff"));
      ui.soundVolume.value = Math.round(volume * 100);
      ui.soundLevel.value = ui.soundVolume.value + "%";
      ui.music.checked = music;
    }

    function showToast(text, color = "", debug = false) {
      setMessage(ui.toast, text);
      ui.toast.style.color = color;
      ui.toast.classList.toggle("debug-feedback", debug);
      ui.toast.classList.add("visible");
      toastRemaining = 1.8;
    }

    function announce(text) {
      setMessage(ui.announcement, text);
    }

    function animateCoins() {
      const credited = saveState.coins > (coinTween?.to ?? displayedCoins);
      if (reduceMotion) { displayedCoins = saveState.coins; coinTween = null; updateCoinDisplay(); return; }
      coinTween = { from: displayedCoins, to: saveState.coins, elapsed: 0 };
      if (credited) animateVisual(ui.wallet, [{ transform: "scale(1)" }, { transform: "scale(1.06)", offset: 0.4 }, { transform: "scale(1)" }], 220);
    }

    function updateCoinDisplay() {
      const text = formatNumber(displayedCoins);
      if (ui.coins.textContent !== text) ui.coins.textContent = text;
      if (ui.treeCoins.textContent !== "◈ " + text) ui.treeCoins.textContent = "◈ " + text;
    }

    function updateBestDisplay() {
      const best = saveState.best;
      ui.best.textContent = best ? t("hud.best", { name: mineralsById[best.type].name.toLowerCase(), weight: formatWeight(best.weight), price: formatNumber(stoneIncome(best)) }) : t("hud.noBest");
    }

    function renderZaboiPicker() {
      ui.zaboiPicker.replaceChildren(...zaboiIds.map(id => {
        const face = CONFIG.zaboi[id], button = document.createElement("button");
        button.type = "button"; button.className = "zaboi-chip"; button.dataset.zaboi = id; button.dataset.actionSound = "";
        button.style.setProperty("--face", face.color);
        button.innerHTML = `<span class="face-name"><svg class="face-icon" viewBox="0 0 12 12" fill="none" stroke="currentColor" aria-hidden="true"><path d="${face.glyph}"/></svg><svg class="face-icon face-lock" viewBox="0 0 12 12" fill="none" stroke="currentColor" aria-hidden="true"><rect x="2.4" y="5.3" width="7.2" height="5.6" rx="1.2"/><path d="M4 5.3V3.4a2 2 0 0 1 4 0v1.9"/></svg>${face.name}</span><small></small>`;
        button.addEventListener("click", () => switchZaboi(id));
        return button;
      }));
    }

    function updateControls(animateSkill = false) {
      updateAchievementBadge();
      updateArtifactBadge();
      updatePrestigeUI();
      window.MineExpedition?.updateDock();
      for (const button of ui.zaboiPicker.children) {
        const id = button.dataset.zaboi, face = CONFIG.zaboi[id], locked = !zaboiUnlocked(id, saveState.skills);
        const price = "×" + effectFormatter.format(face.price), hits = rockHitsFor(id, stats.permanent.sharpPick, saveState.depth);
        button.setAttribute("aria-pressed", String(id === saveState.zaboi));
        button.setAttribute("aria-disabled", String(locked));
        button.title = locked ? zaboiLockHint(face) : t("hud.faceDetail", { hits, price, weight: effectFormatter.format(face.weight) });
        button.setAttribute("aria-label", `${face.name}. ${button.title}`);
        button.querySelector("small").textContent = locked ? CONFIG.skills[face.skill].name : t("hud.faceStats", { hits, price });
      }
      ui.health.style.setProperty("--rock-color", CONFIG.zaboi[stats.zaboi].color);
      let available = false;
      skillNodes.forEach((button, id) => {
        const config = CONFIG.skills[id], level = saveState.skills[id], cost = skillCost(id);
        const maxed = level === config.max, locked = !skillUnlocked(id);
        const purchasable = canBuySkill(id);
        available ||= purchasable;
        button.disabled = false;
        button.classList.toggle("locked", locked);
        button.classList.toggle("maxed", maxed);
        button.classList.toggle("available", purchasable);
        button.classList.toggle("poor", !maxed && !locked && !purchasable);
        const badge = button.querySelector(".node-badge");
        badge.hidden = !maxed && config.max === 1; badge.classList.toggle("is-max", maxed);
        badge.textContent = maxed ? t("action.max") : `${level}/${config.max}`;
        button.querySelector(".node-price").textContent = maxed ? "" : "◈ " + formatNumber(cost);
        const icon = button.querySelector(".node-icon");
        icon.textContent = locked ? "" : config.icon; icon.classList.toggle("is-lock", locked);
        const status = locked && !maxed ? skillLockHint(config) : t(maxed ? "skill.maxStatus" : purchasable ? "skill.buyable" : "skill.poor");
        const label = t("tree.nodeLabel", { name: config.name, level, max: config.max, price: maxed ? "" : t("tree.nodePrice", { cost: formatNumber(cost) }), status, description: config.description });
        button.setAttribute("aria-label", label);
        button.title = label;
      });
      drawTreeLines();
      ui.treeDot.hidden = !available;
      ui.openTree.setAttribute("aria-label", t("tree.name") + (available ? t("tree.available") : ""));
      ui.treeCoins.textContent = "◈ " + formatNumber(displayedCoins);
      ui.treeSummary.textContent = t("tree.summary", { depth: saveState.depth, max: Math.max(saveState.depth, stats.maxDepth), damage: stats.damage,
        sale: effectFormatter.format(stats.saleMultiplier * CONFIG.zaboi[stats.zaboi].price * stats.incomeMultiplier), double: Math.round(stats.doubleChance * 100), tier: stats.unlockedTier, tiers: geologyTiers });
      const bonus = Math.round(stats.showcaseBonus * 100);
      ui.showcaseCount.textContent = `${saveState.showcase.length}/${stats.showcaseSlots}`;
      ui.showcaseBonus.textContent = `+${bonus}%`;
      ui.showcasePanelBonus.textContent = t("showcase.totalBonus", { bonus });
      ui.showcaseChip.setAttribute("aria-label", t("showcase.status", { count: saveState.showcase.length, max: stats.showcaseSlots, bonus }));
      ui.showcaseNote.textContent = t(saveState.showcase.length > stats.showcaseSlots ? "showcase.overCapacity" : "showcase.note");
      const museumBonus = "+" + weightFormatter.format(stats.museumBonus * 100) + "%";
      const museumLabel = t("museum.status", { count: stats.museumCount, max: CONFIG.minerals.length, bonus: museumBonus, hint: stats.museumUnlocked ? "" : t("museum.catalogNeeded") });
      ui.museumCount.textContent = `${stats.museumCount}/${CONFIG.minerals.length}`;
      ui.museumBonus.textContent = museumBonus;
      ui.museumChip.classList.toggle("locked", !stats.museumUnlocked && !stats.museumCount);
      ui.museumChip.setAttribute("aria-label", museumLabel);
      ui.openMuseum.setAttribute("aria-label", museumLabel);
      ui.openMuseum.title = t(stats.museumUnlocked || stats.museumCount ? "museum.permanent" : "museum.catalogHint");
      if (hudSnapshot) {
        if (hudSnapshot.showcaseBonus !== stats.showcaseBonus) pulseChip(ui.showcaseChip);
        if (hudSnapshot.museumBonus !== stats.museumBonus) pulseChip(ui.museumChip);
      }
      hudSnapshot = { showcaseBonus: stats.showcaseBonus, museumBonus: stats.museumBonus };
      ui.museumTitle.textContent = t("museum.title", { count: stats.museumCount, max: CONFIG.minerals.length });
      ui.museumPanelBonus.textContent = museumBonus;
      ui.museumLocked.hidden = stats.museumUnlocked;
      ui.museumFill.style.transform = `scaleX(${stats.museumCount / CONFIG.minerals.length})`;
      ui.museumProgress.setAttribute("aria-valuenow", stats.museumCount);
      ui.museumProgress.setAttribute("aria-valuetext", t("museum.progress", { count: stats.museumCount, max: CONFIG.minerals.length,
        milestones: CONFIG.museumMilestones.map(milestone => `${milestone.count} — ${museumMilestoneEffect(milestone)}`).join(", ") }));
      ui.museumMilestones.querySelectorAll("[data-count]").forEach(label => label.classList.toggle("reached", stats.museumCount >= Number(label.dataset.count)));
      ui.autosell.hidden = !stats.autoSellUnlocked;
      ui.autosell.setAttribute("aria-checked", String(saveState.autoSell));
      ui.cutStats.hidden = !stats.cuttingUnlocked;
      ui.cutCount.textContent = formatNumber(saveState.cuts);
      ui.perfectCutCount.textContent = formatNumber(saveState.perfectCuts);
      ui.drillStatus.classList.toggle("active", stats.drillEnabled);
      ui.drillLabel.textContent = stats.drillEnabled ? t("hud.drillRate", { drills: t(stats.drillCount === 2 ? "hud.twoDrills" : "hud.oneDrill"), period: drillPeriodFormatter.format(stats.drillPeriod) }) : t("hud.noDrill");
      ui.drillOffline.hidden = !stats.drillEnabled;
      updateHealth();
      if (selectedSkill) renderSkillSheet(animateSkill);
    }

    function updateHealth() {
      const hp = saveState.rock.hp;
      if (ui.health.children.length !== stats.maxHits) {
        ui.health.replaceChildren(...Array.from({ length: stats.maxHits }, (_, index) => {
          const segment = document.createElement("span");
          segment.className = "health-segment" + (index >= hp ? " spent" : "");
          segment.setAttribute("aria-hidden", "true");
          return segment;
        }));
      }
      let delay = 0;
      [...ui.health.children].reverse().forEach((segment, reverseIndex) => {
        const spent = stats.maxHits - 1 - reverseIndex >= hp;
        if (spent && !segment.classList.contains("spent")) { segment.style.setProperty("--health-delay", (reduceMotion ? 0 : delay) + "ms"); delay += 40; }
        else if (!spent) segment.style.setProperty("--health-delay", "0ms");
        segment.classList.toggle("spent", spent);
      });
      ui.health.setAttribute("aria-valuemax", stats.maxHits);
      ui.health.setAttribute("aria-valuenow", hp);
      ui.healthCount.textContent = `${hp} / ${stats.maxHits}`;
      ui.depth.textContent = t("hud.depth", { depth: String(saveState.depth).padStart(2, "0") });
      ui.zaboiLabel.textContent = CONFIG.zaboi[stats.zaboi].name;
      const descent = saveState.depth < stats.maxDepth ? t("hud.descent", { progress: saveState.depthBreaks, total: breaksForDepth(saveState.depth) })
        : t(saveState.depth === CONFIG.skills.abyss.effects.depth ? "hud.maxDepth" : "hud.unlockDescent");
      ui.miningDetail.textContent = zaboiTransition ? t("hud.switchingFace") : hp === 0 ? t(find || saveState.finds ? "hud.chooseFind" : "hud.respawning") : t("hud.tapsLeft", { hits: Math.ceil(hp / stats.damage), descent });
      ui.scene.setAttribute("aria-disabled", String(!!zaboiTransition || hp === 0));
      ui.scene.setAttribute("aria-label", zaboiTransition ? t("hud.switchFace") : hp === 0 ? t("hud.rockBroken") : t("hud.strikeRock", { hp, max: stats.maxHits, damage: stats.damage }));
    }

    function flashRarity(rarity, anchor) {
      if (rarity === "mythic") {
        animateBanner(ui.mythicBanner, () => t("hud.mythic")); mythicRemaining = 1.5;
        if (!reduceMotion) {
          const rect = anchor.getBoundingClientRect();
          ui.mythicRays.style.setProperty("--burst", `${rect.left + rect.width / 2}px ${rect.top + rect.height / 2}px`);
          animateVisual(ui.mythicFlash, [{ opacity: 0.88 }, { opacity: 0 }], 360);
          animateVisual(ui.mythicRays, [{ opacity: 0.9 }, { opacity: 0 }], 1000);
        }
        return;
      }
      if (rarity !== "epic" && rarity !== "legendary") return;
      flashEdge(shade(CONFIG.rarities[rarity].color, 0, 0.45));
    }

    function renderFindPanel(animateMode = true) {
      const cut = find.stone.cut, cutting = cut?.phase === "cutting", result = cut?.phase === "result", busy = !!find.action;
      const changing = animateMode && !ui.findOverlay.hidden && (ui.findCard.dataset.cut || "find") !== (cut?.phase || "find");
      if (changing) snapshotFindPanel();
      if (cut) ui.findCard.dataset.cut = cut.phase; else ui.findCard.removeAttribute("data-cut");
      ui.cutTitle.hidden = !cut; ui.cutTitle.textContent = t(cutting ? "find.jewelerTable" : "find.cutResult");
      ui.cutControls.hidden = !cut; ui.cutStop.disabled = !cutting || busy;
      ui.cutPrompt.hidden = !cutting; ui.cutHelp.hidden = !cutting;
      ui.cutResult.hidden = !result; ui.cutSummary.hidden = !result;
      if (result) {
        const quality = CONFIG.cutting.results[cut.quality];
        ui.findCard.style.setProperty("--cut-color", quality.color);
        ui.cutResult.textContent = quality.label;
        ui.cutSummary.textContent = t("find.cutSummary", { base: formatNumber(cut.basePrice), multiplier: cutMultiplierFormatter.format(cut.multiplier) });
      }
      const price = stoneIncome(find.stone), fee = cutFee(find.stone), poor = saveState.coins < fee;
      ui.findPrice.textContent = cutting ? t("find.basePrice", { price: formatNumber(cut.basePrice) }) : "◈ " + formatNumber(price);
      ui.findSell.textContent = t("find.sell", { price: formatNumber(price) }); ui.findSell.disabled = cutting || busy;
      ui.findPrimary.hidden = cutting;
      ui.findActions.hidden = cutting;
      ui.findCut.hidden = !stats.cuttingUnlocked || !!cut;
      ui.findCut.disabled = busy; ui.findCut.setAttribute("aria-disabled", String(poor || busy));
      ui.findCutFee.textContent = poor ? t("find.poor") : t("find.cutFee", { fee: formatNumber(fee) });
      ui.findRedo.hidden = !result || !stats.cutRetryUnlocked || cut.retryUsed;
      ui.findRedo.disabled = busy; ui.findRedo.setAttribute("aria-disabled", String(poor || busy));
      ui.findRedoFee.textContent = ui.findCutFee.textContent;
      const reason = showcaseReason(find.stone);
      ui.findShowcase.hidden = cutting; ui.findShowcase.disabled = cutting || busy || !!reason;
      ui.findReason.hidden = cutting || !reason; ui.findReason.textContent = reason ? t(reason) : "";
      ui.findShowcase.setAttribute("aria-describedby", "find-reason");
      const donated = saveState.museum.includes(find.stone.type);
      ui.findMuseum.hidden = !stats.museumUnlocked || cutting;
      ui.findMuseum.disabled = cutting || busy || donated;
      ui.findMuseumLabel.textContent = t(donated ? "find.alreadyDonated" : "find.museum");
      ui.findMuseumHint.textContent = t(donated ? "find.typeDonated" : stats.museumRefundRate ? "find.refundAndBonus" : "find.permanentBonus");
      ui.findMuseum.title = t(donated ? "find.inCollection" : stats.museumRefundRate ? "find.donationRefund" : "find.donationFree");
      if (changing) {
        animateVisual(ui.findCard, [{ opacity: 0, transform: "translateY(14px) scale(0.985)" }, { opacity: 1, transform: "none" }], "--dur-in", 0, true);
        revealContents(ui.findOverlay);
      }
      positionAchievementToasts();
    }

    function worldPaused() {
      return document.hidden || !!find || !!saveState.pendingArtifact || !!artifactFlight || screens.some(el => !el.hidden);
    }

    function syncModalState() {
      const offline = !ui.offlineOverlay.hidden;
      screens.forEach(el => { if (el !== ui.offlineOverlay && !el.hidden) el.inert = offline; });
      ui.game.inert = !!find || !!saveState.pendingArtifact || !!artifactFlight || screens.some(el => !el.hidden);
      document.body.classList.toggle("artifact-moment", !ui.artifactFindOverlay.hidden);
      syncScreenShade();
      positionAchievementToasts();
      lastTime = null;
    }
