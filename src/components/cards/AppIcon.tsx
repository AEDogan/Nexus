import { AppWindow } from 'lucide-react';

interface AppIconProps {
  name: string;
  icon: string;
  type?: string;
  customUrl?: string;
  iconDataUrl?: string;
  size?: number;
  className?: string;
}

// İkon kuralı (25.11.2026, kullanıcı kararı):
// 1. Kısayolun Windows'tan çıkarılan kendi ikonu (iconDataUrl) veya yüklenen görsel
// 2. Klasör kartı → klasör ikonu (kartın türüne göre: type 'project')
// 3. Çalışma grubu → NEXUS grup ikonu (type 'group')
// 4. Hiçbiri yoksa sade varsayılan ikon. Ada göre tahmin ve marka logosu YOK.

// NEXUS'un kendi çalışma grubu ikonu (marka logosu değil)
const WorkgroupIcon: React.FC<{ size: number }> = ({ size }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="drop-shadow-md transition-transform group-hover:scale-105 shrink-0"
  >
    <rect width="64" height="64" rx="14" fill="#0f172a" />
    {/* Layer 1 (bottom) */}
    <path
      d="M32 46L14 36L32 26L50 36L32 46Z"
      fill="#0f766e"
      opacity="0.8"
    />
    {/* Layer 2 (middle) */}
    <path
      d="M32 38L14 28L32 18L50 28L32 38Z"
      fill="#14b8a6"
      opacity="0.9"
    />
    {/* Layer 3 (top glowing) */}
    <path
      d="M32 30L14 20L32 10L50 20L32 30Z"
      fill="#2dd4bf"
    />
    <circle cx="32" cy="20" r="3" fill="#ffffff" />
  </svg>
);

const WindowsFolderIcon: React.FC<{ size: number }> = ({ size }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 48 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="drop-shadow-md transition-transform group-hover:scale-105 shrink-0"
  >
    <path fill="#FFA000" d="M40 12H22l-4-4H8C5.8 8 4 9.8 4 12v24c0 2.2 1.8 4 4 4h32c2.2 0 4-1.8 4-4V16c0-2.2-1.8-4-4-4z" />
    <path fill="#FFCA28" d="M40 14H8c-1.1 0-2 .9-2 2v20c0 1.1.9 2 2 2h32c1.1 0 2-.9 2-2V16c0-1.1-.9-2-2-2z" />
    <path fill="#FFE082" d="M42 20H6v16c0 1.1.9 2 2 2h32c1.1 0 2-.9 2-2V20z" />
  </svg>
);

const isDummyIcon = (url?: string | null): boolean => {
  if (!url || typeof url !== 'string') return false;
  if (url.startsWith('data:image/') && url.length < 500) return true;
  return url.length >= 700 && url.length <= 850 && url.includes('ACAAAAAgCAYAAABz');
};

const isSafeImageSource = (url?: string | null): boolean => {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (isDummyIcon(trimmed)) return false;
  return (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('file://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://')
  );
};

export const AppIcon: React.FC<AppIconProps> = ({ 
  name, 
  icon, 
  type,
  customUrl, 
  iconDataUrl, 
  size = 32,
  className = ''
}) => {
  // 1. Real native Windows icon (base64) or uploaded image
  const candidate = (iconDataUrl && isSafeImageSource(iconDataUrl))
    ? iconDataUrl
    : (customUrl && isSafeImageSource(customUrl))
      ? customUrl
      : (icon && isSafeImageSource(icon))
        ? icon
        : null;
  const imageSource = candidate ? candidate.trim() : null;

  if (imageSource) {
    return (
      <img
        src={imageSource}
        alt={name}
        className={`object-contain drop-shadow-md transition-transform group-hover:scale-105 shrink-0 ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  // 2. Klasör
  if (type === 'project' || icon === 'Folder' || icon === 'FolderGit2' || icon === 'project') {
    return <WindowsFolderIcon size={size} />;
  }

  // 3. Çalışma grubu
  if (type === 'group' || icon === 'Layers' || icon === 'Workgroup') {
    return <WorkgroupIcon size={size} />;
  }

  // 4. Varsayılan
  return (
    <AppWindow
      size={Math.max(16, size - 4)}
      className={`text-teal-600 transition-transform group-hover:scale-105 shrink-0 ${className}`}
      aria-label={name}
    />
  );
};
