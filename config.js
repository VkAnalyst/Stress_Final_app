/* =============================================================================
   SESSION CONFIGURATION
   -----------------------------------------------------------------------------
   Every timing, the login, the music source and all task content live here.
   Edit values in this file only; app.js reads everything from APP_CONFIG.
   All durations are in SECONDS unless the name says otherwise.
   ============================================================================= */
window.APP_CONFIG = {

  appTitle: 'Stress & Recovery Session',

  /* ---- 1. Login (plain constants; username is case-insensitive) ---------- */
  auth: {
    username: 'admin',
    password: 'admin123',
  },

  /* ---- 2. Timeline ------------------------------------------------------- */
  timing: {
    baselineSeconds: 300,        // 1. Baseline rest
    staiSeconds: 120,            // 2/4/6. Time allowed for each STAI-6
    taskInstructionSeconds: 5,   // Short instruction card before each stress block
    taskSeconds: 60,             // Default block length (each task below sets its own "seconds")
    recoverySeconds: 600,        // 5. Recovery: 10 min, same for the Music group and the Quiet-rest group
    finalQuestionSeconds: 60,    // 7. Time allowed for the final question
    staiAutoAdvanceMs: 450,      // Pause after an answer before the next STAI item (ms)
  },

  /* Testing aid: divides every PHASE duration above (not the in-task timings
     such as the 2.5 s Stroop window). 1 = real session. e.g. 10 = run a whole
     session in about 2 minutes. A warning badge shows whenever this is not 1. */
  testSpeed: 1,

  /* ---- Skip button on instruction cards and tasks ------------------------
     true = a small "Skip" button appears bottom-right on every task screen. */
  allowSkip: true,

  /* ---- Saving to Google Sheets (Apps Script web app) ----------------------
     At the end of each session the app POSTs: one row per STAI-6 (STAI_Responses tab),
     one session summary (Session_Summary tab) and one row per phase/task (Task_Log tab).
     Sessions run with testSpeed != 1 are never sent. */
  saving: {
    enabled: true,
    // Saved: STAI_Responses (one row per STAI, 3 per session) and
    //        Session_Summary (one row per session: STAI totals, reactivity, recovery).
    summary: true,   // Session_Summary tab
    taskLog: false,  // Task_Log tab (one row per task / rest phase), off = task data is not saved
    url: 'https://script.google.com/macros/s/AKfycbxPmYTvpuG3J0-khKRyWjH7bwKT5KTQyZpyZjU46njsPibXuI48SSN6RNnkAr2QFa0f/exec',
  },

  /* ---- 2c. Video recording (webcam), saved on this computer ----------------
     Two files per session, nothing is recorded during the STAI-6 questionnaires:
       baseline   the resting baseline
       stress     the briefing and all stress blocks
     fileName: {id} = participant ID, {session} = week, {part} = baseline | stress.
     With {session} in the name, two weeks of the same participant never overwrite
     each other (if a name already exists, -2, -3 ... is added). Use '{id}_{part}'
     for plain names like P001_baseline.
     Chrome / Edge: pick the save folder on the setup page; videos are written there.
     Other browsers: each video downloads to the Downloads folder instead. */
  video: {
    enabled: true,           // default position of the switch on the setup page
    audio: false,            // true = also record the microphone
    preferMp4: true,         // MP4 where the browser can (Chrome / Edge 126+, Safari), else WebM
    fileName: '{id}_{session}_{part}',
    width: 1280, height: 720, frameRate: 30,
    bitsPerSecond: 2500000,  // about 19 MB per minute
  },

  /* ---- 2b. Participant setup: weeks and group names ---------------------
     The researcher picks the participant ID, group and week on the first page.
     The week label is saved in the "Session" column, the group label in "Group". */
  weeks: [
    'Week 0 (baseline)',
    'Week 1',
    'Week 2',
    'Week 3',
    'Week 4',
    'Follow-up Week 5',
  ],
  groupLabels: { music: 'A - Music', quiet: 'B - Quiet' },

  /* ---- 3. Recovery music (Music condition only) -------------------------- */
  music: {
    // Option A: a YouTube video ID, e.g. for https://www.youtube.com/watch?v=XXXXXXXXXXX
    // put 'XXXXXXXXXXX' here.
    youtubeVideoId: '',
    youtubeStartSeconds: 0,      // Start offset into the YouTube video

    // Option B (used by default): a LOCAL audio file served with the site.
    // >>> AUDIO LOCATION: put your file in the /audio folder of the project and
    // >>> write its path here, e.g. 'audio/recovery.mp3' (or .m4a / .wav / .ogg).
    // It autoplays when recovery starts (the researcher's Start click unlocks
    // audio) and loops if the track is shorter than the recovery phase.
    audioFile: 'audio/Music.mp3',

    // If both are set, which one to use first: 'youtube' or 'file'.
    // If the preferred source fails to load, the other one is used.
    prefer: 'file',

    volume: 70,                  // 0 to 100
    fadeInSeconds: 1,            // Gentle fade-in at the start of recovery (0 = none)
    fadeOutSeconds: 3,           // Fade-out that ends exactly when recovery ends
    autoplayCheckSeconds: 2,     // Show "Tap to start the music" if not playing after this
  },

  /* ---- 3b. Nature-sound cues (Quiet group only) ---------------------------
     During the quiet recovery, a short natural sound plays a few times at
     random moments, to keep the participant from getting sleepy.
     >>> Put your 30-second file(s) in the /audio folder, e.g. audio/nature.mp3.
     If you list several files, a random one is used for each cue. */
  natureCues: {
    enabled: true,
    files: ['audio/nature.mp3'],
    count: 3,                    // How many times it plays in the 10-minute recovery phase
    seconds: 30,                 // Length of each cue (a longer file is cut here, a shorter one loops)
    marginSeconds: 60,           // No cue in the first / last N seconds of recovery
    volume: 60,                  // 0 to 100
    fadeInSeconds: 2,
    fadeOutSeconds: 3,
  },

  /* ---- 4. Rest screen wording ------------------------------------------- */
  text: {
    baseline: {
      eyebrow: 'Resting baseline',
      title: 'Sit back and rest',
      lines: ['Sit comfortably and stay still', 'Keep your eyes open', 'Breathe normally'],
    },
    recoveryQuiet: {
      eyebrow: 'Recovery',
      title: 'Time to recover',
      lines: ['Sit comfortably and stay still', 'Keep your eyes open', 'Breathe normally and let yourself relax'],
    },
    recoveryMusic: {
      eyebrow: 'Recovery',
      title: 'Relax and listen',
      lines: ['Sit comfortably and stay still', 'Keep your eyes open', 'Breathe normally and enjoy the music'],
    },
  },

  /* ---- 5. STAI-6 ---------------------------------------------------------- */
  stai: {
    prompt: 'How much does this describe you right now, at this moment?',
    // reverse: true -> reverse-scored (1=4, 2=3, 3=2, 4=1)
    items: [
      { text: 'I feel calm',    reverse: true  },
      { text: 'I am tense',     reverse: false },
      { text: 'I feel upset',   reverse: false },
      { text: 'I am relaxed',   reverse: true  },
      { text: 'I feel content', reverse: true  },
      { text: 'I am worried',   reverse: false },
    ],
    options: [
      { value: 1, label: 'Not at all' },
      { value: 2, label: 'Somewhat' },
      { value: 3, label: 'Moderately' },
      { value: 4, label: 'Very much' },
    ],
    // Total = sum of the six item scores x scaleFactor (gives a 20 to 80 range).
    scaleFactor: 20 / 6,
  },

  /* ---- 5b. Briefing (anticipation), shown first in the stress phase ------------
     DECEPTION WARNING: the comparison with other participants and the expert
     evaluator are part of the stress paradigm and are not true. This needs ethics
     approval, informed consent that mentions that some details are withheld, and
     the debrief below. Edit the wording freely; keep the withdrawal line. */
  briefing: {
    enabled: true,
    seconds: 60,
    eyebrow: 'Before you start',
    title: 'The next part is challenging',
    lines: [
      'You will do a series of timed mental tasks. They are hard, and most people do not finish everything.',
      'Your results will be compared with those of other participants.',
      'At the end you will explain a passage out loud, and an expert evaluator will assess that explanation.',
      'Work as quickly and as accurately as you can.',
      'You may stop at any time by telling the researcher.',
    ],
  },

  /* Shown to the researcher on the end screen. */
  debrief: {
    show: true,
    title: 'Debrief reminder:',
    text: 'The briefing said results were compared with other participants and that an expert would assess the explanation. Explain that this was part of the stress task, that nothing was ranked, recorded or assessed, and answer any questions.',
  },

  /* ---- 5c. Task order ------------------------------------------------------
     The researcher chooses on the setup screen:
       recommended  the fixed order below (DEFAULT): same stress build-up for everyone
       swap         the recommended order, but the two blocks in "swappable" swap at random
       random       a different random order every session
       custom       type your own order (task letters)
     The briefing is always first. Letters are the task keys in section 6.        */
  order: {
    default: 'recommended',                       // which option is selected on the setup screen
    recommended: ['A', 'M', 'C', 'H', 'E'],  // warm-up, timed arithmetic 1, colour-word, arithmetic+tapping, timed arithmetic 2, read and explain
    swappable: ['C'],                        // the two middle blocks swapped by "swap"
  },

  /* ---- 6. The stress blocks -----------------------------------------------
     seconds: how long the block runs (each block also has a short instruction card)
     kind:    'mist' (timed arithmetic) | 'serial' | 'stroop' | 'speaking' | 'reading'
     accent:  colour of the block's card, chip and background glow
     icon:    calculator | pulse | palette | speech | book
     In rules, {name} is replaced with that value from the task, e.g. {start},
     {step}, {trialSeconds}, {readSeconds}, {explainSeconds}, {taskSeconds}.

     Timed arithmetic ('mist'):
       adaptive      true = time limit per problem shortens after a correct answer and
                     lengthens after a wrong one or a timeout (keeps accuracy near 50%)
       startLimit    seconds per problem at the start
       minLimit / maxLimit   the limit never goes below / above these
       speedUp / slowDown    multiply the limit by this after correct / wrong or timeout
       levels        [lowest, highest] difficulty 1 to 5 (1 = two-digit sums, 5 = long mixed sums)
       showPerformance   performance bar against a fixed "average", score and ranking text
       averagePct    where the "Average" marker sits on the bar (0 to 100)
       errorSound    short tone after a wrong answer or timeout (volume 0 to 1)
       messages      feedback texts; "below" are shown every messageEvery answers
                     while accuracy is under the average                           */
  tasks: {
    A: {
      kind: 'mist', icon: 'calculator', accent: '#7cc4ff',
      label: 'Warm-up arithmetic',
      title: 'Solve each sum before the bar runs out',
      seconds: 90,
      adaptive: false, startLimit: 10, levels: [1, 2],
      showPerformance: false, errorSound: false, feedbackMs: 600,
      messages: { correct: ['Correct'], wrong: ['Incorrect'], slow: ['Too slow'], below: [] },
      rules: [
        'A sum appears. Type the answer and press Enter.',
        'The bar shows how much time is left for each sum.',
        'Answer as many as you can.',
      ],
    },
    M: {
      kind: 'mist', icon: 'calculator', accent: '#8ea2ff',
      label: 'Timed arithmetic 1',
      title: 'Beat the clock',
      seconds: 120,
      adaptive: true, startLimit: 10, minLimit: 4, maxLimit: 15, speedUp: 0.9, slowDown: 1.12, levels: [2, 3],
      showPerformance: true, averagePct: 85, messageEvery: 3, errorSound: true, errorSoundVolume: 0.25, feedbackMs: 700,
      messages: {
        correct: ['Correct'], wrong: ['Incorrect'], slow: ['Too slow'],
        below: ['Below average. Try to speed up.', 'You are below the average for this task.', 'Most participants answer faster than this.'],
      },
      rules: [
        'Type each answer and press Enter. The time per sum changes as you go.',
        'Your performance is shown against the average of other participants.',
        'Wrong answers and timeouts make a short tone.',
      ],
    },
    C: {
      kind: 'stroop', icon: 'palette', accent: '#c7a2ff',
      label: 'Colour and word',
      title: 'Name the ink colour',
      seconds: 90,
      trialSeconds: 1.5,         // Each word disappears after this
      incongruentRatio: 0.8,     // Share of trials where word and ink differ
      blockSize: 10,             // Ratio is exact within each block of this many trials
      feedbackMs: 350,           // Feedback shown before the next word
      colors: [
        { name: 'Red',    key: 'R', hex: '#ff5d5d' },
        { name: 'Blue',   key: 'B', hex: '#4f8dff' },
        { name: 'Green',  key: 'G', hex: '#3fcf74' },
        { name: 'Yellow', key: 'Y', hex: '#ffd23f' },
      ],
      rules: [
        'A colour word appears, written in a coloured ink.',
        'Choose the colour of the INK, not what the word says.',
        'Click the colour, or press R, B, G or Y.',
        'Each word disappears after {trialSeconds} seconds.',
      ],
    },
    H: {
      kind: 'mist', icon: 'calculator', accent: '#f3b562',
      label: 'Timed arithmetic 2',
      title: 'Harder, and faster',
      seconds: 150,
      adaptive: true, startLimit: 7, minLimit: 3, maxLimit: 12, speedUp: 0.9, slowDown: 1.12, levels: [3, 5],
      showPerformance: true, averagePct: 90, messageEvery: 2, errorSound: true, errorSoundVolume: 0.25, feedbackMs: 600,
      messages: {
        correct: ['Correct'], wrong: ['Incorrect'], slow: ['Too slow'],
        below: ['Below average. Try to speed up.', 'You are below the average for this task.', 'Most participants answer faster than this.'],
      },
      rules: [
        'Same task, but the sums are harder and the time is shorter.',
        'Type each answer and press Enter.',
        'Your performance is shown against the average of other participants.',
      ],
    },
    E: {
      kind: 'reading', icon: 'book', accent: '#f28fae',
      label: 'Read and explain',
      title: 'Read, then explain aloud',
      seconds: 210,
      readSeconds: 45,           // Passage is visible this long; the rest is the spoken explanation
      readPrompt: 'Prepare to explain this passage out loud in your own words.',
      explainPrompt: 'Now explain out loud, in your own words, what the passage said and what you think about it.',
      webcamPreview: true,       // show the participant their own camera during the explanation (the preview is only a mirror; whether it is recorded is set by the video block above)
      evaluatorCue: 'An expert evaluator will assess your explanation',   // text on the preview; '' = none
      rules: [
        'Part 1 (first {readSeconds} seconds): read the passage silently and prepare. It then disappears.',
        'Part 2 (last {explainSeconds} seconds): explain it out loud, in your own words, and say what you think.',
        'Keep talking until the time is up.',
      ],
      // One passage is picked at random each session (never the same as last time).
      passages: [
        'Most of the world\'s trade by volume travels by sea, and a large share of it squeezes through a few narrow passages, such as the Strait of Malacca, the Suez Canal, the Strait of Hormuz and the Panama Canal. When one of them is blocked, ships must take detours of thousands of kilometres, insurance costs climb, and prices rise in countries far from the crisis. Governments respond by building alternative routes, holding larger stockpiles and strengthening naval presence, yet every workaround creates new dependencies. A disruption that begins in one strait can therefore become a problem for farmers, factories and families everywhere.',
        'As Arctic ice thins, shipping lanes north of Russia and Canada stay open for longer each summer, shortening the voyage between East Asia and Europe by thousands of kilometres. The prospect has drawn the attention of several governments, which are expanding ports, icebreaker fleets and military activity in the region. Yet these waters are poorly charted, far from rescue services, and home to fragile ecosystems and Indigenous communities, so a single accident could cause lasting harm. Who should set the rules for a route that is only now becoming usable, and whose interests should come first?',
        'Modern electronics, wind turbines and electric vehicles depend on a group of minerals known as rare earths. They are not especially scarce in the ground, but separating and refining them is costly and polluting, and a small number of countries dominate that refining stage. That concentration gives those countries leverage whenever trade disputes arise. Importers respond by funding new mines, recycling programmes and research into substitutes, yet opening a mine takes about a decade and new plants must meet environmental rules that cheaper rivals may ignore. Should countries accept higher costs for security of supply, or trust open markets to deliver?',
        'Rivers do not respect borders: most countries share at least one river basin with a neighbour, and the countries upstream decide how much water reaches those downstream. Dams that generate electricity and irrigate farms upstream can reduce the flow in dry seasons for millions of people living below them. Treaties and joint commissions have eased tensions in some basins, but they struggle when populations grow and rainfall becomes less predictable. When a resource is shared but its use is not, how should fairness be decided: by who arrived first, who needs it most, or who controls the source?',
      ],
    },
  },

  /* Only used by the "random" order option: pairs never placed back to back. */
  neverAdjacent: [['M', 'H']],

  /* ---- 7. Final question -------------------------------------------------- */
  finalQuestion: {
    prompt: 'Which task felt the most stressful?',
  },
};
