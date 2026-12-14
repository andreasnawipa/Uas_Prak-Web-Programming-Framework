import { expect, test, type Page } from "@playwright/test";

const password = "Rahasia123";

/** Setiap tes memakai akun baru. Pembatasan daftar 5/jam per IP: jalankan ulang setelah server di-restart. */
let account = 0;
const email = `e2e-${Date.now()}@example.test`;

async function signIn(page: Page) {
  if (account++ === 0) {
    await page.goto("/register");
    await page.getByLabel("Nama", { exact: true }).fill("Penguji");
    await page.getByLabel("Email").fill(email);
    await page.locator("#password").fill(password);
    await page.locator("#confirmPassword").fill(password);
    await page.getByRole("button", { name: "Daftar" }).click();
  } else {
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.locator("#password").fill(password);
    await page.getByRole("button", { name: "Masuk" }).click();
  }
  await expect(page).toHaveURL(/dashboard/);
}

test("Scam Scanner: analisis, simpan, lalu muncul di riwayat", async ({ page }) => {
  await signIn(page);
  await page.goto("/scanner");
  await page.getByLabel("Isi pesan").fill("SEGERA kirim kode OTP Anda atau rekening diblokir, klik http://bit.ly/x");
  await page.getByRole("button", { name: "Analisis" }).click();
  await expect(page.getByText("Indikator yang ditemukan")).toBeVisible();
  await page.getByRole("button", { name: "Simpan metadata saja" }).click();
  await page.getByRole("link", { name: "Lihat di riwayat" }).click();
  await expect(page).toHaveURL(/history\/.+/);
});

test("URL Checker: alamat IP ditandai berisiko", async ({ page }) => {
  await signIn(page);
  await page.goto("/url-checker");
  await page.getByLabel("URL", { exact: true }).fill("http://192.168.1.1/login");
  await page.getByRole("button", { name: "Periksa" }).click();
  await expect(page.getByText("Alamat IP sebagai domain")).toBeVisible();
});

test("Challenge: menjawab satu skenario", async ({ page }) => {
  await signIn(page);
  await page.goto("/challenge");
  await page.getByRole("button", { name: "Mulai", exact: true }).first().click();
  await page.getByRole("radio").first().click();
  await page.getByRole("button", { name: "Kirim jawaban" }).click();
  await expect(page.getByRole("button", { name: /Lihat hasil|Skenario berikutnya/ })).toBeVisible();
});

test("Report: laporan dengan bukti terkirim", async ({ page }) => {
  await signIn(page);
  await page.goto("/report");
  const category = page.locator("#categoryId");
  await expect(category.locator("option")).not.toHaveCount(1);
  await category.selectOption({ index: 1 });
  await page.locator("#title").fill("Penipuan undian E2E");
  await page.locator("#description").fill("Saya diminta mentransfer biaya administrasi hadiah.");
  await page.locator("#incidentDate").fill("2026-01-10");
  await page.locator("#evidence").setInputFiles({ name: "bukti.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.7 bukti") });
  await page.getByRole("button", { name: "Kirim laporan" }).click();
  await expect(page.getByText(/Laporan terkirim/)).toBeVisible();
});
