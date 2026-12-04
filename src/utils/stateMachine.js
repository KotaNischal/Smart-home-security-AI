/**
 * State Machine for Home Member Entry / Exit Tracking
 */

// In-memory cooldowns to prevent erratic status toggling
const memberCooldowns = new Map();

/**
 * Evaluates whether a detected registered member should trigger an entry or exit event.
 * @param {Object} member - Member object { id, name, status }
 * @param {Object} camera - Camera info { id, name, zone }
 * @param {number} cooldownSeconds - Debounce cooldown in seconds (default 30)
 * @returns {Object} { shouldTransition: boolean, eventType: string, newStatus: string, reason: string }
 */
export function evaluateMemberStateTransition(member, camera = { zone: 'entrance' }, cooldownSeconds = 30) {
  if (!member || !member.id) {
    return { shouldTransition: false, reason: 'Invalid member' };
  }

  // Only entrance-designated cameras trigger automatic entrance/exit flips
  if (camera.zone && camera.zone !== 'entrance') {
    return {
      shouldTransition: false,
      reason: 'Camera is not in an entrance zone (interior monitoring only)',
    };
  }

  const now = Date.now();
  const lastTransitionTime = memberCooldowns.get(member.id) || 0;
  const elapsedSec = (now - lastTransitionTime) / 1000;

  if (elapsedSec < cooldownSeconds) {
    return {
      shouldTransition: false,
      reason: `Cooldown active (${Math.ceil(cooldownSeconds - elapsedSec)}s remaining)`,
    };
  }

  const currentStatus = member.status || 'OUTSIDE';
  let eventType = '';
  let newStatus = '';

  if (currentStatus === 'OUTSIDE') {
    eventType = 'MEMBER_ENTERED';
    newStatus = 'INSIDE';
  } else {
    eventType = 'MEMBER_EXITED';
    newStatus = 'OUTSIDE';
  }

  // Record timestamp for cooldown
  memberCooldowns.set(member.id, now);

  return {
    shouldTransition: true,
    eventType,
    newStatus,
    reason: `State transitioned from ${currentStatus} to ${newStatus} at ${camera.name || 'Entrance'}`,
  };
}

export function resetMemberCooldown(memberId) {
  if (memberId) {
    memberCooldowns.delete(memberId);
  } else {
    memberCooldowns.clear();
  }
}
