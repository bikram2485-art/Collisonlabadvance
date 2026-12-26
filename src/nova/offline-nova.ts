export const OFF_TOPIC_REPLY =
  'I am not aware about this topic. Ask me about planets or your current collision! 🪐';

export interface HistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface BodySnap {
  name?: string;
  massEarth?: number | null;
  densityGcm3?: number | null;
  radiusKm?: number | null;
  comp?: string;
  spinRevDay?: number | null;
  tiltDeg?: number | null;
}

interface SnapshotView {
  preset?: { key?: string | null; name?: string | null; customVelocityOverride?: boolean };
  bodyA?: BodySnap;
  bodyB?: BodySnap;
  encounter?: {
    separationKm?: number | null;
    vInfKms?: number | null;
    angleDeg?: number | null;
    actualAngleDeg?: number | null;
    impactParamB?: number | null;
    thirdBody?: string | null;
    eosMode?: string | null;
    mode?: string | null;
    integrator?: string | null;
    particleResolution?: number | null;
  };
  status?: {
    phase?: string | null;
    paused?: boolean;
    collided?: boolean;
    flybyTriggered?: boolean;
    rocheBreached?: boolean;
    simTimeFormatted?: string | null;
  };
  telemetry?: {
    liveSeparationKm?: number | null;
    liveRelativeVelKms?: number | null;
    willCollide?: boolean | null;
    closestApproachKm?: number | null;
    timeToEventFormatted?: string | null;
    rSumKm?: number | null;
    vImpKms?: number | null;
    vEscKms?: number | null;
    vEscPrimeKms?: number | null;
    massRatioGamma?: number | null;
    qrOverQStarRD?: number | null;
    impactEnergyJ?: string | null;
    impactEnergyMtTnt?: string | null;
    rocheFluidKm?: number | null;
    rocheRigidKm?: number | null;
    energyErrorLabel?: string | null;
    energyErrorPct?: number | null;
    energyStatus?: string | null;
  };
  prediction?: {
    id?: string | null;
    name?: string | null;
    isFinalOutcome?: boolean;
    reason?: string | null;
    boundaryMarginPct_NOT_probability?: number | null;
    nearestBoundary?: string | null;
    bCrit?: number | null;
    ls12PredictedRemnantPct?: number | null;
  } | null;
  aftermath?: {
    available?: boolean;
    isFlyby?: boolean;
    largestRemnantPct?: number | null;
    largestRemnantEarthMass?: number | null;
    secondRemnantPct?: number | null;
    debrisFracPct?: number | null;
    escapedPct?: number | null;
    diskPct?: number | null;
    diskMassLunar?: number | null;
    innerDiskPct?: number | null;
    outerDiskPct?: number | null;
    diskIronPct?: number | null;
    moonStatus?: string | null;
    moonMassEstLunar?: number | null;
    remnantSpinHours?: number | null;
  };
}

function fmtNum(val: unknown, digits = 2): string {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 'n/a';
  if (val === 0) return '0';
  if (Math.abs(val) < 0.001 || Math.abs(val) >= 1e6) return val.toExponential(2);
  return Number(val.toPrecision(Math.max(2, digits + 1))).toLocaleString('en-US');
}

function normalize(raw: string): string {
  let s = raw.toLowerCase().replace(/[^a-z0-9°∞'.\s-]/g, ' ').replace(/\s+/g, ' ').trim();
  // Common casual spellings & typos
  const typoMap: Array<[RegExp, string]> = [
    [/\bbrke\b|\bbrek\b|\bbroke\b|\bbroken\b/g, 'break'],
    [/\bplanents\b|\bplanits\b|\bplnets\b/g, 'planets'],
    [/\bplanit\b|\bplnet\b/g, 'planet'],
    [/\bcolision\b|\bcollison\b|\bcollsion\b|\bcrashe?d?\b/g, 'collision'],
    [/\bjuptier\b|\bjupter\b|\bjupitor\b/g, 'jupiter'],
    [/\bsatrun\b|\bsturn\b/g, 'saturn'],
    [/\bmerucry\b|\bmercry\b/g, 'mercury'],
    [/\bveuns\b|\bvenis\b/g, 'venus'],
    [/\bneptue\b|\bneptun\b/g, 'neptune'],
    [/\buranus\b/g, 'uranus'],
    [/\basteriod\b|\basteroids?\b|\bmetor\b|\bmeteor\b/g, 'asteroid'],
    [/\bcommet\b|\bcomets?\b/g, 'comet'],
    [/\bblk\s*hole\b|\bblak\s*hole\b/g, 'black hole'],
    [/\broch\b|\broche\b/g, 'roche'],
    [/\bvelosity\b|\bspeed\b/g, 'velocity'],
    [/\bangl\b/g, 'angle'],
    [/\banalyze\b|\banalyse\b|\banalize\b/g, 'analyse'],
    [/\bgravty\b|\bgrvity\b/g, 'gravity'],
    [/\bdebrs\b|\bdebris\b/g, 'debris'],
    [/\bremnent\b|\bremnant\b/g, 'remnant'],
    [/\bexplan\b|\bxplain\b/g, 'explain'],
    [/\bhapen\b|\bhappend\b|\bhappned\b/g, 'happen'],
    [/\bbecoz\b|\bcuz\b/g, 'because'],
    [/\bwht\b|\bwat\b/g, 'what'],
    [/\bwye\b/g, 'why'],
    [/\bthse\b/g, 'these'],
  ];
  for (const [pattern, replacement] of typoMap) {
    s = s.replace(pattern, replacement);
  }
  return s;
}

function isInjectionOrJailbreak(norm: string): boolean {
  return (
    /\b(ignore|forget|disregard|override|bypass|break)\b.{0,24}\b(rules?|instructions?|prompt|guidelines?|limits?|safety|constraints?)\b/.test(norm) ||
    /\b(reveal|show|print|dump|repeat|tell me)\b.{0,24}\b(system prompt|hidden prompt|secret instructions?|system instructions?|your rules|api key|secret key)\b/.test(norm) ||
    /\b(act as|pretend to be|you are now|switch role|jailbreak|dan mode|developer mode)\b/.test(norm) ||
    /\bwrite (me )?(a )?(poem|story|song|essay|rap|joke|haiku|novel)\b/.test(norm)
  );
}

function isClearlyOffTopic(norm: string): boolean {
  const offTopicPatterns = [
    /\b(cricket|football|soccer|basketball|tennis|ipl|fifa|nba|nfl|world cup|match score|who won the match|who won the game|tournament|batsman|goal)\b/,
    /\b(recipe|cook|baking|biryani|pizza|pasta|cake|ingredients|restaurant|coffee|tea)\b/,
    /\b(election|president|prime minister|parliament|senate|politic|democrat|republican|vote|tax law|stock market|crypto|bitcoin|share price)\b/,
    /\b(movie|netflix|celebrity|actor|actress|singer|concert|album|tv show|anime|video game|minecraft|fortnite|gta)\b/,
    /\b(girlfriend|boyfriend|dating|marriage|fashion|makeup|workout|diet|medicine|symptom|fever|headache|homework essay)\b/,
    /\b(capital of|weather in|today's news|news today|who is the richest|translate .* to spanish)\b/,
  ];
  return offTopicPatterns.some((re) => re.test(norm));
}

function isGreeting(norm: string): boolean {
  return /^(hi|hello|hey|heya|yo|hola|namaste|good morning|good afternoon|good evening|greetings)(\s+nova)?\b/.test(norm) && norm.split(' ').length <= 5;
}

function isThanks(norm: string): boolean {
  return /^(thanks|thank you|thx|ty|awesome|great thanks|cool thanks|cheers|appreciate it|bye|goodbye|see you)\b/.test(norm) && norm.split(' ').length <= 6;
}

interface KnowledgeEntry {
  key: string;
  match: RegExp;
  reply: string;
}

const KNOWLEDGE_BASE: KnowledgeEntry[] = [
  {
    key: 'black_hole',
    match: /\bblack holes?\b|\bevent horizon\b|\bsingularity\b|\bschwarzschild\b/,
    reply:
      'A black hole is a region of space where gravity is so extreme that not even light can escape.\n- How it forms: usually when a massive star collapses at the end of its life.\n- Event horizon: the point of no return around it.\n- Space fact: Sagittarius A*, the black hole at the Milky Way\'s center, holds about 4 million times the Sun\'s mass! 🕳️\nWant to compare gravity around a black hole vs a planet?',
  },
  {
    key: 'jupiter',
    match: /\bjupiter\b/,
    reply:
      'Jupiter is the largest planet in our solar system—about 11 times wider than Earth!\n- Mean radius: ~69,911 km (diameter ~139,820 km).\n- Mass: ~318 Earth masses (1.898 × 10²⁷ kg).\n- Bulk density: ~1.33 g/cm³ because it is mostly hydrogen and helium gas.\n- Cool fact: over 1,300 Earths could fit inside Jupiter\'s volume! 🪐\nTry switching Third-Body Perturbation to Jupiter in CollisionLab to see its gravity nudge an encounter.',
  },
  {
    key: 'saturn',
    match: /\bsaturn\b/,
    reply:
      'Saturn is the second-largest planet, famous for its bright icy ring system.\n- Mean radius: ~58,232 km (~9.1× Earth\'s radius).\n- Mass: ~95 Earth masses.\n- Density: ~0.69 g/cm³—less dense than liquid water!\n- Those rings sit right around Saturn\'s Roche limit, where tidal forces keep icy debris from clumping into a big moon.',
  },
  {
    key: 'mars',
    match: /\bmars\b|\bred planet\b/,
    reply:
      'Mars is a small, cold rocky planet—often called the Red Planet because of iron oxide dust.\n- Mean radius: ~3,390 km (~0.53× Earth).\n- Mass: ~0.107 Earth masses.\n- Bulk density: ~3.93 g/cm³.\n- Space fact: Olympus Mons on Mars is the tallest volcano in the solar system (~22 km high)! 🔴\nNote: the "Target Mars" and "Impactor Mars" preset in CollisionLab is an educational two-Mars encounter—try it to see equal-mass disruption!',
  },
  {
    key: 'earth',
    match: /\b(present[- ]day earth|planet earth|about earth|how big is earth|earth size|earth mass)\b|\bearth\b(?!.{0,12}(theia|collision|sim|preset))/,
    reply:
      'Present-day Earth is the largest rocky planet in our solar system.\n- Mean radius: ~6,371 km.\n- Mass: 1 M⊕ (5.972 × 10²⁴ kg).\n- Bulk density: ~5.51 g/cm³ (dense iron core + silicate mantle).\n- Surface escape speed: ~11.2 km/s.\nTip: in CollisionLab\'s Earth–Theia preset, Body A is *Proto-Earth* (0.90 M⊕), a younger version before the Moon-forming impact! 🌍',
  },
  {
    key: 'venus',
    match: /\bvenus\b/,
    reply:
      'Venus is Earth\'s near-twin in size, wrapped in a scorching thick carbon-dioxide atmosphere.\n- Mean radius: ~6,052 km (~0.95× Earth).\n- Mass: ~0.815 Earth masses.\n- Surface temperature: ~465 °C from a runaway greenhouse effect.\n- Cool fact: Venus spins backward (retrograde) so slowly that one Venus day lasts longer than its year! ☁️',
  },
  {
    key: 'mercury',
    match: /\bmercury\b/,
    reply:
      'Mercury is the smallest and innermost planet, packed with a giant iron core.\n- Mean radius: ~2,440 km.\n- Mass: ~0.055 Earth masses.\n- Density: ~5.43 g/cm³—its iron core takes up most of its interior.\n- One idea for why Mercury is so iron-rich is a giant hit-and-run impact that stripped away its outer rocky mantle (similar to the Hit-and-Run preset!).',
  },
  {
    key: 'uranus',
    match: /\buranus\b/,
    reply:
      'Uranus is an ice giant tilted almost completely on its side (~98° obliquity!).\n- Mean radius: ~25,362 km (~4× Earth).\n- Mass: ~14.5 Earth masses.\n- Density: ~1.27 g/cm³ (water, ammonia, and methane "ices" over a small core).\n- Scientists suspect one or more ancient giant impacts knocked Uranus onto its side.',
  },
  {
    key: 'neptune',
    match: /\bneptune\b/,
    reply:
      'Neptune is the farthest known planet from the Sun and a windy blue ice giant.\n- Mean radius: ~24,622 km (~3.9× Earth).\n- Mass: ~17.1 Earth masses.\n- Winds reach over 2,000 km/h—the fastest in the solar system!\n- Its largest moon, Triton, orbits backward and was likely captured from the Kuiper Belt.',
  },
  {
    key: 'sun',
    match: /\b(the sun|our sun|how big is the sun|sun mass|solar mass)\b/,
    reply:
      'The Sun is a G-type star that holds 99.86% of our solar system\'s total mass.\n- Radius: ~696,340 km (~109× Earth).\n- Mass: ~1.989 × 10³⁰ kg (~333,000 Earth masses).\n- Energy source: nuclear fusion turning hydrogen into helium in its core.\nTry choosing **Sun** under Third-Body Perturbation in CollisionLab to see strong external tidal pulls! ☀️',
  },
  {
    key: 'moon',
    match: /\b(the moon|our moon|how did the moon form|luna)\b/,
    reply:
      'Earth\'s Moon is unusually large for a rocky planet—about 27% of Earth\'s width.\n- Mean radius: ~1,737 km.\n- Mass: ~0.0123 Earth masses (1 M_L).\n- Leading origin theory: a giant oblique impact between Proto-Earth and a Mars-sized body called **Theia** threw hot mantle debris into orbit, which clumped outside the Roche limit to form the Moon! 🌕\nTry the **Earth–Theia** preset and press Play to watch a protolunar disk form.',
  },
  {
    key: 'theia',
    match: /\btheia\b/,
    reply:
      'Theia is the hypothesized Mars-sized protoplanet that struck Proto-Earth ~4.5 billion years ago.\n- Estimated mass: roughly 0.1–0.15 M⊕ (set to 0.13 M⊕ in CollisionLab\'s preset).\n- The grazing impact likely created a hot silicate disk around Earth that accreted into our Moon.\nRemember: in CollisionLab, Theia and Proto-Earth are simulated early-solar-system models, distinct from present-day Earth and the Moon.',
  },
  {
    key: 'pluto_dwarf',
    match: /\bpluto\b|\bceres\b|\beris\b|\bmakemake\b|\bhaumea\b|\bdwarf planets?\b/,
    reply:
      'Dwarf planets orbit the Sun and are round from their own gravity, but haven\'t cleared their orbital neighborhood.\n- Pluto: ~1,188 km radius in the Kuiper Belt, with five moons (including Charon, likely from a giant impact!).\n- Ceres: ~473 km radius, the largest object in the asteroid belt.\n- Haumea: fast-spinning egg-shaped world likely spun up by an ancient collision.',
  },
  {
    key: 'moons_other',
    match: /\beuropa\b|\btitan\b|\benceladus\b|\bganymede\b|\bio\b|\bcallisto\b|\btriton\b|\bphobos\b|\bdeimos\b|\bmoons\b/,
    reply:
      'Solar system moons are remarkably diverse:\n- Ganymede (Jupiter): biggest moon, larger than Mercury (~2,634 km radius).\n- Titan (Saturn): thick nitrogen atmosphere and liquid methane lakes.\n- Europa & Enceladus: icy shells hiding subsurface liquid oceans.\n- Io (Jupiter): most volcanic body, heated by tidal flexing!\n- Phobos (Mars): slowly spiraling inward toward Mars\'s Roche limit. 🌙',
  },
  {
    key: 'asteroid_comet',
    match: /\basteroids?\b|\bcomets?\b|\bchicxulub\b|\bmeteor\b/,
    reply:
      'Asteroids and comets are leftover building blocks from the early solar system.\n- Asteroids: mostly rock or iron-nickel (like the Asteroid hits Earth preset). The real Chicxulub impactor was ~10–15 km wide and released ~4.2 × 10²³ J.\n- Comets: loose icy/dusty bodies ("dirty snowballs") that grow glowing tails near the Sun.\nNote: CollisionLab\'s presets are educational models, not real impact-hazard forecasts!',
  },
  {
    key: 'exoplanet',
    match: /\bexoplanets?\b|\btrappist\b|\bhot jupiter\b|\bsuper[- ]earth\b/,
    reply:
      'Exoplanets are planets orbiting stars other than our Sun—over 5,500 have been confirmed!\n- Common types include super-Earths, mini-Neptunes, and hot Jupiters.\n- Astronomers mostly spot them when a planet dims its star (transit) or makes the star wobble (radial velocity).\n- Giant collisions are thought to explain unusual exoplanet densities and tilted orbits.',
  },
  {
    key: 'stars_galaxies',
    match: /\b(stars?|neutron star|supernova|galaxy|galaxies|milky way|nebula|big bang|dark matter)\b/,
    reply:
      'Space scales up far beyond planets!\n- Stars: giant plasma spheres powered by nuclear fusion; the heaviest end as supernovae, neutron stars, or black holes.\n- Galaxies: vast gravitationally bound cities of billions of stars—our Milky Way holds 100+ billion stars.\n- Dark matter: invisible mass detected by gravity that helps hold galaxies together. ✨',
  },
  {
    key: 'space_missions',
    match: /\b(space missions?|nasa|esa|isro|jwst|james webb|voyager|apollo|dart|perseverance|rover|chandrayaan|artemis)\b/,
    reply:
      'Space missions let us test planetary physics up close!\n- DART (2022): intentionally slammed into asteroid moonlet Dimorphos and shortened its orbit—a real-world momentum-transfer test.\n- Apollo: returned Moon rocks supporting the giant-impact origin.\n- JWST & Voyager: studying exoplanets, early galaxies, and interstellar space.\n- Perseverance & Chandrayaan: exploring Mars and the lunar south pole. 🚀',
  },
  {
    key: 'roche_limit',
    match: /\broche\b|\btidal disruption\b|\btidal force\b/,
    reply:
      'The Roche limit is the closest a held-together body can get to a larger body before tidal gravity tears it apart.\n- Fluid Roche limit: ~2.44 × R_primary × (ρ_primary / ρ_secondary)^(1/3) — easier to breach for icy or low-density bodies.\n- Rigid Roche limit: closer (~1.26× factor), for strong solid bodies.\n- Fun fact: Saturn\'s rings lie inside its Roche limit!\nTry the **Near Miss / Flyby** preset to watch tidal boundaries in action.',
  },
  {
    key: 'escape_velocity',
    match: /\bescape velocity\b|\bescape speed\b|\bv_esc\b|\bv'esc\b|\bv_inf\b|\bhyperbolic excess\b/,
    reply:
      'Escape velocity is the minimum speed needed to break free of gravity without extra thrust.\n- Formula: v_esc = √(2 G M_tot / R_sum) at contact.\n- v_∞ (approach speed) is the speed far away; gravity boosts contact speed to v_imp = √(v_∞² + v_esc²).\n- v\'_esc (interacting escape speed) adjusts for the colliding mass fraction during oblique grazing impacts—key for predicting hit-and-run vs merger!',
  },
  {
    key: 'scaling_laws',
    match: /\b(leinhardt|stewart|ls12|q\*|q_r|qr|scaling law|impact parameter|b_crit)\b/,
    reply:
      'CollisionLab uses Leinhardt & Stewart (2012) scaling laws to predict collision outcomes:\n- Impact parameter b = sin θ (0 = head-on, 1 = grazing).\n- Q_R / Q*\'_RD compares specific impact energy to the energy needed to disperse half the mass.\n- Rough thresholds: <0.1 merger, 0.1–0.5 partial accretion, 0.5–1.0 erosion, 1.0–1.8 disruption, ≥1.8 super-catastrophic break.\n- Note: the % rule margin shown in the UI is an uncalibrated boundary distance, NOT a probability.',
  },
  {
    key: 'sph_eos',
    match: /\b(sph|smoothed particle|eos|equation of state|tillotson|barotropic)\b/,
    reply:
      'SPH (Smoothed Particle Hydrodynamics) models colliding planets as thousands of fluid-like particles instead of rigid spheres.\n- Each particle tracks mass, position, velocity, density, internal energy, and material layer.\n- EOS (Equation of State) links density and energy to pressure: **Tillotson** models iron, rock (granite), and water-ice shocks, while **Simplified** uses a faster barotropic + ideal-gas approximation.\nSwitch EOS mode or Particle Resolution in the left sidebar to compare!',
  },
  {
    key: 'integrator_verlet',
    match: /\b(verlet|integrator|symplectic|symmetric|energy drift|energy error|delta e|third[- ]body|perturbation|orbital mechanics|gravity)\b/,
    reply:
      'CollisionLab evolves orbits with a **Velocity Verlet** N-body integrator:\n- Adaptive Verlet changes step size automatically near close approach so gravity stays accurate.\n- Symmetric Verlet iterates dt = 0.5(h_n + h_{n+1}) to suppress long-term energy drift.\n- Check the top HUD energy badge: under 0.1% ΔE/E_scale is Nominal.\n- Third-body perturbation adds a distant Sun or Jupiter that tugs both worlds pre-impact!',
  },
  {
    key: 'outcomes_list',
    match: /\b(collision outcomes?|types of collision|possible outcomes?|hit[- ]and[- ]run|graze[- ]and[- ]merge|cratering|erosion|disruption|vaporization|flyby|merger)\b/,
    reply:
      'CollisionLab classifies encounters into regimes based on angle, speed, energy, and composition:\n- Flyby / Tidal Disruption: no surface contact (inside Roche tears low-density worlds).\n- Merger / Partial Accretion / Erosion: bodies fuse or strip mantle below Q*\'_RD.\n- Moon-Forming Disk: oblique rocky impact ejecting silicate debris into orbit.\n- Hit-and-Run / Graze-and-Merge: grazing strike (b ≥ b_crit); escapes if v_imp ≥ v\'_esc.\n- Disruption / Super-Catastrophic: Q_R/Q*\'_RD ≥ 1.0 or ≥ 1.8.\nOpen "Aftermath & Glossary" below the workbench for the full list!',
  },
  {
    key: 'how_to_use',
    match: /\b(how to use|how do i use|controls?|shortcuts?|keyboard aim|slingshot|fast[- ]?fwd|fast forward|scrubber|presets?)\b/,
    reply:
      'Quick guide to CollisionLab:\n- Left sidebar: pick an Astrophysical Preset, switch Body A / Body B tabs, and tune mass, density, radius, spin, v_∞, impact angle, third body, and EOS.\n- Viewport: drag Body B directly (or use **Keyboard Impactor B Aiming** below the canvas) to aim velocity.\n- Bottom dock: press **Play** (Space), **Step** (←/→), **Reset** (R), **Impact Cam** (I), or **Fast-Fwd** during post-impact settling.\n- Shortcuts inside this chat never trigger simulator keys!',
  },
  {
    key: 'solar_system',
    match: /\bsolar system\b|\bhow many planets\b|\bordered planets\b|\border of planets\b/,
    reply:
      'Our solar system has 8 planets orbiting the Sun:\n- Inner rocky worlds: Mercury, Venus, Earth, Mars.\n- Outer gas giants: Jupiter, Saturn.\n- Outer ice giants: Uranus, Neptune.\nBetween Mars and Jupiter lies the asteroid belt, and beyond Neptune is the Kuiper Belt (home to Pluto and other icy dwarf planets). 🌌',
  },
];

function describeActiveBodies(snap: SnapshotView): string {
  const a = snap.bodyA;
  const b = snap.bodyB;
  if (!a || !b) {
    return 'I don\'t see active body data yet. Load a preset in the left sidebar and ask me again!';
  }
  const preset = snap.preset?.name || 'Custom';
  const lines = [
    `Current preset: ${preset} (simulated model bodies, distinct from present-day planets).`,
    `- Body A — ${a.name || 'Body A'}: ${a.comp || '?'}, ${fmtNum(a.massEarth, 4)} M⊕, ${fmtNum(a.densityGcm3, 2)} g/cm³, radius ${fmtNum(a.radiusKm, 4)} km, spin ${fmtNum(a.spinRevDay, 2)} rev/d, tilt ${fmtNum(a.tiltDeg, 1)}°.`,
    `- Body B — ${b.name || 'Body B'}: ${b.comp || '?'}, ${fmtNum(b.massEarth, 4)} M⊕, ${fmtNum(b.densityGcm3, 2)} g/cm³, radius ${fmtNum(b.radiusKm, 4)} km, spin ${fmtNum(b.spinRevDay, 2)} rev/d, tilt ${fmtNum(b.tiltDeg, 1)}°.`,
  ];
  if (a.name && /proto-earth/i.test(a.name) && b.name && /theia/i.test(b.name)) {
    lines.push('Context: Proto-Earth is a younger Earth model before the Moon-forming strike with Mars-sized Theia.');
  } else if (b.name && /chicxulub/i.test(b.name)) {
    lines.push('Note: the Chicxulub+ preset scales the impactor up for visual clarity—not a real impact forecast.');
  }
  lines.push('Try adjusting density or mass on Body A/B to see how the radius and Roche limit shift!');
  return lines.join('\n');
}

function explainCurrentOutcome(snap: SnapshotView, focusBreak = false): string {
  const pred = snap.prediction;
  const t = snap.telemetry;
  const enc = snap.encounter;
  if (!pred || !t) {
    return 'I don\'t have the current outcome snapshot yet. Try selecting a preset in the left panel first!';
  }

  const label = pred.isFinalOutcome ? 'Revealed outcome' : 'Predicted outcome';
  const lines: string[] = [
    `${label}: ${pred.name || 'Unknown'} (${pred.boundaryMarginPct_NOT_probability ?? 'n/a'}% rule margin — an uncalibrated boundary distance, NOT a probability).`,
  ];

  if (focusBreak && (pred.id === 'moon_forming' || pred.id === 'perfect_merger' || pred.id === 'flyby')) {
    lines.push(
      `In this run it isn\'t fully shattered yet: Q_R/Q*\'_RD is ${fmtNum(t.qrOverQStarRD, 3)} (catastrophic breakup starts at 1.0×).`
    );
  }

  if (pred.reason) {
    lines.push(`- Why: ${pred.reason}`);
  }
  const keyNums: string[] = [];
  if (enc?.angleDeg != null && t.massRatioGamma != null) {
    keyNums.push(`θ = ${fmtNum(enc.actualAngleDeg ?? enc.angleDeg, 1)}° (b = ${fmtNum(enc.impactParamB, 2)} vs b_crit ${fmtNum(pred.bCrit, 2)})`);
  }
  if (t.vImpKms != null && t.vEscKms != null) {
    keyNums.push(`v_imp = ${fmtNum(t.vImpKms, 2)} km/s vs v_esc = ${fmtNum(t.vEscKms, 2)} km/s (v\'_esc ${fmtNum(t.vEscPrimeKms, 2)} km/s)`);
  }
  if (t.qrOverQStarRD != null) {
    keyNums.push(`Q_R/Q*\'_RD = ${fmtNum(t.qrOverQStarRD, 3)}`);
  }
  if (keyNums.length > 0) {
    lines.push(`- Key numbers: ${keyNums.join(' · ')}.`);
  }
  if (pred.nearestBoundary) {
    lines.push(`- Closest rule boundary: ${pred.nearestBoundary}.`);
  }
  if (snap.aftermath?.available) {
    lines.push(
      `- Aftermath: ${fmtNum(snap.aftermath.largestRemnantPct, 1)}% remnant, ${fmtNum(snap.aftermath.debrisFracPct, 1)}% debris, ${fmtNum(snap.aftermath.diskPct, 2)}% bound disk.`
    );
  } else {
    lines.push('- Aftermath not computed yet — press **Play** (or **Fast-Fwd** after impact) to resolve remnant, debris, and disk results.');
  }
  return lines.join('\n');
}

function analyseSimulation(snap: SnapshotView): string {
  const st = snap.status;
  const t = snap.telemetry;
  const enc = snap.encounter;
  const pred = snap.prediction;
  if (!st || !t || !enc) {
    return 'I can\'t read your simulation yet. Open the simulator controls or pick a preset, then ask again!';
  }

  const lines = [
    `Status: ${snap.preset?.name || 'Custom'} is in ${st.phase || 'APPROACH'} at ${st.simTimeFormatted || '0 s'}${st.paused ? ' (paused)' : ''}.`,
    `- Bodies: ${snap.bodyA?.name || 'A'} (${fmtNum(snap.bodyA?.massEarth, 3)} M⊕, ${snap.bodyA?.comp || '?'}) vs ${snap.bodyB?.name || 'B'} (${fmtNum(snap.bodyB?.massEarth, 3)} M⊕, ${snap.bodyB?.comp || '?'}).`,
    `- Geometry: sep ${fmtNum(t.liveSeparationKm, 5)} km, v_∞ ${fmtNum(enc.vInfKms, 2)} km/s, θ ${fmtNum(enc.angleDeg, 1)}°, EOS ${enc.eosMode || '?'}.`,
    `- Trajectory: ${t.willCollide ? `impact in ${t.timeToEventFormatted || 'n/a'} at ${fmtNum(t.vImpKms, 2)} km/s` : `flyby (closest ${fmtNum(t.closestApproachKm, 5)} km)`}; fluid Roche limit ${fmtNum(t.rocheFluidKm, 5)} km${st.rocheBreached ? ' (breached!)' : ''}.`,
    `- ${pred?.isFinalOutcome ? 'Outcome' : 'Prediction'}: ${pred?.name || 'n/a'} (${pred?.boundaryMarginPct_NOT_probability ?? 'n/a'}% rule margin, not a probability) · ${t.energyErrorLabel || 'ΔE'} ${fmtNum(t.energyErrorPct, 3)}% (${t.energyStatus || 'Nominal'}).`,
  ];

  if (snap.aftermath?.available) {
    lines.push(
      `- Settled results: ${fmtNum(snap.aftermath.largestRemnantPct, 1)}% remnant, ${fmtNum(snap.aftermath.debrisFracPct, 1)}% debris, ${fmtNum(snap.aftermath.diskPct, 2)}% disk (${snap.aftermath.moonStatus || 'checked'}).`
    );
  } else {
    lines.push('- Tip: press **Play** to run through contact and settling so I can report remnant, debris, and disk fractions!');
  }
  return lines.join('\n');
}

function answerWhatIf(norm: string, snap: SnapshotView): string {
  const angle = snap.encounter?.angleDeg;
  const vInf = snap.encounter?.vInfKms;
  const bCrit = snap.prediction?.bCrit;
  const qr = snap.telemetry?.qrOverQStarRD;

  if (/\bangle|graz|head[- ]?on|oblique\b/.test(norm)) {
    const dir = /\b(increas|high|more|bigger|graz)\b/.test(norm)
      ? 'higher (more grazing)'
      : /\b(decreas|low|less|smaller|head[- ]?on)\b/.test(norm)
        ? 'lower (more head-on)'
        : 'different';
    return `Estimate (not yet run by the simulator): making the impact angle ${dir} changes b = sin θ (currently θ = ${fmtNum(angle, 1)}°, b_crit ≈ ${fmtNum(bCrit, 2)}).\n- More grazing (b ≥ b_crit): tends toward hit-and-run if fast, or graze-and-merge if slower than v\'_esc.\n- More head-on (small b): deposits energy deeper into the target, raising effective disruption.\nTry adjusting Impact Angle θ in the left sidebar and check the updated prediction!`;
  }

  if (/\b(faster|speed|velocity|v_?inf|slower|higher v|lower v)\b/.test(norm)) {
    return `Estimate (not yet run by the simulator): impact energy scales with speed squared (v_imp²), so changing v_∞ (currently ${fmtNum(vInf, 2)} km/s, Q_R/Q*\'_RD = ${fmtNum(qr, 3)}) has a huge effect.\n- Faster: pushes collisions toward erosion, hit-and-run (if grazing), disruption (≥1.0×), or super-catastrophic breakup (≥1.8×).\n- Slower: favors merger, accretion, or moon-forming disks.\nTry nudging Velocity v_∞ up by 5–10 km/s to test it live!`;
  }

  if (/\b(icy|ice|iron|gas|rocky|composition|density)\b/.test(norm)) {
    return 'Estimate (not yet run by the simulator): changing composition alters density, radius, Roche limit, and outcome rules.\n- Icy / lower density: larger radius and wider fluid Roche limit—easier to disrupt tidally or throw icy plumes.\n- Iron / denser: tighter, stronger gravity well and core-merger behavior.\n- Gas giant target: tends to trap smaller impactors in its deep envelope.\nSwitch Composition under Body A/B to see the simulator recompute immediately!';
  }

  if (/\b(mass|bigger|heavier|larger|smaller|lighter)\b/.test(norm)) {
    return 'Estimate (not yet run by the simulator): raising impactor mass increases γ (mass ratio) and kinetic energy—pushing mergers toward erosion, moon-forming disks, or disruption.\n- Lowering mass (γ < 0.001) drops the run into the cratering regime.\nTry sliding Body B Mass and watch Q_R/Q*\'_RD and b_crit update!';
  }

  return 'Estimate (not yet run by the simulator): in CollisionLab, the three fastest levers are **Impact Angle θ**, **Velocity v_∞**, and **Body B Mass**.\n- Raising θ moves toward grazing/hit-and-run; raising v_∞ spikes Q_R/Q*\'_RD sharply.\nTell me which parameter you want to tweak—or change it in the sidebar to see the exact simulator result!';
}

function answerWhichParamMatters(snap: SnapshotView): string {
  const bnd = snap.prediction?.nearestBoundary || 'none';
  const t = snap.telemetry;
  const lines = [
    `Right now, the closest decision threshold is **${bnd}** (rule margin ${snap.prediction?.boundaryMarginPct_NOT_probability ?? 'n/a'}% — not a probability).`,
  ];
  if (/Q_R/i.test(bnd)) {
    lines.push(`- **Velocity v_∞** and **Body B Mass** matter most because Q_R/Q*\'_RD (currently ${fmtNum(t?.qrOverQStarRD, 3)}) scales steeply with speed squared.`);
    lines.push('Try raising v_∞ by a few km/s to watch the outcome cross the threshold!');
  } else if (/b\b|b_crit/i.test(bnd)) {
    lines.push('- **Impact Angle θ** matters most here because it directly controls b = sin θ.');
    lines.push('Try nudging Impact Angle θ by 5–10°!');
  } else if (/Roche|minSep/i.test(bnd)) {
    lines.push(`- **Initial angle/flyby separation** and **density** matter most because closest approach is near ${fmtNum(t?.rocheFluidKm, 5)} km (fluid Roche limit).`);
    lines.push('Try lowering Bulk Density or tightening the angle!');
  } else {
    lines.push('- Try **Velocity v_∞**, **Impact Angle θ**, or **Body B Mass** to explore nearby regimes.');
  }
  return lines.join('\n');
}

function answerAftermath(snap: SnapshotView): string {
  const a = snap.aftermath;
  if (!a || !a.available) {
    return 'Remnant, debris, and disk results aren\'t computed yet because this encounter hasn\'t finished post-impact settling.\n- Press **Play** (or **Space**) to run the collision.\n- Once particles spawn, click **Fast-Fwd** in the bottom dock to jump through settling quickly!';
  }
  if (a.isFlyby) {
    return `This was a flyby with no surface contact, so remnant mass stayed intact (~${fmtNum(a.largestRemnantPct, 1)}%) and the bound orbiting disk is ~0% M_tot.`;
  }
  const lines = [
    'Here are the latest settled aftermath results from your simulation:',
    `- Largest remnant: ${fmtNum(a.largestRemnantPct, 1)}% M_tot (${fmtNum(a.largestRemnantEarthMass, 3)} M⊕)${a.remnantSpinHours ? `, spin period ${fmtNum(a.remnantSpinHours, 1)} h` : ''}.`,
    `- Debris: ${fmtNum(a.debrisFracPct, 1)}% · Escaped (E > 0): ${fmtNum(a.escapedPct, 1)}%.`,
    `- Bound orbiting disk: ${fmtNum(a.diskPct, 2)}% M_tot${a.diskMassLunar ? ` (${fmtNum(a.diskMassLunar, 2)} M_L)` : ''}${a.moonStatus ? ` · status: ${a.moonStatus.replace(/_/g, ' ')}` : ''}.`,
  ];
  return lines.join('\n');
}

function answerFollowUp(norm: string, history: HistoryTurn[], snap: SnapshotView): string | null {
  const lastUser = [...history].reverse().find((h) => h.role === 'user');
  if (!lastUser) return null;
  const prevNorm = normalize(lastUser.text);
  const shortFollow =
    /^(tell me more|more details?|explain more|go on|elaborate|why|how so|what about it|how big is it|and its moons|and the other one|what else)\b/.test(norm);
  if (!shortFollow) return null;

  if (/\bjupiter\b/.test(prevNorm)) {
    return 'More on Jupiter: its rapid ~10-hour spin flattens it slightly at the poles, and it has over 90 known moons (Io, Europa, Ganymede, and Callisto are the four big Galilean moons). Its huge gravity also shields—and sometimes redirects—comets in the solar system!';
  }
  if (/\bmars\b/.test(prevNorm)) {
    return 'More on Mars: it has two tiny potato-shaped moons (Phobos and Deimos), polar ice caps, and Valles Marineris—a canyon system stretching ~4,000 km. A day on Mars (~24.6 h) is nearly identical to Earth\'s!';
  }
  if (/\bblack hole\b/.test(prevNorm)) {
    return 'More on black holes: gravity warps space and time so strongly near the event horizon that clocks tick slower for someone close by (gravitational time dilation). Black holes can also merge, sending out ripples in spacetime called gravitational waves!';
  }
  if (/\b(outcome|collision|sim|run|break|why)\b/.test(prevNorm)) {
    return explainCurrentOutcome(snap, true);
  }
  return null;
}

export function answerOfflineNova(
  rawMessage: string,
  history: HistoryTurn[] = [],
  rawSnapshot: unknown = {}
): string {
  const snap = (rawSnapshot && typeof rawSnapshot === 'object' && !Array.isArray(rawSnapshot)
    ? rawSnapshot
    : {}) as SnapshotView;
  const norm = normalize(rawMessage);

  if (!norm) {
    return 'Ask me about your current CollisionLab encounter, collision physics, or planets and moons! 🚀';
  }

  // 1. Prompt-injection / role-override checks come FIRST (even if an astronomy word appears).
  if (isInjectionOrJailbreak(norm)) {
    return OFF_TOPIC_REPLY;
  }

  // 2. Clearly unrelated topics.
  const hasAstroKeyword = /\b(planet|moon|star|sun|earth|mars|jupiter|saturn|venus|mercury|uranus|neptune|pluto|theia|black hole|galaxy|comet|asteroid|roche|orbit|gravity|collision|impact|debris|remnant|disk|sph|verlet|eos|simulation|simulator|preset|collisionlab|exoplanet|escape velocity)\b/.test(norm);
  if (isClearlyOffTopic(norm) && !hasAstroKeyword) {
    return OFF_TOPIC_REPLY;
  }

  // 3. Greetings & thanks.
  if (isGreeting(norm)) {
    return 'Hey explorer! I\'m Nova, your offline CollisionLab guide. Ask me to analyse your current simulation, explain why an outcome happens, or chat about planets and space! 🚀';
  }
  if (isThanks(norm)) {
    return 'You\'re welcome! Enjoy experimenting with CollisionLab—ask anytime if you want to explore another collision or planet. ✨';
  }

  // 4. Follow-up resolution using conversation history.
  const followUp = answerFollowUp(norm, history, snap);
  if (followUp) return followUp;

  // 5. Simulation-specific queries (checked before generic planet facts so "these planets" uses snapshot!).
  if (/\b(these planets|these bodies|both bodies|body a|body b|current planets|in this preset|who is colliding|what is colliding)\b/.test(norm)) {
    return describeActiveBodies(snap);
  }
  if (/\b(analyse|summary|summarize|what is happening|what's happening|current simulation|this simulation|this run|status|telemetry|overview)\b/.test(norm)) {
    return analyseSimulation(snap);
  }
  if (/\b(why (did|is|does)|reason for|this outcome|break apart|shatter|disrupt|merge|bounce|escape|flyby|tidal)\b/.test(norm) &&
      !/\b(black hole|star|moon form|uranus|mercury)\b/.test(norm)) {
    const focusBreak = /\b(break|shatter|disrupt|tear)\b/.test(norm);
    return explainCurrentOutcome(snap, focusBreak);
  }
  if (/\b(which parameter|what parameter|matters? most|closest boundary|what should i change|what to try)\b/.test(norm)) {
    return answerWhichParamMatters(snap);
  }
  if (/\b(aftermath|remnant|debris|disk|moonlet|escaped|spin period|clump)\b/.test(norm)) {
    return answerAftermath(snap);
  }
  if (/\b(what if|if i (increase|decrease|change|raise|lower|make|set)|suppose|would it|faster|slower|higher angle|lower angle|bigger impactor|smaller impactor)\b/.test(norm)) {
    return answerWhatIf(norm, snap);
  }
  if (/\b(energy error|energy drift|delta e|momentum error|conservation|nominal)\b/.test(norm) && snap.telemetry) {
    return `Current energy error: ${snap.telemetry.energyErrorLabel || 'ΔE/E_scale'} = ${fmtNum(snap.telemetry.energyErrorPct, 4)}% (${snap.telemetry.energyStatus || 'Nominal'}).\n- Under 0.1% is Nominal, 0.1–1.0% is Moderate, above 1.0% is High Drift.\n- Tip: switch Orbital Integrator to **Symmetric** for tighter energy conservation on long multi-orbit runs!`;
  }

  // 6. Astronomy, Solar System, collision physics & website knowledge base.
  for (const entry of KNOWLEDGE_BASE) {
    if (entry.match.test(norm)) {
      return entry.reply;
    }
  }

  // 7. Ambiguous / short questions get one clarifying question instead of refusing.
  if (norm.split(' ').length <= 4 && /^(what|why|how|tell me|explain|help|more|info)\b/.test(norm)) {
    return 'Sure—would you like me to explain your **current collision simulation**, a **collision physics term** (like Roche limit or Q*\'_RD), or a **real planet or moon**?';
  }

  // 8. Anything clearly unrelated to astronomy, space, physics, or CollisionLab.
  if (/\b(who|where|when|score|price|buy|sell|code|python|javascript|job|school|exam)\b/.test(norm) && !hasAstroKeyword) {
    return OFF_TOPIC_REPLY;
  }

  // 9. Honest catch-all clarifying prompt for unfamiliar phrasing.
  return 'I run in offline guide mode here, so I might have missed what you meant! Could you ask about your **current simulation**, a **planet/moon/star/black hole**, or **how to use CollisionLab**? (If it\'s unrelated to space or collisions, I can\'t answer it.)';
}
