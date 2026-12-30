/* ==========================================================================
   SITE CONTENT - edit this file only. Everything on the page is built from it.

   Media tips
   - thumb / src : path to an image, e.g. "assets/work/aurakai.jpg" (16:9, ~1600px wide, compressed)
   - video       : any of these work in the lightbox:
                     "assets/video/teaser.mp4"
                     "https://youtu.be/XXXX"  or  "https://www.youtube.com/watch?v=XXXX"
                     "https://vimeo.com/123456"
                     "https://drive.google.com/file/d/FILE_ID/view"   (file must be "Anyone with link")
   - Leave a field "" to show the styled placeholder.
   ========================================================================== */

window.SITE = {
  name: "Devansh",
  fullName: "Devansh Dev Singh",
  roles: ["Video Editor", "Cinematographer", "Web Designer"],
  tagline: "I cut, shoot and build stories that move on screen and on the web.",
  location: "India",
  timezone: "Asia/Kolkata",
  email: "hello@devanshdevsingh.online",
  phone: "+91 7007884166",
  available: true,

  // HERO (Kern style): a portrait of you. Shown in black & white automatically.
  // Best: plain light wall behind you, face centred, ~2400px wide. e.g. "assets/portrait.jpg"
  portrait: "assets/portrait-cutout.webp",
  // HERO ORBIT: small cards that circle the portrait. Clicking one plays the video, or jumps to a section (go).
  // src: ~420px tall images in assets/orbit (portrait 3:4 or wide 16:9). Mix tall and wide for rhythm.
  orbit: [
    { src: "assets/orbit/big-news.webp", title: "Website Launch", video: "https://youtube.com/shorts/Gl_tMVKmdLk" },
    { src: "assets/orbit/bare-essence.webp", title: "Bare Essence", go: "#web" },
    { src: "assets/orbit/amethyst.webp", title: "Amethyst Tree", video: "https://youtube.com/shorts/xplnraqJtlU" },
    { src: "assets/orbit/day-1.webp", title: "Day 1", video: "https://youtube.com/shorts/scspENbi9-4" },
    { src: "assets/orbit/garden.webp", title: "Garden Suite Walkthrough", video: "https://youtu.be/lBs5jUGvbig" },
    { src: "assets/orbit/teaser.webp", title: "Animated Teaser", video: "https://youtube.com/shorts/2iaiRUA-E1E" },
    { src: "assets/orbit/karva-chauth.webp", title: "Karva Chauth", video: "https://youtube.com/shorts/JFZAYHe2vrM" },
    { src: "assets/orbit/evenings.webp", title: "Evenings at Dakshiini", video: "https://youtube.com/shorts/LhmoEyGWHpg" },
    { src: "assets/orbit/install.webp", title: "Clean, Safe Install", video: "https://youtube.com/shorts/WDQOE7KQHig" },
    { src: "assets/orbit/strategists-cut.webp", title: "Strategist's Cut", go: "#web" },
    { src: "assets/orbit/wheel.webp", title: "Wheel of Fortune", video: "https://youtube.com/shorts/R_QNae0tckY" },
    { src: "assets/orbit/inside.webp", title: "What's Inside", video: "https://youtube.com/shorts/dFczPbpn31Q" },
    { src: "assets/orbit/clue-board.webp", title: "The Clue Board", video: "https://youtu.be/dF5Vd7o0GN8" },
    { src: "assets/orbit/aftermovie.webp", title: "Social Summit '26", video: "https://www.instagram.com/reel/DVfeVCWTPyc/" },
  ],

  // CINEMATOGRAPHY 3D stack (Cedar style). Cards use your stills + project thumbnails.
  cinema: {
    title: ["Behind", "the lens"],
    text: "Walkthroughs, events, cafés and the quiet moments in between, shot, cut and graded in-house.",
    // frames shown in the 3D stack - use real 16:9 frames only (vertical clips get ugly blurred sides here)
    frames: [
      { src: "assets/frames/lBs5jUGvbig_1.webp", caption: "Garden Suite Walkthrough", video: "https://youtu.be/lBs5jUGvbig" },
      { src: "assets/frames/LhmoEyGWHpg_2.webp", caption: "Evenings at Dakshiini", video: "https://youtube.com/shorts/LhmoEyGWHpg" },
      { src: "assets/frames/dF5Vd7o0GN8_2.webp", caption: "The Clue Board", video: "https://youtu.be/dF5Vd7o0GN8" },
      { src: "assets/frames/0aTVc4lX6LM_1.webp", caption: "Thatte Idli", video: "https://youtube.com/shorts/0aTVc4lX6LM" },
      { src: "assets/work/lBs5jUGvbig.webp", caption: "Garden Suite Walkthrough", video: "https://youtu.be/lBs5jUGvbig" },
      { src: "assets/frames/wMdyEY4V2PY_1.webp", caption: "Gol Gol Benne Dosa", video: "https://youtube.com/shorts/wMdyEY4V2PY" },
      { src: "assets/work/dF5Vd7o0GN8.webp", caption: "The Clue Board", video: "https://youtu.be/dF5Vd7o0GN8" },
      { src: "assets/frames/LhmoEyGWHpg_1.webp", caption: "Evenings at Dakshiini", video: "https://youtube.com/shorts/LhmoEyGWHpg" },
    ],
  },

  webIntro: "Websites I've built",

  socials: [
    { label: "Instagram", url: "https://www.instagram.com/devanshh.dev/" },
    { label: "WhatsApp", url: "https://wa.me/917007884166" },
    { label: "LinkedIn", url: "https://www.linkedin.com/in/devansh-dev-singh-199233263/" },
  ],

  about:
    "A multi-disciplinary creative working across the edit timeline, the camera and the browser. I help brands, cafés, real-estate developers and storytellers turn raw footage into films people finish watching, and build the websites those films live on.",

  stats: [
    { value: 4, suffix: "+", label: "Years behind the lens" },
    { value: 120, suffix: "+", label: "Edits delivered" },
    { value: 30, suffix: "+", label: "Brands & clients" },
    { value: 15, suffix: "+", label: "Websites shipped" },
  ],

  /* ---- 01 · VIDEO WORK -------------------------------------------------- */
  // Film sections - every one shows as a filter, even before it has videos.
  categories: [
    "Motion Graphics",
    "Café Edits",
    "Documentary",
    "Creator Content",
    "3D Reels",
    "Colour Grade",
    "After Movie",
    "Teaser",
    "Real Estate",
  ],

  // video: YouTube (incl. Shorts), Vimeo, Drive or mp4. Shorts open in a vertical player.
  // category must match one of the sections above. year: fill in when known.
  projects: [
    { title: "Social Summit '26", category: "After Movie", role: "Shoot · Edit", year: "2026", thumb: "assets/work/DVfeVCWTPyc.webp", video: "https://www.instagram.com/reel/DVfeVCWTPyc/" },
    { title: "Gol Gol Benne Dosa", category: "Café Edits", role: "Edit · Motion graphics", year: "2026", thumb: "assets/work/wMdyEY4V2PY.webp", video: "https://youtube.com/shorts/wMdyEY4V2PY" },
    { title: "The Clue Board", category: "Teaser", role: "Edit · Motion graphics", year: "", thumb: "assets/work/dF5Vd7o0GN8.webp", video: "https://youtu.be/dF5Vd7o0GN8" },
    { title: "MOD Coming Soon: Aqua", category: "Motion Graphics", role: "3D · Motion design", year: "2026", thumb: "assets/work/jzd3yrQHemc.webp", video: "https://youtube.com/shorts/jzd3yrQHemc" },
    { title: "Thatte Idli", category: "Café Edits", role: "Edit · Motion graphics", year: "2026", thumb: "assets/work/0aTVc4lX6LM.webp", video: "https://youtube.com/shorts/0aTVc4lX6LM" },
    { title: "Animated Teaser", category: "Teaser", role: "Edit · Animation", year: "", thumb: "assets/work/2iaiRUA-E1E.webp", video: "https://youtube.com/shorts/2iaiRUA-E1E" },
    { title: "Garden Suite Walkthrough", category: "Real Estate", role: "Edit · Colour grade", year: "", thumb: "assets/work/lBs5jUGvbig.webp", video: "https://youtu.be/lBs5jUGvbig" },
    { title: "MOD Logo Reveal", category: "Motion Graphics", role: "3D · Motion design", year: "2026", thumb: "assets/work/Hja_4DRisgA.webp", video: "https://youtube.com/shorts/Hja_4DRisgA" },
    { title: "Evenings at Dakshiini", category: "Café Edits", role: "Edit · Colour grade", year: "2026", thumb: "assets/work/LhmoEyGWHpg.webp", video: "https://youtube.com/shorts/LhmoEyGWHpg" },
    { title: "Committee Reveal", category: "Teaser", role: "Edit · Motion graphics", year: "", thumb: "assets/work/DQ6D-Z6j8uG.webp", video: "https://www.instagram.com/reel/DQ6D-Z6j8uG/" },
    { title: "Order Slip", category: "Café Edits", role: "Edit · Motion graphics", year: "2026", thumb: "assets/work/TA551fh2_kc.webp", video: "https://youtube.com/shorts/TA551fh2_kc" },
    { title: "Website Launch", category: "Motion Graphics", role: "Edit · Motion graphics", year: "", thumb: "assets/work/Gl_tMVKmdLk.webp", video: "https://youtube.com/shorts/Gl_tMVKmdLk" },
    { title: "MOD Coming Soon: Gold", category: "Motion Graphics", role: "3D · Motion design", year: "2026", thumb: "assets/work/6GfFypQpRsY.webp", video: "https://youtube.com/shorts/6GfFypQpRsY" },
    { title: "Aaj Ka Parcel", category: "Café Edits", role: "Edit · Motion graphics", year: "2026", thumb: "assets/work/5alIYphDPSU.webp", video: "https://youtube.com/shorts/5alIYphDPSU" },
    { title: "1111 Ritual", category: "Creator Content", role: "Edit · Motion graphics", year: "", thumb: "assets/work/AKI0cQyII74.webp", video: "https://youtu.be/AKI0cQyII74" },
    { title: "What's Inside", category: "Motion Graphics", role: "Motion design", year: "", thumb: "assets/work/dFczPbpn31Q.webp", video: "https://youtube.com/shorts/dFczPbpn31Q" },
    { title: "Meri Date Aa Gayi", category: "Café Edits", role: "Edit · Colour grade", year: "2026", thumb: "assets/work/0jYMn2xE7wY.webp", video: "https://youtube.com/shorts/0jYMn2xE7wY" },
    { title: "Clean, Safe Install", category: "Motion Graphics", role: "Motion design · Edit", year: "", thumb: "assets/work/WDQOE7KQHig.webp", video: "https://youtube.com/shorts/WDQOE7KQHig" },
    { title: "Benne Dosa", category: "Café Edits", role: "Edit · Colour grade", year: "2026", thumb: "assets/work/UBwMzVDEoAc.webp", video: "https://youtube.com/shorts/UBwMzVDEoAc" },
    { title: "Rooftop Solar, Explained", category: "Creator Content", role: "Edit · Motion graphics", year: "", thumb: "assets/work/x5uuEx_BTeU.webp", video: "https://youtube.com/shorts/x5uuEx_BTeU" },
    { title: "First Review", category: "Motion Graphics", role: "Edit · Motion graphics", year: "", thumb: "assets/work/oJFx4XSDmvA.webp", video: "https://youtube.com/shorts/oJFx4XSDmvA" },
    { title: "Wheel of Fortune", category: "Creator Content", role: "Edit", year: "", thumb: "assets/work/R_QNae0tckY.webp", video: "https://youtube.com/shorts/R_QNae0tckY" },
    { title: "Karva Chauth", category: "Creator Content", role: "Edit", year: "", thumb: "assets/work/JFZAYHe2vrM.webp", video: "https://youtube.com/shorts/JFZAYHe2vrM" },
    { title: "Mental Energies", category: "Creator Content", role: "Edit", year: "", thumb: "assets/work/g3kBBh_pOkQ.webp", video: "https://youtube.com/shorts/g3kBBh_pOkQ" },
    { title: "Amethyst Tree", category: "Creator Content", role: "Edit", year: "", thumb: "assets/work/xplnraqJtlU.webp", video: "https://youtube.com/shorts/xplnraqJtlU" },
    { title: "Day 1", category: "3D Reels", role: "Shoot · Edit", year: "", thumb: "assets/work/scspENbi9-4.webp", video: "https://youtube.com/shorts/scspENbi9-4" },
  ],

  /* ---- 02 · COLOUR GRADE before / after --------------------------------- */
  // Use the same frame exported twice. If "before" is empty, the after image is
  // auto-flattened to look like LOG footage.
  grades: [
    { title: "Golden Hour", before: "", after: "" },
    { title: "Night Street", before: "", after: "" },
    { title: "Café Interior", before: "", after: "" },
  ],

  /* ---- 03 · STILLS (cinematography / photography) ----------------------- */
  // shape: "wide" (16:9), "tall" (4:5), "square"
  // Genre reel - one vertical (9:16) video per genre, scroll-animated. Clicking plays it.
  stills: [
    { genre: "Creator Content", caption: "Amethyst Tree", src: "assets/frames/xplnraqJtlU_1-916.webp", video: "https://youtube.com/shorts/xplnraqJtlU" },
    { genre: "Motion Graphics", caption: "Website Launch", src: "assets/frames/Gl_tMVKmdLk_1-916.webp", video: "https://youtube.com/shorts/Gl_tMVKmdLk" },
    { genre: "Teaser", caption: "Animated Teaser", src: "assets/frames/2iaiRUA-E1E_1-916.webp", video: "https://youtube.com/shorts/2iaiRUA-E1E" },
    { genre: "After Movie", caption: "Social Summit '26", src: "assets/frames/DVfeVCWTPyc-916.webp", video: "https://www.instagram.com/reel/DVfeVCWTPyc/" },
    { genre: "Café Edits", caption: "Benne Dosa", src: "assets/frames/UBwMzVDEoAc-916.webp", video: "https://youtube.com/shorts/UBwMzVDEoAc" },
    { genre: "Creator Content", caption: "Karva Chauth", src: "assets/frames/JFZAYHe2vrM_1-916.webp", video: "https://youtube.com/shorts/JFZAYHe2vrM" },
    { genre: "Motion Graphics", caption: "Clean, Safe Install", src: "assets/frames/WDQOE7KQHig_2-916.webp", video: "https://youtube.com/shorts/WDQOE7KQHig" },
    { genre: "3D Reels", caption: "Day 1", src: "assets/frames/scspENbi9-4_1-916.webp", video: "https://youtube.com/shorts/scspENbi9-4" },
  ],

  /* ---- WEBSITES ---------------------------------------------------------
     Each site takes over the whole screen in its own colours.
     video / phone : short silent screen recordings (mp4), posters are the still shown before they load
     window        : optional photo seen through the arch as the first site opens
     theme         : bg / ink / accent colours and title font of that site
     Newest first. ------------------------------------------------------------ */
  websites: [
    {
      title: "Bare Essence",
      type: "Online store · Design & development",
      year: "2026",
      url: "https://bareessence.co.in/",
      about: "A perfume store that opens like a film. A bottle drawn in particles, an arch that widens into the range, and every scent told in three acts.",
      video: "assets/web/bareessence-desktop.mp4",
      poster: "assets/web/bareessence-desktop.webp",
      phone: "assets/web/bareessence-phone.mp4",
      phonePoster: "assets/web/bareessence-phone.webp",
      window: "assets/web/bareessence-window.webp",
      theme: { bg: "#1e0a0c", ink: "#ebe7d4", accent: "#ebe7d4", accentInk: "#1e0a0c", font: "'Cormorant Garamond', Georgia, serif" },
    },
    {
      title: "Strategist's Cut",
      type: "Editorial publication · Design & development",
      year: "2026",
      url: "https://strategistscut.com/",
      about: "An independent editorial on fashion, technology, culture and law, laid out like a printed paper and sealed in red wax.",
      video: "assets/web/strategistscut-desktop.mp4",
      poster: "assets/web/strategistscut-poster.webp",
      phone: "assets/web/strategistscut-phone.mp4",
      phonePoster: "assets/web/strategistscut-phone.webp",
      theme: { bg: "#fdfbf6", ink: "#1a1714", accent: "#8f0f14", accentInk: "#fdfbf6", font: "'Playfair Display', Georgia, serif" },
    },
    // add more sites here in the same format
  ],

  /* ---- SERVICES --------------------------------------------------------- */
  services: [
    { name: "Video Editing", detail: "Reels, ads, teasers, YouTube, documentaries" },
    { name: "Cinematography", detail: "Brand shoots, cafés, real estate, events" },
    { name: "Colour Grading", detail: "LOG to cinematic, look development" },
    { name: "Motion & 3D", detail: "Titles, kinetic type, VFX, product 3D" },
    { name: "Web Design", detail: "Portfolio, brand & business websites" },
  ],

  /* ---- BRANDS ----------------------------------------------------------- */
  // logo: path to a white/transparent PNG or SVG. Empty = show name as wordmark.
  brands: [
    { name: "Bare Essence", kind: "Perfume house", logo: "assets/brands/bareessence.webp", url: "https://bareessence.co.in/" },
    { name: "Novva Productions", kind: "Production house", logo: "assets/brands/novva.webp", url: "https://www.instagram.com/productions.novva/" },
    { name: "Navora", kind: "Media", logo: "assets/brands/navora.webp", url: "https://www.instagram.com/navora._.media/" },
    { name: "The Kshatriya Voice", kind: "YouTube channel", logo: "assets/brands/kshatriya-voice.webp", url: "https://www.youtube.com/@KshatriyaVoice" },
    { name: "Aura Kai", kind: "Skincare", logo: "assets/brands/aurakai.webp", url: "https://www.instagram.com/aurakai.in/" },
    { name: "Bummy Bum", kind: "Baby care", logo: "assets/brands/bummybum.webp", url: "https://www.instagram.com/shopbummybum/" },
  ],

  /* ---- INSTAGRAM -------------------------------------------------------- */
  instagram: {
    handle: "frameversee",
    blurb: "Behind the scenes, frame studies, edits and the stuff that doesn't make the final cut.",
    // Top reels - custom cards. cover = 9:16 frame in assets/insta, click plays the reel.
    reels: [
      { url: "https://www.instagram.com/reel/DLBYdh4Tu2X/", cover: "assets/insta/DLBYdh4Tu2X.webp", likes: "893K", audio: "See You Again · Against The Current" },
      { url: "https://www.instagram.com/reel/DGpHs_pzW31/", cover: "assets/insta/DGpHs_pzW31.webp", likes: "61K", audio: "The Night We Met · Lord Huron" },
      { url: "https://www.instagram.com/reel/DLJDHiGzfyb/", cover: "assets/insta/DLJDHiGzfyb.webp", likes: "49K", audio: "Original audio" },
      { url: "https://www.instagram.com/reel/DTXyQxdkz3V/", cover: "assets/insta/DTXyQxdkz3V.webp", likes: "52K", audio: "Dimensions · Arcade Fire, Owen Pallett" },
    ],
    // Fallback grid (used only if reels is empty): square screenshots + post links.
    posts: [
      { thumb: "", link: "" },
      { thumb: "", link: "" },
      { thumb: "", link: "" },
      { thumb: "", link: "" },
      { thumb: "", link: "" },
      { thumb: "", link: "" },
    ],
  },

  /* ---- CONTACT: options in the quick brief (sent on WhatsApp or email) ---- */
  brief: {
    need: ["Edit", "Shoot", "Colour grade", "Motion or 3D", "Website"],
    when: ["This week", "This month", "Flexible"],
  },

  /* ---- FAQ -------------------------------------------------------------- */
  faq: [
    { tag: "Services", q: "What do you actually do?", a: "Three things under one roof: I shoot, I edit (including colour, motion and VFX), and I design & build websites. You can hire me for one or all of them." },
    { tag: "Timeline", q: "How long does a project take?", a: "A reel or short edit usually takes 3–5 days. Brand films and shoots take 1–3 weeks. A website typically takes 2–4 weeks depending on pages and features." },
    { tag: "Tools", q: "What tools do you use?", a: "Premiere Pro, After Effects and DaVinci Resolve for films, Blender for 3D, and Figma, Framer or code for websites." },
    { tag: "Process", q: "How do we start?", a: "Send a short brief: what it is, where it'll live, deadline and budget range. I'll reply within 24 hours with ideas and a quote." },
    { tag: "Remote", q: "Do you work remotely?", a: "Yes. Editing and web projects are fully remote. Shoots are on location, and travel can be arranged." },
  ],
};
