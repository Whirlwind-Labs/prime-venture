const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

module.exports = {
  // Server
  PORT: process.env.PORT || 3001,

  // Meta (Instagram & Facebook)
  META_ACCESS_TOKEN: process.env.META_ACCESS_TOKEN,
  INSTAGRAM_BUSINESS_ACCOUNT_ID: process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID,
  FACEBOOK_PAGE_ID: process.env.FACEBOOK_PAGE_ID,

  // LinkedIn
  LINKEDIN_ACCESS_TOKEN: process.env.LINKEDIN_ACCESS_TOKEN,
  LINKEDIN_ORGANIZATION_ID: process.env.LINKEDIN_ORGANIZATION_ID,
  LINKEDIN_CLIENT_ID: process.env.LINKEDIN_CLIENT_ID,
  LINKEDIN_CLIENT_SECRET: process.env.LINKEDIN_CLIENT_SECRET,
  LINKEDIN_REFRESH_TOKEN: process.env.LINKEDIN_REFRESH_TOKEN,

  // YouTube
  YOUTUBE_API_KEY: process.env.YOUTUBE_API_KEY,
  YOUTUBE_CHANNEL_ID: process.env.YOUTUBE_CHANNEL_ID,
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
  GOOGLE_REFRESH_TOKEN: process.env.GOOGLE_REFRESH_TOKEN,

  // Captivate FM (Podcast Analytics)
  CAPTIVATE_USER_ID: process.env.CAPTIVATE_USER_ID,
  CAPTIVATE_API_KEY: process.env.CAPTIVATE_API_KEY,

  // X (Twitter)
  twitter: {
    bearerToken: process.env.TWITTER_BEARER_TOKEN,
    apiKey: process.env.TWITTER_API_KEY,
    apiSecret: process.env.TWITTER_API_SECRET,
    accessToken: process.env.TWITTER_ACCESS_TOKEN,
    accessTokenSecret: process.env.TWITTER_ACCESS_TOKEN_SECRET
  },

  // API Base URLs
  META_API_URL: 'https://graph.facebook.com/v18.0',
  LINKEDIN_API_URL: 'https://api.linkedin.com/rest',
  YOUTUBE_API_URL: 'https://www.googleapis.com/youtube/v3',
  YOUTUBE_ANALYTICS_URL: 'https://youtubeanalytics.googleapis.com/v2',
  TWITTER_API_URL: 'https://api.twitter.com/2'
};

