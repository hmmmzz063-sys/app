import { NextResponse } from "next/server";

function getAppsScriptUrl() {
  const url = process.env.APPS_SCRIPT_URL;
  if (!url) {
    throw new Error("APPS_SCRIPT_URL belum diatur di environment server.");
  }
  return url;
}

function getAppsScriptApiKey() {
  const apiKey = process.env.APPS_SCRIPT_API_KEY || process.env.API_KEY;
  if (!apiKey) {
    throw new Error("APPS_SCRIPT_API_KEY (atau API_KEY) belum diatur di environment server.");
  }
  return apiKey;
}

async function readUpstream(response: Response, handler: "doGet" | "doPost") {
  const body = await response.text();
  let result: unknown;
  try {
    result = JSON.parse(body);
  } catch {
    if (response.headers.get("content-type")?.includes("text/html") || /^\s*</.test(body)) {
      if (new RegExp(`Fungsi skrip tidak ditemukan:\\s*${handler}`, "i").test(body)) {
        throw new Error(
          `Apps Script tidak menemukan ${handler}. Pastikan Code.gs berisi fungsi ${handler}, simpan, lalu deploy sebagai versi baru.`,
        );
      }
      throw new Error(
        "Apps Script mengembalikan halaman HTML, bukan JSON. Periksa URL deployment /exec, akses Web app, dan versi deployment.",
      );
    }
    throw new Error("Apps Script mengembalikan respons yang bukan JSON valid.");
  }

  if (
    !response.ok ||
    !result ||
    typeof result !== "object" ||
    !("success" in result) ||
    result.success !== true
  ) {
    const message =
      result && typeof result === "object" && "error" in result
        ? String(result.error)
        : "Apps Script mengembalikan respons yang tidak valid.";
    throw new Error(message);
  }
  return result;
}

export async function GET() {
  try {
    const url = new URL(getAppsScriptUrl());
    url.searchParams.set("key", getAppsScriptApiKey());
    const response = await fetch(url, { cache: "no-store" });
    const result = await readUpstream(response, "doGet");
    return NextResponse.json(result);
  } catch (error) {
    console.error("Tidak dapat membaca tugas dari Apps Script:", error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Gagal membaca spreadsheet." },
      { status: 502 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, error: "Request body tidak valid." },
        { status: 400 },
      );
    }
    const response = await fetch(getAppsScriptUrl(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, apiKey: getAppsScriptApiKey() }),
      cache: "no-store",
    });
    const result = await readUpstream(response, "doPost");
    return NextResponse.json(result);
  } catch (error) {
    console.error("Tidak dapat menyimpan tugas ke Apps Script:", error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Gagal menyimpan ke spreadsheet." },
      { status: 502 },
    );
  }
}
