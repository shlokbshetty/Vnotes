import crypto from 'crypto';
import { expect, Page, test } from '@playwright/test';

const BACKEND_BASE_URL = 'http://localhost:3001';
const TEST_JWT_SECRET =
  process.env.JWT_SECRET || 'playwright-e2e-test-secret-minimum-32-chars-long';

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function createTestJwt(userId: string, email: string): string {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      sub: `google-${userId}`,
      user_id: userId,
      email,
      iat: now,
      exp: now + 3600,
      iss: 'vnotes-backend',
      jti: crypto.randomUUID(),
    })
  );
  const signature = base64UrlEncode(
    crypto.createHmac('sha256', TEST_JWT_SECRET).update(`${header}.${payload}`).digest()
  );
  return `${header}.${payload}.${signature}`;
}

async function openSidebarIfCollapsed(page: Page): Promise<void> {
  const menuBtn = page.getByTestId('side-nav-menu-button');
  if (await menuBtn.isVisible()) {
    const expanded = await menuBtn.getAttribute('aria-expanded');
    if (expanded !== 'true') {
      await menuBtn.click();
    }
  }
}

test.describe('VNotes Core User Flows', () => {
  test('renders landing page, loads backend pricing tiers, and persists theme toggle', async ({
    page,
  }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: /pricing/i }).first()).toBeVisible();

    await page
      .getByRole('link', { name: /pricing/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/pricing/);
    await expect(page.getByTestId('pricing-cards-grid')).toBeVisible();
    await expect(page.getByTestId('pricing-comparison')).toBeVisible();

    const htmlEl = page.locator('html');
    const initialTheme = await htmlEl.getAttribute('data-theme');

    await openSidebarIfCollapsed(page);
    await page.getByRole('button', { name: /switch to (light|dark) mode/i }).click();
    const toggledTheme = await htmlEl.getAttribute('data-theme');
    expect(toggledTheme).not.toBe(initialTheme);

    await page.reload();
    await expect(page.getByTestId('pricing-cards-grid')).toBeVisible();
    expect(await htmlEl.getAttribute('data-theme')).toBe(toggledTheme);
  });

  test('redirects unauthenticated users from protected routes to login page', async ({ page }) => {
    await page.goto('/library');
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole('button', { name: /sign in with google/i })).toBeVisible();

    await page.goto('/settings');
    await expect(page).toHaveURL(/\/login/);
  });

  test('supports authenticated library browsing, editor tabs, share modal, settings, and help', async ({
    page,
    request,
  }) => {
    const userId = `pw-user-${Date.now()}`;
    const email = `${userId}@vnotes.test`;
    const token = createTestJwt(userId, email);
    const wavBytes = Buffer.from(
      'RIFF\x24\x00\x00\x00WAVEfmt \x10\x00\x00\x00data\x00\x00',
      'binary'
    );

    const uploadRes = await request.post(`${BACKEND_BASE_URL}/api/recordings/upload`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      multipart: {
        file: {
          name: 'pw-sync-notes.wav',
          mimeType: 'audio/wav',
          buffer: wavBytes,
        },
      },
    });
    expect(uploadRes.status()).toBe(201);
    const uploaded = await uploadRes.json();
    const recordingId = uploaded.data.id as string;

    try {
      await page.addInitScript(
        ({ sessionToken, user }) => {
          window.localStorage.setItem('vnotes_session_token', sessionToken);
          window.localStorage.setItem('vnotes_user_data', JSON.stringify(user));
        },
        {
          sessionToken: token,
          user: {
            user_id: userId,
            email,
            name: 'Playwright Tester',
          },
        }
      );

      await page.goto('/library');
      const item = page.getByTestId(`recording-list-item-${recordingId}`);
      await expect(item).toBeVisible();
      await item.click();

      await expect(page.getByTestId('waveform-player')).toBeVisible();
      await expect(
        page.getByRole('heading', { level: 1, name: /pw-sync-notes\.wav/i })
      ).toBeVisible();

      // Switch editor tabs
      await page.getByRole('button', { name: 'Transcript' }).click();
      await page.getByRole('button', { name: 'Insights' }).click();
      await expect(page.getByText('AI Executive Summary')).toBeVisible();

      // Open and close Share & Export modal
      await page.getByRole('button', { name: 'Share' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.getByRole('button', { name: 'Close modal' }).click();
      await expect(page.getByRole('dialog')).toBeHidden();

      // Settings page
      await openSidebarIfCollapsed(page);
      await page.getByTestId('nav-link-settings').click();
      await expect(page).toHaveURL(/\/settings/);
      await page.getByLabel('User Name').fill('Playwright Tester');
      await page.getByRole('button', { name: /save settings/i }).click();
      await expect(page.getByText(/settings saved successfully/i)).toBeVisible();

      // Help page
      await openSidebarIfCollapsed(page);
      await page.getByTestId('nav-link-help').click();
      await expect(page).toHaveURL(/\/help/);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    } finally {
      await request.delete(`${BACKEND_BASE_URL}/api/recordings/${recordingId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
    }
  });

  test('supports public legal pages, email registration, dashboard quotas, and feedback', async ({
    page,
  }) => {
    await page.goto('/about');
    await expect(page.getByRole('heading', { level: 1, name: /spoken thoughts/i })).toBeVisible();

    await page.goto('/privacy');
    await expect(page.getByRole('heading', { level: 1, name: /Privacy Policy/i })).toBeVisible();

    await page.goto('/terms');
    await expect(page.getByRole('heading', { level: 1, name: /Terms of Service/i })).toBeVisible();

    const uniqueEmail = `e2e-${Date.now()}@example.com`;
    await page.goto('/register');
    await page.getByLabel(/full name/i).fill('E2E Registered User');
    await page.getByLabel(/email address/i).fill(uniqueEmail);
    await page.getByLabel(/^password/i).fill('StrongPass123!');
    await page.getByLabel(/confirm password/i).fill('StrongPass123!');
    await page.getByRole('button', { name: /create account/i }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(
      page.getByRole('heading', { level: 1, name: /E2E Registered User/i })
    ).toBeVisible();
    await expect(page.getByText('Get started with VNotes')).toBeVisible();
    await expect(page.getByText('0 / 50')).toBeVisible();

    await page.goto('/help');
    await page.getByRole('button', { name: /Report Bug or Send Feedback/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByLabel(/message/i).fill('Phase 3 E2E feedback verification works!');
    await page.getByRole('button', { name: /Submit Feedback/i }).click();
    await expect(page.getByText(/Thank you for your feedback/i)).toBeVisible();
  });

  test('renders 404 recovery page and stays responsive on mobile viewports', async ({ page }) => {
    await page.goto('/non-existent-vnotes-route');
    await expect(page.getByText('404 Not Found')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: /couldn't be found/i })).toBeVisible();
    await page.getByRole('link', { name: 'Go home' }).click();
    await expect(page).toHaveURL(/\/$/);

    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/welcome');
    const landingOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2
    );
    expect(landingOverflow).toBe(false);

    await page.goto('/login');
    const loginOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2
    );
    expect(loginOverflow).toBe(false);
  });
});
