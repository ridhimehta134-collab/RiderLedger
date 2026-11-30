# RiderLedger

**Your workday, in your words.**

RiderLedger is a voice-first workday and earnings tracker designed for India's multi-platform gig workers.

It helps delivery partners, bike-taxi drivers, couriers and other independent workers record earnings, expenses, completed work and waiting time in one place.

## Features

- Voice and typed workday updates
- English and Hindi command handling
- Earnings and expense tracking
- Delivery, ride, trip and job records
- Waiting-time tracking
- Work-related incident logging
- Daily workday summary
- Platform-wise comparison of recorded earnings
- Editable records and CSV export

## Technology

- React
- Vite
- Browser Speech Recognition API
- Browser localStorage
- Docker and Docker Compose
- Vercel deployment

## Run locally with Docker

### Prerequisites

Install Docker Desktop with Docker Compose.

### Clone the repository

```bash
git clone https://github.com/ridhimehta134-collab/RiderLedger.git
cd RiderLedger
```

### Start the application

```bash
docker compose up --build
```

Once the container is running, open:

http://localhost:8080

## Live Demo

https://rider-ledger-sigma.vercel.app

## Important implementation notes

- No external AI API key is required to run the current prototype.
- Voice recognition depends on browser support and microphone permissions.
- Typed input is available as a fallback.
- Records are stored locally in the browser using localStorage.
- The prototype does not currently connect to gig-platform accounts or automatically verify payouts.
- Incident logging records information locally; it does not submit complaints to platforms.
- Records are not synchronised across devices.

## Project Purpose

RiderLedger aims to make everyday work records easier to capture, review and understand for India's growing gig workforce.
