import * as faceapi from 'face-api.js';

// Calculate Euclidean distance between two Float32Array descriptors
export function computeEuclideanDistance(desc1, desc2) {
  return faceapi.euclideanDistance(desc1, desc2);
}

// Convert Euclidean distance (0 to ~1.2) to confidence similarity percentage (0.0 to 1.0)
export function distanceToConfidence(distance) {
  const conf = Math.max(0, Math.min(1, 1 - distance * 1.15));
  return parseFloat(conf.toFixed(2));
}

/**
 * Match a detected face descriptor against the registered face index.
 * @param {Float32Array} queryDescriptor - 128D vector
 * @param {Array} faceProfiles - Array of face profiles from backend
 * @param {number} threshold - Configurable match threshold (e.g. 0.75 similarity)
 */
export function findBestMatch(queryDescriptor, faceProfiles, threshold = 0.75) {
  if (!faceProfiles || faceProfiles.length === 0) {
    return {
      tier: 'unknown',
      name: 'Unknown Person',
      memberId: null,
      confidence: 0.35,
      distance: 1.0,
      category: 'unknown',
      profilePhoto: null,
    };
  }

  let best = {
    distance: 999.0,
    profile: null,
  };

  const queryVec = queryDescriptor instanceof Float32Array
    ? queryDescriptor
    : new Float32Array(queryDescriptor);

  for (const p of faceProfiles) {
    if (!p.embedding || p.embedding.length !== 128) continue;
    const targetVec = new Float32Array(p.embedding);
    const dist = faceapi.euclideanDistance(queryVec, targetVec);

    if (dist < best.distance) {
      best.distance = dist;
      best.profile = p;
    }
  }

  const confidence = distanceToConfidence(best.distance);

  // Use configured threshold for confirmed match
  const strongCutoff = Math.max(0.8, threshold);
  const possibleCutoff = Math.max(0.65, threshold - 0.12);

  if (confidence >= strongCutoff && best.distance <= 0.45) {
    return {
      tier: 'strong',
      name: best.profile.personName,
      memberId: best.profile.memberId,
      confidence,
      distance: best.distance,
      category: best.profile.category || 'family',
      profilePhoto: best.profile.sourceImage || '',
      profile: best.profile,
    };
  } else if (confidence >= possibleCutoff && best.distance <= 0.55) {
    return {
      tier: 'possible',
      name: best.profile.personName,
      memberId: best.profile.memberId,
      confidence,
      distance: best.distance,
      category: best.profile.category || 'family',
      profilePhoto: best.profile.sourceImage || '',
      profile: best.profile,
    };
  } else {
    return {
      tier: 'unknown',
      name: 'Unknown Person',
      memberId: null,
      confidence,
      distance: best.distance,
      category: 'unknown',
      profilePhoto: null,
      profile: null,
    };
  }
}

/**
 * Capture high-resolution snapshot frame from video element with security watermark
 */
export function captureVideoSnapshot(videoElement, label = 'SECURITY CAPTURE') {
  if (!videoElement) return null;

  try {
    const canvas = document.createElement('canvas');
    canvas.width = videoElement.videoWidth || 640;
    canvas.height = videoElement.videoHeight || 480;
    const ctx = canvas.getContext('2d');

    // Draw video frame
    ctx.drawImage(videoElement, 0, 0, canvas.width, canvas.height);

    // Draw dark luxury watermark banner at bottom
    const bannerHeight = 36;
    ctx.fillStyle = 'rgba(10, 10, 15, 0.85)';
    ctx.fillRect(0, canvas.height - bannerHeight, canvas.width, bannerHeight);

    // Add timestamp & label text
    ctx.fillStyle = '#f0f0f5';
    ctx.font = 'bold 13px Inter, sans-serif';
    ctx.fillText(`🛡️ HOMEGUARD AI — ${label}`, 12, canvas.height - 13);

    const timeStr = new Date().toLocaleString();
    ctx.fillStyle = 'rgba(240, 240, 245, 0.7)';
    ctx.font = '12px Inter, sans-serif';
    const textWidth = ctx.measureText(timeStr).width;
    ctx.fillText(timeStr, canvas.width - textWidth - 12, canvas.height - 13);

    return canvas.toDataURL('image/jpeg', 0.92);
  } catch (err) {
    console.error('Failed to capture video snapshot:', err);
    return null;
  }
}
