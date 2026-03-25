# Social Media Analytics Dashboard

A comprehensive analytics dashboard for monitoring Instagram, Facebook, LinkedIn, and YouTube performance metrics.

## 📊 Features

- **Multi-Platform Support**: Track metrics from Instagram, Facebook, LinkedIn, and YouTube
- **Real-Time Metrics**: Followers, engagement, reach, impressions, and more
- **Interactive Charts**: Engagement trends, demographics, traffic sources, retention curves
- **Comparison Mode**: Compare two posts or same post across different date ranges
- **Date Picker**: Filter data by custom date ranges
- **PDF Export**: Generate PDF reports of your analytics
- **Responsive Design**: Works on desktop and mobile devices

## 🎨 Design

- **Color Scheme**: White, Orange (#FF6B00), Black (#1A1A1A)
- **Typography**: Inter font family
- **Modern UI**: Glassmorphism effects, micro-animations, responsive layout

## 📁 Project Structure

```
prime venture/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── env.js
│   │   ├── routes/
│   │   │   ├── index.js
│   │   │   ├── instagram.js
│   │   │   ├── facebook.js
│   │   │   ├── linkedin.js
│   │   │   └── youtube.js
│   │   ├── services/
│   │   │   ├── instagramService.js
│   │   │   ├── facebookService.js
│   │   │   ├── linkedinService.js
│   │   │   └── youtubeService.js
│   │   └── server.js
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   ├── css/
│   │   └── styles.css
│   ├── js/
│   │   ├── api.js
│   │   ├── charts.js
│   │   └── dashboard.js
│   └── index.html
│
└── README.md
```

## 🚀 Getting Started

### Prerequisites

- Node.js 18+ installed
- API credentials for each platform (see below)

### Backend Setup

1. Navigate to the backend folder:
   ```bash
   cd backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create a `.env` file by copying the example:
   ```bash
   cp .env.example .env
   ```

4. Add your API credentials to the `.env` file

5. Start the server:
   ```bash
   npm run dev
   ```

   Server runs on `http://localhost:3001`

### Frontend Setup

Simply open `frontend/index.html` in your browser, or use a local server:

```bash
cd frontend
npx serve .
```

## 🔑 API Credentials Required

### Meta (Instagram & Facebook)
1. Go to [developers.facebook.com](https://developers.facebook.com)
2. Create a new app
3. Add Instagram Graph API and Pages API
4. Generate an access token
5. Get your Instagram Business Account ID and Facebook Page ID

### LinkedIn
1. Go to [developer.linkedin.com](https://developer.linkedin.com)
2. Create an application
3. Request Marketing API access
4. Get your Organization ID

### YouTube
1. Go to [console.cloud.google.com](https://console.cloud.google.com)
2. Create a project
3. Enable YouTube Data API v3 and YouTube Analytics API
4. Create API key and OAuth 2.0 credentials
5. Get your Channel ID

## 📊 Available Metrics

### Instagram
- Followers, Reach, Impressions
- Likes, Comments, Saves, Shares
- Story Navigation (Forward, Back, Exit)
- Audience Demographics (Age, Gender, Location)
- Reels: Avg Watch Time, Replays

### Facebook
- Page Likes, Followers, Views
- Reactions Breakdown (Like, Love, Haha, Wow, Sad, Angry)
- Video Views (3s, 30s, Organic, Paid)
- Post Engagement, Reach, Impressions

### LinkedIn
- Followers, Page Views
- Demographics by: Job Function, Seniority, Industry, Company Size, Location
- Post Impressions, Clicks, Engagement Rate

### YouTube
- Subscribers, Views, Watch Time
- Audience Retention Curves
- Traffic Sources (20+ types)
- Device Types, Demographics, Geography

## 🛠️ Tech Stack

- **Backend**: Node.js, Express
- **Frontend**: HTML5, CSS3, JavaScript
- **Charts**: Chart.js
- **Date Picker**: Flatpickr
- **PDF Export**: jsPDF + html2canvas

## 📄 License

MIT License
