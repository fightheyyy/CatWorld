require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });

module.exports = {
  JWT_SECRET: process.env.JWT_SECRET || 'catchat_secret_key_change_in_production',
  PORT: process.env.PORT || 3000,
  LLM: {
    provider: process.env.GAUZ_LLM_PROVIDER || 'anthropic',
    apiBase: process.env.GAUZ_LLM_API_BASE || 'https://api.anthropic.com',
    apiKey: process.env.GAUZ_LLM_API_KEY || '',
    model: process.env.GAUZ_LLM_MODEL || 'claude-sonnet-4-20250514',
  },
};
