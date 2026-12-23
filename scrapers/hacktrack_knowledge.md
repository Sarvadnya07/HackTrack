# HackTrack Knowledge Base: Pune-Enhanced Edition

## 1. Project Overview

HackTrack is a developer opportunity intelligence platform that discovers, aggregates, analyzes, and recommends developer opportunities globally and locally. This knowledge base describes the **Pune-enhanced version** – a hyper‑local adaptation that deeply integrates the unique characteristics of Pune’s tech ecosystem.

Pune (the *Oxford of the East*) is home to 300+ engineering colleges, thousands of startups, major IT parks (Hinjewadi, Magarpatta, Kharadi), and vibrant developer communities. The platform continuously collects information about:

- Hackathons
- Coding competitions
- Tech workshops
- Developer meetups
- Internships
- Research competitions
- Tech conferences

from both global sources (Devpost, Kaggle, HackerEarth, Eventbrite, Meetup) and **Pune‑specific sources** (college portals, Indian ticketing platforms, local Telegram groups, etc.). HackTrack solves the fragmentation problem by centralising all opportunities and providing personalised recommendations to Pune’s developers, students, and researchers.

---

## 2. Key Platform Goals

**Primary objectives (with Pune context):**

- Centralise developer opportunities relevant to Pune.
- Automate discovery from local and Indian sources.
- Provide intelligent insights (local popularity, commute convenience).
- Recommend events based on skills, location (area), and college/workplace.
- Track deadlines and participation, with reminders in IST.
- Surface both global and hyper‑local opportunities.

**Target users in Pune:**

- Students from 300+ engineering colleges (COEP, VIT, PICT, MIT‑WPU, SPPU, etc.)
- Developers and tech professionals in IT parks (Hinjewadi, Magarpatta, etc.)
- Researchers at universities and research labs
- Tech communities (Pune Tech Meetup, Pune Linux User Group, etc.)

---

## 3. High‑Level Architecture

The architecture remains the same, but all components are tuned for Pune’s data and scale. The diagram below incorporates Pune‑specific data sources and processing.

```
                +-------------------------------------+
                |         Data Sources                |
                | Global: Devpost, Kaggle, Meetup     |
                | Pune: College portals, Townscript,  |
                |       Telegram groups, Insider.in   |
                +------------------+------------------+
                                   |
                                   v
                        +----------------------+
                        |    Scraper Fleet     |
                        | (Distributed workers |
                        |  with Playwright,     |
                        |  BeautifulSoup, OCR)  |
                        +-----------+----------+
                                    |
                                    v
                           +------------------+
                           | Message Queue    |
                           | Kafka / RabbitMQ |
                           +--------+---------+
                                    |
                                    v
                         +-------------------------+
                         |   Processing Workers    |
                         | (Deduplication,         |
                         |  classification,        |
                         |  localisation,          |
                         |  popularity scoring)    |
                         +------------+------------+
                                      |
                +---------------------+---------------------+
                |                                           |
                v                                           v
      +-------------------------+                +----------------------+
      |     PostgreSQL          |                |   Elasticsearch      |
      | Event Store (Pune‑      |                | Search Engine with   |
      |  enriched schema)       |                | geo and area filters |
      +------------+------------+                +----------------------+
                   |
                   v
          +-------------------+
          | API Layer         |
          | FastAPI / Node    |
          +--------+----------+
                   |
                   v
          +-------------------+
          | Frontend App      |
          | React / NextJS    |
          | with Pune map     |
          +-------------------+
```

---

## 4. Core Platform Modules (Pune‑Integrated)

1. **Scraping System** – Discovers events from global and Pune sources.
2. **Data Pipeline** – Cleans, normalises, and deduplicates data; adds Pune‑specific fields.
3. **Event Intelligence Engine** – Computes local popularity, commute convenience, difficulty, etc.
4. **Recommendation Engine** – Personalised suggestions using skills, location, college/workplace, commute preferences.
5. **Search Engine** – Advanced filtering by area, pincode, college, online/offline.
6. **Notification System** – Alerts via WhatsApp, Telegram, email, push, with IST timing.
7. **Analytics System** – Insights on Pune’s tech event trends, popular organisers, etc.

---

## 5. Pune‑Specific Data Sources

In addition to global platforms, HackTrack‑Pune continuously monitors:

### 5.1 College & University Portals
- Individual college websites: COEP, VIT, PICT, MIT‑WPU, SPPU, etc.
- Departmental pages (computer science, IT, electronics).
- Placement cell announcements.
- RSS feeds from college event calendars.

### 5.2 Indian Event Aggregators & Ticketing Platforms
- **Townscript** – widely used for workshops, hackathons.
- **Insider.in** – conferences, tech talks.
- **Explara** – college fests, workshops.
- **Paytm Insider** – events section.
- **BookMyShow** – sometimes lists tech events.

### 5.3 Local Meetup Groups & Communities
- **Meetup.com** – Pune Tech Meetup, Pune ReactJS, Pune Data Science, etc.
- **Telegram channels** – “Pune Hackers”, “Pune Developers”, college‑specific groups (with permission).
- **Facebook groups** – “Pune Programming Community”, “Pune IT Professionals”.
- **LinkedIn Events** – search by location “Pune”.

### 5.4 Company‑Specific Listings
- Careers pages of Persistent Systems, Infosys, TCS, Mindtree, etc.
- Coding challenges on HackerRank for Work, HackerEarth Recruit.

### 5.5 Co‑working Spaces & Incubators
- 91Springboard, WeWork, Innov8 event calendars.
- CIIE, Venture Center, SINE IIT Bombay outreach events in Pune.

### 5.6 Government & National Initiatives
- Smart India Hackathon (local rounds at Pune colleges).
- NASSCOM events in Pune.
- Startup India meetups.

### 5.7 Local Media & Event Calendars
- Pune Mirror, Pune Times, MyPune.Pune.News.
- Instagram pages like “What’s Hot Pune”.

---

## 6. Scraping Architecture (Pune Enhancements)

### 6.1 Technologies
- **Scrapy** – for high‑performance crawling of stable sites.
- **Playwright** – for dynamic pages (college calendars, JavaScript‑heavy portals).
- **BeautifulSoup** – for lightweight HTML parsing.
- **Selenium** – fallback for complex interactions.
- **Tesseract OCR** – to extract text from event posters (flyers on social media).

### 6.2 Handling Indian Website Nuances
- **Date parsing**: Use `dateparser` with locale support (`hi`, `mr`, `en-IN`). Convert formats like “२२ जानेवारी २०२६” or “22/01/2026” to ISO.
- **Currency normalisation**: Extract prize pools in INR (e.g., “₹50,000”, “50K INR”) and store as integer INR; also convert to USD via forex API.
- **Language translation**: For Marathi/Hindi descriptions, use Google Translate API or IndicTrans2 to generate English tags.

### 6.3 Anti‑Bot Avoidance for Indian Sites
- Rotating proxies from Indian ISPs.
- Random user agents (Indian locale).
- Respect `robots.txt` and add delays.
- Headless browsers for dynamic content.

### 6.4 Social Media Integration
- Telegram: Use Telethon client to monitor public channels (with admin permission).
- Facebook/Instagram: Use official Graph API where possible.

---

## 7. Event Data Model (Pune‑Enhanced)

```json
{
  "event_id": "uuid",
  "title": "AI Hackathon 2026",
  "description": "Build AI solutions for healthcare...",
  "organizer": "COEP CSI Chapter",
  "start_date": "2026-09-01T09:00:00+05:30",
  "deadline": "2026-08-15T23:59:59+05:30",
  "location": {
    "venue": "COEP, Shivajinagar",
    "area": "Shivajinagar",
    "city": "Pune",
    "pincode": "411005",
    "landmark": "Near Pune Station",
    "coordinates": { "lat": 18.5295, "lng": 73.8563 }
  },
  "online": false,
  "prize_pool_inr": 50000,
  "prize_pool_usd": 650,
  "event_type": "hackathon",
  "tags": ["AI", "Healthcare", "Python"],
  "difficulty": "intermediate",
  "registration_link": "https://...",
  "source_platform": "college_website",
  "college_name": "COEP",
  "is_public": true,
  "local_popularity": 0.85,
  "commute_info": {
    "from_hinjewadi_60min": true,
    "from_kothrud_30min": true
  }
}
```

**Key additions:**
- `area`, `pincode` – granular location.
- `college_name` – if hosted by a college.
- `prize_pool_inr`, `prize_pool_usd`.
- `local_popularity` – score 0‑1.
- `commute_info` – pre‑computed travel feasibility from major areas.

---

## 8. ETL Data Pipeline

### 8.1 Stages
1. **Raw scraped data** – stored temporarily in object storage.
2. **Cleaning** – remove HTML, trim whitespace, fix encoding.
3. **Normalisation** – dates → ISO, currency → INR, location → structured.
4. **Deduplication** – fuzzy matching on title, organiser, date (using `rapidfuzz`). Example: same event on college site and Townscript merged.
5. **Tagging & Classification** – add domain tags (AI, Web, etc.).
6. **Pune‑specific enrichment** – add area, pincode (via reverse geocoding from coordinates), compute local popularity.
7. **Storage** – insert into PostgreSQL and index in Elasticsearch.

### 8.2 Duplicate Detection
- Match on `(title_fuzzy, organiser, start_date)` with tolerance.
- Use `rapidfuzz` ratio > 85%.

---

## 9. Event Classification

### 9.1 Tagging Methods
- **Keyword‑based**: e.g., “TensorFlow” → AI, “Solidity” → Blockchain.
- **Embedding similarity**: Use `sentence-transformers` to compare description with tag embeddings.
- **Transformer classifier**: Fine‑tuned BERT model for domain classification (AI/ML, Web, Cybersecurity, etc.).

### 9.2 Difficulty Calibration
- Beginner: events targeting college freshmen, basic workshops.
- Intermediate: hackathons requiring coding experience.
- Advanced: research competitions, high‑prize challenges.
- Adjust based on past participant levels in Pune.

---

## 10. Event Intelligence Engine (Pune Metrics)

### 10.1 Local Popularity Score
Factors:
- Mentions in Pune Telegram/WhatsApp groups (counts from monitored channels).
- Registrations on local platforms (Townscript, Insider.in) – if public.
- Organiser reputation (college clubs, Persistent Systems, etc.).
- Historical attendance for recurring events (e.g., annual fests).

Formula:
```
local_popularity = 0.3 * local_mentions_norm + 0.3 * local_registrations_norm + 0.2 * organizer_score + 0.2 * historical_attendance_norm
```

### 10.2 Commute Convenience
- For each event, compute travel time from major Pune localities (Hinjewadi, Kothrud, Shivajinagar, etc.) using Google Maps Distance Matrix API or OSRM.
- Store a boolean flag: “within 60 minutes from Hinjewadi”, etc.
- Also compute a **convenience score** for a given user based on their home/work location.

### 10.3 Difficulty Score
- Combination of prize pool, organiser reputation, domain complexity, and target audience.
- Normalised to beginner/intermediate/advanced.

### 10.4 Resume Impact Score
- High for prestigious competitions (e.g., Smart India Hackathon finalist, international hackathons with large prize).
- Weighted by local recognition (e.g., Persistent’s internal hackathon may have high local value).

### 10.5 Deadline Urgency
```
urgency = min(1, 1 / max(1, days_remaining))
```

---

## 11. Recommendation Engine (Pune Personalisation)

### 11.1 User Profile
```json
{
  "user_id": "uuid",
  "skills": ["Python", "Machine Learning"],
  "interests": ["AI", "Hackathons"],
  "experience_level": "intermediate",
  "location": {
    "area": "Kothrud",
    "college": "COEP",  // if student
    "workplace": "Hinjewadi Phase 2"  // optional
  },
  "commute_preferences": ["bus", "metro"],
  "max_commute_minutes": 60,
  "past_events": ["event_id1", "event_id2"]
}
```

### 11.2 Scoring Features
- **Skill match**: cosine similarity between user skills and event tags.
- **Location match**: event area == user area → +0.2.
- **College affinity**: user college == event college → +0.15.
- **Commute feasibility**: if estimated travel time ≤ max_commute → +0.1; else −0.2.
- **Local popularity**.
- **Deadline urgency**.
- **Difficulty alignment**: difference between user experience level and event difficulty.

### 11.3 Ranking
- Use XGBoost model trained on historical interaction data (clicks, registrations) from Pune users.
- Features include all above.
- Alternatively, simple weighted sum for cold start.

---

## 12. Search Engine

### 12.1 Elasticsearch Index
Fields:
- `title`, `description` (text)
- `tags` (keyword)
- `area` (keyword)
- `pincode` (keyword)
- `college_name` (keyword)
- `start_date` (date)
- `deadline` (date)
- `prize_pool_inr` (float)
- `location` (geo_point)
- `online` (boolean)

### 12.2 Query Examples
- “AI hackathons in Hinjewadi under ₹1 lakh”
- “Workshops near Kothrud this weekend”
- “Events within 5 km of COEP”

### 12.3 Filters
- By area dropdown (Hinjewadi, Kothrud, Shivajinagar, etc.)
- By college name
- By date range
- By online/offline

---

## 13. Map‑Based Discovery (Pune)

### 13.1 Interactive Map
- **Base**: OpenStreetMap with Pune boundaries.
- **Overlays**:
  - IT parks (Hinjewadi Phase 1‑3, Magarpatta, Kharadi)
  - Colleges (COEP, VIT, PICT, etc.)
  - Pune Metro stations
  - Major bus stops (PMPML)
- **Clustering**: Use Leaflet.markercluster for dense areas.

### 13.2 Radius Search with Public Transport
- User picks a location (home, college, workplace) and radius (km) or travel time.
- Backend calculates isochrones using OSRM or Valhalla and returns events within that polygon.

### 13.3 Area‑Based Filters
Dropdown with major Pune areas:
- Hinjewadi, Kothrud, Shivajinagar, Viman Nagar, Baner, Aundh, Magarpatta, Kharadi, Camp, Deccan, Swargate, Pimpri, Chinchwad, etc.

---

## 14. Notification System

### 14.1 Channels
- **WhatsApp** – via WhatsApp Business API (or Telegram for groups). Users can opt‑in to receive personalised event alerts.
- **Telegram Bot** – push notifications with event details and registration links.
- **Email** – weekly digest, deadline reminders.
- **Push notifications** – via mobile app (future).

### 14.2 Triggers
- New event matching user’s interests and location.
- Deadline approaching (24h, 7d).
- Trending events in user’s area.
- Local workshops this weekend.

### 14.3 Localised Timing
- All times in IST. Notifications scheduled for appropriate hours (9 AM – 9 PM).

---

## 15. Database Design (Pune Extensions)

### 15.1 Events Table
```sql
CREATE TABLE events (
    id UUID PRIMARY KEY,
    title TEXT,
    description TEXT,
    organizer TEXT,
    start_date TIMESTAMPTZ,
    deadline TIMESTAMPTZ,
    venue TEXT,
    area TEXT,
    city TEXT DEFAULT 'Pune',
    pincode TEXT,
    coordinates GEOGRAPHY(POINT),
    online BOOLEAN,
    prize_pool_inr INTEGER,
    prize_pool_usd INTEGER,
    event_type TEXT,
    tags TEXT[],
    difficulty TEXT,
    registration_link TEXT,
    source_platform TEXT,
    college_name TEXT,
    local_popularity FLOAT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 15.2 Users Table
```sql
CREATE TABLE users (
    id UUID PRIMARY KEY,
    name TEXT,
    email TEXT UNIQUE,
    skills TEXT[],
    interests TEXT[],
    experience_level TEXT,
    area TEXT,
    college_name TEXT,
    workplace_area TEXT,
    max_commute_minutes INTEGER,
    commute_prefs TEXT[]
);
```

### 15.3 Event Participation
```sql
CREATE TABLE event_participation (
    user_id UUID REFERENCES users(id),
    event_id UUID REFERENCES events(id),
    status TEXT, -- 'interested', 'registered', 'attended'
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

---

## 16. Backend API (FastAPI)

### 16.1 Example Endpoints
- `GET /api/events` – list events with filters (area, tags, date, prize, etc.)
- `GET /api/events/{id}` – details
- `GET /api/recommendations` – personalised for logged‑in user
- `POST /api/users/preferences` – update profile
- `GET /api/areas` – list Pune areas
- `GET /api/colleges` – list Pune colleges

### 16.2 Response Format
```json
{
  "events": [
    {
      "title": "AI Hackathon",
      "area": "Shivajinagar",
      "deadline": "2026-09-01T00:00:00+05:30",
      "local_popularity": 0.9,
      "commute_from_user": 25  // minutes
    }
  ]
}
```

---

## 17. Frontend Stack

- **Framework**: Next.js (React)
- **Styling**: TailwindCSS
- **Components**:
  - `EventCard` – shows title, area, date, popularity badge.
  - `EventList` – infinite scroll with filters.
  - `SearchFilters` – dropdowns for area, tags, date, prize.
  - `RecommendationPanel` – personalised list.
  - `MapView` – Leaflet map with markers, clustering, and area overlay.
  - `UserProfile` – manage skills, location, commute preferences.

---

## 18. Performance Optimisation

- **Caching**: Redis for frequent queries (event lists, popular events).
- **CDN**: Serve static assets via Cloudflare.
- **Database indexing**: On `area`, `tags`, `start_date`, `coordinates` (for geo queries).
- **Horizontal scaling**: Scraper workers, API servers behind load balancer (NGINX).

---

## 19. Security

- **JWT authentication** for API.
- **OAuth** (Google, GitHub) for login.
- **HTTPS** everywhere.
- **Rate limiting** on API endpoints.
- **Input validation** (Pydantic models).
- **Data privacy** – comply with Indian IT Act; store personal data in India (AWS Mumbai region if possible).

---

## 20. Deployment

- **Containerisation**: Docker for all services.
- **Orchestration**: Kubernetes (GKE / EKS / AKS) or Docker Swarm for simplicity.
- **CI/CD**: GitHub Actions (test, build, deploy).
- **Cloud**: AWS (Mumbai region) or any provider with India presence.

---

## 21. Testing

- **Scraper tests**: Validate extraction from a sample of Pune college sites.
- **API tests**: Pytest with FastAPI TestClient.
- **Data pipeline tests**: Verify deduplication and normalisation.
- **Frontend tests**: Jest + React Testing Library.
- **End‑to‑end**: Playwright to simulate user flows (search, filter, view map).

---

## 22. Repository Structure

```
hacktrack-pune/
├── scrapers/
│   ├── global/          # Devpost, Kaggle, etc.
│   ├── pune/             # College sites, Townscript, Telegram
│   └── utils/            # Proxies, user agents, date parsing
├── pipelines/
│   ├── cleaning/
│   ├── deduplication/
│   ├── classification/
│   └── enrichment/       # Pune area, popularity
├── backend/
│   ├── api/
│   ├── models/
│   └── services/         # recommendation, search
├── recommender/
│   ├── features/
│   └── models/
├── search/
│   └── elasticsearch/    # mappings, queries
├── frontend/
│   ├── components/
│   ├── pages/
│   └── styles/
├── infrastructure/
│   ├── docker/
│   ├── k8s/
│   └── terraform/
├── docs/
└── tests/
```

---

## 23. Future Extensions (Pune Roadmap)

### 23.1 AI Assistant
- Chatbot that suggests events based on conversation.
- Example: “I’m a web developer in Kothrud looking for weekend workshops” → lists relevant events.

### 23.2 Team Matching
- Match developers in Pune for hackathons based on skills and location.
- “Find teammates for the upcoming AI Hackathon in Hinjewadi.”

### 23.3 Skill Gap Analysis
- Analyse trending skills in Pune job market and recommend events to bridge gaps.

### 23.4 Browser Extension
- Detect hackathon announcements while browsing and add to HackTrack.

### 23.5 Mobile App
- React Native app with push notifications, map view, and offline access.

### 23.6 College Fest Calendar
- Aggregate annual tech fests (MindSpark, Regatta, etc.) and send reminders.

### 23.7 Internship & Placement Alerts
- Track coding challenges and internship drives from Pune companies.

### 23.8 Pune Metro Integration
- Show real‑time metro schedules for event travel.

---

By integrating these Pune‑centric enhancements, HackTrack becomes an indispensable tool for Pune’s developer community, offering hyper‑local relevance while retaining global reach. This knowledge base serves as the blueprint for development, operations, and future growth.