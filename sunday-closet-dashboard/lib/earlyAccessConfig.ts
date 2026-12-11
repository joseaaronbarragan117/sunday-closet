import { getGoogleSheetsClient, getSpreadsheetId } from '@/lib/googleSheets';

export interface EarlyAccessConfig {
  dropName: string;
  scheduledAt: string;
  earlyAccessActive: boolean;
  earlyAccessOpensAt: string;
  earlyAccessClosesAt: string;
  skus: string[];
  updatedAt: string;
}

export const DEFAULT_EARLY_ACCESS_CONFIG: EarlyAccessConfig = {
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
  if (!spreadsheetId || !clientEmail) return DEFAULT_EARLY_ACCESS_CONFIG;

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
        ...DEFAULT_EARLY_ACCESS_CONFIG,
        ...parsed,
        skus: Array.isArray(parsed.skus) ? parsed.skus : [],
      };
    }
  } catch {
    // Config tab or B1 might not exist yet
  }
  return DEFAULT_EARLY_ACCESS_CONFIG;
}

export async function saveEarlyAccessConfigToSheets(config: EarlyAccessConfig): Promise<void> {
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
