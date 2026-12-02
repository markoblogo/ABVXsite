import {checkStaticLocales} from './static-locales-qa.mjs';
import {createQaPage} from './qa-browser.mjs';
import { readSeoDocument, assertSeoPage } from './seo-page-contract.mjs';
import { writingArchiveItems } from '../src/lib/writing-archive.mjs';
import { publicationScope, publicationBase } from './publication-scope.mjs';
import { publicationQa, boundedMap, assertInternalLink, assertCatalogueVideo, assertCatalogueDownloads } from './publication-qa.mjs';
import { automaticVideoItems, publishedWritingItems, findVideoCompanion } from '../src/lib/youtube-pages.mjs';
import { mergeWritingItems } from '../src/lib/writing-chronology.mjs';
import { visibleWritingItems } from '../src/lib/writing-window.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contentFiles, parseContentFile } from './content-lib.mjs';
import { chromium } from 'playwright';
import { withQaServer } from './qa-server.mjs';
import { indexedWorkingStories, readWorkingStories, workingStoryPath } from '../src/content/working-stories-lib.mjs';

const args = process.argv.slice(2);
if (args.length && (args.length !== 2 || args[0] !== '--base' || !/^[a-f0-9]{40}$/i.test(args[1]))) throw new Error('Expected --base <commit SHA>');
const scope = publicationScope(args[1] || publicationBase(), 'HEAD', process.cwd(), true);
if (['publication-v1','catalogue-v1'].includes(scope.profile)) { await publicationQa(scope); process.exit(0); }

const catalogueSources=['work','books','series'].flatMap(folder=>contentFiles(folder).map(file=>({...parseContentFile(file),folder:folder==='series'?'books':folder})));
const workingSeries = JSON.parse(readFileSync('content/working-stories.json', 'utf8'));

const french = '/writing/premiere-traduction-francaise-jeanne-bataillonneuse-miss-adrienne';
const ukrainian = '/writing/vyishov-pershyi-frantsuzkyi-pereklad-jeanne-bataillonneuse';
await withQaServer(async (base) => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await createQaPage(browser);
    // SEO assertions inspect server metadata and hydrated navigation, not remote
    // image/analytics completion. Third-party resources must not block this gate.
    const visit = url => page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    for (const [route, language] of [['/', 'en'], ['/fr/ami', 'fr'], [french, 'fr'], [ukrainian, 'uk']]) {
      const serverHtml = await page.request.get(base + route);
      assert.match(await serverHtml.text(), new RegExp(`<html[^>]*lang="${language}"`), route + ' server language');
      const response = await visit(base + route);
      assert.equal(response.status(), 200, route);
      assert.equal(await page.locator('html').getAttribute('lang'), language, route);
      if (route.startsWith('/writing/')) {
        assert.equal(await page.locator('link[rel="alternate"][hreflang="fr"]').getAttribute('href'), 'https://abvx.xyz' + french);
        assert.equal(await page.locator('link[rel="alternate"][hreflang="uk"]').getAttribute('href'), 'https://abvx.xyz' + ukrainian);
        assert.ok(await page.locator('.native-writing-article__body strong').count());
        assert.ok(await page.locator('.native-writing-article__body a[href="/books/geo-chkouroupiy-jeanne-la-bataillonneuse"]').count());
        assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), 'https://abvx.xyz' + route);
        const text = await page.locator('.native-writing-article__body').innerText();
        assert.ok(!text.includes('**'), route + ' leaked Markdown');
      }
    }
    const authoredBooks = contentFiles('books').map(file => parseContentFile(file).data).filter(book => book.visibility === 'public');
    for (const book of authoredBooks.filter(book => book.editorialSlug || book.publisher)) {
      const route = book.canonicalPath || '/books/' + book.slug;
      await visit(base + route);
      if (book.publisher) {
        const schema = JSON.parse(await page.locator('#jsonld-book-item').textContent());
        assert.equal(schema.publisher.name, book.publisher, route + ' publisher mismatch');
      }
      if (book.editorialSlug) {
        const articleRoute = '/editorial/books/' + book.editorialSlug;
        const read = page.locator('.book-detail-main a[href="' + articleRoute + '"]');
        assert.equal(await read.count(), 1, route + ' missing editorial link');
        assert.match(await read.innerText(), /Read in English/);
        assert.ok((await page.locator('.book-detail-main .book-detail-copy-panel').innerText()).length < 2000, route + ' must retain a short overview');
        await read.click();
        await page.waitForURL(base + articleRoute, { waitUntil: 'domcontentloaded' });
        assert.ok((await page.locator('.editorial-article-body').innerText()).length > 2000, articleRoute + ' missing full article');
        assert.ok(await page.locator('.editorial-article-body a[href="' + route + '"]').count(), articleRoute + ' missing product return link');
        for (const hub of ['/books', ...(book.appearsIn?.includes('focus') ? ['/focus'] : [])]) {
          await visit(base + hub);
          const card = page.locator('.book-catalogue-card').filter({ has: page.locator('h3 a[href="' + route + '"]') });
          assert.equal(await card.locator('a[href="' + articleRoute + '"]').count(), 1, hub + ' missing article action');
          if (hub === '/focus' && book.language !== 'uk') assert.ok(!(await card.locator('.catalogue-card__meta').innerText()).includes('українське'), route + ' wrong edition language');
        }
        await page.setViewportSize({ width: 375, height: 900 });
        for (const path of [route, articleRoute]) {
          await visit(base + path);
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), path + ' mobile overflow');
        }
        await page.setViewportSize({ width: 1280, height: 900 });
      }
    }
    const audioBook = authoredBooks.find(book => book.slug === 'mn7r-agro-commodity-brokerage-en-free-edition');
    const audioLink = audioBook?.links?.find(link => link.type === 'audio');
    if (audioLink?.url.startsWith('https://github.com/markoblogo/mn7r-public-assets/')) {
      const requests = [];
      const trackMedia = request => { if (request.resourceType() === 'media') requests.push(request.url()); };
      page.on('request', trackMedia);
      try {
        await visit(base + '/books/' + audioBook.slug);
        const audio = page.locator('audio');
        assert.equal(await audio.getAttribute('src'), null, 'audio source must wait for reader request');
        assert.equal(requests.length, 0, 'audio fetched before user action');
        // An SSR button can be visible before React attaches its event handler.
        // Wait for that handler, retaining the actual user click and playback checks.
        await page.waitForFunction(() => {
          const button = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Listen to audiobook');
          const key = button && Object.keys(button).find(key => key.startsWith('__reactProps$'));
          return key && typeof button[key].onClick === 'function';
        });
        await page.getByRole('button', { name: 'Listen to audiobook', exact: true }).click();
        await page.waitForFunction(() => { const audio = document.querySelector('audio'); return audio && audio.currentTime > 0 && !audio.paused; }, null, { timeout: 20_000 });
        assert.equal(await audio.getAttribute('src'), audioLink.url);
        assert.ok(requests.length > 0, 'requested audio did not load');
        await audio.evaluate(audio => { audio.pause(); audio.removeAttribute('src'); audio.load(); });
      } finally { page.off('request', trackMedia); }
      for (const [type, extension] of [['audio', 'mp3'], ['audiobook', 'm4b']]) {
        const link = audioBook.links.find(link => link.type === type);
        const response = await page.request.head(link.url);
        assert.equal(response.status(), 200, type + ' download unavailable');
        await response.dispose();
        const legacy = await page.request.head(base + '/media/books/' + audioBook.slug + '/audiobook.' + extension, { maxRedirects: 0 });
        assert.equal(legacy.status(), 308, 'legacy audio link must redirect');
        assert.equal(legacy.headers().location, link.url, 'legacy audio destination');
        await legacy.dispose();
      }
    }
    await visit(base + french);
    await page.locator('a[href="' + ukrainian + '"]').click();
    assert.equal(await page.locator('html').getAttribute('lang'), 'uk');
    await page.locator('header a[href="/books"]').first().click();
    await page.waitForURL(base + '/books', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.documentElement.lang === 'en');
    assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    await visit(base + '/work-with-me/kdp-publishing-automation');
    assert.equal(await page.locator('a[href="/work/book-landing"]').count(), 0);
    const link = page.locator('main a[href="/work/book-landings"]').first();
    assert.ok(await link.count());
    await link.click();
    assert.equal((await page.request.get(page.url())).status(), 200);
    const sitemap = await page.request.get(base + '/sitemap.xml');
    assert.equal(sitemap.status(), 200);
    const xml = await sitemap.text();
    assert.ok(xml.includes('https://abvx.xyz' + french));
    assert.ok(xml.includes('https://abvx.xyz' + ukrainian));
    assert.ok(xml.includes('hreflang="fr"'));
    assert.ok(xml.includes('hreflang="uk"'));
    const routes = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);
    assert.equal(new Set(routes).size, routes.length);
    const titles = new Map(), seoPages = new Map();
    await boundedMap(routes, async (url) => {
      const response = await page.request.get(base + new URL(url).pathname);
      assert.equal(response.status(), 200, url);
      const html = await response.text();
      const catalogue=catalogueSources.find(({data,folder})=>url==='https://abvx.xyz'+(data.canonicalPath||`/${folder}/${data.slug}`));
      if(catalogue){
        const frames=await page.evaluate(html=>[...new DOMParser().parseFromString(html,'text/html').querySelectorAll('main iframe')].map(frame=>({src:frame.getAttribute('src'),title:frame.getAttribute('title'),loading:frame.getAttribute('loading'),referrerPolicy:frame.getAttribute('referrerpolicy')})),html);
        assertCatalogueVideo(catalogue.data,frames,catalogue.folder);
        if(catalogue.folder==='books'&&catalogue.data.type!=='series'&&catalogue.data.links?.some(link=>link.type==='audio'))await assertCatalogueDownloads(page.request,catalogue.data,base,catalogue.folder);
      }
      const record=await page.evaluate(readSeoDocument,html);
      assertSeoPage(record,url,response.headers()['x-robots-tag']);seoPages.set(url,record);
      const title=record.title;
      assert.ok(title, url + ' missing title');
      assert.ok(!titles.has(title), `Duplicate title: ${url} and ${titles.get(title)}`);
      titles.set(title, url);
    });

    const internal=new Set();
    for(const [url,record] of seoPages) {
      for(const [language,target] of record.alternates) {
        const peer=seoPages.get(target);
        assert.ok(peer,target+' alternate absent from sitemap');
        if(language!=='x-default') assert.ok(peer.alternates.some(([lang,href])=>lang===record.lang&&href===url),url+' nonreciprocal alternate');
      }
      for(const href of record.links) {
        const target=new URL(href,url);
        if(target.origin==='https://abvx.xyz'&&!/\.(?:png|jpe?g|webp|gif|pdf|json|txt|xml|zip|epub)$/i.test(target.pathname)&&!target.pathname.startsWith('/api/')) internal.add(target.pathname);
      }
    }
    const known=new Set(routes.map(url=>new URL(url).pathname));
    await boundedMap([...internal].filter(route=>!known.has(route)),async route=>{
      await assertInternalLink(page.request, base + route);
    });

    const indexResponse = await page.request.get(base + '/content-index.json');
    assert.equal(indexResponse.status(), 200);
    const index = await indexResponse.json();
    const archiveIndex=index.items.find(item=>item.canonicalUrl==='https://abvx.xyz/writing/archive');
    const archiveXml=[...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].find(match=>match[1].includes('<loc>https://abvx.xyz/writing/archive</loc>'))?.[1];
    assert.equal(Date.parse(archiveXml?.match(/<lastmod>(.*?)<\/lastmod>/)?.[1]),Date.parse(archiveIndex?.updatedAt),'archive sitemap/index modification dates');
    const llmsResponse = await page.request.get(base + '/llms.txt');
    assert.equal(llmsResponse.status(), 200);
    const llms = await llmsResponse.text();
    const indexUrls = new Set(index.items.map((item) => item.canonicalUrl));
    const archive=await page.request.get(base+'/writing/archive');assert.equal(archive.status(),200);
    const archiveRecord=await page.evaluate(readSeoDocument,await archive.text());
    for(const item of writingArchiveItems(index)) assert.ok(archiveRecord.links.includes(item.url),item.url+' missing complete archive link');
    assert.ok(seoPages.get('https://abvx.xyz/writing').links.includes('/writing/archive'),'Writing must link to complete archive');

    // The structured recipe and its visible quick reference must remain identical.
    for (const file of contentFiles('writing')) {
      const {data} = parseContentFile(file);
      if (data.type !== 'recipe' || data.visibility !== 'public') continue;
      const route='/writing/'+data.slug;
      assert.ok(indexUrls.has('https://abvx.xyz'+route), route+' missing machine index');
      assert.ok(xml.includes('https://abvx.xyz'+route), route+' missing sitemap');
      await visit(base+route);
      const recipe=JSON.parse(await page.locator('#jsonld-recipe').textContent());
      assert.equal(recipe['@type'],'Recipe');
      const visible=await page.locator('.native-writing-article__body .section-panel').innerText();
      for(const ingredient of recipe.recipeIngredient) assert.ok(visible.includes(ingredient));
      for(const step of recipe.recipeInstructions) assert.ok(visible.includes(step.text));
      assert.equal(await page.locator('main a[href="/writing/kitchen-notes"]').count(),2);
      await page.setViewportSize({width:390,height:844});
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), route+' mobile overflow');
      await page.setViewportSize({width:1280,height:900});
    }
    await visit(base+'/writing/kitchen-notes');
    assert.ok(indexUrls.has('https://abvx.xyz/writing/kitchen-notes'));
    assert.ok(xml.includes('https://abvx.xyz/writing/kitchen-notes'));
    assert.ok(await page.locator('main a[href="/writing/marmite-oatmeal"]').count());

    const nativeVideos = publishedWritingItems(contentFiles('writing').map(file => ({ status: 'archive', ...parseContentFile(file).data })), Date.now(), index.videoCompanions);
    const videos = automaticVideoItems(JSON.parse(readFileSync('content/writing-discovery.json', 'utf8')), nativeVideos);
    for (const video of videos) {
      const route = video.url;
      assert.ok(indexUrls.has('https://abvx.xyz' + route), route + ' missing index');
      assert.ok(llms.includes('URL: https://abvx.xyz' + route + '\n'), route + ' missing llms');
      assert.ok(xml.includes('https://abvx.xyz' + route), route + ' missing sitemap');
      await visit(base + route);
      assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), 'https://abvx.xyz' + route);
      const schema = JSON.parse(await page.locator('#jsonld-watch-video').textContent());
      assert.equal(schema['@type'], 'VideoObject');
      assert.equal(schema.uploadDate, video.publishedAt);
      assert.equal(schema.description, video.videoDescription || video.excerpt || video.title);
      assert.equal(await page.locator('main iframe.youtube-embed').count(), 1);
      if (video.videoDescription) assert.ok((await page.locator('.native-writing-article__body').innerText()).includes(video.videoDescription));
      await page.setViewportSize({ width: 390, height: 844 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), route + ' mobile overflow');
      await page.setViewportSize({ width: 1280, height: 900 });
    }
    await visit(base+'/writing');
    const more=page.getByRole('button',{name:'More posts',exact:false});
    // Interaction checks use the rendered row count, avoiding a second feed implementation.
    if(await more.count()) {
      // DOMContentLoaded can precede React hydration on the full runtime feed.
      // Wait for the real click handler before testing the resulting row count.
      await page.waitForFunction(() => {
        const button=document.querySelector('button[aria-controls="more-writing-posts"]');
        return button&&Object.keys(button).some(key=>key.startsWith('__reactProps$')&&typeof button[key]?.onClick==='function');
      });
      const before=await page.locator('.writing-archive-row').count();
      await more.click();
      await page.waitForFunction(count=>document.querySelectorAll('.writing-archive-row').length>count,before);
      const after=await page.locator('.writing-archive-row').count();assert.ok(after>before&&after-before<=30,'More posts batch size');
      await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'More posts mobile overflow');
      await page.setViewportSize({width:1280,height:900});
    }
    // The combined Writing view has a bounded archive; older videos remain in the source filter.
    await visit(base + '/writing?source=youtube');
    const filteredList=JSON.parse(await page.locator('#jsonld-writing-list').textContent());
    for(const element of filteredList.itemListElement) assert.ok(await page.locator('main a').evaluateAll((links,url)=>links.some(a=>a.getAttribute('href')===url),element.item.url),element.item.url+' structured list differs from selected source');
    const youtubeFeed = mergeWritingItems(nativeVideos.filter(item => item.videoUrl).map(item => ({
      source: 'youtube', url: '/writing/' + item.slug, title: item.title,
      publishedAt: item.videoUploadedAt || item.publishedAt || '',
      videoUrl: item.videoUrl, status: item.status, visibility: item.visibility,
    })), JSON.parse(readFileSync('content/writing-discovery.json', 'utf8'))).filter(item => item.source === 'youtube');
    for (const video of visibleWritingItems(youtubeFeed)) assert.ok(await page.locator('main a[href="' + video.url + '"]').count(), video.url + ' missing Writing link');
    const companionId = Object.keys(index.videoRedirects || {})[0];
    const companion = companionId ? findVideoCompanion(nativeVideos, companionId, Date.now(), index.videoRedirects) : undefined;
    if (companion) {
      const id = new URL(companion.videoUrl).searchParams.get('v');
      const redirect = await page.request.get(base + '/writing/videos/' + id, { maxRedirects: 0 });
      assert.equal(redirect.status(), 308);
      assert.ok(redirect.headers().location.endsWith('/writing/' + companion.slug));
    }

    const seriesRoute = '/writing/working-stories';
    assert.ok(indexUrls.has('https://abvx.xyz' + seriesRoute));
    assert.ok(llms.includes('URL: https://abvx.xyz' + seriesRoute + '\n'));
    assert.ok(routes.includes('https://abvx.xyz' + seriesRoute));
    const publicStories = indexedWorkingStories(readWorkingStories(), index);
    const missingStory = await page.request.get(base + '/writing/working-stories/unknown-story-for-qa');
    assert.equal(missingStory.status(), 404, 'unknown Working Story must not return 500');
    const publicStoryUrls = new Set(publicStories.map((story) => 'https://abvx.xyz' + workingStoryPath(story)));
    for (const story of readWorkingStories()) {
      const url = 'https://abvx.xyz' + workingStoryPath(story);
      const visible = publicStoryUrls.has(url);
      assert.equal(indexUrls.has(url), visible, url + ' JSON visibility');
      assert.equal(llms.includes('URL: ' + url + '\n'), visible, url + ' LLM visibility');
      assert.equal(routes.includes(url), visible, url + ' sitemap visibility');
      if (visible) {
        const record = index.items.find((item) => item.canonicalUrl === url);
        for (const field of ['story_id', 'cluster', 'period', 'book', 'source_session', 'source']) assert.ok(!(field in record), field + ' leaked publicly');
        await visit(base + workingStoryPath(story));
        assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), url);
        assert.equal(await page.locator('html').getAttribute('lang'), story.language);
        if (story.coverImage) {
          assert.equal(await page.locator('meta[property="og:image"]').getAttribute('content'), 'https://abvx.xyz' + story.coverImage.src);
          assert.equal(await page.locator('.working-story-body img').count(), 1 + (story.illustrations || []).length);
          for (const width of [320, 390, 768, 1280]) {
            await page.setViewportSize({ width, height: 900 });
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'illustrated Working Story overflow');
            const figure = page.locator('.working-story-body .media-panel--writing').first();
            const layout = await figure.evaluate((element) => ({ width: element.getBoundingClientRect().width, maxHeight: getComputedStyle(element).maxHeight, aspectRatio: getComputedStyle(element).aspectRatio }));
            assert.equal(layout.maxHeight, 'none', 'article media must not use the compact-card height');
            assert.equal(layout.aspectRatio, 'auto', 'article media must preserve original proportions');
            assert.ok(layout.width > Math.min(width - 100, 600), 'article cover must span the reading column');
          }
        }
        if (story.caseStudy) {
          const links = page.locator(`main a[href="${story.caseStudy.url}"]`);
          assert.ok(await links.count());
          for (const link of await links.all()) {
            assert.equal(await link.getAttribute('target'), '_blank');
            assert.equal(await link.getAttribute('rel'), 'noopener noreferrer');
          }
        }
      }
    }
    for (const width of [360, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await visit(base + '/writing');
      assert.equal(await page.locator(`main a[href="${seriesRoute}"]`).count(), 1);
      await page.locator(`main a[href="${seriesRoute}"]`).click();
      await page.waitForURL(base + seriesRoute, { waitUntil: 'domcontentloaded' });
      assert.equal(await page.locator('h1').textContent(), 'Working Stories');
      // Client navigation can render its heading before streamed metadata settles.
      // Still require exactly one canonical, with the destination's exact URL.
      await page.waitForFunction(expected => {
        const links = document.querySelectorAll('link[rel="canonical"]');
        return links.length === 1 && links[0].getAttribute('href') === expected;
      }, 'https://abvx.xyz' + seriesRoute);
      assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), 'https://abvx.xyz' + seriesRoute);
      if (!publicStories.length) assert.ok((await page.locator('main').innerText()).includes(workingSeries.emptyState));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'Working Stories horizontal overflow');
    }
    for (const folder of ['work', 'books', 'series', 'writing']) {
      for (const file of contentFiles(folder)) {
        const { data } = parseContentFile(file);
        const path = data.canonicalPath || `/${folder === 'series' ? 'books' : folder}/${data.slug}`;
        const url = 'https://abvx.xyz' + path;
        if (['private', 'draft'].includes(data.visibility)) {
          assert.ok(!indexUrls.has(url), url + ' leaked non-public content');
          assert.ok(!llms.includes('URL: ' + url + '\n'), url + ' leaked into llms');
        } else {
          assert.ok(indexUrls.has(url), url + ' missing from JSON index');
          assert.ok(llms.includes('URL: ' + url + '\n'), url + ' missing from llms');
        }
      }
    }

    const editorials = JSON.parse(readFileSync('content/editorial/index.json', 'utf8'));
    const sitemapEntries = new Map([...xml.matchAll(/<url>(.*?)<\/url>/gs)].map((match) => {
      const entry = match[1];
      return [entry.match(/<loc>(.*?)<\/loc>/)?.[1], entry.match(/<lastmod>(.*?)<\/lastmod>/)?.[1]];
    }));
    for (const article of editorials) {
      assert.ok(Number.isFinite(Date.parse(article.publishedAt)), article.slug + ' invalid publication date');
      assert.ok(Date.parse(article.updatedAt) >= Date.parse(article.publishedAt), article.slug + ' reversed dates');
      const url = `https://abvx.xyz/editorial/${article.section}/${article.slug}`;
      assert.equal(sitemapEntries.get(url), new Date(article.updatedAt).toISOString(), url + ' stale lastmod');
      const indexed = index.items.find((item) => item.canonicalUrl === url);
      assert.equal(indexed?.updatedAt, article.updatedAt, url + ' stale index date');
    }
    for (const route of ['/about', '/focus']) {
      const sources = editorials.filter((article) => article.section === route.slice(1));
      const latest = Math.max(...sources.map((article) => Date.parse(article.updatedAt)));
      assert.ok(Date.parse(sitemapEntries.get('https://abvx.xyz' + route)) >= latest, route + ' excludes editorial updates');
    }
    const pageMetadata = JSON.parse(readFileSync('content/pages.json', 'utf8'));
    for(const route of ['/ami','/fr/ami','/llmo']) assert.equal(sitemapEntries.get('https://abvx.xyz'+route),new Date(pageMetadata[route].updatedAt).toISOString(),route+' unrelated publication changed lastmod');
    assert.ok(Date.parse(sitemapEntries.get('https://abvx.xyz/about')) >= Date.parse(pageMetadata['/about'].updatedAt), '/about excludes static page updates');
    assert.ok(Date.parse(sitemapEntries.get('https://abvx.xyz/focus')) >= Date.parse(pageMetadata['/focus'].updatedAt), '/focus excludes static page updates');
    for (const width of [375, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await visit(base + '/books');
      const hub = page.locator('main a[href="/toki-pona"]');
      assert.equal(await hub.count(), 1);
      await hub.click();
      await page.waitForURL(base + '/toki-pona', { waitUntil: 'domcontentloaded' });
      for (const path of ['/books/the-strange-case-of-dr-jekyll-and-mr-hyde-in-toki-pona', '/books/stoic-wisdom-toki-pona', '/work/toki-pona-ai-translator']) {
        assert.equal(await page.locator(`main a[href="${path}"]`).count(), 1);
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'Toki Pona horizontal overflow');
    }
    await visit(base);
    assert.ok((await page.title()).startsWith('Marketing, Creative Direction, Product & AI'));
    await checkStaticLocales(page,base);
    console.log(`SEO discovery checks passed: ${routes.length} unique page titles and routes, complete public indexes, editorial dates, localized metadata and mobile/desktop Toki Pona navigation.`);
  } finally {
    await browser.close();
  }
});
