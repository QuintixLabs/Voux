/*
  src/services/embeds/svg.js

  Draws the SVG counter from the URL options.
*/

function escapeXml(value) {
  // hidden characters aren't allowed in an SVG
  const text = String(value).replace(/[^\t\n\r\P{Cc}]|[\uFFFE\uFFFF]/gu, '');
  return text.replace(
    /[<>&'"]/g,
    (char) =>
      ({
        '<': '&lt;',
        '>': '&gt;',
        '&': '&amp;',
        "'": '&apos;',
        '"': '&quot;'
      })[char]
  );
}

/* -------------------------------------------------------------------------- */
/* Error image                                                                */
/* -------------------------------------------------------------------------- */
function renderErrorSvg(message) {
  const safe = escapeXml(message || 'Counter not found');
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="320" height="48" viewBox="0 0 320 48">
  <style>
    text { font-family: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; font-size: 14px; fill: #9ca3af; }
  </style>
  <text x="12" y="28">${safe}</text>
</svg>`;
}

/* -------------------------------------------------------------------------- */
/* URL options                                                                */
/* -------------------------------------------------------------------------- */
const parseBool = (raw, fallback = false) => {
  if (raw === undefined || raw === null) return fallback;
  const normalized = String(raw).trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(normalized)) return true;
  if (['0', 'false', 'no', 'off'].includes(normalized)) return false;
  return fallback;
};

const parseHexColor = (raw, fallback) => {
  if (!raw) return fallback;
  const normalized = String(raw).trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(normalized)) {
    return `#${normalized}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(normalized)) {
    return `#${normalized}`;
  }
  return fallback;
};

const parseSize = (raw, fallback) => {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(48, Math.max(12, Math.round(num)));
};

const parseWeight = (raw, fallback) => {
  const num = Number(raw);
  if (!raw || !Number.isFinite(num)) return fallback;
  return Math.min(900, Math.max(100, Math.round(num / 100) * 100));
};

const parseAlign = (raw) => {
  if (!raw) return 'left';
  const normalized = String(raw).trim().toLowerCase();
  if (
    normalized === 'center' ||
    normalized === 'right' ||
    normalized === 'left'
  ) {
    return normalized;
  }
  return 'left';
};

// About how wide a text is, a bit too wide so it never gets cut off
const measure = (text, size) =>
  [...text].reduce((total, char) => {
    if (/[\s.,:;!'|ijl]/.test(char)) return total + 0.4;
    if (/[mwMW@%]/.test(char)) return total + 1.02;
    if (/[A-Z]/.test(char)) return total + 0.8;
    return total + (char > '\u024f' ? 1.4 : 0.72);
  }, 0) * size;

/* -------------------------------------------------------------------------- */
/* Counter image                                                              */
/* -------------------------------------------------------------------------- */
function renderCounterSvg({ label: labelRaw, value: valueRaw }, query = {}) {
  const valueFormatted = String(valueRaw).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const label = String(labelRaw);
  const valueText = valueFormatted;

  const queryValue = (key) => {
    const raw = query[key];
    return Array.isArray(raw) ? raw[0] : raw;
  };

  const showLabel = parseBool(queryValue('label'), true);
  const inlineLabel = parseBool(queryValue('inline'), false);
  const wrapEnabled = parseBool(queryValue('wrap'), inlineLabel ? false : true);
  let align = parseAlign(queryValue('align'));
  const baseColor = parseHexColor(queryValue('color'), '#8A8F98');
  const valueColor = parseHexColor(queryValue('valueColor'), baseColor);
  const labelColor = parseHexColor(queryValue('labelColor'), baseColor);
  const bgColor = parseHexColor(queryValue('bg'), 'transparent');
  const baseSize = parseSize(queryValue('size'), 20);
  const valueSize = parseSize(queryValue('sizeValue'), baseSize);
  const labelSize = parseSize(
    queryValue('sizeLabel'),
    Math.max(10, Math.round(baseSize * 0.6))
  );
  const labelFontSize = labelSize;
  const baseWeight = queryValue('weight');
  const valueWeight = parseWeight(
    queryValue('weightValue'),
    parseWeight(baseWeight, 600)
  );
  const labelWeight = parseWeight(
    queryValue('weightLabel'),
    parseWeight(baseWeight, 500)
  );
  const radius = Math.max(
    0,
    Math.min(24, Math.round(Number(queryValue('radius')) || 0))
  );
  const maxWidthRaw = Math.round(Number(queryValue('maxWidth')) || 0);
  const maxWidthDefault = wrapEnabled
    ? Math.round(360 * (valueSize / 20))
    : 900;
  const maxWidth = Math.max(
    160,
    Math.min(900, maxWidthRaw > 0 ? maxWidthRaw : maxWidthDefault)
  );
  const padX = Math.max(
    4,
    Math.min(64, Math.round(Number(queryValue('padX')) || 10))
  );
  const padY = Math.max(
    4,
    Math.min(64, Math.round(Number(queryValue('padY')) || 8))
  );

  const hasLabel = Boolean(label) && showLabel;
  const inlineLabelText = label;
  const inlineText =
    hasLabel && inlineLabel
      ? `${inlineLabelText}${inlineLabelText ? ' ' : ''}${valueText}`
      : valueText;
  const labelLine = hasLabel && !inlineLabel ? label : '';

  const wrapText = (text, maxChars) => {
    if (!wrapEnabled || !text || maxChars <= 0 || text.length <= maxChars) {
      return [text];
    }
    const words = text.split(/\s+/).filter(Boolean);
    if (!words.length) return [text];
    const lines = [];
    let line = '';
    words.forEach((word) => {
      const next = line ? `${line} ${word}` : word;
      if (next.length <= maxChars) {
        line = next;
      } else if (line) {
        lines.push(line);
        line = word;
      } else {
        lines.push(word.slice(0, maxChars));
        line = word.slice(maxChars);
      }
    });
    if (line) lines.push(line);
    return lines.slice(0, 3);
  };

  const valueCharWidth = valueSize * 0.6;
  const labelCharWidth = labelFontSize * 0.6;
  const labelLineHeight = labelFontSize + 2;
  const valueLineHeight = valueSize + 2;
  const maxValueChars = Math.floor((maxWidth - padX * 2) / valueCharWidth);
  const maxLabelChars = Math.floor((maxWidth - padX * 2) / labelCharWidth);

  let labelLines = [];
  let valueLines = [];
  let inlineSplit = false;

  if (hasLabel && !inlineLabel) {
    labelLines = wrapText(labelLine, maxLabelChars);
    valueLines = wrapText(valueText, maxValueChars);
  } else if (
    hasLabel &&
    inlineLabel &&
    wrapEnabled &&
    inlineText.length > maxValueChars
  ) {
    inlineSplit = true;
    labelLines = wrapText(inlineLabelText, maxLabelChars);
    valueLines = wrapText(valueText, maxValueChars);
  } else {
    valueLines = [inlineText];
  }

  const longestLine = Math.max(
    ...labelLines.map((line) => line.length),
    ...valueLines.map((line) => line.length),
    inlineText.length
  );
  // on one line the box fits the text
  const width =
    inlineLabel && !inlineSplit
      ? Math.ceil(
          padX * 2 +
            (hasLabel ? measure(`${labelRaw} `, labelFontSize) : 0) +
            measure(valueFormatted, valueSize)
        )
      : Math.max(
          160,
          Math.min(
            maxWidth,
            padX * 2 + Math.round(longestLine * valueCharWidth)
          )
        );
  const labelBlockHeight = labelLines.length
    ? labelLines.length * labelLineHeight + 6
    : 0;
  // on one line the bigger text sets the height
  const lineSize =
    hasLabel && inlineLabel && !inlineSplit
      ? Math.max(valueSize, labelFontSize)
      : valueSize;
  const valueBlockHeight = lineSize + (valueLines.length - 1) * valueLineHeight;
  const height = padY * 2 + labelBlockHeight + valueBlockHeight;
  const labelY = padY + labelFontSize;
  let valueY = padY + labelBlockHeight + lineSize;
  // even space on both sides, fonts are not all as wide
  if (inlineLabel && !inlineSplit && bgColor !== 'transparent') {
    if (!queryValue('align')) align = 'center';
    // numbers are about 0.72 of the font size, this puts them in the middle
    valueY = Math.round(height / 2 + lineSize * 0.36);
  }
  const anchor =
    align === 'center' ? 'middle' : align === 'right' ? 'end' : 'start';
  const textX =
    align === 'center'
      ? Math.round(width / 2)
      : align === 'right'
        ? width - padX
        : padX;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <style>
    text { font-family: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; fill: ${baseColor}; }
    .label { font-size: ${labelFontSize}px; font-weight: ${labelWeight}; fill: ${labelColor}; }
    .value { font-size: ${valueSize}px; font-weight: ${valueWeight}; fill: ${valueColor}; }
  </style>
  ${bgColor !== 'transparent' ? `<rect x="0" y="0" width="${width}" height="${height}" rx="${radius}" ry="${radius}" fill="${bgColor}"/>` : ''}
  ${
    labelLines.length
      ? `<text class="label" x="${textX}" y="${labelY}" text-anchor="${anchor}">
  ${labelLines.map((line, idx) => `<tspan x="${textX}" dy="${idx === 0 ? 0 : labelLineHeight}">${escapeXml(line)}</tspan>`).join('')}
</text>`
      : ''
  }
  ${
    hasLabel && inlineLabel && !inlineSplit
      ? `<text class="value" x="${textX}" y="${valueY}" text-anchor="${anchor}">
  <tspan fill="${labelColor}" font-weight="${labelWeight}" font-size="${labelFontSize}px">${escapeXml(inlineLabelText)}${inlineLabelText ? ' ' : ''}</tspan><tspan fill="${valueColor}">${valueText}</tspan>
</text>`
      : `<text class="value" x="${textX}" y="${valueY}" text-anchor="${anchor}">
  ${valueLines.map((line, idx) => `<tspan x="${textX}" dy="${idx === 0 ? 0 : valueLineHeight}">${escapeXml(line)}</tspan>`).join('')}
</text>`
  }
</svg>`;
}

module.exports = { renderCounterSvg, renderErrorSvg };
