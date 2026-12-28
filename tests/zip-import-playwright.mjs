import { chromium } from "playwright";
import { stat } from "node:fs/promises";

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const failures = [];

try {
  page.on("pageerror", error => failures.push(error.message));
  await page.goto("http://127.0.0.1:8000/tests/zip-import-smoke.html", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Selbsttest starten" }).click();
  await page.waitForFunction(() => {
    const items = [...document.querySelectorAll("#results li")];
    return items.length >= 6 || items.some(item => item.textContent.startsWith("TESTABBRUCH:"));
  }, null, { timeout: 30000 });

  const results = await page.locator("#results li").allTextContents();
  for (const result of results) console.log(result);

  const expected = [
    "ZIP wird eingelesen",
    "Java-Dateien trotz Syntaxfehler",
    "Actor-Klasse erkannt",
    "World-Klasse erkannt",
    "Startvoraussetzungen für kompilierte Projekte erkannt",
    "Binärdatei gespeichert",
    "Java-Datei bearbeitet und gespeichert",
    "Datei außerhalb Szenario-Wurzel ignoriert"
  ];
  for (const label of expected) {
    if (!results.some(result => result.startsWith("BESTANDEN: " + label))) {
      throw new Error("Fehlender oder fehlgeschlagener Test: " + label);
    }
  }
  if (results.some(result => result.startsWith("FEHLER:") || result.startsWith("TESTABBRUCH:"))) {
    throw new Error("Der Browser-Selbsttest meldet mindestens einen Fehler.");
  }
  const frame = page.frameLocator("#ide");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    frame.locator("#downloadProject").click()
  ]);
  const fileInfo = await stat(await download.path());
  if (fileInfo.size <= 0) throw new Error("Der ZIP-Export ist leer.");
  console.log("BESTANDEN: Projekt-ZIP exportiert (" + fileInfo.size + " Bytes).");
  if (failures.length) throw new Error("Browser-JavaScript-Fehler: " + failures.join("; "));
  console.log("Alle 9 ZIP-Import-/Editor-Tests bestanden.");
} finally {
  await browser.close();
}
