import { jsPDF } from 'jspdf';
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

export interface PdfAssets {
  backgrounds: string[];
  hazards: string[];
  hero: string;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function pdfSafeText(input: string): string {
  return input
    .replace(/→|➜/g, '>')
    .replace(/₹/g, 'Rs. ')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'");
}

function drawCard(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  accentHex?: string,
  accentSide: 'left' | 'top' = 'left'
) {
  doc.setFillColor(226, 232, 240);
  doc.roundedRect(x + 1.5, y + 2, w, h, 8, 8, 'F');

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.7);
  doc.roundedRect(x, y, w, h, 8, 8, 'FD');

  if (accentHex) {
    const [r, g, b] = hexToRgb(accentHex);
    doc.setFillColor(r, g, b);
    if (accentSide === 'left') {
      doc.roundedRect(x, y + 6, 4.5, h - 12, 2, 2, 'F');
    } else {
      doc.roundedRect(x + 6, y, w - 12, 4.5, 2, 2, 'F');
    }
  }
}

function drawBulletList(
  doc: jsPDF,
  items: ReadonlyArray<string>,
  x: number,
  y: number,
  w: number,
  fontSize: number,
  lineHeight: number,
  gap: number,
  dotHex = '#0284C7'
): number {
  const [dr, dg, db] = hexToRgb(dotHex);
  let cy = y;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(fontSize);

  for (const raw of items) {
    const text = pdfSafeText(raw);
    doc.setFillColor(dr, dg, db);
    doc.circle(x + 3, cy - 3.0, 2.0, 'F');

    doc.setTextColor(51, 65, 85);
    const lines = doc.splitTextToSize(text, w - 12) as string[];
    doc.text(lines, x + 10, cy);
    cy += lines.length * lineHeight + gap;
  }
  return cy;
}

function drawRightArrow(doc: jsPDF, cx: number, cy: number) {
  doc.setFillColor(2, 132, 199);
  doc.circle(cx, cy, 8, 'F');
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(1.5);
  doc.line(cx - 3.2, cy, cx + 2.8, cy);
  doc.line(cx + 0.5, cy - 2.6, cx + 3.0, cy);
  doc.line(cx + 0.5, cy + 2.6, cx + 3.0, cy);
}

export function buildVibeathonPdf(meta: DeckMeta, assets: PdfAssets): jsPDF {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: [960, 540],
    compress: true,
  });

  doc.setProperties({
    title: 'RoadWatch India — VIBE-A-THON 2026 (PS 04)',
    subject: 'Round 1 Idea Submission (6-Slide Deck)',
    author: meta.leaderName || 'Team RoadWatch',
  });

  const W = 960;
  const H = 540;

  const leaderDisplay = meta.contactNumber.trim()
    ? `${meta.leaderName.trim()}  (${meta.contactNumber.trim()})`
    : meta.leaderName.trim();

  // ==================== SLIDE 1: TITLE SLIDE ====================
  doc.addImage(assets.backgrounds[0], 'PNG', 0, 0, W, H, undefined, 'FAST');

  const slide1Rows = [
    { y: 263, text: meta.problemStatementTitle, color: '#0F172A', size: 10.6 },
    { y: 312, text: meta.psDomain, color: '#0369A1', size: 11.2 },
    { y: 358, text: meta.teamName, color: '#0F172A', size: 11.8 },
    { y: 404, text: leaderDisplay, color: '#0F172A', size: 11.5 },
  ];

  for (const row of slide1Rows) {
    doc.setFillColor(255, 255, 255);
    doc.rect(476, row.y, 304, 28, 'F');
    const [r, g, b] = hexToRgb(row.color);
    doc.setTextColor(r, g, b);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(row.size);
    const wrapped = doc.splitTextToSize(pdfSafeText(row.text), 300) as string[];
    const textY = wrapped.length > 1 ? row.y + 10.5 : row.y + 18;
    doc.text(wrapped.slice(0, 2), 478, textY, { lineHeightFactor: 1.18 });
  }

  // ==================== SLIDE 2: IDEA TITLE (ZERO-REPORT HOOK + COMPARISON) ====================
  doc.addPage([960, 540], 'landscape');
  doc.addImage(assets.backgrounds[1], 'PNG', 0, 0, W, H, undefined, 'FAST');

  doc.setFillColor(255, 255, 255);
  doc.rect(250, 14, 520, 56, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(15, 23, 42);
  doc.text('ROADWATCH INDIA', 510, 39, { align: 'center' });
  doc.setFontSize(9.1);
  doc.setTextColor(194, 65, 12);
  doc.text('SATELLITE-FIRST "ZERO-REPORT" ROAD HAZARD RADAR', 510, 55, {
    align: 'center',
  });

  doc.setFillColor(244, 247, 251);
  doc.roundedRect(30, 110, 900, 354, 10, 10, 'F');

  // Card 1: Proposed Solution + Real Hazard Gallery
  drawCard(doc, 38, 118, 434, 166, '#0284C7', 'left');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.2);
  doc.setTextColor(15, 23, 42);
  doc.text('• Proposed Solution (Describe your Idea / Solution / Prototype)', 52, 135);
  drawBulletList(
    doc,
    [
      'Most apps wait for someone to stop and take a photo. RoadWatch flips it: scan any Indian road from satellite first, before a single report exists.',
      'Pairs that scan with quick citizen GPS pins, Street View & ready Kotlin files.',
    ],
    52,
    151,
    408,
    8.3,
    10.8,
    4,
    '#0284C7'
  );
  SLIDE2_HAZARDS.forEach((h, i) => {
    const hx = 52 + i * 102;
    doc.addImage(assets.hazards[i], 'JPEG', hx, 206, 94, 52, undefined, 'FAST');
    const [hr, hg, hb] = hexToRgb(h.color);
    doc.setFillColor(hr, hg, hb);
    doc.rect(hx, 258, 94, 16, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(255, 255, 255);
    doc.text(pdfSafeText(`${h.label} | ${h.severity}`), hx + 47, 268.5, { align: 'center' });
  });

  // Card 2: Detailed explanation
  drawCard(doc, 488, 118, 434, 166, '#0F766E', 'left');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.2);
  doc.setTextColor(15, 23, 42);
  doc.text('• Detailed explanation of the proposed solution', 502, 135);
  drawBulletList(
    doc,
    [
      'Pick any town: Auto-Scan pulls 3 zoom-19 satellite frames along active corridors.',
      'Server checks each image and returns strict JSON (type, severity, confidence, lane).',
      'Built-road guardrail drops empty plots, farms & under-construction flyovers.',
      'Google Routes snaps Heavy (red) & Small (yellow) damage lines onto real curves.',
    ],
    502,
    155,
    406,
    8.7,
    11.8,
    6.5,
    '#0F766E'
  );

  // Card 3: How it addresses the problem
  drawCard(doc, 38, 296, 434, 160, '#C2410C', 'left');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.2);
  doc.setTextColor(15, 23, 42);
  doc.text('• How it addresses the problem', 52, 314);
  drawBulletList(
    doc,
    [
      'Catches dangerous stretches on low-reporting town roads & night routes early.',
      'Stops cluttered pin spam by grouping severity into clean road-line bands.',
      'Gives PWD crews Street View proof before dispatching trucks or cold-mix.',
      'Tracks status start to finish: Reported > Verified > In Progress > Resolved.',
    ],
    52,
    335,
    406,
    8.7,
    11.8,
    6.5,
    '#C2410C'
  );

  // Card 4: Innovation & uniqueness — STANDOUT COMPARISON TABLE!
  drawCard(doc, 488, 296, 434, 160, '#4F46E5', 'left');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.2);
  doc.setTextColor(15, 23, 42);
  doc.text('• Innovation and uniqueness of the solution', 502, 314);

  // Table header
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(502, 323, 408, 17, 3, 3, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(255, 255, 255);
  doc.text('FEATURE', 508, 334);
  doc.text('TYPICAL PS 04 APPS', 598, 334);
  doc.setTextColor(103, 232, 249);
  doc.text('ROADWATCH (UNIQUE)', 748, 334);

  SLIDE2_COMPARISON.forEach((row, i) => {
    const ry = 342 + i * 18;
    doc.setFillColor(i % 2 === 0 ? 248 : 255, i % 2 === 0 ? 250 : 255, i % 2 === 0 ? 252 : 255);
    doc.rect(502, ry, 408, 17, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(502, ry + 17, 910, ry + 17);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(15, 23, 42);
    doc.text(row.aspect, 508, ry + 11.5);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(row.typical, 598, ry + 11.5);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 118, 110);
    doc.text(row.roadwatch, 748, ry + 11.5);
  });

  // ==================== SLIDE 3: TECHNICAL APPROACH (+ GUARDRAIL & FAILOVER STRIP) ====================
  doc.addPage([960, 540], 'landscape');
  doc.addImage(assets.backgrounds[2], 'PNG', 0, 0, W, H, undefined, 'FAST');

  doc.setFillColor(244, 247, 251);
  doc.roundedRect(30, 110, 900, 354, 10, 10, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.6);
  doc.setTextColor(15, 23, 42);
  doc.text(
    '• Technologies to be used (e.g. programming languages, frameworks, hardware)',
    42,
    129
  );

  SLIDE3_TECH_STACK.forEach((stack, i) => {
    const sx = 42 + i * 178;
    drawCard(doc, sx, 139, 166, 102, stack.accent, 'top');
    const [sr, sg, sb] = hexToRgb(stack.accent);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.6);
    doc.setTextColor(sr, sg, sb);
    doc.text(pdfSafeText(stack.group), sx + 12, 157);
    drawBulletList(doc, stack.items, sx + 12, 173, 144, 8.1, 10.6, 4.5, stack.accent);
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.6);
  doc.setTextColor(15, 23, 42);
  doc.text(
    '• Methodology and process for implementation (Flow Charts / Images / working prototype)',
    42,
    262
  );

  // 5-step horizontal architecture flow
  SLIDE3_FLOW_STEPS.forEach((st, i) => {
    const fx = 42 + i * 138;
    drawCard(doc, fx, 274, 122, 134, st.color, 'top');
    const [cr, cg, cb] = hexToRgb(st.color);
    doc.setFillColor(cr, cg, cb);
    doc.roundedRect(fx + 12, 288, 30, 18, 4, 4, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(255, 255, 255);
    doc.text(st.step, fx + 27, 300, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.8);
    doc.setTextColor(15, 23, 42);
    doc.text(pdfSafeText(st.title), fx + 12, 325);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(71, 85, 105);
    const lines = doc.splitTextToSize(pdfSafeText(st.detail), 98) as string[];
    doc.text(lines, fx + 12, 342, { lineHeightFactor: 1.32 });

    if (i < SLIDE3_FLOW_STEPS.length - 1) {
      drawRightArrow(doc, fx + 130, 342);
    }
  });

  // Live preview card
  drawCard(doc, 738, 274, 180, 134, '#DC2626', 'top');
  doc.addImage(assets.hero, 'JPEG', 748, 285, 160, 74, undefined, 'FAST');
  doc.setFillColor(220, 38, 38);
  doc.rect(748, 363, 77, 15, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  doc.setTextColor(255, 255, 255);
  doc.text('HEAVY DAMAGE', 786.5, 373, { align: 'center' });
  doc.setFillColor(250, 204, 21);
  doc.rect(831, 363, 77, 15, 'F');
  doc.setTextColor(15, 23, 42);
  doc.text('SMALL DAMAGE', 869.5, 373, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.0);
  doc.setTextColor(15, 23, 42);
  doc.text('Route-Snapped Output', 828, 391, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.1);
  doc.setTextColor(71, 85, 105);
  doc.text('Curved road lines + Street View 360', 828, 401, { align: 'center' });

  // Signature Decision & Failover Strip (Why our backend doesn't hallucinate or crash!)
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(42, 419, 434, 34, 6, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(250, 204, 21);
  doc.text('GUARDRAIL:', 54, 439);
  doc.setTextColor(255, 255, 255);
  doc.text('Is frame existing_daily_road?   NO > Drop findings   |   YES > Snap line', 112, 439);

  doc.setFillColor(15, 118, 110);
  doc.roundedRect(488, 419, 430, 34, 6, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(167, 243, 208);
  doc.text('429 FAILOVER:', 500, 439);
  doc.setTextColor(255, 255, 255);
  doc.text('gemini-helium  >  3.5-flash-lite  >  4-hydrogen  (auto cooldown)', 568, 439);

  // ==================== SLIDE 4: FEASIBILITY AND VIABILITY ====================
  doc.addPage([960, 540], 'landscape');
  doc.addImage(assets.backgrounds[3], 'PNG', 0, 0, W, H, undefined, 'FAST');

  doc.setFillColor(244, 247, 251);
  doc.roundedRect(30, 110, 900, 354, 10, 10, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.8);
  doc.setTextColor(15, 23, 42);
  doc.text('• Analysis of the feasibility of the idea', 42, 130);

  SLIDE4_FEASIBILITY_STATS.forEach((stat, i) => {
    const sx = 42 + i * 296;
    drawCard(doc, sx, 141, 284, 86, stat.color, 'left');
    const [sr, sg, sb] = hexToRgb(stat.color);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(stat.metric.length > 5 ? 20 : 25);
    doc.setTextColor(sr, sg, sb);
    doc.text(pdfSafeText(stat.metric), sx + 16, 190);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.4);
    doc.setTextColor(15, 23, 42);
    const labelLines = doc.splitTextToSize(pdfSafeText(stat.label), 156) as string[];
    doc.text(labelLines, sx + 118, 168);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(71, 85, 105);
    const subLines = doc.splitTextToSize(pdfSafeText(stat.sub), 154) as string[];
    doc.text(subLines, sx + 118, 186, { lineHeightFactor: 1.3 });
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.8);
  doc.setTextColor(15, 23, 42);
  doc.text('• Potential challenges and risks', 42, 250);
  doc.text('• Strategies for overcoming these challenges', 402, 250);

  SLIDE4_RISKS.forEach((row, i) => {
    const ry = 263 + i * 47;
    drawCard(doc, 42, ry, 344, 38, row.levelColor, 'left');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.6);
    doc.setTextColor(15, 23, 42);
    doc.text(pdfSafeText(row.risk), 58, ry + 22.5);

    const [lr, lg, lb] = hexToRgb(row.levelColor);
    doc.setFillColor(lr, lg, lb);
    doc.roundedRect(318, ry + 10, 56, 18, 9, 9, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(255, 255, 255);
    doc.text(row.level, 346, ry + 22, { align: 'center' });

    drawCard(doc, 402, ry, 516, 38, '#0F766E', 'left');
    doc.setFillColor(15, 118, 110);
    doc.circle(422, ry + 19, 6.5, 'F');
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(1.4);
    doc.line(419, ry + 19, 421.2, ry + 21.5);
    doc.line(421.2, ry + 21.5, 425.2, ry + 16.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(51, 65, 85);
    const mitLines = doc.splitTextToSize(pdfSafeText(row.mitigation), 472) as string[];
    const mitY = mitLines.length > 1 ? ry + 15 : ry + 22;
    doc.text(mitLines, 436, mitY, { lineHeightFactor: 1.25 });
  });

  // ==================== SLIDE 5: IMPACT AND BENEFITS (+ AMRAVATI PILOT ROADMAP) ====================
  doc.addPage([960, 540], 'landscape');
  doc.addImage(assets.backgrounds[4], 'PNG', 0, 0, W, H, undefined, 'FAST');

  doc.setFillColor(244, 247, 251);
  doc.roundedRect(30, 110, 900, 354, 10, 10, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.6);
  doc.setTextColor(15, 23, 42);
  doc.text('• Potential impact on the target audience', 42, 129);

  SLIDE5_AUDIENCES.forEach((aud, i) => {
    const ax = 42 + i * 296;
    drawCard(doc, ax, 139, 284, 116, aud.accent, 'top');
    const [ar, ag, ab] = hexToRgb(aud.accent);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.8);
    doc.setTextColor(ar, ag, ab);
    doc.text(pdfSafeText(aud.title), ax + 16, 161);
    drawBulletList(doc, aud.points, ax + 16, 180, 252, 8.6, 11.4, 5.5, aud.accent);
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.6);
  doc.setTextColor(15, 23, 42);
  doc.text('• Benefits of the solution (social, economic, environmental, etc.)', 42, 276);

  SLIDE5_BENEFITS.forEach((b, i) => {
    const bx = 42 + i * 222;
    drawCard(doc, bx, 286, 210, 104, b.accent, 'left');
    const [br, bg, bb] = hexToRgb(b.accent);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.6);
    doc.setTextColor(br, bg, bb);
    doc.text(pdfSafeText(b.pillar), bx + 16, 308);
    drawBulletList(doc, b.points, bx + 16, 327, 178, 8.5, 11.6, 6.5, b.accent);
  });

  // Concrete Amravati Pilot Rollout Strip
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(42, 404, 876, 48, 8, 8, 'F');
  SLIDE5_ROLLOUT.forEach((step, i) => {
    const rx = 56 + i * 290;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(103, 232, 249);
    doc.text(pdfSafeText(step.phase.toUpperCase()), rx, 422);
    doc.setFontSize(10.0);
    doc.setTextColor(255, 255, 255);
    doc.text(pdfSafeText(step.title), rx, 436);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(203, 213, 225);
    doc.text(pdfSafeText(step.note), rx, 446);
    if (i < 2) {
      doc.setDrawColor(51, 65, 85);
      doc.setLineWidth(1);
      doc.line(rx + 272, 414, rx + 272, 442);
    }
  });

  // ==================== SLIDE 6: RESEARCH AND REFERENCES ====================
  doc.addPage([960, 540], 'landscape');
  doc.addImage(assets.backgrounds[5], 'PNG', 0, 0, W, H, undefined, 'FAST');

  doc.setFillColor(244, 247, 251);
  doc.roundedRect(30, 110, 900, 354, 10, 10, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.8);
  doc.setTextColor(15, 23, 42);
  doc.text('• Details / Links of the reference and research work', 42, 130);

  drawCard(doc, 42, 141, 434, 258, '#0284C7', 'left');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.8);
  doc.setTextColor(3, 105, 161);
  doc.text('Live Prototype & Technical APIs', 58, 160);

  SLIDE6_PLATFORM_REFS.forEach((ref, i) => {
    const ry = 181 + i * 43;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(15, 23, 42);
    doc.text(pdfSafeText(ref.title), 58, ry);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(2, 132, 199);
    const shortUrl = ref.url.length > 74 ? `${ref.url.slice(0, 71)}...` : ref.url;
    doc.textWithLink(shortUrl, 58, ry + 11.5, { url: ref.url });

    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(pdfSafeText(ref.meta), 58, ry + 22);

    if (i < SLIDE6_PLATFORM_REFS.length - 1) {
      doc.setDrawColor(241, 245, 249);
      doc.setLineWidth(0.7);
      doc.line(58, ry + 29, 460, ry + 29);
    }
  });

  drawCard(doc, 492, 141, 426, 258, '#0F766E', 'left');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.8);
  doc.setTextColor(15, 118, 110);
  doc.text('Research, Datasets & Policy Standards', 508, 160);

  SLIDE6_RESEARCH_REFS.forEach((ref, i) => {
    const ry = 184 + i * 52;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(pdfSafeText(ref.title), 508, ry);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(15, 118, 110);
    doc.textWithLink(ref.url, 508, ry + 13.5, { url: ref.url });

    doc.setFontSize(7.6);
    doc.setTextColor(100, 116, 139);
    doc.text(pdfSafeText(ref.meta), 508, ry + 26);

    if (i < SLIDE6_RESEARCH_REFS.length - 1) {
      doc.setDrawColor(241, 245, 249);
      doc.setLineWidth(0.7);
      doc.line(508, ry + 34, 902, ry + 34);
    }
  });

  doc.setFillColor(15, 23, 42);
  doc.roundedRect(42, 412, 876, 40, 8, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.6);
  doc.setTextColor(255, 255, 255);
  doc.text('ROADWATCH INDIA  |  Zero-Report Discovery  >  Check  >  Fix Faster', 62, 436);

  doc.setFontSize(9.8);
  doc.setTextColor(103, 232, 249);
  const footerMeta = meta.contactNumber.trim()
    ? `${meta.teamName}  |  ${meta.leaderName}  |  ${meta.contactNumber}`
    : `${meta.teamName}  |  ${meta.leaderName}`;
  doc.text(pdfSafeText(footerMeta), 898, 436, { align: 'right' });

  return doc;
}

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

export async function exportVibeathonPdf(meta: DeckMeta): Promise<void> {
  const [bg1, bg2, bg3, bg4, bg5, bg6, pothole, cracking, flooding, manhole, hero] =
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

  const doc = buildVibeathonPdf(meta, {
    backgrounds: [bg1, bg2, bg3, bg4, bg5, bg6],
    hazards: [pothole, cracking, flooding, manhole],
    hero,
  });

  doc.save('RoadWatch-VIBE-A-THON-2026.pdf');
}
