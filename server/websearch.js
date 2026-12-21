const USER_AGENT = 'Folio-TeX/0.1.2 (https://github.com/Anon344/folio-tex)';

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function stripHtml(html) {
  return decodeHtmlEntities(
    String(html || '')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

export function extractUrls(text) {
  const matches = String(text || '').match(/https?:\/\/[^\s<>"')\]}]+/gi) || [];
  const cleaned = matches.map((u) => u.replace(/[.,;:!?]+$/, ''));
  return Array.from(new Set(cleaned)).slice(0, 3);
}

/**
 * Fetch clean readable text from an explicit user-provided URL.
 */
export async function fetchUrlContent(url, maxChars = 5500) {
  try {
    const parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    // Block localhost/private-network SSRF attempts
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return null;
    }

    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html, text/plain, application/json' },
      signal: AbortSignal.timeout(5500),
      redirect: 'follow',
    });
    if (!res.ok) return null;

    const ctype = res.headers.get('content-type') || '';
    if (!/text|json|xml|html/i.test(ctype)) return null;

    const raw = await res.text();
    const titleMatch = raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? stripHtml(titleMatch[1]).slice(0, 140) : parsed.hostname + parsed.pathname;
    const text = stripHtml(raw).slice(0, maxChars);

    return {
      kind: 'url',
      title: title || url,
      url,
      snippet: text.slice(0, 420),
      fullText: text,
    };
  } catch {
    return null;
  }
}

/**
 * Search arXiv Atom API for verified preprints, exact arXiv IDs, and BibTeX.
 */
export async function searchArxiv(query, maxResults = 3) {
  const terms = query
    .split(/\s+/)
    .map((t) => t.replace(/[^a-zA-Z0-9-]/g, ''))
    .filter((t) => t.length >= 2)
    .slice(0, 4);
  if (terms.length === 0) return [];

  const runQuery = async (expr) => {
    const url = `https://export.arxiv.org/api/query?search_query=${expr}&sortBy=relevance&sortOrder=descending&start=0&max_results=${maxResults}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return '';
    return res.text();
  };

  try {
    let xml = await runQuery(terms.map((t) => `all:${encodeURIComponent(t)}`).join('+AND+'));
    if (!xml.includes('<entry>') && terms.length > 1) {
      xml = await runQuery(terms.slice(0, 2).map((t) => `all:${encodeURIComponent(t)}`).join('+OR+'));
    }
    if (!xml.includes('<entry>')) return [];

    const entries = [];
    const entryRe = /<entry>([\s\S]*?)<\/entry>/g;
    let m;
    while ((m = entryRe.exec(xml)) !== null) {
      const block = m[1];
      const getTag = (tag) => {
        const tm = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`));
        return tm ? decodeHtmlEntities(tm[1].replace(/\s+/g, ' ').trim()) : '';
      };

      const idUrl = getTag('id');
      const arxivId = idUrl.replace(/^https?:\/\/arxiv\.org\/abs\//i, '').replace(/v\d+$/, '');
      const title = getTag('title');
      const summary = getTag('summary').slice(0, 360);
      const published = getTag('published');
      const year = published ? published.slice(0, 4) : '';

      const authors = [];
      const authRe = /<author>\s*<name>([^<]+)<\/name>/g;
      let am;
      while ((am = authRe.exec(block)) !== null) {
        authors.push(decodeHtmlEntities(am[1].trim()));
      }

      if (!title || !arxivId) continue;

      const firstSurname = (authors[0]?.split(/\s+/).pop() || 'author')
        .toLowerCase()
        .replace(/[^a-z]/g, '');
      const keyWord = title
        .split(/[^a-zA-Z]+/)
        .find((w) => w.length > 3)
        ?.toLowerCase() || 'paper';
      const citeKey = `${firstSurname}${year}${keyWord}`;

      const bibtex = `@misc{${citeKey},
  author        = {${authors.join(' and ')}},
  title         = {${title}},
  year          = {${year}},
  eprint        = {${arxivId}},
  archivePrefix = {arXiv},
  url           = {https://arxiv.org/abs/${arxivId}}
}`;

      entries.push({
        kind: 'arxiv',
        title,
        authors: authors.slice(0, 5).join(', ') + (authors.length > 5 ? ' et al.' : ''),
        year,
        arxivId,
        url: `https://arxiv.org/abs/${arxivId}`,
        snippet: summary,
        bibtex,
      });
    }
    return entries;
  } catch {
    return [];
  }
}

/**
 * Search OpenAlex scholarly works API for verified papers, venues, years, and DOIs.
 */
export async function searchOpenAlex(query, maxResults = 3) {
  try {
    const url = `https://api.openalex.org/works?search=${encodeURIComponent(
      query
    )}&per-page=${maxResults}&select=id,title,publication_year,doi,authorships,primary_location,cited_by_count`;
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return [];
    const data = await res.json();

    return (data.results || [])
      .filter((w) => w.title)
      .map((w) => {
        const authors = (w.authorships || [])
          .map((a) => a.author?.display_name)
          .filter(Boolean);
        const venue = w.primary_location?.source?.display_name || '';
        const doi = w.doi ? w.doi.replace(/^https?:\/\/doi\.org\//i, '') : '';
        const link = w.doi || w.primary_location?.landing_page_url || w.id;
        return {
          kind: 'paper',
          title: w.title,
          authors: authors.slice(0, 5).join(', ') + (authors.length > 5 ? ' et al.' : ''),
          year: String(w.publication_year || ''),
          venue,
          doi,
          url: link,
          snippet: `${authors.slice(0, 4).join(', ')} (${w.publication_year || 'n.d.'})${
            venue ? ` — ${venue}` : ''
          }${doi ? ` · DOI: ${doi}` : ''}${
            typeof w.cited_by_count === 'number' ? ` · ${w.cited_by_count} citations` : ''
          }`,
        };
      });
  } catch {
    return [];
  }
}

/**
 * Search Wikipedia OpenSearch / Query API + DuckDuckGo HTML for general live web results.
 */
export async function searchGeneralWeb(query, maxResults = 4) {
  const results = [];

  // 1. DuckDuckGo Lite / HTML search
  try {
    const ddgRes = await fetch(
      `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(query)}`,
      {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: 'text/html',
        },
        signal: AbortSignal.timeout(4000),
      }
    );
    if (ddgRes.ok) {
      const html = await ddgRes.text();
      const linkRe = /<a[^>]+class="result-link"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
      const snipRe = /<td[^>]+class="result-snippet"[^>]*>([\s\S]*?)<\/td>/gi;
      const links = [];
      const snips = [];
      let m;
      while ((m = linkRe.exec(html)) !== null) {
        let href = decodeHtmlEntities(m[1]);
        const uddg = href.match(/[?&]uddg=([^&]+)/);
        if (uddg) href = decodeURIComponent(uddg[1]);
        links.push({ url: href, title: stripHtml(m[2]) });
      }
      while ((m = snipRe.exec(html)) !== null) {
        snips.push(stripHtml(m[1]));
      }
      for (let i = 0; i < Math.min(links.length, maxResults); i++) {
        if (links[i].url.startsWith('http')) {
          results.push({
            kind: 'web',
            title: links[i].title,
            url: links[i].url,
            snippet: snips[i] || '',
          });
        }
      }
    }
  } catch {
    // fallback below
  }

  // 2. Wikipedia search API fallback / supplement
  if (results.length < 2) {
    try {
      const wikiUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        query
      )}&srlimit=3&format=json&utf8=1`;
      const wr = await fetch(wikiUrl, {
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(3500),
      });
      if (wr.ok) {
        const wdata = await wr.json();
        for (const item of wdata?.query?.search || []) {
          results.push({
            kind: 'web',
            title: `${item.title} — Wikipedia`,
            url: `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, '_'))}`,
            snippet: stripHtml(item.snippet),
          });
        }
      }
    } catch {
      // ignore
    }
  }

  return results.slice(0, maxResults);
}

const STOP_WORDS = new Set([
  'on', 'in', 'to', 'of', 'or', 'by', 'at', 'as', 'is', 'it', 'be', 'an', 'do', 'my', 'me', 'we',
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'about', 'over', 'under',
  'have', 'has', 'had', 'are', 'was', 'were', 'been', 'being', 'will', 'would', 'could', 'should',
  'what', 'which', 'where', 'when', 'who', 'whom', 'how', 'why', 'your', 'our', 'their', 'its',
  'please', 'help', 'give', 'provide', 'show', 'tell', 'make', 'find', 'search', 'look', 'check',
  'verify', 'verified', 'recent', 'latest', 'new', 'paper', 'papers', 'citation', 'citations',
  'bibtex', 'reference', 'references', 'latex', 'patch', 'section', 'abstract', 'paragraph',
  'sentence', 'improve', 'propose', 'write', 'rewrite', 'add', 'insert', 'arxiv', 'online', 'web',
  'internet', 'url', 'link', 'links', 'source', 'sources', 'using', 'used', 'use', 'can', 'you',
]);

function buildSearchQuery(prompt) {
  const tokens = String(prompt || '')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[^\w\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w.toLowerCase()));
  return tokens.slice(0, 6).join(' ').slice(0, 120);
}

function shouldRunWebLookup(prompt, explicitUrls) {
  if (explicitUrls.length > 0) return true;
  const p = String(prompt || '');
  // Skip web search for purely local formatting / tightening / grammar edits that don't ask for external info
  const purelyLocalRe =
    /^\s*(tighten|shorten|de-ai|humanize|fix (?:the )?(?:compile|latex|typo|spacing|syntax)|check math|reformat|convert to table)/i;
  const asksExternalRe =
    /\b(cite|citation|bibtex|reference|paper|arxiv|doi|literature|related work|survey|recent|latest|2025|2026|benchmark|baseline|who|what is|search|web|internet|online|url|verify fact|fact[- ]check|look up|find)\b/i;

  if (asksExternalRe.test(p)) return true;
  if (purelyLocalRe.test(p)) return false;
  // Default: run lightweight lookup when user asks an open question with Web Access enabled
  return p.trim().length >= 12;
}

/**
 * Gather live web & scholarly context for a user prompt when Web Access is enabled.
 */
export async function gatherWebContext(prompt) {
  const explicitUrls = extractUrls(prompt);
  if (!shouldRunWebLookup(prompt, explicitUrls)) {
    return { sources: [], contextMarkdown: '' };
  }

  const query = buildSearchQuery(prompt);
  const academicBias =
    /\b(cite|citation|bibtex|reference|paper|arxiv|doi|related work|literature|theorem|proof|benchmark|dataset|ieee|acm|neurips|icml|ndss|ccs|crypto)\b/i.test(
      prompt
    );

  const tasks = [];

  // 1. Always fetch explicit URLs pasted by the user
  for (const u of explicitUrls) {
    tasks.push(fetchUrlContent(u).then((r) => (r ? [r] : [])));
  }

  // 2. Run parallel live academic + general web lookups
  if (query.length >= 3) {
    if (academicBias) {
      tasks.push(searchArxiv(query, 3));
      tasks.push(searchOpenAlex(query, 3));
      tasks.push(searchGeneralWeb(query, 2));
    } else {
      tasks.push(searchGeneralWeb(query, 3));
      tasks.push(searchOpenAlex(query, 2));
      tasks.push(searchArxiv(query, 2));
    }
  }

  const settled = await Promise.allSettled(tasks);
  const all = [];
  const seenUrls = new Set();

  for (const res of settled) {
    if (res.status !== 'fulfilled' || !Array.isArray(res.value)) continue;
    for (const item of res.value) {
      if (!item?.url || seenUrls.has(item.url)) continue;
      seenUrls.add(item.url);
      all.push(item);
    }
  }

  const sources = all.slice(0, 7);
  if (sources.length === 0) {
    return { sources: [], contextMarkdown: '' };
  }

  const lines = [
    '## Live Web & Academic Sources Retrieved by Folio',
    'Use these verified live sources when citing papers, verifying facts, or writing BibTeX (never invent DOIs or arXiv IDs):',
    '',
  ];

  sources.forEach((s, idx) => {
    lines.push(`[${idx + 1}] **${s.title}** (${s.kind.toUpperCase()})`);
    lines.push(`URL: ${s.url}`);
    if (s.authors) lines.push(`Authors: ${s.authors}${s.year ? ` (${s.year})` : ''}`);
    if (s.doi) lines.push(`DOI: ${s.doi}`);
    if (s.arxivId) lines.push(`arXiv: ${s.arxivId}`);
    if (s.fullText) {
      lines.push(`Page extract:\n${s.fullText}`);
    } else if (s.snippet) {
      lines.push(`Summary: ${s.snippet}`);
    }
    if (s.bibtex) {
      lines.push(`Verified BibTeX:\n\`\`\`bibtex\n${s.bibtex}\n\`\`\``);
    }
    lines.push('');
  });

  return {
    sources: sources.map(({ fullText: _omit, ...meta }) => meta),
    contextMarkdown: lines.join('\n'),
  };
}
