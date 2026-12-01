/**
 * Cloudflare Turnstile verification helper.
 */
export async function verifyTurnstile({ token, secretKey, ip }) {
  // If secretKey is not configured (e.g., local dev without Turnstile keys), skip verification
  if (!secretKey) {
    return { success: true, skipped: true };
  }
  if (!token) {
    return { success: false, error: 'Please complete the spam verification challenge.' };
  }

  try {
    const formData = new FormData();
    formData.append('secret', secretKey);
    formData.append('response', token);
    if (ip) formData.append('remoteip', ip);

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: formData,
    });
    const outcome = await res.json();
    if (!outcome.success) {
      return { success: false, error: 'Spam verification failed. Please try again.' };
    }
    return { success: true };
  } catch {
    return { success: false, error: 'Unable to verify spam challenge.' };
  }
}
