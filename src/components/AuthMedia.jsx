import { useEffect, useState } from 'react';
import { fetchAuthMediaBlob, needsAuthMedia } from '../utils/media';

function useAuthMediaUrl(src) {
  const [resolvedUrl, setResolvedUrl] = useState(() => (needsAuthMedia(src) ? '' : src || ''));

  useEffect(() => {
    if (!src || !needsAuthMedia(src)) {
      return;
    }

    const controller = new AbortController();
    let objectUrl = '';

    fetchAuthMediaBlob(src, controller.signal)
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        setResolvedUrl(objectUrl);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setResolvedUrl('');
        }
      });

    return () => {
      controller.abort();
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [src]);

  return needsAuthMedia(src) ? resolvedUrl : src || '';
}

export function AuthImage({ src, alt = '', ...props }) {
  const url = useAuthMediaUrl(src);
  if (!url) return null;
  return <img src={url} alt={alt} {...props} />;
}

export function AuthVideo({ src, ...props }) {
  const url = useAuthMediaUrl(src);
  if (!url) return null;
  return <video src={url} {...props} />;
}
