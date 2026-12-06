function escapeHtml(raw) {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const KEYWORD_SETS = {
  Python: new Set([
    'from', 'import', 'def', 'return', 'with', 'as', 'if', 'else', 'elif', 'for', 'in',
    'while', 'lambda', 'print', 'True', 'False', 'None', 'class', 'try', 'except', 'dataclass'
  ]),
  Rust: new Set([
    'use', 'pub', 'fn', 'let', 'mut', 'struct', 'enum', 'impl', 'loop', 'if', 'else',
    'for', 'in', 'return', 'break', 'Result', 'Ok', 'Err', 'String', 'u32', 'u64', 'u8',
    'f32', 'f64', 'i32', 'usize', 'bool'
  ]),
  'C++': new Set([
    'include', 'struct', 'class', 'constexpr', 'const', 'auto', 'return', 'for', 'if',
    'else', 'bool', 'int', 'void', 'double', 'true', 'false', 'std', 'uint32_t',
    'uint64_t', 'int64_t', 'uintptr_t', 'size_t', 'alignas', 'using', 'namespace'
  ]),
  TypeScript: new Set([
    'export', 'interface', 'type', 'function', 'const', 'let', 'return', 'if', 'else',
    'void', 'string', 'number', 'boolean', 'true', 'false', 'new', 'import', 'from', 'Record'
  ]),
  CLI: new Set([
    'sysprobe', 'streammux', 'tilescale', 'procwatch', 'memtrace', 'netbench', 'loopauth',
    'vaultseal', 'logpipe', 'inspect', 'merge', 'run', 'supervise', 'profile', 'login',
    'verify', 'filter', 'cat'
  ])
};

/**
 * Lightweight deterministic ES6 syntax highlighter.
 * Safely escapes raw text first, then tokenizes comments, strings, flags, keywords, and numbers.
 */
export function highlightCodeLine(line, language) {
  const escaped = escapeHtml(line);
  const trimmed = escaped.trim();

  if ((language === 'CLI' || language === 'Python') && trimmed.startsWith('#')) {
    return `<span class="tok-cmt">${escaped}</span>`;
  }
  if (
    (language === 'Rust' || language === 'TypeScript' || language === 'C++') &&
    (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*'))
  ) {
    return `<span class="tok-cmt">${escaped}</span>`;
  }
  if (language === 'C++' && trimmed.startsWith('#include')) {
    return `<span class="tok-kw">${escaped}</span>`;
  }

  const keywords = KEYWORD_SETS[language] || KEYWORD_SETS.CLI;
  const tokenRegex =
    /(&quot;(?:(?!&quot;).)*?&quot;|&#39;(?:(?!&#39;).)*?&#39;|--[a-zA-Z0-9-]+|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_-]*\b)/g;

  return escaped.replace(tokenRegex, (match) => {
    if (match.startsWith('&quot;') || match.startsWith('&#39;')) {
      return `<span class="tok-str">${match}</span>`;
    }
    if (match.startsWith('--')) {
      return `<span class="tok-flag">${match}</span>`;
    }
    if (/^\d/.test(match)) {
      return `<span class="tok-num">${match}</span>`;
    }
    if (keywords.has(match)) {
      return `<span class="tok-kw">${match}</span>`;
    }
    return match;
  });
}

export function renderCodeLinesHTML(code, language) {
  const lines = String(code).split('\n');
  return lines
    .map((line, idx) => {
      const highlighted = highlightCodeLine(line, language);
      return `<div class="code-line"><span class="code-ln">${idx + 1}</span><span>${highlighted || ' '}</span></div>`;
    })
    .join('');
}
