/** The preview has no CMS, so every page falls back to the text written into the page itself. */
export const getPayload = async () => ({
  find: async () => ({ docs: [] }),
});
export default {};
