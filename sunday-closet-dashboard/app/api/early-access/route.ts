import { NextResponse } from 'next/server';
import { getGoogleSheetsClient, getSpreadsheetId } from '@/lib/googleSheets';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Cache-Control': 'no-store',
};

export interface EarlyAccessConfig {
  dropName: string;
  scheduledAt: string;
  earlyAccessActive: boolean;
  earlyAccessOpensAt: string;
  earlyAccessClosesAt: string;
  skus: string[];
  updatedAt: string;
}

const DEFAULT_CONFIG: EarlyAccessConfig = {
  dropName: 'Próximo Drop Sunday',
  scheduledAt: '',
  earlyAccessActive: false,
  earlyAccessOpensAt: '',
  earlyAccessClosesAt: '',
  skus: [],
  updatedAt: '',
};

export function isEarlyAccessWindowOpen(config: EarlyAccessConfig, nowMs = Date.now()): boolean {
  if (!config || !config.earlyAccessActive) return false;
  if (!config.earlyAccessOpensAt || !config.earlyAccessClosesAt) return false;
  const openMs = new Date(config.earlyAccessOpensAt).getTime();
  const closeMs = new Date(config.earlyAccessClosesAt).getTime();
  if (Number.isNaN(openMs) || Number.isNaN(closeMs)) return false;
  return nowMs >= openMs && nowMs <= closeMs;
}

export async function readEarlyAccessConfigFromSheets(): Promise<EarlyAccessConfig> {
  const spreadsheetId = getSpreadsheetId();
  const clientEmail = process.env.GOOGLE_CLIENT_EMAIL || '';
  if (!spreadsheetId || !clientEmail) return DEFAULT_CONFIG;

  try {
    const sheets = getGoogleSheetsClient();
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: 'Config!B1',
    });
    const raw = res?.data?.values?.[0]?.[0];
    if (raw) {
      const parsed = JSON.parse(String(raw));
      return {
        ...DEFAULT_CONFIG,
        ...parsed,
        skus: Array.isArray(parsed.skus) ? parsed.skus : [],
      };
    }
  } catch {
    // Config tab or B1 might not exist yet
  }
  return DEFAULT_CONFIG;
}

async function saveEarlyAccessConfigToSheets(config: EarlyAccessConfig): Promise<void> {
  const spreadsheetId = getSpreadsheetId();
  const clientEmail = process.env.GOOGLE_CLIENT_EMAIL || '';
  const privateKey = process.env.GOOGLE_PRIVATE_KEY || '';
  if (!spreadsheetId || !clientEmail || !privateKey) {
    throw new Error('Credenciales de Google Sheets no configuradas en el servidor.');
  }

  const sheets = getGoogleSheetsClient();

  try {
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: 'Config!B1',
      valueInputOption: 'RAW',
      requestBody: { values: [[JSON.stringify(config)]] },
    });
  } catch {
    // Create Config tab if it doesn't exist yet
    try {
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId,
        requestBody: {
          requests: [{ addSheet: { properties: { title: 'Config' } } }],
        },
      });
    } catch {
      // Tab might already exist
    }
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: 'Config!B1',
      valueInputOption: 'RAW',
      requestBody: { values: [[JSON.stringify(config)]] },
    });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 200, headers: corsHeaders });
}

export async function GET() {
  try {
    const config = await readEarlyAccessConfigFromSheets();
    return NextResponse.json(
      {
        success: true,
        config,
        isWindowActive: isEarlyAccessWindowOpen(config),
      },
      { status: 200, headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Error consultando configuración de acceso anticipado' },
      { status: 500, headers: corsHeaders }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const existing = await readEarlyAccessConfigFromSheets();

    const dropName =
      body.dropName !== undefined ? String(body.dropName).trim() : existing.dropName;
    const scheduledAt =
      body.scheduledAt !== undefined ? String(body.scheduledAt).trim() : existing.scheduledAt;
    const skus: string[] = Array.isArray(body.skus)
      ? body.skus.map((s: any) => String(s).trim()).filter(Boolean)
      : existing.skus;

    let earlyAccessActive =
      typeof body.earlyAccessActive === 'boolean'
        ? body.earlyAccessActive
        : existing.earlyAccessActive;
    let earlyAccessOpensAt = existing.earlyAccessOpensAt;
    let earlyAccessClosesAt = existing.earlyAccessClosesAt;

    if (body.action === 'activate_now') {
      const now = Date.now();
      earlyAccessActive = true;
      earlyAccessOpensAt = new Date(now).toISOString();
      earlyAccessClosesAt = new Date(now + 2 * 60 * 60 * 1000).toISOString();
    } else if (body.action === 'close_now') {
      earlyAccessActive = false;
    } else if (body.earlyAccessOpensAt && body.earlyAccessClosesAt) {
      earlyAccessOpensAt = String(body.earlyAccessOpensAt);
      earlyAccessClosesAt = String(body.earlyAccessClosesAt);
    } else if (scheduledAt) {
      const schedMs = new Date(scheduledAt).getTime();
      if (!Number.isNaN(schedMs)) {
        earlyAccessOpensAt = new Date(schedMs - 2 * 60 * 60 * 1000).toISOString();
        earlyAccessClosesAt = new Date(schedMs).toISOString();
      }
    }

    const updatedConfig: EarlyAccessConfig = {
      dropName: dropName || 'Próximo Drop Sunday',
      scheduledAt,
      earlyAccessActive,
      earlyAccessOpensAt,
      earlyAccessClosesAt,
      skus,
      updatedAt: new Date().toISOString(),
    };

    await saveEarlyAccessConfigToSheets(updatedConfig);

    return NextResponse.json(
      {
        success: true,
        config: updatedConfig,
        isWindowActive: isEarlyAccessWindowOpen(updatedConfig),
      },
      { status: 200, headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Error guardando configuración de acceso anticipado' },
      { status: 500, headers: corsHeaders }
    );
  }
}
