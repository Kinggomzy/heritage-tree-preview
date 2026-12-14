/** Checks every hour, during the Indian day, for Shradh reminders that have become due. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.SHRADH_REMINDERS === 'off') return;
  const run = async () => {
    const hour = new Date(Date.now() + 5.5 * 3_600_000).getUTCHours();
    if (hour < 7 || hour > 20) return;
    try {
      const { sendShradhReminders } = await import('./lib/shradh/reminders');
      await sendShradhReminders();
    } catch (error) {
      console.error('Shradh reminder run failed', error);
    }
  };
  setTimeout(run, 60_000).unref();
  setInterval(run, 3_600_000).unref();
}
