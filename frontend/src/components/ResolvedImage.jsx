import React, { useEffect, useState } from "react";
import { getStoredFile } from "../services/fileService";
import { resolveAssetUrl } from "../utils/formatting";

/**
 * Renders an image from either a public asset path, external/data URL, or an IndexedDB fileId.
 */
export default function ResolvedImage({ src, fileId, alt = "", className = "", ...props }) {
  const [resolvedSrc, setResolvedSrc] = useState(() => resolveAssetUrl(src));

  useEffect(() => {
    let active = true;
    if (fileId) {
      getStoredFile(fileId)
        .then((record) => {
          if (active && record?.dataUrl) {
            setResolvedSrc(record.dataUrl);
          } else if (active) {
            setResolvedSrc(resolveAssetUrl(src));
          }
        })
        .catch(() => {
          if (active) setResolvedSrc(resolveAssetUrl(src));
        });
    } else {
      setResolvedSrc(resolveAssetUrl(src));
    }
    return () => {
      active = false;
    };
  }, [src, fileId]);

  if (!resolvedSrc) return null;

  return <img src={resolvedSrc} alt={alt} className={className} {...props} />;
}
