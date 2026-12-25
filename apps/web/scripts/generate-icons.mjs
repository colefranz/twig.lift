import { mkdir, writeFile } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { themeColors } from '../src/lib/theme-colors.ts';

const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);
const SAMPLE_OFFSETS = [
  [0.25, 0.25],
  [0.75, 0.25],
  [0.25, 0.75],
  [0.75, 0.75],
];

function hexToRgb(hex) {
  return [1, 3, 5].map((index) =>
    Number.parseInt(hex.slice(index, index + 2), 16),
  );
}

const PALETTE = {
  background: themeColors.canvas,
  stroke: '#9b6633',
  leaf: '#89c964',
  bar: '#8f989e',
  plate: '#5b646b',
  plateInner: '#7d878f',
  collar: '#9b6633',
};

const CRC_TABLE = new Uint32Array(256).map((_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  return value >>> 0;
});

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, checksum]);
}

function encodePng(size, pixels) {
  const stride = size * 3;
  const raw = Buffer.alloc((stride + 1) * size);

  for (let y = 0; y < size; y += 1) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0;
    pixels.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 2;
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;

  return Buffer.concat([
    PNG_SIGNATURE,
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function inSegment(x, y, [x1, y1], [x2, y2], width) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSquared = dx * dx + dy * dy;
  const projection =
    lengthSquared === 0 ? 0 : ((x - x1) * dx + (y - y1) * dy) / lengthSquared;
  if (projection < 0 || projection > 1) {
    return false;
  }
  const nearestX = x1 + projection * dx;
  const nearestY = y1 + projection * dy;
  return Math.hypot(x - nearestX, y - nearestY) <= width / 2;
}

function inPolyline(x, y, points, width) {
  for (let index = 0; index < points.length - 1; index += 1) {
    if (inSegment(x, y, points[index], points[index + 1], width)) {
      return true;
    }
  }
  return false;
}

function inEllipse(x, y, cx, cy, rx, ry, degrees) {
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(-radians);
  const sin = Math.sin(-radians);
  const dx = x - cx;
  const dy = y - cy;
  const localX = dx * cos - dy * sin;
  const localY = dx * sin + dy * cos;
  return (localX * localX) / (rx * rx) + (localY * localY) / (ry * ry) <= 1;
}

function inRect(x, y, rectX, rectY, width, height) {
  return x >= rectX && x <= rectX + width && y >= rectY && y <= rectY + height;
}

const LAYERS = [
  {
    color: PALETTE.stroke,
    shapes: [
      { type: 'segment', from: [198, 322], to: [152, 428], width: 20 },
      {
        type: 'polyline',
        points: [
          [198, 322],
          [246, 368],
          [272, 428],
        ],
        width: 20,
      },
      {
        type: 'polyline',
        points: [
          [198, 322],
          [190, 298],
          [286, 162],
        ],
        width: 22,
      },
      { type: 'segment', from: [190, 298], to: [146, 274], width: 14 },
      { type: 'segment', from: [258, 212], to: [312, 246], width: 14 },
      {
        type: 'polyline',
        points: [
          [236, 232],
          [178, 200],
          [158, 120],
        ],
        width: 18,
      },
      {
        type: 'polyline',
        points: [
          [258, 204],
          [322, 192],
          [354, 120],
        ],
        width: 18,
      },
    ],
  },
  {
    color: PALETTE.leaf,
    shapes: [
      { type: 'ellipse', cx: 128, cy: 260, rx: 44, ry: 18, rotate: 20 },
      { type: 'ellipse', cx: 338, cy: 236, rx: 50, ry: 20, rotate: -28 },
    ],
  },
  {
    color: PALETTE.bar,
    shapes: [{ type: 'rect', x: 64, y: 130, width: 384, height: 18 }],
  },
  {
    color: PALETTE.collar,
    shapes: [
      { type: 'rect', x: 86, y: 122, width: 10, height: 34 },
      { type: 'rect', x: 416, y: 122, width: 10, height: 34 },
    ],
  },
  {
    color: PALETTE.plateInner,
    shapes: [
      { type: 'rect', x: 96, y: 102, width: 16, height: 74 },
      { type: 'rect', x: 400, y: 102, width: 16, height: 74 },
    ],
  },
  {
    color: PALETTE.plate,
    shapes: [
      { type: 'rect', x: 112, y: 84, width: 24, height: 110 },
      { type: 'rect', x: 376, y: 84, width: 24, height: 110 },
    ],
  },
];

function shapeContains(shape, x, y) {
  switch (shape.type) {
    case 'segment':
      return inSegment(x, y, shape.from, shape.to, shape.width);
    case 'polyline':
      return inPolyline(x, y, shape.points, shape.width);
    case 'ellipse':
      return inEllipse(
        x,
        y,
        shape.cx,
        shape.cy,
        shape.rx,
        shape.ry,
        shape.rotate,
      );
    case 'rect':
      return inRect(x, y, shape.x, shape.y, shape.width, shape.height);
    default:
      throw new Error(`Unsupported shape type: ${shape.type}`);
  }
}

function isStrokeLayer(layer) {
  return layer.shapes.every(
    (shape) => shape.type === 'segment' || shape.type === 'polyline',
  );
}

const RASTER_LAYERS = LAYERS.map((layer) => ({
  rgb: hexToRgb(layer.color),
  contains: (x, y) => layer.shapes.some((shape) => shapeContains(shape, x, y)),
}));
const BACKGROUND_RGB = hexToRgb(PALETTE.background);

function sampleColor(svgX, svgY) {
  let color = BACKGROUND_RGB;
  for (const layer of RASTER_LAYERS) {
    if (layer.contains(svgX, svgY)) {
      color = layer.rgb;
    }
  }
  return color;
}

function serializeShape(shape) {
  switch (shape.type) {
    case 'segment':
      return `<line x1="${shape.from[0]}" y1="${shape.from[1]}" x2="${shape.to[0]}" y2="${shape.to[1]}" stroke-width="${shape.width}" />`;
    case 'polyline': {
      const points = shape.points.map((point) => point.join(',')).join(' ');
      return `<polyline points="${points}" stroke-width="${shape.width}" />`;
    }
    case 'ellipse':
      return `<ellipse cx="${shape.cx}" cy="${shape.cy}" rx="${shape.rx}" ry="${shape.ry}" transform="rotate(${shape.rotate} ${shape.cx} ${shape.cy})" />`;
    case 'rect':
      return `<rect x="${shape.x}" y="${shape.y}" width="${shape.width}" height="${shape.height}" />`;
    default:
      throw new Error(`Unsupported shape type: ${shape.type}`);
  }
}

function serializeSvg() {
  const lines = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">',
    `  <rect width="512" height="512" fill="${PALETTE.background}" />`,
  ];

  for (const layer of LAYERS) {
    const paint = isStrokeLayer(layer)
      ? `stroke="${layer.color}" stroke-linecap="butt" stroke-linejoin="miter" fill="none"`
      : `fill="${layer.color}"`;
    lines.push(`  <g ${paint}>`);
    for (const shape of layer.shapes) {
      lines.push(`    ${serializeShape(shape)}`);
    }
    lines.push('  </g>');
  }

  lines.push('</svg>');
  return `${lines.join('\n')}\n`;
}

function renderIcon(size, scale) {
  const pixels = Buffer.alloc(size * size * 3);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let red = 0;
      let green = 0;
      let blue = 0;

      for (const [offsetX, offsetY] of SAMPLE_OFFSETS) {
        const nx = ((x + offsetX) / size - 0.5) / scale + 0.5;
        const ny = ((y + offsetY) / size - 0.5) / scale + 0.5;
        const [sampleRed, sampleGreen, sampleBlue] = sampleColor(
          nx * 512,
          ny * 512,
        );
        red += sampleRed;
        green += sampleGreen;
        blue += sampleBlue;
      }

      const index = (y * size + x) * 3;
      pixels[index] = Math.round(red / SAMPLE_OFFSETS.length);
      pixels[index + 1] = Math.round(green / SAMPLE_OFFSETS.length);
      pixels[index + 2] = Math.round(blue / SAMPLE_OFFSETS.length);
    }
  }

  return encodePng(size, pixels);
}

const icons = [
  { name: 'icon-192.png', size: 192, scale: 1 },
  { name: 'icon-512.png', size: 512, scale: 1 },
  { name: 'icon-maskable-512.png', size: 512, scale: 0.8 },
  { name: 'apple-touch-icon.png', size: 180, scale: 1 },
];

const iconsDir = fileURLToPath(new URL('../public/icons/', import.meta.url));

await mkdir(iconsDir, { recursive: true });
await Promise.all([
  ...icons.map(({ name, size, scale }) =>
    writeFile(join(iconsDir, name), renderIcon(size, scale)),
  ),
  writeFile(join(iconsDir, 'icon.svg'), serializeSvg()),
]);
