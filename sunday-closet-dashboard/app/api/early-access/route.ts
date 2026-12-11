import { NextResponse } from 'next/server';
import {
  EarlyAccessConfig,
  isEarlyAccessWindowOpen,
  readEarlyAccessConfigFromSheets,
  saveEarlyAccessConfigToSheets,
} from '@/lib/earlyAccessConfig';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Cache-Control': 'no-store',
};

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
      // If naive YYYY-MM-DDTHH:mm without timezone, assume America/Mexico_City (-06:00)
      const hasTimezone = /([zZ]|[+-]\d{2}:\d{2})$/.test(scheduledAt);
      const normalizedSched = hasTimezone ? scheduledAt : `${scheduledAt}:00-06:00`;
      const schedMs = new Date(normalizedSched).getTime();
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
