# CampusOne – University Academic Portal

CampusOne is a web-based academic portal developed for the Department of Information Technology at Dr. Babasaheb Ambedkar Technological University (DBATU), Lonere.

The project aims to bring commonly used academic resources and department-related information into one place. Instead of searching through different platforms or relying entirely on shared messages and documents, students and faculty can access relevant academic resources through a single portal.

## Features

- **Role-based access:** Separate interfaces for students, faculty and super administrators.
- **Notices:** A central place for department announcements and updates.
- **Faculty Notes:** Access to academic notes and learning materials.
- **Question Papers:** A collection of previous examination papers.
- **Student Directory:** Access to student directory information.
- **Faculty Directory:** Information about department faculty.
- **Mini Tools:** Useful academic utilities and calculators.
- **Resource Repository:** A central location for academic resources.
- **User Management:** Administrative functionality for managing portal users.

## Technology Stack

| Technology | Purpose |
|---|---|
| Next.js | Web application framework |
| React | User interface |
| TypeScript | Application development |
| Tailwind CSS | Styling |
| Supabase | Database and authentication |
| Lucide React | Interface icons |
| Vercel | Deployment |

## Project Structure

```text
CampusOne/
├── public/                 # Static assets
├── scripts/                # Utility scripts
├── src/
│   ├── app/                # Application pages and API routes
│   ├── components/         # Reusable UI components
│   ├── lib/                # Shared utilities and configuration
│   └── middleware.ts       # Request middleware
├── supabase/
│   └── migrations/         # Database migration files
├── tests/                  # Project tests
├── .env.example            # Environment variable template
├── package.json            # Dependencies and scripts
└── README.md
```

## Getting Started

### Prerequisites

- Node.js
- npm
- Git
- A Supabase project with the required database configuration

### Installation

Clone the repository:

```bash
git clone https://github.com/AnasRinde/Campus-One.git
```

Move into the project directory:

```bash
cd Campus-One
```

Install dependencies:

```bash
npm install
```

### Environment Configuration

Create a `.env.local` file in the project root and configure the required Supabase environment variables using the names provided in `.env.example`.

Do not commit `.env.local` or expose private Supabase credentials.

### Run Locally

Start the development server:

```bash
npm run dev
```

Open the following address in your browser:

```text
http://localhost:3000
```

### Production Build

To create a production build:

```bash
npm run build
```

To run the production build locally:

```bash
npm run start
```

## Deployment

The project is deployed using Vercel.

Live application: https://campusone-dbatu.vercel.app/

Deployment requires the appropriate environment variables and database configuration.

## Database

CampusOne uses Supabase for its backend services.

Database migration files are maintained in:

```text
supabase/migrations/
```

These files contain the database schema and access-control configuration used by the application.

## Project Information

**Project:** CampusOne – University Academic Portal  
**Department:** Information Technology  
**University:** Dr. Babasaheb Ambedkar Technological University, Lonere  
**Degree:** Bachelor of Technology (B.Tech)  
**Academic Year:** 2026–27

## Author

**Anas Rinde**  
B.Tech – Information Technology  
DBATU, Lonere