import PptxGenJS from 'pptxgenjs';
import {
  DECK_ASSETS,
  type DeckMeta,
  SLIDE2_COMPARISON,
  SLIDE2_HAZARDS,
  SLIDE3_FLOW_STEPS,
  SLIDE3_TECH_STACK,
  SLIDE4_FEASIBILITY_STATS,
  SLIDE4_RISKS,
  SLIDE5_AUDIENCES,
  SLIDE5_BENEFITS,
  SLIDE5_ROLLOUT,
  SLIDE6_PLATFORM_REFS,
  SLIDE6_RESEARCH_REFS,
} from './vibeathonData';

async function fetchAsDataUrl(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Unable to load asset: ${url}`);
  }
  const blob = await res.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(`Failed to encode asset: ${url}`));
    reader.readAsDataURL(blob);
  });
}

function addCard(
  slide: PptxGenJS.Slide,
  x: number,
  y: number,
  w: number,
  h: number,
  accentHex?: string,
  fillHex = 'FFFFFF'
) {
  slide.addShape('roundRect', {
    x,
    y,
    w,
    h,
    rectRadius: 0.08,
    fill: { color: fillHex, transparency: 4 },
    line: { color: 'CBD5E1', width: 0.75 },
    shadow: {
      type: 'outer',
      color: '0F172A',
      blur: 4,
      offset: 1.5,
      angle: 90,
      opacity: 0.08,
    },
  });
  if (accentHex) {
    slide.addShape('rect', {
      x: x + 0.02,
      y: y + 0.09,
      w: 0.06,
      h: h - 0.18,
      fill: { color: accentHex.replace('#', '') },
      line: { type: 'none' },
    });
  }
}

export async function exportVibeathonPptx(meta: DeckMeta): Promise<void> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in (exact 16:9 matching template PDF)
  pptx.author = meta.leaderName || 'Team RoadWatch';
  pptx.subject = 'VIBE-A-THON 2026 — Round 1 Idea Submission';
  pptx.title = 'RoadWatch India — VIBE-A-THON 2026';

  const [bg1, bg2, bg3, bg4, bg5, bg6, imgPothole, imgCracking, imgFlooding, imgManhole, imgHero] =
    await Promise.all([
      fetchAsDataUrl(DECK_ASSETS.backgrounds[0]),
      fetchAsDataUrl(DECK_ASSETS.backgrounds[1]),
      fetchAsDataUrl(DECK_ASSETS.backgrounds[2]),
      fetchAsDataUrl(DECK_ASSETS.backgrounds[3]),
      fetchAsDataUrl(DECK_ASSETS.backgrounds[4]),
      fetchAsDataUrl(DECK_ASSETS.backgrounds[5]),
      fetchAsDataUrl(DECK_ASSETS.photos.pothole),
      fetchAsDataUrl(DECK_ASSETS.photos.cracking),
      fetchAsDataUrl(DECK_ASSETS.photos.flooding),
      fetchAsDataUrl(DECK_ASSETS.photos.manhole),
      fetchAsDataUrl(DECK_ASSETS.photos.hero),
    ]);

  const hazardImgs = [imgPothole, imgCracking, imgFlooding, imgManhole];
  const FONT = 'Calibri';

  // ==================== SLIDE 1: TITLE SLIDE ====================
  const s1 = pptx.addSlide();
  s1.addImage({ data: bg1, x: 0, y: 0, w: 13.333, h: 7.5 });

  // Cover placeholder "Type here..." cells cleanly while keeping exact labels & card borders
  const leaderDisplay = meta.contactNumber.trim()
    ? `${meta.leaderName.trim()}  (${meta.contactNumber.trim()})`
    : meta.leaderName.trim();

  const rowValues = [
    { y: 3.74, text: meta.problemStatementTitle, bold: true, color: '0F172A', size: 12.5 },
    { y: 4.38, text: meta.psDomain, bold: true, color: '0369A1', size: 13 },
    { y: 5.02, text: meta.teamName, bold: true, color: '0F172A', size: 13.5 },
    { y: 5.66, text: leaderDisplay, bold: true, color: '0F172A', size: 13 },
  ];

  for (const row of rowValues) {
    s1.addShape('rect', {
      x: 6.62,
      y: row.y,
      w: 4.22,
      h: 0.42,
      fill: { color: 'FFFFFF' },
      line: { type: 'none' },
    });
    s1.addText(row.text, {
      x: 6.66,
      y: row.y - 0.01,
      w: 4.18,
      h: 0.42,
      fontFace: FONT,
      fontSize: row.size,
      bold: row.bold,
      color: row.color,
      valign: 'middle',
      fit: 'shrink',
    });
  }

  // ==================== SLIDE 2: IDEA TITLE ====================
  const s2 = pptx.addSlide();
  s2.addImage({ data: bg2, x: 0, y: 0, w: 13.333, h: 7.5 });

  // Cover template "IDEA TITLE" smoothly with project title
  s2.addShape('rect', {
    x: 3.2,
    y: 0.25,
    w: 7.8,
    h: 0.72,
    fill: { color: 'F8FAFC' },
    line: { type: 'none' },
  });
  s2.addText('ROADWATCH INDIA', {
    x: 3.2,
    y: 0.22,
    w: 7.8,
    h: 0.48,
    fontFace: FONT,
    fontSize: 24,
    bold: true,
    color: '0F172A',
    align: 'center',
  });
  s2.addText('Satellite-First "Zero-Report" Road Hazard Radar', {
    x: 3.2,
    y: 0.68,
    w: 7.8,
    h: 0.28,
    fontFace: FONT,
    fontSize: 10.5,
    bold: true,
    color: 'C2410C',
    align: 'center',
  });

  // Clean content canvas hiding placeholder bullets while preserving exact pointer headings
  s2.addShape('rect', {
    x: 0.42,
    y: 1.38,
    w: 12.48,
    h: 5.0,
    fill: { color: 'F4F7FB', transparency: 4 },
    line: { type: 'none' },
  });

  // Card 1: Proposed Solution + real hazard gallery
  addCard(s2, 0.48, 1.44, 6.08, 2.38, '0284C7');
  s2.addText('•  Proposed Solution (Describe your Idea / Solution / Prototype)', {
    x: 0.68,
    y: 1.54,
    w: 5.75,
    h: 0.34,
    fontFace: FONT,
    fontSize: 11.8,
    bold: true,
    color: '0F172A',
  });
  s2.addText(
    [
      { text: 'Web app (plus Kotlin starter files) to log potholes, cracks, flooding and open manholes.\n', options: { bullet: true } },
      { text: 'Pairs quick satellite checks with regular citizen GPS pins and photos.', options: { bullet: true } },
    ],
    {
      x: 0.72,
      y: 1.9,
      w: 5.6,
      h: 0.85,
      fontFace: FONT,
      fontSize: 10.2,
      color: '334155',
      paraSpaceAfter: 4,
    }
  );
  SLIDE2_HAZARDS.forEach((h, i) => {
    const hx = 0.72 + i * 1.41;
    s2.addImage({ data: hazardImgs[i], x: hx, y: 2.78, w: 1.3, h: 0.72 });
    s2.addShape('rect', {
      x: hx,
      y: 3.5,
      w: 1.3,
      h: 0.22,
      fill: { color: h.color.replace('#', '') },
      line: { type: 'none' },
    });
    s2.addText(`${h.label} · ${h.severity}`, {
      x: hx,
      y: 3.5,
      w: 1.3,
      h: 0.22,
      fontFace: FONT,
      fontSize: 7.2,
      bold: true,
      color: 'FFFFFF',
      align: 'center',
      valign: 'middle',
    });
  });

  // Card 2: Detailed explanation
  addCard(s2, 6.74, 1.44, 6.08, 2.38, '0F766E');
  s2.addText('•  Detailed explanation of the proposed solution', {
    x: 6.94,
    y: 1.54,
    w: 5.75,
    h: 0.34,
    fontFace: FONT,
    fontSize: 11.8,
    bold: true,
    color: '0F172A',
  });
  s2.addText(
    [
      { text: 'Search a city or town: Auto-Scan grabs 3 zoom-19 satellite frames around the spot.\n', options: { bullet: true } },
      { text: 'The server checks each frame and returns JSON (type, severity, confidence, lane hint).\n', options: { bullet: true } },
      { text: 'Google Routes snaps Heavy (red) and Small (yellow) lines right onto the road.\n', options: { bullet: true } },
      { text: 'People verify in Street View 360°, upvote reports, or export a CSV list.', options: { bullet: true } },
    ],
    {
      x: 6.98,
      y: 1.94,
      w: 5.65,
      h: 1.72,
      fontFace: FONT,
      fontSize: 10.3,
      color: '334155',
      paraSpaceAfter: 6,
    }
  );

  // Card 3: How it addresses the problem
  addCard(s2, 0.48, 3.98, 6.08, 2.28, 'C2410C');
  s2.addText('•  How it addresses the problem', {
    x: 0.68,
    y: 4.08,
    w: 5.75,
    h: 0.34,
    fontFace: FONT,
    fontSize: 11.8,
    bold: true,
    color: '0F172A',
  });
  s2.addText(
    [
      { text: 'Most road damage waits for someone to call it in or get hurt first.\n', options: { bullet: true } },
      { text: 'Severity tags help crews sort Critical and High spots before minor cracks.\n', options: { bullet: true } },
      { text: 'Everything lives on one map restricted to active, daily-use Indian roads.\n', options: { bullet: true } },
      { text: 'Status moves cleanly: Reported → Verified → In Progress → Resolved.', options: { bullet: true } },
    ],
    {
      x: 0.72,
      y: 4.48,
      w: 5.65,
      h: 1.65,
      fontFace: FONT,
      fontSize: 10.3,
      color: '334155',
      paraSpaceAfter: 6,
    }
  );

  // Card 4: Innovation & uniqueness — Comparison Matrix
  addCard(s2, 6.74, 3.98, 6.08, 2.28, '4F46E5');
  s2.addText('•  Innovation and uniqueness of the solution', {
    x: 6.94,
    y: 4.06,
    w: 5.75,
    h: 0.3,
    fontFace: FONT,
    fontSize: 11.4,
    bold: true,
    color: '0F172A',
  });
  const cmpRows: PptxGenJS.TableRow[] = [
    [
      { text: 'Feature', options: { bold: true, color: 'FFFFFF', fill: { color: '0F172A' } } },
      { text: 'Typical PS 04 Apps', options: { bold: true, color: 'FFFFFF', fill: { color: '0F172A' } } },
      { text: 'RoadWatch (Unique)', options: { bold: true, color: '67E8F9', fill: { color: '0F172A' } } },
    ],
    ...SLIDE2_COMPARISON.map((row, idx): PptxGenJS.TableRow => {
      const fill = idx % 2 === 0 ? 'F8FAFC' : 'FFFFFF';
      return [
        { text: row.aspect, options: { bold: true, color: '0F172A', fill: { color: fill } } },
        { text: row.typical, options: { color: '64748B', fill: { color: fill } } },
        { text: row.roadwatch, options: { bold: true, color: '0F766E', fill: { color: fill } } },
      ];
    }),
  ];
  s2.addTable(cmpRows, {
    x: 6.94,
    y: 4.38,
    w: 5.68,
    colW: [1.36, 2.04, 2.28],
    fontFace: FONT,
    fontSize: 8.6,
    border: { type: 'solid', color: 'E2E8F0', pt: 0.5 },
    rowH: 0.25,
    margin: 2,
    valign: 'middle',
  });

  // ==================== SLIDE 3: TECHNICAL APPROACH ====================
  const s3 = pptx.addSlide();
  s3.addImage({ data: bg3, x: 0, y: 0, w: 13.333, h: 7.5 });

  s3.addShape('rect', {
    x: 0.42,
    y: 1.36,
    w: 12.48,
    h: 5.05,
    fill: { color: 'F4F7FB', transparency: 4 },
    line: { type: 'none' },
  });

  // Pointer 1 heading
  s3.addText('•  Technologies to be used (e.g. programming languages, frameworks, hardware)', {
    x: 0.55,
    y: 1.44,
    w: 12.2,
    h: 0.36,
    fontFace: FONT,
    fontSize: 13.5,
    bold: true,
    color: '0F172A',
  });

  SLIDE3_TECH_STACK.forEach((stack, i) => {
    const sx = 0.55 + i * 2.47;
    addCard(s3, sx, 1.88, 2.34, 1.54, stack.accent);
    s3.addText(stack.group, {
      x: sx + 0.16,
      y: 1.98,
      w: 2.08,
      h: 0.32,
      fontFace: FONT,
      fontSize: 10.8,
      bold: true,
      color: stack.accent.replace('#', ''),
    });
    s3.addText(
      stack.items.map((item, idx) => ({
        text: item + (idx < stack.items.length - 1 ? '\n' : ''),
        options: { bullet: true },
      })),
      {
        x: sx + 0.16,
        y: 2.32,
        w: 2.08,
        h: 1.0,
        fontFace: FONT,
        fontSize: 8.8,
        color: '334155',
        paraSpaceAfter: 4,
      }
    );
  });

  // Pointer 2 heading
  s3.addText(
    '•  Methodology and process for implementation (Flow Charts / Images / working prototype)',
    {
      x: 0.55,
      y: 3.62,
      w: 12.2,
      h: 0.36,
      fontFace: FONT,
      fontSize: 13.5,
      bold: true,
      color: '0F172A',
    }
  );

  // 5-Step Architecture Flow
  SLIDE3_FLOW_STEPS.forEach((st, i) => {
    const fx = 0.55 + i * 1.92;
    addCard(s3, fx, 4.1, 1.72, 1.92, st.color);
    s3.addShape('roundRect', {
      x: fx + 0.18,
      y: 4.24,
      w: 0.46,
      h: 0.32,
      rectRadius: 0.05,
      fill: { color: st.color.replace('#', '') },
      line: { type: 'none' },
    });
    s3.addText(st.step, {
      x: fx + 0.18,
      y: 4.24,
      w: 0.46,
      h: 0.32,
      fontFace: FONT,
      fontSize: 9.5,
      bold: true,
      color: 'FFFFFF',
      align: 'center',
      valign: 'middle',
    });
    s3.addText(st.title, {
      x: fx + 0.16,
      y: 4.66,
      w: 1.44,
      h: 0.4,
      fontFace: FONT,
      fontSize: 10.5,
      bold: true,
      color: '0F172A',
    });
    s3.addText(st.detail, {
      x: fx + 0.16,
      y: 5.06,
      w: 1.44,
      h: 0.85,
      fontFace: FONT,
      fontSize: 8.8,
      color: '475569',
    });
    if (i < SLIDE3_FLOW_STEPS.length - 1) {
      s3.addText('➜', {
        x: fx + 1.72,
        y: 4.86,
        w: 0.2,
        h: 0.34,
        fontFace: FONT,
        fontSize: 13,
        bold: true,
        color: '0284C7',
        align: 'center',
      });
    }
  });

  // Live prototype preview card on right
  addCard(s3, 10.22, 4.1, 2.56, 1.92, 'DC2626');
  s3.addImage({ data: imgHero, x: 10.36, y: 4.24, w: 2.28, h: 1.08 });
  s3.addShape('rect', {
    x: 10.36,
    y: 5.38,
    w: 1.1,
    h: 0.22,
    fill: { color: 'DC2626' },
    line: { type: 'none' },
  });
  s3.addText('Heavy Damage', {
    x: 10.36,
    y: 5.38,
    w: 1.1,
    h: 0.22,
    fontFace: FONT,
    fontSize: 7.5,
    bold: true,
    color: 'FFFFFF',
    align: 'center',
    valign: 'middle',
  });
  s3.addShape('rect', {
    x: 11.54,
    y: 5.38,
    w: 1.1,
    h: 0.22,
    fill: { color: 'FACC15' },
    line: { type: 'none' },
  });
  s3.addText('Small Damage', {
    x: 11.54,
    y: 5.38,
    w: 1.1,
    h: 0.22,
    fontFace: FONT,
    fontSize: 7.5,
    bold: true,
    color: '0F172A',
    align: 'center',
    valign: 'middle',
  });
  s3.addText('Curved road lines + Street View 360°', {
    x: 10.36,
    y: 5.66,
    w: 2.28,
    h: 0.26,
    fontFace: FONT,
    fontSize: 7.8,
    color: '475569',
    align: 'center',
  });
  // Guardrail & 429 Failover Strip
  s3.addShape('roundRect', {
    x: 0.55,
    y: 6.06,
    w: 6.0,
    h: 0.32,
    rectRadius: 0.05,
    fill: { color: '0F172A' },
    line: { type: 'none' },
  });
  s3.addText('GUARDRAIL:  Is frame existing_daily_road?   NO → Drop   |   YES → Snap line', {
    x: 0.65,
    y: 6.06,
    w: 5.8,
    h: 0.32,
    fontFace: FONT,
    fontSize: 8.2,
    bold: true,
    color: 'FFFFFF',
    align: 'center',
    valign: 'middle',
  });
  s3.addShape('roundRect', {
    x: 6.72,
    y: 6.06,
    w: 6.06,
    h: 0.32,
    rectRadius: 0.05,
    fill: { color: '0F766E' },
    line: { type: 'none' },
  });
  s3.addText('429 FAILOVER:  gemini-helium  →  3.5-flash-lite  →  4-hydrogen (auto cooldown)', {
    x: 6.82,
    y: 6.06,
    w: 5.86,
    h: 0.32,
    fontFace: FONT,
    fontSize: 8.2,
    bold: true,
    color: 'FFFFFF',
    align: 'center',
    valign: 'middle',
  });

  // ==================== SLIDE 4: FEASIBILITY AND VIABILITY ====================
  const s4 = pptx.addSlide();
  s4.addImage({ data: bg4, x: 0, y: 0, w: 13.333, h: 7.5 });

  s4.addShape('rect', {
    x: 0.42,
    y: 1.36,
    w: 12.48,
    h: 5.05,
    fill: { color: 'F4F7FB', transparency: 4 },
    line: { type: 'none' },
  });

  s4.addText('•  Analysis of the feasibility of the idea', {
    x: 0.55,
    y: 1.44,
    w: 12.2,
    h: 0.34,
    fontFace: FONT,
    fontSize: 13.5,
    bold: true,
    color: '0F172A',
  });

  SLIDE4_FEASIBILITY_STATS.forEach((stat, i) => {
    const sx = 0.55 + i * 4.12;
    addCard(s4, sx, 1.86, 3.96, 1.24, stat.color);
    s4.addText(stat.metric, {
      x: sx + 0.22,
      y: 1.98,
      w: 1.28,
      h: 0.6,
      fontFace: FONT,
      fontSize: 27,
      bold: true,
      color: stat.color.replace('#', ''),
      valign: 'middle',
    });
    s4.addText(stat.label, {
      x: sx + 1.54,
      y: 2.04,
      w: 2.26,
      h: 0.34,
      fontFace: FONT,
      fontSize: 11.2,
      bold: true,
      color: '0F172A',
    });
    s4.addText(stat.sub, {
      x: sx + 1.54,
      y: 2.38,
      w: 2.26,
      h: 0.56,
      fontFace: FONT,
      fontSize: 9.0,
      color: '475569',
    });
  });

  // Two verbatim pointers above the matrix
  s4.addText('•  Potential challenges and risks', {
    x: 0.55,
    y: 3.3,
    w: 5.0,
    h: 0.34,
    fontFace: FONT,
    fontSize: 12.8,
    bold: true,
    color: '0F172A',
  });
  s4.addText('•  Strategies for overcoming these challenges', {
    x: 5.55,
    y: 3.3,
    w: 7.2,
    h: 0.34,
    fontFace: FONT,
    fontSize: 12.8,
    bold: true,
    color: '0F172A',
  });

  SLIDE4_RISKS.forEach((row, i) => {
    const ry = 3.72 + i * 0.66;
    addCard(s4, 0.55, ry, 4.78, 0.56, row.levelColor);
    s4.addText(row.risk, {
      x: 0.72,
      y: ry + 0.08,
      w: 3.45,
      h: 0.4,
      fontFace: FONT,
      fontSize: 10.2,
      bold: true,
      color: '0F172A',
      valign: 'middle',
    });
    s4.addShape('roundRect', {
      x: 4.28,
      y: ry + 0.14,
      w: 0.88,
      h: 0.28,
      rectRadius: 0.06,
      fill: { color: row.levelColor.replace('#', '') },
      line: { type: 'none' },
    });
    s4.addText(row.level, {
      x: 4.28,
      y: ry + 0.14,
      w: 0.88,
      h: 0.28,
      fontFace: FONT,
      fontSize: 8.2,
      bold: true,
      color: 'FFFFFF',
      align: 'center',
      valign: 'middle',
    });

    addCard(s4, 5.52, ry, 7.26, 0.56, '0F766E');
    s4.addText(row.mitigation, {
      x: 5.7,
      y: ry + 0.06,
      w: 6.9,
      h: 0.44,
      fontFace: FONT,
      fontSize: 9.6,
      color: '334155',
      valign: 'middle',
    });
  });

  // ==================== SLIDE 5: IMPACT AND BENEFITS ====================
  const s5 = pptx.addSlide();
  s5.addImage({ data: bg5, x: 0, y: 0, w: 13.333, h: 7.5 });

  s5.addShape('rect', {
    x: 0.42,
    y: 1.36,
    w: 12.48,
    h: 5.05,
    fill: { color: 'F4F7FB', transparency: 4 },
    line: { type: 'none' },
  });

  s5.addText('•  Potential impact on the target audience', {
    x: 0.55,
    y: 1.44,
    w: 12.2,
    h: 0.36,
    fontFace: FONT,
    fontSize: 13.5,
    bold: true,
    color: '0F172A',
  });

  SLIDE5_AUDIENCES.forEach((aud, i) => {
    const ax = 0.55 + i * 4.14;
    addCard(s5, ax, 1.9, 3.96, 1.88, aud.accent);
    s5.addText(aud.title, {
      x: ax + 0.18,
      y: 2.02,
      w: 3.6,
      h: 0.34,
      fontFace: FONT,
      fontSize: 11.8,
      bold: true,
      color: aud.accent.replace('#', ''),
    });
    s5.addText(
      aud.points.map((pt, idx) => ({
        text: pt + (idx < aud.points.length - 1 ? '\n' : ''),
        options: { bullet: true },
      })),
      {
        x: ax + 0.18,
        y: 2.42,
        w: 3.6,
        h: 1.24,
        fontFace: FONT,
        fontSize: 9.7,
        color: '334155',
        paraSpaceAfter: 6,
      }
    );
  });

  s5.addText('•  Benefits of the solution (social, economic, environmental, etc.)', {
    x: 0.55,
    y: 4.02,
    w: 12.2,
    h: 0.36,
    fontFace: FONT,
    fontSize: 13.5,
    bold: true,
    color: '0F172A',
  });

  SLIDE5_BENEFITS.forEach((b, i) => {
    const bx = 0.55 + i * 3.1;
    addCard(s5, bx, 4.38, 2.94, 1.32, b.accent);
    s5.addText(b.pillar, {
      x: bx + 0.18,
      y: 4.48,
      w: 2.58,
      h: 0.3,
      fontFace: FONT,
      fontSize: 11.2,
      bold: true,
      color: b.accent.replace('#', ''),
    });
    s5.addText(
      b.points.map((pt, idx) => ({
        text: pt + (idx < b.points.length - 1 ? '\n' : ''),
        options: { bullet: true },
      })),
      {
        x: bx + 0.18,
        y: 4.8,
        w: 2.58,
        h: 0.84,
        fontFace: FONT,
        fontSize: 8.8,
        color: '334155',
        paraSpaceAfter: 4,
      }
    );
  });

  // Amravati Pilot Rollout Strip
  s5.addShape('roundRect', {
    x: 0.55,
    y: 5.82,
    w: 12.23,
    h: 0.56,
    rectRadius: 0.08,
    fill: { color: '0F172A' },
    line: { type: 'none' },
  });
  SLIDE5_ROLLOUT.forEach((step, i) => {
    const rx = 0.78 + i * 4.04;
    s5.addText(`${step.phase.toUpperCase()}  ·  ${step.title}`, {
      x: rx,
      y: 5.88,
      w: 3.8,
      h: 0.22,
      fontFace: FONT,
      fontSize: 8.8,
      bold: true,
      color: '67E8F9',
    });
    s5.addText(step.note, {
      x: rx,
      y: 6.1,
      w: 3.8,
      h: 0.22,
      fontFace: FONT,
      fontSize: 8.2,
      color: 'CBD5E1',
    });
  });

  // ==================== SLIDE 6: RESEARCH AND REFERENCES ====================
  const s6 = pptx.addSlide();
  s6.addImage({ data: bg6, x: 0, y: 0, w: 13.333, h: 7.5 });

  s6.addShape('rect', {
    x: 0.42,
    y: 1.36,
    w: 12.48,
    h: 5.05,
    fill: { color: 'F4F7FB', transparency: 4 },
    line: { type: 'none' },
  });

  s6.addText('•  Details / Links of the reference and research work', {
    x: 0.55,
    y: 1.44,
    w: 12.2,
    h: 0.36,
    fontFace: FONT,
    fontSize: 13.5,
    bold: true,
    color: '0F172A',
  });

  // Left card: Live Prototype & APIs
  addCard(s6, 0.55, 1.9, 6.08, 3.62, '0284C7');
  s6.addText('Live Prototype & Technical APIs', {
    x: 0.76,
    y: 2.0,
    w: 5.6,
    h: 0.3,
    fontFace: FONT,
    fontSize: 11.2,
    bold: true,
    color: '0284C7',
  });
  SLIDE6_PLATFORM_REFS.forEach((ref, i) => {
    const ry = 2.38 + i * 0.61;
    s6.addText(ref.title, {
      x: 0.76,
      y: ry,
      w: 5.65,
      h: 0.22,
      fontFace: FONT,
      fontSize: 9.6,
      bold: true,
      color: '0F172A',
    });
    s6.addText(ref.url, {
      x: 0.76,
      y: ry + 0.22,
      w: 5.65,
      h: 0.18,
      fontFace: FONT,
      fontSize: 7.7,
      color: '0369A1',
      hyperlink: { url: ref.url },
    });
    s6.addText(ref.meta, {
      x: 0.76,
      y: ry + 0.39,
      w: 5.65,
      h: 0.16,
      fontFace: FONT,
      fontSize: 7.5,
      color: '64748B',
    });
  });

  // Right card: Research, Standards & Datasets
  addCard(s6, 6.82, 1.9, 5.96, 3.62, '0F766E');
  s6.addText('Research, Datasets & Policy Standards', {
    x: 7.03,
    y: 2.0,
    w: 5.5,
    h: 0.3,
    fontFace: FONT,
    fontSize: 11.2,
    bold: true,
    color: '0F766E',
  });
  SLIDE6_RESEARCH_REFS.forEach((ref, i) => {
    const ry = 2.42 + i * 0.74;
    s6.addText(ref.title, {
      x: 7.03,
      y: ry,
      w: 5.55,
      h: 0.24,
      fontFace: FONT,
      fontSize: 9.8,
      bold: true,
      color: '0F172A',
    });
    s6.addText(ref.url, {
      x: 7.03,
      y: ry + 0.24,
      w: 5.55,
      h: 0.2,
      fontFace: FONT,
      fontSize: 8.0,
      color: '0F766E',
      hyperlink: { url: ref.url },
    });
    s6.addText(ref.meta, {
      x: 7.03,
      y: ry + 0.44,
      w: 5.55,
      h: 0.18,
      fontFace: FONT,
      fontSize: 7.8,
      color: '64748B',
    });
  });

  // Bottom callout banner
  s6.addShape('roundRect', {
    x: 0.55,
    y: 5.68,
    w: 12.23,
    h: 0.58,
    rectRadius: 0.08,
    fill: { color: '0F172A' },
    line: { type: 'none' },
  });
  s6.addText(
    `ROADWATCH INDIA  ·  Zero-Report Discovery  ➜  Check  ➜  Fix Faster   |   ${meta.teamName}  ·  ${meta.leaderName}`,
    {
      x: 0.75,
      y: 5.68,
      w: 11.83,
      h: 0.58,
      fontFace: FONT,
      fontSize: 11.5,
      bold: true,
      color: 'FFFFFF',
      align: 'center',
      valign: 'middle',
    }
  );

  await pptx.writeFile({ fileName: 'RoadWatch-VIBE-A-THON-2026.pptx' });
}
