import { useState } from 'react';
import { getAppColor } from '../constants';

const fallback = (name, size, style) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: '25%',
      background: getAppColor(name),
      flexShrink: 0,
      ...style,
    }}
  />
);

const iconCache = new Map();

export default function AppIcon({ name, size = 20, style = {} }) {
  const [error, setError] = useState(() => !name || iconCache.get(name) === false);

  if (error || !name) return fallback(name, size, style);

  return (
    <img
      src={`/api/app-icon/${encodeURIComponent(name)}`}
      alt={name}
      onError={() => {
        iconCache.set(name, false);
        setError(true);
      }}
      style={{
        width: size,
        height: size,
        borderRadius: '25%',
        objectFit: 'cover',
        flexShrink: 0,
        ...style,
      }}
    />
  );
}
