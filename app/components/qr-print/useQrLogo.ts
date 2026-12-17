import { useEffect, useState } from 'react';
import { BRAND_LOGOS } from '@/lib/brandLogos';

interface CompanySettingsResponse {
  logo?: string;
}

async function normalizeLogo(source: string): Promise<string> {
  const image = new Image();
  image.src = source;
  await image.decode();

  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 192;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available.');

  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';

  const maximumWidth = 152;
  const maximumHeight = 152;
  const scale = Math.min(maximumWidth / image.naturalWidth, maximumHeight / image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  context.drawImage(image, (192 - width) / 2, (192 - height) / 2, width, height);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('The logo could not be prepared.');
  return URL.createObjectURL(blob);
}

export function useQrLogo() {
  const [logoSrc, setLogoSrc] = useState('');
  const [usesCompanyLogo, setUsesCompanyLogo] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let objectUrl = '';

    const loadLogo = async () => {
      let source = `${window.location.origin}${BRAND_LOGOS.primary}`;
      let companyLogo = false;

      try {
        const response = await fetch('/api/company-settings');
        if (response.ok) {
          const settings = await response.json() as CompanySettingsResponse;
          if (settings.logo?.startsWith('data:image/')) {
            source = settings.logo;
            companyLogo = true;
          }
        }
      } catch {
        // The corporate fallback below remains available offline or on API failure.
      }

      try {
        objectUrl = await normalizeLogo(source);
      } catch {
        if (companyLogo) {
          objectUrl = await normalizeLogo(`${window.location.origin}${BRAND_LOGOS.primary}`);
          companyLogo = false;
        }
      }

      if (!cancelled && objectUrl) {
        setLogoSrc(objectUrl);
        setUsesCompanyLogo(companyLogo);
      }
    };

    void loadLogo();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, []);

  return { logoSrc, usesCompanyLogo };
}
