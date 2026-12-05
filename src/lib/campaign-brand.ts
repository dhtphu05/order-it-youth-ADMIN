export const FUNDRAISER_NAME = "Gây quỹ XTN 2027";
export const CAMPAIGN_NAME = "Dệt Nắng Miền Quế";
export const CAMPAIGN_LOGO_SRC = "/campaign/xtn-2027-logo.webp";

export function campaignLabel(label: string): string {
  return label.replace(/\b(?:order[\s_-]+)?it[\s_-]+youth\b/gi, FUNDRAISER_NAME);
}
