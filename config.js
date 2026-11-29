    "use strict";

    const HOUR_MS = 60 * 60 * 1000;
    const CONFIG = {
      balanceVersion: 4,
      debug: false, // Также включается через ?debug=1.
      tutorial: [
        { id: "hit", target: "#scene", text: "Тапни по породе. Несколько ударов — и она расколется" },
        { id: "sell", target: "#find-sell", text: "Это находка. Продай её — монеты нужны на улучшения" },
        { id: "tree", target: "#open-tree", text: "Монеты тратятся в ДРЕВЕ. Открой его" },
        { id: "buy", target: '#tree-overlay .skill-node[data-skill="sharpen"]', text: "Купи первый узел — он бьёт породу сильнее" },
        { id: "depth", target: null, text: "Каждые 12 расколов — новая глубина. Копай глубже!" }
      ],
      audio: {
        defaults: { enabled: true, volume: 0.7, music: true },
        levels: { tap: -18, chip: -18, break: -12, common: -24, coin: -12, rare: -8, epic: -8, legendary: -8, mythic: -8, artifact: -8,
          cut_perfect: -12, cut_good: -14, cut_rough: -17, cut_chip: -19, buy: -14, deny: -22, depth: -13,
          achievement: -15, showcase: -19, museum: -16, ui: -31, music: -24 }
      },
      zaboi: {
        soft: { name: "МЯГКАЯ", hits: 3, price: 1, weight: 1, shift: {}, color: "#8bedff", glyph: "M2 7 4 3 8 2 10 7 7 10 3 10Z" },
        hard: { name: "ТВЁРДАЯ", hits: 9, price: 1.6, weight: 1.15, shift: { common: -0.06, rare: 0.045, epic: 0.013, legendary: 0.002 }, skill: "hardSeam", color: "#a8bde3", glyph: "M3 2H9L11 5 9 10H3L1 5Z" },
        crystal: { name: "КРИСТАЛЬНАЯ", hits: 15, price: 2.4, weight: 1.3, shift: { common: -0.35, rare: 0.28, epic: 0.06, legendary: 0.009, mythic: 0.001 }, skill: "crystalFace", color: "#d2acff", glyph: "M6 0 10 4 6 12 2 4ZM2 4H10M6 0V12" }
      },
      zaboiSwitchSeconds: 0.35,
      breaksPerDepth: 12,
      deepBreaksPerDepth: 15,
      startingMaxDepth: 3,
      depthPriceStep: 0.12,
      veinMinDepth: 15,
      deepVeinEvery: 20,
      veinStones: 3,
      starterBreaks: 5,
      starterWeightFloor: 0.5,
      weightExponent: 3,
      heavyMultiplier: 1.25,
      earlySkillLevels: 2,
      earlySkillGrowth: 1.7,
      drillPeriod: 3,
      offline: { efficiency: 0.65, limitHours: 8, minMs: 2 * 60000, hiddenMinMs: 10 * 60000, maxMs: 30 * 24 * HOUR_MS, historySize: 50 },
      luckCap: 0.24,
      rarityChances: { common: 0.89, rare: 0.09, epic: 0.018, legendary: 0.002, mythic: 0.0002 },
      rarityDepth: { rare: 3, epic: 8, legendary: 15, mythic: 20 },
      mythicMinDepth: 20,
      luckShares: { rare: 0.75, epic: 0.2, legendary: 0.05 },
      categorySaleBonus: 0.02,
      maxAchievementBonus: 0.1,
      prestige: { depth: 15, coins: 1000000, depthStep: 10 },
      workshop: {
        heritage: { name: "НАСЛЕДИЕ", icon: "✦", max: 14, cost: level => 1.2 * (1 + 0.5 * level), value: level => 0.06 * level,
          description: "+6% ко всем монетным доходам за уровень.", format: value => `${effectPercent(value, true)} к доходу` },
        earlyStart: { name: "РАННИЙ СТАРТ", icon: "◈", max: 5, cost: level => 1.2 * 1.6 ** level, value: level => 300 * level ** 2,
          description: "Стартовые монеты: 300 × уровень². Действует со следующей шахты.", format: value => `◈ ${formatNumber(value)} на старте` },
        sharpPick: { name: "ОСТРАЯ КИРКА", icon: "⛏", max: 5, cost: level => 2.4 * 1.7 ** level, value: level => level,
          description: "−1 прочность любой породы за уровень, но не ниже 2.", format: (_, current) => `Текущий забой: ${current.maxHits} ОЗ` },
        deepDescent: { name: "ГЛУБОКИЙ СПУСК", icon: "⇓", max: 5, cost: level => 3.6 * 1.8 ** level, value: level => 1 + 2 * level,
          description: "+2 к начальной глубине за уровень. Действует со следующей шахты.", format: value => `Старт с глубины ${value}` },
        nightWatch: { name: "НОЧНАЯ ВАХТА", icon: "☾", max: 4, cost: level => 2.4 * 1.5 ** level, value: level => 3 * level,
          description: "+3 часа к лимиту оффлайна за уровень. Нужен бур.", format: value => `+${value} ч к лимиту` },
        jewelerTaste: { name: "ЮВЕЛИРНЫЙ ВКУС", icon: "♢", max: 7, cost: level => 2.4 * 1.6 ** level, value: level => 0.08 * level,
          description: "+8% к множителю новой огранки за уровень.", format: value => `${effectPercent(value, true)} к множителю` }
      },
      simulation: { seconds: 600, extendedSeconds: 1800, seed: 42, stepsPerSecond: 60, tapsPerSecond: 3, decisionSeconds: 1, purchaseSeconds: 2, artifactSeconds: 0.54 },
      saleAnimationSeconds: 0.2,
      respawnDelay: 0.35,
      artifactChance: 0.0012, // 0.12% на раскол, независимо от удачи и глубины.
      artifactGuarantee: 400,
      artifactDuplicateCoins: 500,
      artifactDust: { minDepth: 15, breaksPerDust: 25, costs: [3, 6, 10, 15, 20] },
      showcaseSlots: 3,
      showcaseBonus: { common: 0.01, rare: 0.03, epic: 0.08, legendary: 0.2, mythic: 0.35 },
      museumBonus: { common: 0.02, rare: 0.05, epic: 0.12, legendary: 0.3, mythic: 0.5 },
      museumCollectionCap: 2.5,
      museumMilestones: [
        { count: 3, slots: 1 },
        { count: 6, slots: 1 },
        { count: 10, multiplier: 1.35 }
      ],
      cutting: {
        feeRate: 0.1, minFeeRate: 0.02, passSeconds: 1.1,
        raritySpeed: { common: 1, rare: 1.15, epic: 1.3, legendary: 1.5, mythic: 1.7 },
        zoneWidth: 0.16, maxZoneWidth: 0.3, idealHalfWidth: 0.04, maxIdealHalfWidth: 0.08, roughMargin: 0.12, schemeChipMultiplier: 0.7,
        results: {
          perfect: { label: "ИДЕАЛЬНАЯ ОГРАНКА", multiplier: 2.6, color: "#ffe093" },
          good: { label: "ХОРОШАЯ ОГРАНКА", multiplier: 1.8, color: "#70f4e0" },
          rough: { label: "ГРУБАЯ ОГРАНКА", multiplier: 1.2, color: "#a7b3c5" },
          chip: { label: "СКОЛ", multiplier: 0.85, color: "#f0838f" }
        }
      },
      rarities: {
        common: { label: "Обычный", color: "#22e0ff" },
        rare: { label: "Редкий", color: "#a855f7" },
        epic: { label: "Эпический", color: "#ffb020" },
        legendary: { label: "Легендарный", color: "#ff5a3c" },
        mythic: { label: "Мифический", color: "#c7a1ff" }
      },
      minerals: [
        { id: "limonite", name: "Лимонит", kind: "ore", color: "#8a5a2b", inclusion: "#e7aa54", rarity: "common", tier: 1, minW: 60, maxW: 80, pricePerGram: 0.24 },
        { id: "pyrite", name: "Пирит", kind: "ore", color: "#d4b23a", inclusion: "#ffdf77", rarity: "common", tier: 1, minW: 50, maxW: 65, pricePerGram: 0.32 },
        { id: "smoky-quartz", name: "Дымчатый кварц", kind: "cluster", shape: "quartz", color: "#8d7b6a", highlight: "#c9b8a6", rarity: "common", tier: 1, minW: 25, maxW: 90, pricePerGram: 0.45 },
        { id: "quartz", name: "Кварц", kind: "cluster", color: "#d9e6ee", rarity: "common", tier: 1, minW: 30, maxW: 38, pricePerGram: 0.5 },
        { id: "malachite", name: "Малахит", kind: "cluster", shape: "star-iron", color: "#1f9e63", inclusion: "#7ef0b0", rarity: "rare", tier: 2, minW: 10, maxW: 60, pricePerGram: 6 },
        { id: "amethyst", name: "Аметист", kind: "crystal", color: "#8b4fd6", rarity: "rare", tier: 2, minW: 8, maxW: 25, pricePerGram: 9 },
        { id: "azurite", name: "Азурит", kind: "cluster", shape: "quartz", color: "#1b6fd6", inclusion: "#59d3ff", rarity: "rare", tier: 2, minW: 5, maxW: 45, pricePerGram: 10 },
        { id: "fluorite", name: "Флюорит", kind: "crystal", shape: "pyrite", color: "#7b4fd6", secondary: "#3fd6c8", rarity: "rare", tier: 2, minW: 4, maxW: 30, pricePerGram: 12 },
        { id: "emerald", name: "Изумруд", kind: "crystal", color: "#1fbf75", rarity: "rare", tier: 2, minW: 2.4, maxW: 8, pricePerGram: 29 },
        { id: "kyanite", name: "Кианит", kind: "shard", shape: "obsidian", color: "#2f5bd0", highlight: "#9fd0ff", rarity: "rare", tier: 2, minW: 2, maxW: 15, pricePerGram: 34 },
        { id: "topaz", name: "Топаз", kind: "crystal", color: "#e78a23", rarity: "rare", tier: 2, minW: 0.5, maxW: 30, pricePerGram: 90 },
        { id: "ruby", name: "Рубин", kind: "crystal", color: "#e03a4e", rarity: "rare", tier: 2, minW: 0.4, maxW: 2.8, pricePerGram: 110 },
        { id: "meteorite", name: "Метеоритное железо", kind: "ore", color: "#7a8290", inclusion: "#b8d1ed", rarity: "epic", tier: 3, minW: 180, maxW: 360, pricePerGram: 2 },
        { id: "rhodochrosite", name: "Родохрозит", kind: "cluster", shape: "quartz", color: "#e0566f", inclusion: "#ffc2cd", rarity: "epic", tier: 3, minW: 25, maxW: 120, pricePerGram: 16 },
        { id: "cryolite", name: "Криолит", kind: "crystal", color: "#7fe8ff", rarity: "epic", tier: 3, minW: 14, maxW: 40, pricePerGram: 22 },
        { id: "morganite", name: "Морганит", kind: "crystal", shape: "diamond", color: "#f0a0b8", highlight: "#ffe1ea", rarity: "epic", tier: 3, minW: 0.3, maxW: 5, pricePerGram: 320 },
        { id: "sapphire", name: "Сапфир", kind: "crystal", color: "#1b40b9", highlight: "#f2f8ff", rarity: "epic", tier: 3, minW: 0.2, maxW: 12, pricePerGram: 400 },
        { id: "watermelon-tourmaline", name: "Арбузный турмалин", kind: "crystal", shape: "emerald", color: "#2fbf6a", secondary: "#ff5f8a", rarity: "epic", tier: 3, minW: 0.4, maxW: 6, pricePerGram: 420 },
        { id: "diamond", name: "Алмаз", kind: "crystal", color: "#bfe9ff", rarity: "epic", tier: 3, minW: 0.4, maxW: 1.8, pricePerGram: 600 },
        { id: "alexandrite", name: "Александрит", kind: "crystal", color: "#27c38d", secondary: "#8541db", rarity: "epic", tier: 3, minW: 0.1, maxW: 6, pricePerGram: 1300 },
        { id: "star-iron", name: "Звёздное железо", kind: "ore", color: "#282e3c", inclusion: "#e3ebf6", rarity: "legendary", tier: 4, minW: 20, maxW: 800, pricePerGram: 80 },
        { id: "obsidian", name: "Драконий обсидиан", kind: "shard", color: "#1a1224", rarity: "legendary", tier: 4, minW: 26, maxW: 65, pricePerGram: 90 },
        { id: "moonstone", name: "Лунный камень", kind: "crystal", shape: "sapphire", color: "#cfe0ff", highlight: "#ffffff", secondary: "#7fa8ff", rarity: "legendary", tier: 4, minW: 0.3, maxW: 4, pricePerGram: 1500 },
        { id: "black-opal", name: "Чёрный опал", kind: "shard", shape: "obsidian", color: "#101018", highlight: "#7df0ff", secondary: "#ff6bd6", rarity: "legendary", tier: 4, minW: 0.2, maxW: 2.5, pricePerGram: 2200 },
        { id: "void-crystal", name: "Пустотный кристалл", kind: "shard", shape: "obsidian", color: "#0d0817", rarity: "mythic", tier: 5, minW: 0.05, maxW: 2, pricePerGram: 20000 }
      ],
      artifacts: [
        { id: "echo", name: "Эхо", symbol: "◎", color: "#89eaff", max: 5,
          description: "Один удар срабатывает дважды. Удары буров тоже считаются.", value: level => 11 - level,
          effect: (effects, value) => { effects.echoEvery = value; }, format: value => `каждый ${value}-й удар ×2` },
        { id: "resonance", name: "Резонанс", symbol: "≋", color: "#b99aff", max: 5,
          description: "Иногда из расколотой породы выпадает второй камень.", value: level => 0.04 + 0.02 * (level - 1),
          effect: (effects, value) => { effects.double += value; }, format: value => `${effectPercent(value)} на второй камень` },
        { id: "jeweler-seal", name: "Печать ювелира", symbol: "✧", color: "#ffe093", max: 5,
          description: "Усиливает базовые ×2,6 идеальной огранки на 8% за уровень.", value: level => 0.08 * level,
          effect: (effects, value) => { effects.cutArtifactBonus += value; }, format: value => `базовый идеал ×${effectFormatter.format(CONFIG.cutting.results.perfect.multiplier * (1 + value))}` },
        { id: "lucky-coin", name: "Счастливая монета", symbol: "◈", color: "#ffd36b", max: 5,
          description: "Продажа любого камня иногда приносит двойную цену.", value: level => 0.04 + 0.03 * level,
          effect: (effects, value) => { effects.luckySale += value; }, format: value => `${effectPercent(value)} шанс цены ×2` },
        { id: "heavy-pocket", name: "Тяжёлый карман", symbol: "⬟", color: "#f7a4bd", max: 5,
          description: "Все новые камни становятся тяжелее, в том числе второй камень и жила.", value: level => 0.08 * level,
          effect: (effects, value) => { effects.weight += value; }, format: value => `${effectPercent(value, true)} веса` },
        { id: "chronometer", name: "Хронометр", symbol: "⧖", color: "#7de3bd", max: 5,
          description: "Буры работают быстрее. Складывается с «Обслуживанием».", value: level => 0.15 * level,
          effect: (effects, value) => { effects.drillSpeed += value; }, format: value => `${effectPercent(value, true)} скорости бура` }
      ],
      achievementCategories: [
        { id: "mining", name: "ДОБЫЧА", icon: "⛏", color: "#66d9f0" },
        { id: "finds", name: "НАХОДКИ", icon: "◇", color: "#b99aff" },
        { id: "depth", name: "ГЛУБИНА", icon: "↓", color: "#f4bb7d" },
        { id: "collection", name: "КОЛЛЕКЦИЯ", icon: "▥", color: "#eed086" },
        { id: "cutting", name: "ОГРАНКА", icon: "♢", color: "#7de3bd" },
        { id: "economy", name: "ЭКОНОМИКА", icon: "◈", color: "#22e0ff" }
      ],
      achievements: [
        { id: "first-break", category: "mining", name: "Первый удар", description: "Расколоть первую породу.", check: s => s.breaks >= 1, hidden: false, reward: 50, progress: s => [s.breaks, 1] },
        { id: "breaks-100", category: "mining", name: "Сотня", description: "Расколоть 100 пород.", check: s => s.breaks >= 100, hidden: false, reward: 100, progress: s => [s.breaks, 100] },
        { id: "breaks-1000", category: "mining", name: "Тысяча", description: "Расколоть 1 000 пород.", check: s => s.breaks >= 1000, hidden: false, reward: 500, progress: s => [s.breaks, 1000] },
        { id: "breaks-10000", category: "mining", name: "Десять тысяч", description: "Расколоть 10 000 пород.", check: s => s.breaks >= 10000, hidden: false, reward: 3000, progress: s => [s.breaks, 10000] },
        { id: "first-rare", category: "finds", name: "Не всё кварц", description: "Найти первый редкий камень.", check: s => s.byRarity.rare >= 1, hidden: false, reward: 100, progress: s => [s.byRarity.rare, 1] },
        { id: "first-epic", category: "finds", name: "Блеск", description: "Найти первый эпический камень.", check: s => s.byRarity.epic >= 1, hidden: false, reward: 500, progress: s => [s.byRarity.epic, 1] },
        { id: "first-legendary", category: "finds", name: "Тот самый забег", description: "Найти первый легендарный камень.", check: s => s.byRarity.legendary >= 1, hidden: true, reward: 3000, progress: s => [s.byRarity.legendary, 1] },
        { id: "weight-5000", category: "finds", name: "Тяжеловес", description: "Найти камень весом не меньше 4 кг.", check: s => s.bestWeight >= 4000, hidden: true, reward: 600, progress: s => [s.bestWeight, 4000] },
        { id: "find-topaz", category: "finds", name: "Топаз", description: "Найти топаз.", check: s => s.foundTypes.has("topaz"), hidden: false, reward: 1200, progress: s => [Number(s.foundTypes.has("topaz")), 1] },
        { id: "find-sapphire", category: "finds", name: "Сапфир", description: "Найти сапфир.", check: s => s.foundTypes.has("sapphire"), hidden: false, reward: 1200, progress: s => [Number(s.foundTypes.has("sapphire")), 1] },
        { id: "find-star-iron", category: "finds", name: "Звёздное железо", description: "Найти звёздное железо.", check: s => s.foundTypes.has("star-iron"), hidden: false, reward: 1200, progress: s => [Number(s.foundTypes.has("star-iron")), 1] },
        { id: "find-moonstone", category: "finds", name: "Лунный свет", description: "Найти лунный камень.", check: s => s.foundTypes.has("moonstone"), hidden: true, reward: 4000, progress: s => [Number(s.foundTypes.has("moonstone")), 1] },
        { id: "find-black-opal", category: "finds", name: "Чёрная радуга", description: "Найти чёрный опал.", check: s => s.foundTypes.has("black-opal"), hidden: true, reward: 5000, progress: s => [Number(s.foundTypes.has("black-opal")), 1] },
        { id: "gemstones", category: "finds", name: "Самоцветы", description: "Найти любые 5 из 10 новых минералов.", check: s => newMineralFindCount(s) >= 5, hidden: false, reward: 2500, progress: s => [newMineralFindCount(s), 5] },
        { id: "find-void", category: "finds", name: "Из пустоты", description: "Найти пустотный кристалл.", check: s => s.foundTypes.has("void-crystal"), hidden: true, reward: 15000, progress: s => [Number(s.foundTypes.has("void-crystal")), 1] },
        { id: "artifact-first", category: "finds", name: "Амулет", description: "Найти первый артефакт.", check: s => s.artifactsFound >= 1, hidden: false, reward: 800, progress: s => [s.artifactsFound, 1] },
        { id: "artifacts-all", category: "finds", name: "Коллекционер реликвий", description: "Собрать все 6 артефактов.", check: s => s.artifactCount >= 6, hidden: true, reward: 5000, progress: s => [s.artifactCount, 6] },
        { id: "artifact-max", category: "finds", name: "Максимум", description: "Улучшить любой артефакт до уровня 5.", check: s => s.maxArtifactLevel >= 5, hidden: true, reward: 4000, progress: s => [s.maxArtifactLevel, 5] },
        { id: "depth-3", category: "depth", name: "Глубже", description: "Достичь глубины 3.", check: s => s.maxDepth >= 3, hidden: false, reward: 300, progress: s => [s.maxDepth, 3] },
        { id: "depth-6", category: "depth", name: "Шахта не кончается", description: "Достичь глубины 6.", check: s => s.maxDepth >= 6, hidden: false, reward: 800, progress: s => [s.maxDepth, 6] },
        { id: "depth-10", category: "depth", name: "На дне", description: "Достичь глубины 10.", check: s => s.maxDepth >= 10, hidden: false, reward: 2000, progress: s => [s.maxDepth, 10] },
        { id: "depth-15", category: "depth", name: "Ядро", description: "Достичь глубины 15.", check: s => s.maxDepth >= 15, hidden: true, reward: 10000, progress: s => [s.maxDepth, 15] },
        { id: "museum-first", category: "collection", name: "Первый экспонат", description: "Сдать первый тип камня в музей.", check: s => s.museumCount >= 1, hidden: false, reward: 400, progress: s => [s.museumCount, 1] },
        { id: "museum-5", category: "collection", name: "Пять экспонатов", description: "Сдать 5 типов в музей.", check: s => s.museumCount >= 5, hidden: false, reward: 1500, progress: s => [s.museumCount, 5] },
        { id: "museum-10", category: "collection", name: "Полный каталог", description: "Сдать все типы в музей.", check: s => s.museumCount >= CONFIG.minerals.length, hidden: false, reward: 5000, legacyGoal: 10, progress: s => [s.museumCount, CONFIG.minerals.length] },
        { id: "shelf-first", category: "collection", name: "Витрина", description: "Впервые поставить камень на витрину.", check: s => s.shelfFirst, hidden: false, reward: 100, progress: s => [Number(s.shelfFirst), 1] },
        { id: "cut-first", category: "cutting", name: "Ювелир", description: "Выполнить первую огранку.", check: s => s.cuts >= 1, hidden: false, reward: 200, progress: s => [s.cuts, 1] },
        { id: "perfect-first", category: "cutting", name: "Идеально", description: "Выполнить первую идеальную огранку.", check: s => s.perfectCuts >= 1, hidden: false, reward: 500, progress: s => [s.perfectCuts, 1] },
        { id: "perfect-12", category: "cutting", name: "Дюжина идеалов", description: "Выполнить 12 идеальных огранок.", check: s => s.perfectCuts >= 12, hidden: false, reward: 1500, progress: s => [s.perfectCuts, 12] },
        { id: "perfect-100", category: "cutting", name: "Мастер", description: "Выполнить 100 идеальных огранок.", check: s => s.perfectCuts >= 100, hidden: false, reward: 6000, progress: s => [s.perfectCuts, 100] },
        { id: "coins-1000", category: "economy", name: "Первая тысяча", description: "Заработать суммарно 1 000 монет.", check: s => s.coinsEarned >= 1000, hidden: false, reward: 200, progress: s => [s.coinsEarned, 1000] },
        { id: "coins-100000", category: "economy", name: "Сто тысяч", description: "Заработать суммарно 100 000 монет.", check: s => s.coinsEarned >= 100000, hidden: false, reward: 1500, progress: s => [s.coinsEarned, 100000] },
        { id: "coins-1000000", category: "economy", name: "Миллион", description: "Заработать суммарно 1 000 000 монет.", check: s => s.coinsEarned >= 1000000, hidden: false, reward: 7000, progress: s => [s.coinsEarned, 1000000] },
        { id: "prestige-first", category: "economy", name: "Новая шахта", description: "Начать первую новую шахту через престиж.", prestige: true, check: (_, count = 0) => count >= 1, hidden: false, reward: 2000, progress: (_, count) => [count, 1] },
        { id: "prestige-five", category: "economy", name: "Пятая жизнь", description: "Начать новую шахту через престиж пять раз.", prestige: true, check: (_, count = 0) => count >= 5, hidden: true, reward: 8000, progress: (_, count) => [count, 5] }
      ],
      branches: [
        { id: "tool", name: "ИНСТРУМЕНТ", angle: -90, color: "#66d9f0" },
        { id: "geology", name: "ГЕОЛОГИЯ", angle: 0, color: "#b99aff" },
        { id: "depth", name: "ГЛУБИНА", angle: 90, color: "#f4bb7d", orders: 5 },
        { id: "zaboi", name: "ЗАБОИ", angle: 135, color: "#a6c0ff", orders: 2 },
        { id: "automation", name: "АВТОМАТИЗАЦИЯ", angle: 180, color: "#7de3bd" },
        { id: "jeweler", name: "ЮВЕЛИР", angle: -45, color: "#eed086" },
        { id: "collector", name: "КОЛЛЕКТИОНЕР", angle: -135, color: "#f4d993" }
      ],
      skills: {
        sharpen: { branch: "tool", order: 1, name: "Заточка", icon: "⌁", description: "+1 урон по породе за уровень.", max: 5, base: 88, growth: 1.85, effects: { damage: 1 } },
        steel: { branch: "tool", order: 2, name: "Кованая сталь", icon: "◇", description: "+15% к цене продажи камней за уровень.", max: 10, base: 352, growth: 1.95, requires: "sharpen", effects: { sale: 0.15 } },
        heft: { branch: "tool", order: 3, name: "Крупный обух", icon: "⋈", description: "+5 п. п. к шансу выбить второй камень за уровень.", max: 6, base: 8200, growth: 2.05, requires: "steel", effects: { double: 0.05 } },
        hammer: { branch: "tool", order: 4, fork: -1, name: "Молот", icon: "⚒", description: "+2 урона по породе и +15% к цене камней за уровень.", max: 2, base: 43680, growth: 2.25, requires: "heft", effects: { damage: 2, sale: 0.15 } },
        precision: { branch: "tool", order: 4, fork: 1, name: "Точность", icon: "⊕", description: "+8 п. п. к шансу выпадения камня с +25% веса за уровень.", max: 2, base: 50320, growth: 2.25, requires: "heft", effects: { heavy: 0.08 } },
        guide: { branch: "geology", order: 1, name: "Справочник минералов", icon: "▤", description: "С глубины 3 открывает редкие минералы: аметист, изумруд, рубин, топаз, азурит, малахит, флюорит и кианит.", max: 1, base: 456, growth: 1.25, effects: { tier: 2 } },
        sift: { branch: "geology", order: 2, name: "Шлиховой анализ", icon: "≋", description: "За уровень: редкий +0,75 п. п., эпик +0,2 п. п., легендарный +0,05 п. п. вместо обычных.", max: 7, base: 1120, growth: 2.25, requires: "guide", effects: { luck: 0.01 } },
        expertise: { branch: "geology", order: 3, name: "Глубинная экспертиза", icon: "♢", description: "С глубины 8 открывает эпические минералы: алмаз, криолит, метеорит, сапфир, александрит, арбузный турмалин, родохрозит и морганит.", max: 1, base: 7500, growth: 1.25, requires: "sift", effects: { tier: 3 } },
        vein: { branch: "geology", order: 4, name: "Легендарная жила", icon: "✧", description: "С глубины 15 открывает драконий обсидиан, звёздное железо, лунный камень и чёрный опал. С глубины 8 гарантирует как минимум эпик каждые 120 расколов.", max: 1, base: 29120, growth: 1.25, requires: "expertise", effects: { tier: 4, epicEvery: 120 } },
        descent1: { branch: "depth", order: 1, name: "Спуск I", icon: "↓", description: "Глубины 4–6, камни +20% к цене.", max: 1, base: 3300, growth: 1.25, effects: { depth: 6, depthSale: 0.2 } },
        descent2: { branch: "depth", order: 2, name: "Спуск II", icon: "⇓", description: "Глубины 7–10, камни +48% к цене.", max: 1, base: 5920, growth: 1.25, requires: "descent1", effects: { depth: 10, depthSale: 0.48 } },
        descent3: { branch: "depth", order: 3, name: "Спуск III", icon: "↡", description: "Глубины 11–14, камни +96% к цене.", max: 1, base: 7920, growth: 1.25, requires: "descent2", effects: { depth: 14, depthSale: 0.96 } },
        core: { branch: "depth", order: 4, name: "Ядро", icon: "◉", description: "Глубины 15–20, камни +200% к цене. Жила из 3 камней раз в 25 расколов на глубине 15, раз в 20 — глубже.", max: 1, base: 24720, growth: 1.25, requires: "descent3", effects: { depth: 20, depthSale: 2, veinEvery: 25 } },
        abyss: { branch: "depth", order: 5, name: "Бездна", icon: "▼", description: "Открывает глубины 21–30. На них бонус к цене вырастает до +320% вместо +200%.", max: 1, base: 96000, growth: 1.25, requires: "core", effects: { depth: 30, depthSale: 3.2 } },
        hardSeam: { branch: "zaboi", order: 1, name: "Твёрдая жила", icon: "⬢", description: "Открывает твёрдую породу: 9 базовой прочности, цена ×1,6, вес ×1,15. Открытые редкие камни попадаются чаще.", max: 1, base: 8000, growth: 1.25, effects: {} },
        crystalFace: { branch: "zaboi", order: 2, name: "Кристальный забой", icon: "♢", description: "15 базовой прочности, цена ×2,4, вес ×1,3. С открытой «Геологией» чаще выпадают редкие камни с глубины 3, эпические — с 8, легендарные — с 15. Только здесь с глубины 20 возможна мифическая находка.", max: 1, base: 32000, growth: 1.25, requires: "hardSeam", effects: {} },
        drill: { branch: "automation", order: 1, name: "Бур", icon: "⟡", description: "Автоудар по породе раз в 3 секунды.", max: 1, base: 3960, growth: 1.25, effects: { drill: 1 } },
        drill2: { branch: "automation", order: 2, name: "Второй бур", icon: "⟢", description: "Ещё один автоудар со сдвигом по времени.", max: 1, base: 1560, growth: 1.25, requires: "drill", effects: { drill: 1 } },
        maintenance: { branch: "automation", order: 3, name: "Обслуживание", icon: "⚙", description: "+8% скорости буров за уровень.", max: 7, base: 8500, growth: 1.55, earlyGrowth: 1.65, requires: "drill2", effects: { drillSpeed: 0.08 } },
        drone: { branch: "automation", order: 4, fork: 1, name: "Дрон-сбытчик", icon: "⇢", description: "Тумблер автопродажи: находки продаются сами, витрина не заполняется. Редкости можно исключить в настройках.", max: 1, base: 27440, growth: 1.25, requires: "maintenance", effects: { autoSell: true } },
        nightShift: { branch: "automation", order: 4, fork: -1, name: "Ночная смена", icon: "☾", description: "+4 часа к лимиту оффлайн-дохода за уровень.", max: 3, base: 2400, growth: 2.1, earlyGrowth: 2, requires: "maintenance", effects: { offlineHours: 4 } },
        jewelerTable: { branch: "jeweler", order: 1, name: "Ювелирный стол", icon: "♧", description: "Открывает огранку всех камней. Пошлина — 10% от исходной цены.", max: 1, base: 7200, growth: 1.25, effects: { cutting: true } },
        accurateEye: { branch: "jeweler", order: 2, angleOffset: -6, name: "Точный глаз", icon: "⊙", description: "За уровень: хорошая зона шире на 2 п. п., идеал — на 0,6 п. п. с каждой стороны, время прохода +9%.", max: 6, base: 1240, growth: 2.15, requires: "jewelerTable", effects: { cutZone: 0.02, cutIdeal: 0.006, cutSlow: 0.09 } },
        dutyFree: { branch: "jeweler", order: 3, name: "Без пошлины", icon: "%", description: "Пошлина за огранку −1 п. п. за уровень (не ниже 2%).", max: 6, base: 7000, growth: 2.05, requires: "accurateEye", effects: { cutFeeDiscount: 0.01 } },
        diamondScheme: { branch: "jeweler", order: 4, fork: -1, name: "Бриллиантовая схема", icon: "♢", description: "За уровень: идеал +0,25 к множителю, хорошая огранка +0,1. Скол дешевеет до ×0,7.", max: 2, base: 57440, growth: 1.25, earlyGrowth: 1.15, requires: "dutyFree", effects: { cutPerfect: 0.25, cutGood: 0.1, cutRisk: true } },
        patientHand: { branch: "jeweler", order: 4, fork: 1, name: "Терпеливая рука", icon: "↻", description: "Одна переделка на камень. Пошлина списывается ещё раз, новая цена считается от исходной.", max: 1, base: 42000, growth: 1.25, requires: "dutyFree", effects: { cutRetry: true } },
        mineralCatalog: { branch: "collector", order: 1, name: "Каталог минералов", icon: "▥", description: "Открывает музей и сдачу находок в постоянную коллекцию. Каждый тип — один раз.", max: 1, base: 8160, growth: 1.25, effects: { museum: true } },
        appraiser: { branch: "collector", order: 2, name: "Оценщик", icon: "⊙", description: "+0,5 п. п. к бонусу музея за каждый сданный тип за уровень.", max: 6, base: 1280, growth: 2.05, requires: "mineralCatalog", effects: { museumPerType: 0.005 } },
        shelves: { branch: "collector", order: 3, name: "Стеллажи", icon: "▦", description: "+1 слот витрины за уровень. Складывается со слотами за вехи коллекции.", max: 6, base: 3920, growth: 2.15, requires: "appraiser", effects: { showcaseSlots: 1 } },
        restorer: { branch: "collector", order: 4, fork: 1, name: "Реставратор", icon: "✧", description: "При сдаче в музей выплачивает 50% текущей цены, включая огранку. Меценат отключает выплату; оба узла можно купить.", max: 1, base: 50080, growth: 1.25, requires: "shelves", effects: { museumRefund: 0.5 } },
        patron: { branch: "collector", order: 4, fork: -1, name: "Меценат", icon: "♢", description: "Множитель бонуса музея плавно растёт от ×1 до ×2 за 15 уровней. Отключает выплату Реставратора, не запрещая его покупку.", max: 15, base: 18800, growth: 1.25, earlyGrowth: 1.15, requires: "shelves", effects: { museumBoost: 1 / 15 } }
      },
      // Исторические границы и цены нужны только для проверки и переноса сейвов.
      legacyBalance: {
        baseHits: 6, hitsPerDepth: 2, maxHits: 30,
        minWeights: { limonite: 30, quartz: 12, pyrite: 24 },
        maxWeights: { "star-iron": 2000 },
        prices: { obsidian: 125, "star-iron": 300 },
        cutBonuses: { perfect: [0.3, 0.24], good: [0.15, 0.12] }, museumPerTypeMax: 0.04,
        skills: {
          sharpen: { base: 60, growth: 1.9 }, steel: { base: 200, growth: 1.8, requires: "sharpen" },
          heft: { base: 600, growth: 2, requires: "steel" }, hammer: { base: 2500, growth: 2, requires: "heft" }, precision: { base: 2500, growth: 2, requires: "heft" },
          guide: { base: 250, growth: 1 }, sift: { base: 500, growth: 2, requires: "guide" }, expertise: { base: 1500, growth: 1, requires: "sift" }, vein: { base: 8000, growth: 1, requires: "expertise" },
          descent1: { base: 500, growth: 1, depth: 3 }, descent2: { base: 2500, growth: 1, depth: 6, requires: "descent1" },
          descent3: { base: 10000, growth: 1, depth: 10, requires: "descent2" }, core: { base: 25000, growth: 1, depth: Infinity, requires: "descent3" },
          drill: { base: 400, growth: 1 }, drill2: { base: 3000, growth: 1, requires: "drill" }, maintenance: { base: 1200, growth: 1.9, requires: "drill2" }, drone: { base: 6000, growth: 1, requires: "maintenance" },
          jewelerTable: { base: 2000, growth: 1 }, accurateEye: { base: 3000, growth: 1.9, requires: "jewelerTable" }, dutyFree: { base: 4000, growth: 1.8, requires: "accurateEye" },
          diamondScheme: { base: 9000, growth: 1, requires: "dutyFree" }, patientHand: { base: 9000, growth: 1, requires: "dutyFree" },
          mineralCatalog: { base: 2000, growth: 1 }, appraiser: { base: 3500, growth: 1.8, requires: "mineralCatalog" }, shelves: { base: 5000, growth: 1.9, requires: "appraiser" },
          restorer: { base: 9000, growth: 1, requires: "shelves" }, patron: { base: 12000, growth: 1, max: 2, requires: "shelves" }
        },
        v1: {
          earlySkillGrowth: 1.55,
          skills: {
            sharpen: { base: 30, growth: 1.6, max: 3 }, steel: { base: 120, growth: 1.7, max: 5 },
            heft: { base: 500, growth: 1.8, max: 3 }, hammer: { base: 1100, growth: 2 }, precision: { base: 1800, growth: 2 },
            guide: { base: 80, growth: 1 }, sift: { base: 300, growth: 2, max: 4 }, expertise: { base: 1200, growth: 1, requires: "core" }, vein: { base: 8000, growth: 1 },
            descent1: { base: 400, growth: 1 }, descent2: { base: 2000, growth: 1 }, descent3: { base: 3000, growth: 1 },
            core: { base: 6000, growth: 1, requires: "patron", requiresLevel: 12 },
            drill: { base: 500, growth: 1 }, drill2: { base: 350, growth: 1 }, maintenance: { base: 1200, growth: 1.3, earlyGrowth: 1.5, max: 4 }, drone: { base: 3500, growth: 1 },
            jewelerTable: { base: 1000, growth: 1 }, accurateEye: { base: 400, growth: 1.9, max: 3 }, dutyFree: { base: 1200, growth: 1.8, max: 3 },
            diamondScheme: { base: 6000, growth: 1 }, patientHand: { base: 6000, growth: 1 },
            mineralCatalog: { base: 1000, growth: 1 }, appraiser: { base: 400, growth: 1.8, max: 3 }, shelves: { base: 1500, growth: 1.9, max: 3 },
            restorer: { base: 6000, growth: 1 }, patron: { base: 6000, growth: 1, max: 12 }
          }
        }
      }
    };
    const TREE_SIZE = 900;
    const TREE_CENTER = { x: 450, y: 450 };
    const TREE_RADII = [105, 185, 260, 330, 400];
    const treeIssues = checkSkillTree(CONFIG.skills);
    const treeCheck = treeIssues.length ? `Древо: ${treeIssues.join("; ")}`
      : `Древо: проверка пройдена · ${CONFIG.branches.length} независимых веток · ${Object.keys(CONFIG.skills).length} узла`;
    if (treeIssues.length) console.warn(treeCheck);
    let DEBUG = CONFIG.debug || new URLSearchParams(location.search).get("debug") === "1";
    const SKILL_DETAILS = {
      sharpen: { label: "УРОН ПО ПОРОДЕ", format: s => formatNumber(s.damage) },
      steel: { label: "К ЦЕНЕ ПРОДАЖИ", format: s => effectPercent(toolSaleBonus(s), true) },
      heft: { label: "ШАНС ДВУХ КАМНЕЙ", format: s => effectPercent(s.doubleChance) },
      hammer: { label: "УРОН / ПРОДАЖА", format: s => `${s.damage} / ${effectPercent(toolSaleBonus(s), true)}` },
      precision: { label: "ШАНС ТЯЖЁЛОГО КАМНЯ", format: s => effectPercent(s.heavyChance) },
      guide: { label: "ТИР МИНЕРАЛОВ", format: s => `${s.unlockedTier} / ${geologyTiers}` },
      sift: { label: "РЕДКИЙ / ЭПИК / ЛЕГЕНДА", format: s => [s.chances.rare, s.chances.epic, s.chances.legendary].map(value => effectPercent(value)).join(" / ") },
      expertise: { label: "ТИР МИНЕРАЛОВ", format: s => `${s.unlockedTier} / ${geologyTiers}` },
      vein: { label: "ТИР / ГАРАНТИЯ КАЖДЫЕ", format: s => `${s.unlockedTier} / ${s.epicEvery ? formatNumber(s.epicEvery) + " раск." : "—"}` },
      descent1: { label: "ГЛУБИНА / ЦЕНА", format: s => `${formatNumber(s.maxDepth)} / ${effectPercent(s.depthBonus, true)}` },
      descent2: { label: "ГЛУБИНА / ЦЕНА", format: s => `${formatNumber(s.maxDepth)} / ${effectPercent(s.depthBonus, true)}` },
      descent3: { label: "ГЛУБИНА / ЦЕНА", format: s => `${formatNumber(s.maxDepth)} / ${effectPercent(s.depthBonus, true)}` },
      core: { label: "ГЛУБИНА / ЦЕНА / ЖИЛА", format: (s, level) => `${formatNumber(s.maxDepth)} / ${effectPercent(s.depthBonus, true)} / ${level ? `${CONFIG.skills.core.effects.veinEvery} → ${CONFIG.deepVeinEvery} раск.` : "—"}` },
      abyss: { label: "ГЛУБИНА / ЦЕНА", format: (s, level) => `${formatNumber(s.maxDepth)} / ${effectPercent(level ? CONFIG.skills.abyss.effects.depthSale : s.depthBonus, true)}` },
      hardSeam: { label: "ТВЁРДАЯ ПОРОДА", format: (_, level) => level ? "Открыта" : "Закрыта" },
      crystalFace: { label: "КРИСТАЛЬНАЯ ПОРОДА", format: (_, level) => level ? "Открыта" : "Закрыта" },
      drill: { label: "БУРОВ / ПЕРИОД УДАРА", format: s => `${s.drillCount} / ${s.drillEnabled ? effectFormatter.format(s.drillPeriod) + " с" : "—"}` },
      drill2: { label: "БУРОВ / ПЕРИОД УДАРА", format: s => `${s.drillCount} / ${s.drillEnabled ? effectFormatter.format(s.drillPeriod) + " с" : "—"}` },
      maintenance: { label: "УДАР БУРА КАЖДЫЕ", format: s => effectFormatter.format(s.drillPeriod) + " с" },
      drone: { label: "АВТОПРОДАЖА", format: s => s.autoSellUnlocked ? "Открыта" : "Закрыта" },
      nightShift: { label: "ЛИМИТ ОФФЛАЙНА", format: s => `${s.offlineLimitHours} ч` },
      jewelerTable: { label: "ОГРАНКА / ПОШЛИНА", format: s => s.cuttingUnlocked ? "Открыта / " + effectPercent(s.cutFeeRate) : "Закрыта" },
      accurateEye: { label: "ЗОНА / ИДЕАЛ / ПРОХОД", format: s => `${effectPercent(s.cutZoneWidth)} / ±${effectPercent(s.cutIdealHalfWidth)} / ${effectFormatter.format(s.cutPassSeconds)} с` },
      dutyFree: { label: "ПОШЛИНА НА ОГРАНКУ", format: s => effectPercent(s.cutFeeRate) },
      diamondScheme: { label: "ИДЕАЛ / ХОРОШАЯ / СКОЛ", format: s => [s.cutMultipliers.perfect, s.cutMultipliers.good, s.cutMultipliers.chip].map(value => "×" + effectFormatter.format(value)).join(" / ") },
      patientHand: { label: "ПЕРЕДЕЛОК НА КАМЕНЬ", description: "Одна переделка за повторную пошлину. Цена считается от исходной.", format: s => formatNumber(Number(s.cutRetryUnlocked)) },
      mineralCatalog: { label: "МУЗЕЙ", description: "Открывает музей: сдай каждый тип один раз и получи вечный бонус.", format: s => s.museumUnlocked ? "Открыт" : "Закрыт" },
      appraiser: { label: "ДОП. БОНУС ЗА ТИП", format: (s, level) => effectPercent(museumSkillBonus("appraiser", level) - museumSkillBonus("appraiser", 0), true) },
      shelves: { label: "СЛОТОВ ВИТРИНЫ", format: s => formatNumber(s.showcaseSlots) },
      restorer: { label: "ВОЗВРАТ ЦЕНЫ В МУЗЕЕ", description: "Возвращает 50% цены при сдаче в музей. Не действует с Меценатом.", format: s => effectPercent(s.museumRefundRate) },
      patron: { label: "МНОЖИТЕЛЬ БОНУСА МУЗЕЯ", format: (s, level) => "×" + effectFormatter.format(museumSkillBonus("patron", level) / museumSkillBonus("patron", 0)) }
    };
    const SHAPES = {
      quartz: [[-0.20, -0.32], [-0.09, -0.12], [0.03, -0.57], [0.25, -0.34], [0.21, -0.04], [0.39, -0.22], [0.42, 0.24], [0.02, 0.49], [-0.41, 0.25], [-0.39, -0.15]],
      pyrite: [[-0.32, -0.45], [0.20, -0.48], [0.45, -0.20], [0.47, 0.22], [0.23, 0.42], [-0.26, 0.45], [-0.47, 0.19], [-0.48, -0.18]],
      amethyst: [[-0.02, -0.58], [0.31, -0.29], [0.29, 0.21], [0.08, 0.52], [-0.20, 0.41], [-0.34, 0.17], [-0.28, -0.27], [-0.12, -0.44]],
      emerald: [[-0.06, -0.55], [0.23, -0.38], [0.27, -0.12], [0.25, 0.31], [0.02, 0.53], [-0.22, 0.31], [-0.28, -0.22], [-0.24, -0.37]],
      ruby: [[-0.15, -0.52], [0.24, -0.34], [0.37, -0.04], [0.22, 0.27], [0.02, 0.50], [-0.32, 0.24], [-0.37, -0.12], [-0.30, -0.35]],
      diamond: [[-0.12, -0.48], [0.20, -0.43], [0.39, -0.23], [0.40, -0.10], [0.15, 0.36], [0, 0.56], [-0.19, 0.33], [-0.40, -0.09], [-0.35, -0.26], [-0.23, -0.39]],
      cryolite: [[-0.12, -0.53], [0.19, -0.35], [0.29, -0.06], [0.17, 0.08], [0.31, 0.28], [0.07, 0.53], [-0.22, 0.30], [-0.29, 0.07], [-0.19, -0.10], [-0.31, -0.27]],
      topaz: [[0.04, -0.59], [0.24, -0.36], [0.28, 0.28], [0.08, 0.53], [-0.2, 0.41], [-0.24, -0.37]],
      sapphire: [[-0.14, -0.45], [0.24, -0.40], [0.42, -0.12], [0.31, 0.28], [0.06, 0.44], [-0.32, 0.32], [-0.46, 0.04], [-0.34, -0.26]],
      alexandrite: [[-0.24, -0.42], [0.22, -0.48], [0.43, -0.18], [0.36, 0.31], [0.11, 0.48], [-0.32, 0.39], [-0.46, 0.09], [-0.41, -0.16]],
      "star-iron": [[-0.2, -0.48], [0.25, -0.45], [0.47, -0.22], [0.44, 0.15], [0.23, 0.4], [-0.14, 0.46], [-0.45, 0.25], [-0.51, -0.08]],
      obsidian: [[0.16, -0.58], [0.36, -0.15], [0.19, -0.05], [0.45, 0.24], [0.06, 0.54], [-0.14, 0.25], [-0.39, 0.42], [-0.24, -0.02], [-0.40, -0.24], [-0.10, -0.35]]
    };
    const DEPTH_PALETTES = [
      { from: 1, stone: "#38475d", layer: "#1a293c", glow: "#22b9de" },
      { from: 7, stone: "#47425d", layer: "#29233e", glow: "#9f76e3" },
      { from: 11, stone: "#55342f", layer: "#3d2026", glow: "#ff754f" },
      { from: 15, stone: "#43335b", layer: "#2f1d43", glow: "#d38bff" },
      { from: 21, stone: "#26364b", layer: "#152238", glow: "#7b9eff" }
    ];
    const mineralsById = Object.fromEntries(CONFIG.minerals.map(mineral => [mineral.id, mineral]));
    const artifactsById = Object.fromEntries(CONFIG.artifacts.map(artifact => [artifact.id, artifact]));
    const rarityOrder = Object.keys(CONFIG.rarities);
    const mineralsByTier = rarityOrder.map((_, index) => CONFIG.minerals.filter(mineral => mineral.tier === index + 1));
    const geologyTiers = CONFIG.skills.vein.effects.tier;
    const zaboiIds = Object.keys(CONFIG.zaboi);
    const achievementsById = Object.fromEntries(CONFIG.achievements.map(achievement => [achievement.id, achievement]));
    const achievementsByCategory = Object.fromEntries(CONFIG.achievementCategories.map(category => [category.id, CONFIG.achievements.filter(achievement => achievement.category === category.id)]));
    const priceFormatter = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 });
    const weightFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1, useGrouping: false });
    const effectFormatter = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2, useGrouping: false });

    function newMineralFindCount(s) {
      return ["smoky-quartz", "azurite", "malachite", "fluorite", "kyanite", "watermelon-tourmaline", "rhodochrosite", "morganite", "moonstone", "black-opal"]
        .filter(id => s.foundTypes.has(id)).length;
    }

    function skillPredecessor(config, skills = CONFIG.skills) {
      const parent = Object.hasOwn(skills, config.requires) ? skills[config.requires] : null;
      return parent && parent.branch === config.branch && parent.order === config.order - 1 ? parent : null;
    }

    function checkSkillTree(skills) {
      const issues = [], entries = Object.entries(skills);
      for (const branch of CONFIG.branches) {
        const nodes = entries.filter(([, node]) => node.branch === branch.id).map(([, node]) => node);
        const orders = branch.orders ?? 4, forks = nodes.filter(node => node.order === orders);
        if (TREE_RADII.slice(0, orders - 1).some((_, i) => nodes.filter(node => node.order === i + 1).length !== 1)
          || (forks.length === 1 ? forks[0].fork !== undefined : forks.length !== 2 || !forks.some(node => node.fork === -1) || !forks.some(node => node.fork === 1))) {
          issues.push(`неверный порядок или вилка: ${branch.name}`);
        }
      }
      for (const [id, node] of entries) {
        const parent = Object.hasOwn(skills, node.requires) ? skills[node.requires] : null;
        const branch = CONFIG.branches.find(branch => branch.id === node.branch), orders = branch?.orders ?? 4;
        if (parent && parent.branch !== node.branch) issues.push(`межветочная ссылка: ${id} → ${node.requires}`);
        if (!branch || !TREE_RADII[node.order - 1] || node.order > orders
          || (node.angleOffset !== undefined && (![2, 3].includes(node.order) || !Number.isFinite(node.angleOffset) || Math.abs(node.angleOffset) > 10))
          || (node.order < orders && node.fork !== undefined) || (node.requiresLevel ?? 1) !== 1
          || (node.order === 1 ? node.requires !== undefined : !skillPredecessor(node, skills))) issues.push(`неверный узел или зависимость: ${id}`);
      }
      return issues;
    }
