import { chromium, type Browser, type Page } from "playwright";
import * as cheerio from "cheerio";

export interface ScrapeProgress {
  status: "starting" | "login" | "navigating" | "extracting" | "saving" | "complete" | "error" | "warning";
  message: string;
  moduleTitle?: string;
  contentCount?: number;
}

export interface ExtractedContent {
  moduleTitle: string;
  items: {
    title: string;
    body: string;
    sourceUrl: string;
  }[];
}

interface BlackboardCredentials {
  username: string;
  password: string;
}

/**
 * Scrape Blackboard course content using Playwright.
 * Yields progress events as it works through the course.
 */
export async function* scrapeBlackboard(
  courseUrl: string,
  credentials?: BlackboardCredentials
): AsyncGenerator<ScrapeProgress | { status: "content"; data: ExtractedContent }> {
  let browser: Browser | null = null;

  try {
    yield { status: "starting", message: "Launching browser..." };

    browser = await chromium.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });

    const context = await browser.newContext({
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    });

    const page = await context.newPage();
    page.setDefaultTimeout(30000);

    // Step 1: Login if credentials provided
    if (credentials?.username && credentials?.password) {
      yield { status: "login", message: "Logging in to Blackboard..." };

      await page.goto(courseUrl, { waitUntil: "domcontentloaded" });

      // Wait for login form — handle common Blackboard login patterns
      const loginSelectors = [
        "#user_id", // Standard Blackboard
        'input[name="username"]',
        'input[name="j_username"]',
        "#username",
      ];

      let loggedIn = false;
      for (const selector of loginSelectors) {
        const field = await page.$(selector);
        if (field) {
          await field.fill(credentials.username);

          // Find password field
          const passwordSelectors = [
            "#password",
            'input[name="password"]',
            'input[name="j_password"]',
            'input[type="password"]',
          ];
          for (const pwSel of passwordSelectors) {
            const pwField = await page.$(pwSel);
            if (pwField) {
              await pwField.fill(credentials.password);
              break;
            }
          }

          // Submit
          const submitSelectors = [
            "#entry-login",
            'input[type="submit"]',
            'button[type="submit"]',
            ".login-button",
          ];
          for (const subSel of submitSelectors) {
            const submitBtn = await page.$(subSel);
            if (submitBtn) {
              await submitBtn.click();
              break;
            }
          }

          await page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 15000 }).catch(() => {});
          loggedIn = true;
          break;
        }
      }

      // Check for CAPTCHA or MFA
      const pageContent = await page.content();
      if (pageContent.includes("captcha") || pageContent.includes("CAPTCHA")) {
        yield {
          status: "warning",
          message: "CAPTCHA detected. Try the manual upload option instead.",
        };
        return;
      }

      if (pageContent.includes("two-factor") || pageContent.includes("2fa") || pageContent.includes("verification code")) {
        yield {
          status: "warning",
          message: "Multi-factor authentication required. Try the manual upload option instead.",
        };
        return;
      }

      if (!loggedIn) {
        yield { status: "warning", message: "Could not find login form. The page may require a different login method." };
      } else {
        yield { status: "login", message: "Login successful." };
      }
    } else {
      // Navigate directly (public or already authenticated via SSO cookies)
      await page.goto(courseUrl, { waitUntil: "domcontentloaded" });
    }

    // Step 2: Find course content/modules
    yield { status: "navigating", message: "Scanning course structure..." };

    // Look for content areas — common Blackboard patterns
    const moduleLinks = await findModuleLinks(page);

    if (moduleLinks.length === 0) {
      // Try extracting content from the current page directly
      yield { status: "extracting", message: "No modules found. Extracting content from current page..." };
      const content = await extractPageContent(page);
      if (content.items.length > 0) {
        yield { status: "content", data: content };
        yield {
          status: "complete",
          message: `Extracted ${content.items.length} content items from the page.`,
          contentCount: content.items.length,
        };
      } else {
        yield { status: "warning", message: "No extractable content found on this page." };
      }
      return;
    }

    yield {
      status: "navigating",
      message: `Found ${moduleLinks.length} content areas.`,
    };

    // Step 3: Extract content from each module
    let totalItems = 0;
    for (const link of moduleLinks) {
      yield {
        status: "extracting",
        message: `Extracting: ${link.title}...`,
        moduleTitle: link.title,
      };

      try {
        await page.goto(link.url, { waitUntil: "domcontentloaded" });
        await page.waitForTimeout(1000); // Allow dynamic content to load

        const content = await extractPageContent(page, link.title);
        totalItems += content.items.length;

        if (content.items.length > 0) {
          yield { status: "content", data: content };
          yield {
            status: "extracting",
            message: `Extracted ${content.items.length} items from "${link.title}".`,
            moduleTitle: link.title,
          };
        }
      } catch (err) {
        yield {
          status: "warning",
          message: `Failed to extract "${link.title}": ${err instanceof Error ? err.message : "Unknown error"}`,
        };
      }
    }

    yield {
      status: "complete",
      message: `Scraping complete. Extracted ${totalItems} content items from ${moduleLinks.length} modules.`,
      contentCount: totalItems,
    };
  } catch (err) {
    yield {
      status: "error",
      message: err instanceof Error ? err.message : "Scraping failed",
    };
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}

/** Find module/content area links on a Blackboard course page */
async function findModuleLinks(page: Page): Promise<{ title: string; url: string }[]> {
  const html = await page.content();
  const $ = cheerio.load(html);
  const links: { title: string; url: string }[] = [];
  const baseUrl = new URL(page.url()).origin;

  // Blackboard Ultra content areas
  $('a[href*="/content/"], a[href*="/listContent/"], a[href*="/courseMenu/"]').each((_, el) => {
    const href = $(el).attr("href");
    const title = $(el).text().trim();
    if (href && title && title.length > 1) {
      const url = href.startsWith("http") ? href : `${baseUrl}${href}`;
      links.push({ title, url });
    }
  });

  // Course menu items (sidebar nav)
  if (links.length === 0) {
    $("#courseMenuPalette_contents a, .courseMenu a, [id*='courseMenu'] a").each((_, el) => {
      const href = $(el).attr("href");
      const title = $(el).text().trim();
      if (href && title && !title.includes("Announcements") && !title.includes("My Grades")) {
        const url = href.startsWith("http") ? href : `${baseUrl}${href}`;
        links.push({ title, url });
      }
    });
  }

  // Deduplicate by URL
  const seen = new Set<string>();
  return links.filter((l) => {
    if (seen.has(l.url)) return false;
    seen.add(l.url);
    return true;
  });
}

/** Extract readable content from a Blackboard page */
async function extractPageContent(page: Page, defaultTitle?: string): Promise<ExtractedContent> {
  const html = await page.content();
  const $ = cheerio.load(html);
  const items: ExtractedContent["items"] = [];
  const pageUrl = page.url();

  // Remove navigation, scripts, styles
  $("script, style, nav, header, footer, #courseMenuPalette_contents, .courseMenu").remove();

  // Look for content items (Blackboard content list items)
  const contentSelectors = [
    ".contentListItem",
    "#content_listContainer li",
    ".liItem",
    '[id^="contentListItem"]',
  ];

  for (const selector of contentSelectors) {
    $(selector).each((_, el) => {
      const $el = $(el);
      const title = $el.find("h3, h4, .item a span, .detailsLabel").first().text().trim()
        || $el.find("a").first().text().trim();
      const body = cleanText($el.find(".details, .vtbegenerated, .read").text());

      if (title && body && body.length > 20) {
        items.push({ title, body, sourceUrl: pageUrl });
      }
    });
  }

  // If no structured content found, extract the main content area
  if (items.length === 0) {
    const mainContent = $("#containerdiv, #content, .container, main, #contentPanel")
      .first()
      .text();
    const cleaned = cleanText(mainContent);

    if (cleaned.length > 50) {
      items.push({
        title: defaultTitle || "Page Content",
        body: cleaned,
        sourceUrl: pageUrl,
      });
    }
  }

  return {
    moduleTitle: defaultTitle || "Course Content",
    items,
  };
}

/** Clean extracted text */
function cleanText(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
