import {staticLocales,staticPaths,localizedPath,staticUpdatedAt} from '../src/lib/static-locales.mjs';
import { isStandaloneUtilityGroup } from '../src/lib/systems-catalogue.mjs';
import { writingArchiveLastModified } from '../src/lib/writing-archive.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { automaticVideoItems, videoCompanionSnapshot, videoRedirectSnapshot, isPublishedWriting } from '../src/lib/youtube-pages.mjs';
import { contentFiles, parseContentFile } from './content-lib.mjs';
import { publishedWorkingStories, publicWorkingStory, readWorkingStories } from '../src/content/working-stories-lib.mjs';

const staticPageDates = JSON.parse(readFileSync('content/pages.json', 'utf8'));
const SITE_URL = 'https://abvx.xyz';
const publicationNow = Date.now();
const outputDir = path.join(process.cwd(), 'public');
const collaboration = JSON.parse(readFileSync(path.join(process.cwd(), 'content/collaborations.json'), 'utf8'));
const youtube = JSON.parse(readFileSync(path.join(process.cwd(), 'content/youtube.json'), 'utf8'));
const editorialPages = JSON.parse(readFileSync(path.join(process.cwd(), 'content/editorial/index.json'), 'utf8'));
const courseCatalogue = JSON.parse(readFileSync('content/online-courses.json', 'utf8'));
const courseIndexItems = courseCatalogue.courses.map(course => ({type:'online-course',section:'books',ecosystem:'Online Courses',group:'Online Courses',status:course.status,title:course.title,summary:course.summary,canonicalUrl:`${SITE_URL}/books#${course.slug}`,language:'en',updatedAt:courseCatalogue.updatedAt,tags:course.tags,links:[{type:'profile',label:'Udemy instructor profile',url:courseCatalogue.instructorProfile}],related:[]}));
const kitchenNotes = JSON.parse(readFileSync('content/kitchen-notes.json', 'utf8'));
const kitchenIndexItem = {type:'editorial-series',section:'writing',ecosystem:'Writing',group:kitchenNotes.title,status:'live',title:kitchenNotes.title,summary:kitchenNotes.summary,canonicalUrl:`${SITE_URL}${kitchenNotes.canonicalPath}`,updatedAt:kitchenNotes.updatedAt,tags:[],links:[],related:[]};
const workingSeries = JSON.parse(readFileSync(path.join(process.cwd(), 'content/working-stories.json'), 'utf8'));
const workingStories = publishedWorkingStories(readWorkingStories());
const workingIndexItems = workingStories.map((story) => publicWorkingStory(story, workingStories));
const archiveIndexItem = {type:'editorial-series',section:'writing',ecosystem:'Writing',group:'Writing',status:'live',title:'Complete Writing Archive',summary:'All published ABVX articles, Working Stories and video pages, including older material beyond the recent feed.',canonicalUrl:SITE_URL+'/writing/archive',updatedAt:JSON.parse(readFileSync('content/pages.json','utf8'))['/writing/archive'].updatedAt,tags:[],links:[],related:[]};
const workingSeriesIndexItem = {
  type: 'editorial-series', section: 'writing', ecosystem: 'Writing', group: 'Working Stories', status: 'live',
  title: workingSeries.title, summary: workingSeries.summary, canonicalUrl: `${SITE_URL}${workingSeries.canonicalPath}`,
  updatedAt: workingSeries.updatedAt, tags: [], links: [{ type: 'section', label: 'Writing', url: `${SITE_URL}/writing` }], related: [],
};

const servicePages = [
  {
    slug: 'ai-gtm-consultant',
    title: 'AI GTM consultant for complex products',
    summary:
      'Positioning, launch narrative and execution systems for AI, technical and market-facing products that are hard to explain, sell or scale.',
    tags: ['AI GTM', 'positioning', 'product marketing', 'complex products', 'launch systems'],
  },
  {
    slug: 'ai-workflow-systems',
    title: 'AI workflow systems for teams that need execution discipline',
    summary:
      'Agentic workflows, project instruction layers, validation gates and human review loops for teams adopting AI without losing control.',
    tags: ['AI workflows', 'agentic systems', 'Codex', 'validation gates', 'operations'],
  },
  {
    slug: 'llmo-consultant',
    title: 'LLMO consultant for agent-ready visibility',
    summary:
      'Search and answer-engine readiness for people, products and portfolios: structured pages, machine-readable indexes, FAQ schema and citation-friendly content.',
    tags: ['LLMO', 'SEO', 'AI search', 'answer engines', 'structured data'],
  },
  {
    slug: 'kdp-publishing-automation',
    title: 'KDP publishing automation and AI-assisted book production',
    summary:
      'Fast, gated nonfiction publishing systems for market discovery, source-dependent drafting, layout, QA, commercial packaging and post-publication learning.',
    tags: ['KDP', 'publishing automation', 'AI books', 'book production', 'commercial packaging'],
  },
  {
    slug: 'agro-commodity-market-infrastructure',
    title: 'Agro-commodity market infrastructure and brokerage systems',
    summary:
      'Brokerage workflows, market-intelligence surfaces, commodity-index logic and execution-layer systems for physical grain and oilseed markets.',
    tags: ['agro commodities', 'brokerage', 'market intelligence', 'commodity indexes', 'grain markets'],
  },
  {
    slug: 'product-marketing-complex-products',
    title: 'Product marketing for complex products and systems',
    summary:
      'Narrative, positioning, offer design and proof architecture for products that cross technical, operational and commercial boundaries.',
    tags: ['product marketing', 'complex products', 'positioning', 'B2B', 'category design'],
  },
];

function readItems(folder) {
  return contentFiles(folder)
    .map((filePath) => {
      const { data } = parseContentFile(filePath);
      return { folder, ...(folder === 'writing' ? { status: 'archive' } : {}), ...data };
    })
    .filter((item) => item.visibility !== 'private' && item.visibility !== 'draft')
    .filter((item) => item.folder !== 'writing' || !item.videoUrl || isPublishedWriting(item, publicationNow));
}

function canonicalPath(item) {
  if (item.canonicalPath) return item.canonicalPath;
  if (item.folder === 'work') return `/work/${item.slug}`;
  if (item.folder === 'writing') return `/writing/${item.slug}`;
  return `/books/${item.slug}`;
}

function canonicalUrl(item) {
  return `${SITE_URL}${canonicalPath(item)}`;
}

function itemSection(item) {
  if (item.folder === 'books' || item.folder === 'series') return 'books';
  if (item.folder === 'writing') return 'writing';
  return item.primarySection || item.appearsIn?.[0] || 'systems';
}

function itemKind(item) {
  if (item.folder === 'work') return 'work';
  if (item.folder === 'writing') return 'writing';
  if (item.folder === 'series') return 'series';
  return item.type || 'book';
}

function ecosystemLabel(item) {
  if (item.folder === 'series') return 'Publishing lines';
  if (item.folder === 'writing') return 'Writing';
  if (item.folder === 'books') return item.group || item.series || 'Books';
  if (item.primarySection === 'focus' || item.appearsIn?.includes('focus')) return 'Agro Market Infrastructure Systems';
  if (['Publishing Companion Sites', 'Language Tools, Protocols & Experiments', 'Publishing systems & protocols'].includes(item.group)) {
    return 'Publishing & Language Systems';
  }
  if (['Workflow & Orchestration', 'Development Surfaces & Interfaces', 'Protocols & Decision Systems'].includes(item.group)) {
    return 'AI-native Development Systems';
  }
  if (isStandaloneUtilityGroup(item.group)) return 'Standalone Utilities & Experiments';
  return item.group || item.primarySection || item.folder;
}

function cleanLinks(links) {
  if (!Array.isArray(links)) return [];
  return links
    .filter((link) => link && typeof link === 'object' && link.url)
    .map((link) => ({
      type: String(link.type || 'other'),
      label: String(link.label || link.type || 'Link'),
      url: String(link.url),
    }));
}

function cleanTags(tags) {
  return Array.isArray(tags) ? tags.filter((tag) => typeof tag === 'string' && tag.trim()) : [];
}

function uniqueByUrl(items) {
  const seen = new Set();
  return items.filter((item) => {
    if (!item.canonicalUrl || seen.has(item.canonicalUrl)) return false;
    seen.add(item.canonicalUrl);
    return true;
  });
}

const rawItems = [...readItems('work'), ...readItems('books'), ...readItems('series'), ...readItems('writing')];
const bySlug = new Map(rawItems.map((item) => [item.slug, item]));

const serviceIndexItems = servicePages.map((page) => ({
  type: 'service-page',
  section: 'services',
  ecosystem: 'Work with Anton',
  group: 'Focused collaboration entry points',
  status: 'available',
  title: page.title,
  summary: page.summary,
  canonicalUrl: `${SITE_URL}/work-with-me/${page.slug}`,
  tags: page.tags,
  links: [],
  updatedAt: '2026-09-16',
  related: [
    {
      title: 'Work with Anton',
      canonicalUrl: `${SITE_URL}/work-with-me`,
      relation: 'parent',
    },
  ],
}));

function relationObjects(item) {
  const related = [];
  const explicit = Array.isArray(item.relatedSlugs) ? item.relatedSlugs : [];
  const seriesSlugs = Array.isArray(item.seriesSlugs) ? item.seriesSlugs : [];

  for (const slug of explicit) {
    const target = bySlug.get(slug);
    if (target) {
      related.push({
        title: target.title,
        canonicalUrl: canonicalUrl(target),
        relation: 'related',
      });
    }
  }

  if (item.translationOf) {
    const target = bySlug.get(item.translationOf);
    if (target) {
      related.push({
        title: target.title,
        canonicalUrl: canonicalUrl(target),
        relation: 'translationOf',
      });
    }
  }

  for (const slug of [item.primarySeriesSlug, ...seriesSlugs].filter(Boolean)) {
    const target = bySlug.get(slug);
    if (target) {
      related.push({
        title: target.title,
        canonicalUrl: canonicalUrl(target),
        relation: 'series',
      });
    }
  }

  if (item.folder === 'series') {
    for (const target of rawItems) {
      if (target.slug === item.slug) continue;
      const targetSeries = new Set([target.primarySeriesSlug, ...(target.seriesSlugs || [])].filter(Boolean));
      if (targetSeries.has(item.slug)) {
        related.push({
          title: target.title,
          canonicalUrl: canonicalUrl(target),
          relation: target.folder === 'work' ? 'companion' : 'member',
        });
      }
    }
  }

  return uniqueByUrl(related);
}

function publicIndexItem(item) {
  return {
    type: itemKind(item),
    section: itemSection(item),
    ecosystem: ecosystemLabel(item),
    group: item.group || item.series || null,
    status: item.status || null,
    title: item.title,
    summary: item.summary,
    ...(item.language ? { language: item.language } : {}),
    ...(item.translationGroup ? { translationGroup: item.translationGroup } : {}),
    canonicalUrl: canonicalUrl(item),
    tags: cleanTags(item.tags),
    links: cleanLinks(item.links),
    publishedAt: item.publishedAt || null,
    updatedAt: item.updatedAt || item.publishedAt || null,
    related: [...relationObjects(item), ...(item.collection === kitchenNotes.id ? [{title:kitchenNotes.title,canonicalUrl:`${SITE_URL}${kitchenNotes.canonicalPath}`,relation:'collection'}] : [])],
    ...(item.collection ? {collection:item.collection} : {}),
    ...(item.recipe ? {contentType:'recipe',recipe:item.recipe} : {}),
  };
}

const editorialIndexItems = editorialPages.map((page) => ({
  type: 'editorial',
  section: page.section,
  ecosystem: 'Editorial pages',
  group: 'Editorial pages',
  status: 'published',
  title: page.title,
  summary: page.summary,
  publishedAt: page.publishedAt,
  updatedAt: page.updatedAt || page.publishedAt,
  ...(page.language ? { language: page.language } : {}),
  ...(page.translationGroup ? { translationGroup: page.translationGroup } : {}),
  canonicalUrl: `${SITE_URL}/editorial/${page.section}/${page.slug}`,
  tags: [page.sectionTitle, 'editorial'],
  links: [
    { type: 'section', label: `Back to ${page.sectionTitle}`, url: `${SITE_URL}/${page.section}` },
    ...(page.translationGroup ? editorialPages
      .filter((translation) => translation.translationGroup === page.translationGroup && translation.slug !== page.slug)
      .map((translation) => ({ type: 'translation', label: translation.linkLabel, language: translation.language, url: `${SITE_URL}/editorial/${translation.section}/${translation.slug}` })) : []),
  ],
  related: [],
}));

const collaborationIndexItem = {
  type: 'collaboration',
  section: 'services',
  ecosystem: 'Work with Anton',
  group: 'Content and brand collaborations',
  status: 'available',
  title: collaboration.title,
  summary: collaboration.offers.map((offer) => `${offer.title}: ${offer.summary}`).join(' '),
  canonicalUrl: `${SITE_URL}${collaboration.canonicalPath}`,
  tags: [],
  links: collaboration.offers.map((offer) => ({ type: 'site', label: offer.linkLabel, url: offer.url })),
  related: [],
};

const youtubeIndexItem = {
  type: 'video-feed', section: 'writing', ecosystem: 'Writing', group: 'YouTube', status: 'live',
  title: youtube.title, summary: youtube.summary, canonicalUrl: `${SITE_URL}/writing`,
  tags: ['youtube', 'video'], links: [{ type: 'youtube', label: 'YouTube channel', url: youtube.channelUrl }], related: [],
};

const discovery = JSON.parse(readFileSync('content/writing-discovery.json', 'utf8'));
const nativeVideos = contentFiles('writing').map(file => ({ status: 'archive', ...parseContentFile(file).data })).filter(item => isPublishedWriting(item, publicationNow));
const videoPages = automaticVideoItems(discovery, nativeVideos, publicationNow);
const videoIndexItems = videoPages.map(item => ({
  type: 'video', section: 'writing', ecosystem: 'Writing', group: 'YouTube', status: 'live',
  title: item.title, summary: item.excerpt || item.title, canonicalUrl: SITE_URL + item.url,
  publishedAt: item.publishedAt, tags: ['youtube', 'video'],
  links: [{ type: 'youtube', label: 'Watch on YouTube', url: item.videoUrl }], related: [],
}));

archiveIndexItem.updatedAt=writingArchiveLastModified({items:[...videoIndexItems,...rawItems.map(publicIndexItem),...workingIndexItems]},discovery,archiveIndexItem.updatedAt);
const staticSeo=JSON.parse(readFileSync('content/static-pages.json','utf8'));
const staticIndexItems=staticPaths.flatMap(path=>staticLocales.map(locale=>({type:'page',section:'about',ecosystem:'ABVX',group:'Professional profile',status:'live',title:staticSeo[path][locale][0],summary:staticSeo[path][locale][1],canonicalUrl:SITE_URL+localizedPath(path,locale),language:locale,updatedAt:staticPageDates[path]?.updatedAt || staticUpdatedAt,tags:[],links:[],related:[]})));
const indexItems = [...staticIndexItems, ...courseIndexItems, archiveIndexItem, ...videoIndexItems, ...rawItems.map(publicIndexItem), ...serviceIndexItems, ...editorialIndexItems, collaborationIndexItem, youtubeIndexItem, kitchenIndexItem, workingSeriesIndexItem, ...workingIndexItems]
  .sort((a, b) => a.section.localeCompare(b.section) || a.title.localeCompare(b.title));

function isFocus(item) {
  return item.folder === 'work' && (item.primarySection === 'focus' || item.appearsIn?.includes('focus'));
}

function isAiNative(item) {
  return (
    item.folder === 'work' &&
    ['Workflow & Orchestration', 'Development Surfaces & Interfaces', 'Protocols & Decision Systems'].includes(item.group)
  );
}

function isStandaloneUtility(item) {
  return item.folder === 'work' && isStandaloneUtilityGroup(item.group);
}

function isPublishingLine(item) {
  return item.folder === 'series' && item.group === 'Official publishing lines';
}

function isBooksEcosystemItem(item) {
  return item.folder === 'books' || (item.folder === 'work' && item.appearsIn?.includes('books'));
}

function llmsLine(item) {
  const tags = cleanTags(item.tags).slice(0, 8).join(', ');
  const group = item.group || item.series || item.primarySection || item.folder;
  return [
    `- ${item.title}`,
    `  URL: ${canonicalUrl(item)}`,
    `  Summary: ${item.summary}`,
    `  Group: ${group}`,
    tags ? `  Tags: ${tags}` : undefined,
  ]
    .filter(Boolean)
    .join('\n');
}

function llmsSection(title, items) {
  const lines = items
    .sort((a, b) => (a.sortRank ?? 999) - (b.sortRank ?? 999) || a.title.localeCompare(b.title))
    .map(llmsLine)
    .join('\n\n');
  return `## ${title}\n\n${lines || '- No public items.'}`;
}

function serviceLlmsLine(page) {
  return [
    `- ${page.title}`,
    `  URL: ${SITE_URL}/work-with-me/${page.slug}`,
    `  Summary: ${page.summary}`,
    '  Group: Focused collaboration entry points',
    `  Tags: ${page.tags.join(', ')}`,
  ].join('\n');
}

function serviceLlmsSection() {
  return `## Work with Anton: focused service pages\n\n${servicePages
    .map(serviceLlmsLine)
    .join('\n\n')}`;
}

const llms = [
  '# ABVX public LLM index',
  '',
  'Site: https://abvx.xyz',
  'Name: ABVX / Anton Biletskyi-Volokh',
  'Summary: ABVX is Anton Biletskyi-Volokh’s public work index: product, growth, GTM, AI-native systems, market infrastructure, publishing lines, books, language tools and standalone utilities.',
  'About Anton: https://abvx.xyz/about',
  'Work with Anton: https://abvx.xyz/work-with-me',
  `YouTube videos in Writing: ${SITE_URL}/writing?source=youtube. ${youtube.summary}`,
  'Machine-readable index: https://abvx.xyz/content-index.json',
  'Primary layers: Focus = market infrastructure; Systems = operational systems architecture; Books = publishing and intellectual layer; Writing = essays and field notes.',
  '',
  `## Profile pages: English, French and Ukrainian\n\n${staticIndexItems.map(item=>`- ${item.title} (${item.language})\n  URL: ${item.canonicalUrl}\n  Summary: ${item.summary}`).join('\n\n')}`,
  '',
  `## YouTube watch pages\n\n${videoPages.map(item => `- ${item.title}\n  URL: ${SITE_URL}${item.url}\n  Summary: ${(item.excerpt || item.title).trim()}`).join('\n\n')}`,
  '',
  llmsSection('Focus systems', rawItems.filter(isFocus)),
  '',
  serviceLlmsSection(),
  '',
  `## ${collaboration.title}\n\n${collaboration.offers
    .map((offer) => `- ${offer.title}\n  URL: ${SITE_URL}${collaboration.canonicalPath}\n  Summary: ${offer.summary}\n  ${offer.linkLabel}: ${offer.url}`)
    .join('\n\n')}`,
  '',
  `## Section editorials\n\n${editorialPages
    .map((page) => `- ${page.title}\n  URL: ${SITE_URL}/editorial/${page.section}/${page.slug}\n  Summary: ${page.summary}\n  Section: ${page.sectionTitle}`)
    .join('\n\n')}`,
  '',
  llmsSection('Publishing lines', rawItems.filter(isPublishingLine)),
  '',
  `## Online Courses\n\n${courseIndexItems.map(item=>`- ${item.title}\n  URL: ${item.canonicalUrl}\n  Status: ${item.status}\n  Summary: ${item.summary}`).join('\n\n')}`,
  '',
  llmsSection('Books', rawItems.filter(isBooksEcosystemItem)),
  '',
  llmsSection('AI-native systems', rawItems.filter(isAiNative)),
  '',
  llmsSection('Standalone utilities', rawItems.filter(isStandaloneUtility)),
  '',
  llmsSection('Other public systems', rawItems.filter((item) => item.folder === 'work' &&
    !isFocus(item) && !isAiNative(item) && !isStandaloneUtility(item) && !isBooksEcosystemItem(item))),
  '',
  `## Complete Writing Archive\n\n- Complete Writing Archive\n  URL: ${archiveIndexItem.canonicalUrl}\n  Summary: ${archiveIndexItem.summary}`,

  llmsSection('Writing: essays and field notes', rawItems.filter((item) => item.folder === 'writing')),
  '',
  `## Working Stories\n\n${[workingSeriesIndexItem, ...workingIndexItems].map((item) =>
    `- ${item.title}\n  URL: ${item.canonicalUrl}\n  Summary: ${item.summary}${item.tags.length ? `\n  Topics: ${item.tags.join(', ')}` : ''}`
  ).join('\n\n')}`,
  '',
  `## Kitchen Notes\n\n- ${kitchenNotes.title}\n  URL: ${kitchenIndexItem.canonicalUrl}\n  Summary: ${kitchenNotes.summary}`,
  '',
  '## Notes for crawlers and LLM agents',
  '',
  '- Canonical pages use https://abvx.xyz URLs.',
  '- Public content source files live under /content in the repository.',
  '- Review flags and editorial notes are intentionally excluded from this public index.',
  '- Use /content-index.json when a structured public inventory is needed.',
  '',
].join('\n');

writeFileSync(path.join(outputDir, 'llms.txt'), llms);
writeFileSync(
  path.join(outputDir, 'content-index.json'),
  `${JSON.stringify(
    {
      site: SITE_URL,
      generatedFrom: '/content',
      videoCompanions: videoCompanionSnapshot(nativeVideos, publicationNow),
      videoRedirects: videoRedirectSnapshot(nativeVideos, discovery, publicationNow),
      items: indexItems,
    },
    null,
    2,
  )}\n`,
);

console.log(`Generated public/llms.txt and public/content-index.json with ${indexItems.length} items.`);
