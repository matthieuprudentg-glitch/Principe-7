import React from 'react';

/**
 * Safe structured text renderer for ISTQB questions and explanations.
 * Supports:
 * - Bold text (`**bold**`)
 * - Bullet lists (`- item` or `• item`)
 * - Pipe tables (`| col1 | col2 |` with optional separator row `|---|---|`)
 * - Monospace log blocks (``` ... ```)
 * Raw HTML is NEVER parsed or injected (strict XSS protection).
 */

function renderInlineBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  return /^\|?[\s:-]+\|[\s|:-]*$/.test(trimmed);
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

export interface RichTextProps {
  text: string;
  compact?: boolean;
  className?: string;
}

export const RichText: React.FC<RichTextProps> = ({ text, compact = false, className = '' }) => {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i] ?? '';
    const trimmed = line.trim();

    if (trimmed === '') {
      i += 1;
      continue;
    }

    // Fenced monospace block (e.g. execution log in K3 defect report questions)
    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !(lines[i] ?? '').trim().startsWith('```')) {
        codeLines.push(lines[i] ?? '');
        i += 1;
      }
      i += 1; // skip closing fence
      blocks.push(
        <pre
          key={`code-${i}`}
          className={`rounded-[6px] border-2 border-[var(--ink)] bg-[var(--surface-low)] px-2 py-1 font-label overflow-hidden whitespace-pre-wrap break-words ${
            compact ? 'text-[10px] leading-[13px]' : 'text-[11px] leading-[14px]'
          }`}
        >
          {codeLines.join('\n')}
        </pre>
      );
      continue;
    }

    // Pipe table
    if (trimmed.includes('|') && i + 1 < lines.length && (lines[i + 1] ?? '').includes('|')) {
      const tableLines: string[] = [];
      while (i < lines.length && (lines[i] ?? '').trim().includes('|')) {
        tableLines.push(lines[i]!);
        i += 1;
      }
      if (tableLines.length >= 2) {
        const headerRow = parseTableRow(tableLines[0]!);
        const bodyStart = isTableSeparator(tableLines[1]!) ? 2 : 1;
        const bodyRows = tableLines.slice(bodyStart).map(parseTableRow);

        blocks.push(
          <div
            key={`tbl-${i}`}
            className="rounded-[6px] border-2 border-[var(--ink)] overflow-hidden"
          >
            <table className="w-full text-left border-collapse">
              <thead className="bg-[var(--surface)] border-b-2 border-[var(--ink)]">
                <tr>
                  {headerRow.map((cell, ci) => (
                    <th
                      key={ci}
                      className={`font-label font-semibold ${
                        compact ? 'px-1.5 py-0.5 text-[10px] leading-[12px]' : 'px-2 py-1 text-[11px] leading-[13px]'
                      }`}
                    >
                      {renderInlineBold(cell)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--outline-variant)]">
                {bodyRows.map((row, ri) => (
                  <tr key={ri} className={ri % 2 === 1 ? 'bg-[var(--surface-low)]' : ''}>
                    {row.map((cell, ci) => (
                      <td
                        key={ci}
                        className={`${
                          compact ? 'px-1.5 py-0.5 text-[10px] leading-[12px]' : 'px-2 py-1 text-[12px] leading-[15px]'
                        }`}
                      >
                        {renderInlineBold(cell)}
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
    }

    // Bullet list
    if (/^[-•*]\s+/.test(trimmed)) {
      const listItems: string[] = [];
      while (i < lines.length && /^[-•*]\s+/.test((lines[i] ?? '').trim())) {
        listItems.push((lines[i] ?? '').trim().replace(/^[-•*]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="list-disc pl-4 space-y-0.5">
          {listItems.map((item, li) => (
            <li key={li}>{renderInlineBold(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Regular paragraph
    blocks.push(
      <p key={`p-${i}`} className="text-pretty">
        {renderInlineBold(trimmed)}
      </p>
    );
    i += 1;
  }

  return <div className={`flex flex-col gap-1.5 ${className}`}>{blocks}</div>;
};
