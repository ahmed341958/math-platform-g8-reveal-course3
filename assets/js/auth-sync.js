// Local score log helper (swap for Firebase/Supabase when ready)
window.AuthSync = { getScores: () => JSON.parse(localStorage.getItem('mathPlatformScores') || '[]') };
