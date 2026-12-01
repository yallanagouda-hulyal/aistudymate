import React from 'react';
import { BookOpen } from 'lucide-react';

export interface MarkdownContentRendererProps {
  content: string;
  onPageClick?: (pageNumber: number) => void;
  className?: string;
}

/**
 * Secure, zero-XSS React Markdown renderer designed for AI StudyMate academic outputs.
 * Supports H1-H4 headings, bold/italic/strikethrough, ordered & unordered nested lists,
 * GFM tables, blockquotes, fenced & inline code, mathematical expressions, and
 * interactive source page citations.
 */
export const MarkdownContentRenderer: React.FC<MarkdownContentRendererProps> = ({
  content,
  onPageClick,
  className = '',
}) => {
  if (!content || !content.trim()) {
    return (
      <p className="text-sm text-slate-400 italic">
        No content available for this section.
      </p>
    );
  }

  const normalized = content.replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');

  const renderInline = (text: string, keyPrefix: string): React.ReactNode[] => {
    const nodes: React.ReactNode[] = [];
    // Combined tokenizer regex for inline markdown constructs:
    // 1. Inline code: `([^`]+)`
    // 2. Inline LaTeX math: \\\((.+?)\\\) or \$([^\s$][^$]*?[^\s$]|[^\s$])\$ (avoiding currency like $100)
    // 3. Page citations: (?:\[|\()(?:Page|Pages|p\.|pp\.)\s*(\d+)(?:\s*[-–,]\s*(\d+))?(?:\]|\))
    // 4. Bold + Italic: \*\*\*(.+?)\*\*\*
    // 5. Bold: \*\*(.+?)\*\* or __(.+?)__
    // 6. Italic: \*([^*]+?)\* or _([^_]+?)_
    // 7. Strikethrough: ~~(.+?)~~
    const inlineRegex =
      /`([^`]+)`|\\\((.+?)\\\)|\$(?!\d+(?:\.\d+)?(?:\s|$|[.,;)]))([^\n$]+?)\$|(\[|\()(?:Page|Pages|p\.|pp\.)\s*(\d+)(?:\s*[-–,]\s*(\d+))?(\]|\))|\*\*\*(.+?)\*\*\*|\*\*(.+?)\*\*|__(.+?)__|~~(.+?)~~|\*([^*\n]+?)\*|_([^_\n]+?)_/gi;

    let lastIndex = 0;
    let match: RegExpExecArray | null;
    let tokenIdx = 0;

    while ((match = inlineRegex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        nodes.push(text.slice(lastIndex, match.index));
      }

      const tokenKey = `${keyPrefix}-tok-${tokenIdx++}`;

      if (match[1] !== undefined) {
        // Inline code
        nodes.push(
          <code
            key={tokenKey}
            className="px-1.5 py-0.5 mx-0.5 rounded bg-slate-100 border border-slate-200/80 font-mono text-[12.5px] text-brand-800"
          >
            {match[1]}
          </code>
        );
      } else if (match[2] !== undefined || match[3] !== undefined) {
        // Inline math expression
        const mathExpr = match[2] ?? match[3];
        nodes.push(
          <span
            key={tokenKey}
            className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded bg-brand-50/70 border border-brand-200/60 font-serif italic text-[13.5px] text-slate-900"
            title="Mathematical Expression"
          >
            {mathExpr}
          </span>
        );
      } else if (match[5] !== undefined) {
        // Page citation badge e.g. [Page 3] or (Pages 2-4)
        const startPage = parseInt(match[5], 10);
        const endPage = match[6] ? parseInt(match[6], 10) : null;
        const label = endPage ? `p. ${startPage}–${endPage}` : `p. ${startPage}`;

        if (onPageClick && !Number.isNaN(startPage)) {
          nodes.push(
            <button
              key={tokenKey}
              type="button"
              onClick={() => onPageClick(startPage)}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 mx-0.5 rounded-md bg-brand-50 hover:bg-brand-100 text-brand-700 border border-brand-200/80 text-[11px] font-semibold transition-colors align-baseline cursor-pointer"
              title={`Open Page ${startPage} in PDF Reader`}
            >
              <BookOpen className="w-2.5 h-2.5 shrink-0" />
              <span>{label}</span>
            </button>
          );
        } else {
          nodes.push(
            <span
              key={tokenKey}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 mx-0.5 rounded-md bg-brand-50 text-brand-700 border border-brand-200/70 text-[11px] font-semibold align-baseline"
            >
              {label}
            </span>
          );
        }
      } else if (match[8] !== undefined) {
        // Bold + Italic
        nodes.push(
          <strong key={tokenKey} className="font-semibold italic text-slate-900">
            {renderInline(match[8], tokenKey)}
          </strong>
        );
      } else if (match[9] !== undefined || match[10] !== undefined) {
        // Bold
        const boldContent = match[9] ?? match[10];
        nodes.push(
          <strong key={tokenKey} className="font-semibold text-slate-900">
            {renderInline(boldContent, tokenKey)}
          </strong>
        );
      } else if (match[11] !== undefined) {
        // Strikethrough
        nodes.push(
          <del key={tokenKey} className="text-slate-400 line-through">
            {renderInline(match[11], tokenKey)}
          </del>
        );
      } else if (match[12] !== undefined || match[13] !== undefined) {
        // Italic
        const italicContent = match[12] ?? match[13];
        nodes.push(
          <em key={tokenKey} className="italic text-slate-800">
            {renderInline(italicContent, tokenKey)}
          </em>
        );
      }

      lastIndex = inlineRegex.lastIndex;
    }

    if (lastIndex < text.length) {
      nodes.push(text.slice(lastIndex));
    }

    return nodes;
  };

  const isTableSeparator = (line: string): boolean => {
    const trimmed = line.trim();
    if (!trimmed.includes('|')) return false;
    const cells = trimmed
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((c) => c.trim());
    return cells.length > 0 && cells.every((c) => /^:?-{3,}:?$/.test(c));
  };

  const parseTableRow = (line: string): string[] => {
    return line
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((cell) => cell.trim());
  };

  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    // 1. Skip empty lines
    if (!trimmed) {
      i++;
      continue;
    }

    // 2. Fenced code blocks (```lang ... ```)
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++; // skip closing ```
      blocks.push(
        <div
          key={`code-${i}`}
          className="my-4 rounded-xl overflow-hidden border border-slate-200 bg-slate-900 text-slate-100 shadow-2xs"
        >
          {lang && (
            <div className="px-3.5 py-1.5 bg-slate-800/90 border-b border-slate-700/80 text-[11px] font-mono text-slate-400 uppercase tracking-wider">
              {lang}
            </div>
          )}
          <pre className="p-4 text-xs font-mono leading-relaxed overflow-x-auto">
            <code>{codeLines.join('\n')}</code>
          </pre>
        </div>
      );
      continue;
    }

    // 3. Display Math blocks ($$ ... $$ or \[ ... \])
    if (trimmed.startsWith('$$') || trimmed.startsWith('\\[')) {
      const isDollar = trimmed.startsWith('$$');
      const closeDelimiter = isDollar ? '$$' : '\\]';
      const mathLines: string[] = [];

      if (trimmed.length > 2 && trimmed.endsWith(closeDelimiter)) {
        mathLines.push(trimmed.slice(2, -2).trim());
        i++;
      } else {
        const firstLineRest = trimmed.slice(2).trim();
        if (firstLineRest) mathLines.push(firstLineRest);
        i++;
        while (i < lines.length && !lines[i].trim().endsWith(closeDelimiter)) {
          mathLines.push(lines[i]);
          i++;
        }
        if (i < lines.length) {
          const closingLine = lines[i].trim().slice(0, -2).trim();
          if (closingLine) mathLines.push(closingLine);
          i++;
        }
      }

      blocks.push(
        <div
          key={`math-${i}`}
          className="my-3.5 py-3 px-4 rounded-xl bg-brand-50/50 border border-brand-200/70 text-center font-serif text-sm text-slate-900 overflow-x-auto"
        >
          {mathLines.join('\n')}
        </div>
      );
      continue;
    }

    // 4. Horizontal rule (---, ***, ___)
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${i}`} className="my-5 border-slate-200" />);
      i++;
      continue;
    }

    // 5. Headings (# H1 to #### H4)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = headingMatch[2].trim();
      const key = `heading-${i}`;

      if (level === 1) {
        blocks.push(
          <h1
            key={key}
            className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight mt-6 first:mt-0 mb-3 pb-2 border-b border-slate-200/80"
          >
            {renderInline(headingText, key)}
          </h1>
        );
      } else if (level === 2) {
        blocks.push(
          <h2
            key={key}
            className="text-base sm:text-[17px] font-bold text-slate-900 tracking-tight mt-5 first:mt-0 mb-2.5 flex items-center gap-2"
          >
            <span className="w-1 h-4 rounded-full bg-brand-600 shrink-0" />
            <span>{renderInline(headingText, key)}</span>
          </h2>
        );
      } else if (level === 3) {
        blocks.push(
          <h3
            key={key}
            className="text-sm sm:text-[15px] font-semibold text-slate-800 mt-4 first:mt-0 mb-1.5"
          >
            {renderInline(headingText, key)}
          </h3>
        );
      } else {
        blocks.push(
          <h4
            key={key}
            className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-slate-600 mt-3.5 first:mt-0 mb-1"
          >
            {renderInline(headingText, key)}
          </h4>
        );
      }
      i++;
      continue;
    }

    // 6. GFM Tables
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = parseTableRow(lines[i]);
      i += 2; // skip header and separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim() !== '') {
        rows.push(parseTableRow(lines[i]));
        i++;
      }

      blocks.push(
        <div
          key={`table-${i}`}
          className="my-4 overflow-x-auto rounded-xl border border-slate-200 shadow-2xs"
        >
          <table className="w-full text-left border-collapse text-xs sm:text-[13px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold">
                {headers.map((header, hIdx) => (
                  <th key={hIdx} className="py-2.5 px-3.5 border-r last:border-r-0 border-slate-200/70">
                    {renderInline(header, `th-${i}-${hIdx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 bg-white">
              {rows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-slate-50/60 transition-colors">
                  {headers.map((_, cIdx) => (
                    <td
                      key={cIdx}
                      className="py-2.5 px-3.5 text-slate-700 border-r last:border-r-0 border-slate-100 align-top"
                    >
                      {renderInline(row[cIdx] || '', `td-${i}-${rIdx}-${cIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // 7. Blockquotes (> ...)
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push(
        <blockquote
          key={`quote-${i}`}
          className="my-3.5 pl-4 pr-3 py-2.5 border-l-3 border-brand-500 bg-slate-50/90 rounded-r-xl text-[13.5px] text-slate-700 italic space-y-1"
        >
          {quoteLines.map((qLine, qIdx) => (
            <p key={qIdx} className="leading-relaxed">
              {renderInline(qLine, `quote-${i}-${qIdx}`)}
            </p>
          ))}
        </blockquote>
      );
      continue;
    }

    // 8. Unordered Lists (-, *, •)
    if (/^(\s*)([-*•])\s+(.+)$/.test(rawLine)) {
      const items: Array<{ indent: number; text: string }> = [];
      while (i < lines.length) {
        const listMatch = lines[i].match(/^(\s*)([-*•])\s+(.+)$/);
        if (!listMatch) break;
        items.push({
          indent: listMatch[1].length,
          text: listMatch[3].trim(),
        });
        i++;
      }

      blocks.push(
        <ul key={`ul-${i}`} className="my-2.5 space-y-1.5 text-[13.5px] sm:text-sm text-slate-700">
          {items.map((item, idx) => (
            <li
              key={idx}
              style={{ marginLeft: item.indent >= 2 ? `${Math.min(item.indent * 6, 24)}px` : undefined }}
              className="flex items-start gap-2.5 leading-relaxed"
            >
              <span
                className={`mt-2 shrink-0 rounded-full ${
                  item.indent >= 2
                    ? 'w-1.5 h-1.5 border border-brand-500 bg-white'
                    : 'w-1.5 h-1.5 bg-brand-600'
                }`}
              />
              <span className="flex-1 min-w-0">
                {renderInline(item.text, `ul-${i}-${idx}`)}
              </span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // 9. Ordered Lists (1. , 2. )
    if (/^(\s*)(\d+)[.)]\s+(.+)$/.test(rawLine)) {
      const items: Array<{ num: string; indent: number; text: string }> = [];
      while (i < lines.length) {
        const olMatch = lines[i].match(/^(\s*)(\d+)[.)]\s+(.+)$/);
        if (!olMatch) break;
        items.push({
          indent: olMatch[1].length,
          num: olMatch[2],
          text: olMatch[3].trim(),
        });
        i++;
      }

      blocks.push(
        <ol key={`ol-${i}`} className="my-2.5 space-y-2 text-[13.5px] sm:text-sm text-slate-700">
          {items.map((item, idx) => (
            <li
              key={idx}
              style={{ marginLeft: item.indent >= 2 ? `${Math.min(item.indent * 6, 24)}px` : undefined }}
              className="flex items-start gap-2.5 leading-relaxed"
            >
              <span className="mt-0.5 min-w-[20px] h-5 px-1 rounded bg-slate-100 text-slate-700 font-semibold text-[11px] flex items-center justify-center shrink-0">
                {item.num}.
              </span>
              <span className="flex-1 min-w-0">
                {renderInline(item.text, `ol-${i}-${idx}`)}
              </span>
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // 10. Standard Paragraph (merge consecutive plain text lines)
    const paragraphLines: string[] = [trimmed];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('$$') &&
      !lines[i].trim().startsWith('\\[') &&
      !lines[i].trim().startsWith('>') &&
      !/^(\s*)([-*•]|\d+[.)])\s+/.test(lines[i]) &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim()) &&
      !(lines[i].trim().includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      paragraphLines.push(lines[i].trim());
      i++;
    }

    const paragraphText = paragraphLines.join(' ');
    blocks.push(
      <p
        key={`p-${i}`}
        className="text-[13.5px] sm:text-sm text-slate-700 leading-7 my-2.5 first:mt-0 last:mb-0"
      >
        {renderInline(paragraphText, `p-${i}`)}
      </p>
    );
  }

  return <div className={`markdown-content space-y-1 ${className}`}>{blocks}</div>;
};
