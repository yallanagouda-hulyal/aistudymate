/**
 * AI StudyMate - Mind Map Export Utilities
 * 
 * Provides genuinely working exports:
 * 1. Markdown nested outline (.md)
 * 2. Structured JSON graph (.json)
 * 3. Standalone scalable vector graphic (.svg)
 * 4. High-resolution rasterized image (.png) via HTML5 Canvas
 * 
 * Strict Grounding & Integrity Rules:
 * - Preserves complete node hierarchy and directional relationships.
 * - Displays source page references only when present. Never fabricates citations.
 * - Handles download errors gracefully with descriptive feedback.
 */

import { MindMapItem, MindMapNode } from '../types/ai';

/**
 * Sanitizes a string into a clean, safe filename.
 */
export function sanitizeFilename(name: string, fallback = 'mindmap'): string {
  const clean = (name || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 50);
  return clean || fallback;
}

/**
 * Triggers a browser file download from a Blob.
 */
function downloadBlob(blob: Blob, filename: string): void {
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.style.display = 'none';
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  setTimeout(() => {
    document.body.removeChild(anchor);
    window.URL.revokeObjectURL(url);
  }, 150);
}

// =========================================================================
// 1. MARKDOWN NESTED OUTLINE EXPORT (.md)
// =========================================================================

/**
 * Builds a clean, indented Markdown outline representing the mind map hierarchy.
 */
export function exportMindMapAsMarkdown(mindMap: MindMapItem): void {
  try {
    const lines: string[] = [];

    // Header & Metadata
    lines.push(`# ${mindMap.title || 'AI Mind Map'}`);
    lines.push('');
    lines.push(`> **Central Theme:** ${mindMap.centralTheme || 'N/A'}`);
    lines.push(`> **Exam Code:** ${mindMap.examCode || 'General Prep'} | **Type:** ${mindMap.mapType?.replace('_', ' ') || 'comprehensive'}`);
    
    if (mindMap.sourcePageReferences && mindMap.sourcePageReferences.length > 0) {
      lines.push(`> **Source Document Pages:** Pages ${mindMap.sourcePageReferences.join(', ')}`);
    } else {
      lines.push(`> **Source Pages:** Document extraction`);
    }
    
    lines.push(`> **Total Concepts:** ${mindMap.nodes?.length || 0} nodes`);
    lines.push(`> **Exported:** ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}`);
    lines.push('');
    lines.push('---');
    lines.push('');
    lines.push('## Hierarchical Concept Outline');
    lines.push('');

    // Map parent -> children
    const childrenMap = new Map<string, string[]>();
    const nodeMap = new Map<string, MindMapNode>();
    const rootId = mindMap.rootNodeId || mindMap.nodes?.[0]?.id;

    (mindMap.nodes || []).forEach((n) => {
      nodeMap.set(n.id, n);
      childrenMap.set(n.id, []);
    });

    (mindMap.nodes || []).forEach((n) => {
      if (n.parentId && nodeMap.has(n.parentId) && n.id !== rootId) {
        childrenMap.get(n.parentId)!.push(n.id);
      }
    });

    // Recursive outline generator
    const visited = new Set<string>();
    function appendNodeToOutline(nodeId: string, depth: number) {
      if (visited.has(nodeId)) return;
      visited.add(nodeId);

      const node = nodeMap.get(nodeId);
      if (!node) return;

      const indent = '  '.repeat(depth);
      const categoryTag = node.category ? ` *[${node.category}]*` : '';
      
      // Strict Citation Rule: include citations only if explicitly present
      const citations = (node.pageReferences || []).filter((p) => typeof p === 'number' && p > 0);
      const citationTag = citations.length > 0 ? ` — **(Source: Page ${citations.join(', ')})**` : '';

      lines.push(`${indent}- **${node.label}**${categoryTag}${citationTag}`);

      if (node.details && node.details.trim()) {
        lines.push(`${indent}  > ${node.details.trim()}`);
      }

      const children = childrenMap.get(nodeId) || [];
      for (const childId of children) {
        appendNodeToOutline(childId, depth + 1);
      }
    }

    if (rootId && nodeMap.has(rootId)) {
      appendNodeToOutline(rootId, 0);
    }

    // Append any unconnected nodes if present
    const remaining = (mindMap.nodes || []).filter((n) => !visited.has(n.id));
    if (remaining.length > 0) {
      lines.push('');
      lines.push('### Additional Concepts');
      for (const node of remaining) {
        lines.push(`- **${node.label}**${node.category ? ` *[${node.category}]*` : ''}`);
        if (node.details) {
          lines.push(`  > ${node.details}`);
        }
      }
    }

    // Relationships summary
    if (mindMap.edges && mindMap.edges.length > 0) {
      lines.push('');
      lines.push('---');
      lines.push('');
      lines.push('## Concept Relationships');
      lines.push('');
      for (const edge of mindMap.edges) {
        const fromNode = nodeMap.get(edge.from);
        const toNode = nodeMap.get(edge.to);
        if (fromNode && toNode) {
          const rel = edge.relationship ? ` --[ ${edge.relationship} ]--> ` : ' --> ';
          lines.push(`- **${fromNode.label}**${rel}**${toNode.label}**`);
        }
      }
    }

    lines.push('');
    lines.push('---');
    lines.push('*Generated by AI StudyMate — Structured Learning Platform for Competitive Examinations*');

    const content = lines.join('\n');
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const filename = `${sanitizeFilename(mindMap.title)}_mindmap.md`;
    downloadBlob(blob, filename);
  } catch (err) {
    console.error('Failed to export Mind Map as Markdown:', err);
    throw new Error('Could not generate Markdown export. Please try again.');
  }
}

// =========================================================================
// 2. JSON GRAPH EXPORT (.json)
// =========================================================================

/**
 * Exports the complete Mind Map as a clean, standardized JSON graph.
 */
export function exportMindMapAsJSON(mindMap: MindMapItem): void {
  try {
    const payload = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      generator: 'AI StudyMate Mind Map Engine',
      mindMap: {
        id: mindMap._id,
        title: mindMap.title,
        centralTheme: mindMap.centralTheme,
        mapType: mindMap.mapType,
        examCode: mindMap.examCode,
        language: mindMap.language,
        rootNodeId: mindMap.rootNodeId,
        sourcePageReferences: mindMap.sourcePageReferences || [],
        nodesCount: mindMap.nodes?.length || 0,
        edgesCount: mindMap.edges?.length || 0,
        nodes: mindMap.nodes || [],
        edges: mindMap.edges || [],
        createdAt: mindMap.createdAt,
        updatedAt: mindMap.updatedAt,
      },
    };

    const jsonString = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
    const filename = `${sanitizeFilename(mindMap.title)}_graph.json`;
    downloadBlob(blob, filename);
  } catch (err) {
    console.error('Failed to export Mind Map as JSON:', err);
    throw new Error('Could not generate JSON export. Please try again.');
  }
}

// =========================================================================
// 3. STANDALONE SVG IMAGE GENERATOR & EXPORT (.svg)
// =========================================================================

/**
 * Escapes XML/SVG special characters.
 */
function escapeXml(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Computes SVG layout coordinates and generates a standalone SVG graphic.
 */
export function generateMindMapSVGString(mindMap: MindMapItem): {
  svgString: string;
  width: number;
  height: number;
} {
  const CARD_WIDTH = 210;
  const CARD_HEIGHT = 64;
  const ROOT_WIDTH = 230;
  const ROOT_HEIGHT = 72;
  const HORIZONTAL_SPACING = 90;
  const VERTICAL_GAP = 24;

  const nodeMap = new Map<string, MindMapNode>();
  const childrenMap = new Map<string, string[]>();
  const rootId = mindMap.rootNodeId || mindMap.nodes?.[0]?.id;

  (mindMap.nodes || []).forEach((n) => {
    nodeMap.set(n.id, n);
    childrenMap.set(n.id, []);
  });

  (mindMap.nodes || []).forEach((n) => {
    if (n.parentId && nodeMap.has(n.parentId) && n.id !== rootId) {
      childrenMap.get(n.parentId)!.push(n.id);
    }
  });

  // Calculate subtree heights bottom-up
  const subtreeHeightMap = new Map<string, number>();
  function calculateSubtreeHeight(nodeId: string): number {
    const isRoot = nodeId === rootId;
    const baseHeight = isRoot ? ROOT_HEIGHT : CARD_HEIGHT;
    const children = childrenMap.get(nodeId) || [];

    if (children.length === 0) {
      subtreeHeightMap.set(nodeId, baseHeight);
      return baseHeight;
    }

    let totalChildHeight = 0;
    children.forEach((cId, idx) => {
      const chHeight = calculateSubtreeHeight(cId);
      totalChildHeight += chHeight;
      if (idx > 0) totalChildHeight += VERTICAL_GAP;
    });

    const finalHeight = Math.max(baseHeight, totalChildHeight);
    subtreeHeightMap.set(nodeId, finalHeight);
    return finalHeight;
  }

  if (rootId && nodeMap.has(rootId)) {
    calculateSubtreeHeight(rootId);
  }

  interface PlacedNode {
    node: MindMapNode;
    x: number;
    y: number;
    width: number;
    height: number;
  }

  const positions = new Map<string, PlacedNode>();

  function positionBranch(nodeId: string, x: number, yStart: number) {
    const node = nodeMap.get(nodeId);
    if (!node) return;

    const isRoot = nodeId === rootId;
    const width = isRoot ? ROOT_WIDTH : CARD_WIDTH;
    const height = isRoot ? ROOT_HEIGHT : CARD_HEIGHT;
    const subtreeHeight = subtreeHeightMap.get(nodeId) || height;
    const children = childrenMap.get(nodeId) || [];

    const y = yStart + (subtreeHeight - height) / 2;

    positions.set(nodeId, { node, x, y, width, height });

    let currentChildY = yStart;
    const childX = x + width + HORIZONTAL_SPACING;

    children.forEach((childId) => {
      const childSubtreeHeight = subtreeHeightMap.get(childId) || CARD_HEIGHT;
      positionBranch(childId, childX, currentChildY);
      currentChildY += childSubtreeHeight + VERTICAL_GAP;
    });
  }

  if (rootId && nodeMap.has(rootId)) {
    positionBranch(rootId, 70, 110);
  }

  // Handle unconnected
  nodeMap.forEach((node, id) => {
    if (!positions.has(id)) {
      positions.set(id, { node, x: 70, y: 110, width: CARD_WIDTH, height: CARD_HEIGHT });
    }
  });

  // Calculate canvas bounding box
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  positions.forEach((pos) => {
    minX = Math.min(minX, pos.x);
    minY = Math.min(minY, pos.y);
    maxX = Math.max(maxX, pos.x + pos.width);
    maxY = Math.max(maxY, pos.y + pos.height);
  });

  const padding = 60;
  const canvasWidth = Math.max(800, (maxX - minX) + padding * 2);
  const canvasHeight = Math.max(500, (maxY - minY) + padding * 2 + 60);

  // XML Builder
  const svgParts: string[] = [];

  svgParts.push(`<?xml version="1.0" encoding="UTF-8"?>`);
  svgParts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${canvasWidth} ${canvasHeight}" width="${canvasWidth}" height="${canvasHeight}">`);
  svgParts.push(`  <defs>`);
  svgParts.push(`    <filter id="card-shadow" x="-10%" y="-10%" width="120%" height="120%">`);
  svgParts.push(`      <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#0f172a" flood-opacity="0.08" />`);
  svgParts.push(`    </filter>`);
  svgParts.push(`    <linearGradient id="root-grad" x1="0%" y1="0%" x2="100%" y2="100%">`);
  svgParts.push(`      <stop offset="0%" stop-color="#4c1d95" />`);
  svgParts.push(`      <stop offset="100%" stop-color="#6d28d9" />`);
  svgParts.push(`    </linearGradient>`);
  svgParts.push(`  </defs>`);

  // Background
  svgParts.push(`  <rect width="${canvasWidth}" height="${canvasHeight}" fill="#f8fafc" />`);

  // Title Banner
  svgParts.push(`  <g transform="translate(60, 48)">`);
  svgParts.push(`    <text x="0" y="0" font-family="system-ui, -apple-system, sans-serif" font-size="20" font-weight="700" fill="#0f172a">${escapeXml(mindMap.title || 'AI Mind Map')}</text>`);
  svgParts.push(`    <text x="0" y="22" font-family="system-ui, -apple-system, sans-serif" font-size="12" fill="#64748b">${escapeXml(mindMap.centralTheme || 'Concept Hierarchy')} • ${escapeXml(mindMap.examCode || 'Competitive Exam Prep')} • AI StudyMate</text>`);
  svgParts.push(`  </g>`);

  // Connecting Bezier Paths
  (mindMap.edges || []).forEach((edge) => {
    const fromPos = positions.get(edge.from);
    const toPos = positions.get(edge.to);
    if (!fromPos || !toPos) return;

    const startX = fromPos.x + fromPos.width;
    const startY = fromPos.y + fromPos.height / 2;
    const endX = toPos.x;
    const endY = toPos.y + toPos.height / 2;
    const deltaX = endX - startX;

    const cp1X = startX + deltaX * 0.45;
    const cp1Y = startY;
    const cp2X = startX + deltaX * 0.55;
    const cp2Y = endY;

    const pathD = `M ${startX} ${startY} C ${cp1X} ${cp1Y}, ${cp2X} ${cp2Y}, ${endX} ${endY}`;
    svgParts.push(`  <path d="${pathD}" fill="none" stroke="#94a3b8" stroke-width="1.8" />`);

    if (edge.relationship && deltaX > 70) {
      const midX = (startX + endX) / 2;
      const midY = (startY + endY) / 2;
      const text = escapeXml(edge.relationship.slice(0, 14));
      svgParts.push(`  <g transform="translate(${midX}, ${midY})">`);
      svgParts.push(`    <rect x="-30" y="-8" width="60" height="16" rx="4" fill="#ffffff" stroke="#cbd5e1" stroke-width="1" />`);
      svgParts.push(`    <text x="0" y="3" text-anchor="middle" font-family="system-ui, sans-serif" font-size="9" fill="#475569">${text}</text>`);
      svgParts.push(`  </g>`);
    }
  });

  // Node Cards
  positions.forEach((pos) => {
    const { node, x, y, width, height } = pos;
    const level = node.level ?? 0;
    const isRoot = level === 0;

    if (isRoot) {
      // Root Node Card
      const displayLabel = node.label.length > 30 ? `${node.label.slice(0, 29)}…` : node.label;
      svgParts.push(`  <g transform="translate(${x}, ${y})" filter="url(#card-shadow)">`);
      svgParts.push(`    <rect width="${width}" height="${height}" rx="12" fill="url(#root-grad)" stroke="#4c1d95" stroke-width="1.5" />`);
      svgParts.push(`    <text x="18" y="24" font-family="system-ui, sans-serif" font-size="10" font-weight="600" fill="#ddd6fe" letter-spacing="0.5">${escapeXml((node.category || 'Central Theme').toUpperCase())}</text>`);
      svgParts.push(`    <text x="18" y="46" font-family="system-ui, sans-serif" font-size="13" font-weight="700" fill="#ffffff">${escapeXml(displayLabel)}</text>`);
      svgParts.push(`  </g>`);
    } else {
      // Child Node Card
      const strokeColor = level === 1 ? '#c4b5fd' : '#e2e8f0';
      const badgeBg = level === 1 ? '#f3e8ff' : '#f1f5f9';
      const badgeText = level === 1 ? '#6d28d9' : '#475569';
      const displayLabel = node.label.length > 28 ? `${node.label.slice(0, 27)}…` : node.label;

      svgParts.push(`  <g transform="translate(${x}, ${y})" filter="url(#card-shadow)">`);
      svgParts.push(`    <rect width="${width}" height="${height}" rx="8" fill="#ffffff" stroke="${strokeColor}" stroke-width="1.2" />`);
      
      // Category pill
      if (node.category) {
        svgParts.push(`    <rect x="12" y="10" width="75" height="15" rx="3" fill="${badgeBg}" />`);
        svgParts.push(`    <text x="16" y="21" font-family="system-ui, sans-serif" font-size="9" font-weight="600" fill="${badgeText}">${escapeXml(node.category.slice(0, 14))}</text>`);
      }

      // Concept Title
      svgParts.push(`    <text x="12" y="42" font-family="system-ui, sans-serif" font-size="12" font-weight="600" fill="#0f172a">${escapeXml(displayLabel)}</text>`);

      // Page citation chip if present
      const citations = (node.pageReferences || []).filter((p) => typeof p === 'number' && p > 0);
      if (citations.length > 0) {
        const pageText = `p. ${citations.slice(0, 2).join(',')}`;
        svgParts.push(`    <rect x="${width - 48}" y="10" width="38" height="14" rx="3" fill="#f1f5f9" stroke="#e2e8f0" stroke-width="0.8" />`);
        svgParts.push(`    <text x="${width - 29}" y="20" text-anchor="middle" font-family="monospace" font-size="8.5" fill="#64748b">${pageText}</text>`);
      }

      svgParts.push(`  </g>`);
    }
  });

  svgParts.push(`</svg>`);

  return {
    svgString: svgParts.join('\n'),
    width: canvasWidth,
    height: canvasHeight,
  };
}

/**
 * Exports the Mind Map as a high quality SVG file.
 */
export function exportMindMapAsSVG(mindMap: MindMapItem): void {
  try {
    const { svgString } = generateMindMapSVGString(mindMap);
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const filename = `${sanitizeFilename(mindMap.title)}_mindmap.svg`;
    downloadBlob(blob, filename);
  } catch (err) {
    console.error('Failed to export Mind Map as SVG:', err);
    throw new Error('Could not generate SVG export. Please try again.');
  }
}

// =========================================================================
// 4. HIGH-RESOLUTION PNG RASTERIZED EXPORT (.png)
// =========================================================================

/**
 * Exports the Mind Map as a high-resolution PNG image via HTML5 Canvas rasterization.
 */
export async function exportMindMapAsPNG(
  mindMap: MindMapItem,
  scaleMultiplier = 2
): Promise<void> {
  return new Promise((resolve, reject) => {
    try {
      const { svgString, width, height } = generateMindMapSVGString(mindMap);
      const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const blobUrl = URL.createObjectURL(svgBlob);

      const image = new Image();
      image.crossOrigin = 'anonymous';

      image.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(width * scaleMultiplier);
          canvas.height = Math.round(height * scaleMultiplier);

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            URL.revokeObjectURL(blobUrl);
            reject(new Error('Canvas 2D context unavailable'));
            return;
          }

          // Scale for retina / high-resolution crispness
          ctx.scale(scaleMultiplier, scaleMultiplier);
          ctx.drawImage(image, 0, 0, width, height);

          canvas.toBlob(
            (pngBlob) => {
              URL.revokeObjectURL(blobUrl);
              if (!pngBlob) {
                reject(new Error('Failed to rasterize PNG blob'));
                return;
              }
              const filename = `${sanitizeFilename(mindMap.title)}_mindmap.png`;
              downloadBlob(pngBlob, filename);
              resolve();
            },
            'image/png',
            1.0
          );
        } catch (canvasErr) {
          URL.revokeObjectURL(blobUrl);
          reject(canvasErr);
        }
      };

      image.onerror = (imgErr) => {
        URL.revokeObjectURL(blobUrl);
        reject(new Error(`Failed to load SVG into image element for PNG rasterization: ${imgErr}`));
      };

      image.src = blobUrl;
    } catch (err) {
      console.error('Failed to export Mind Map as PNG:', err);
      reject(err);
    }
  });
}
