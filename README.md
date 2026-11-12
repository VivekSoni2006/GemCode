# GemCode

GemCode is a collaborative coding platform that brings AI-assisted
backend development and real-time communication together.

The idea behind it is simple: make it easier for developers to work on
projects, discuss their work, and get help generating backend code.
GemCode uses Google's Gemini API to turn natural-language instructions
into Express.js backend code, while Socket.io supports real-time chat
and Web Containers provide a browser-based development environment.

## Features

-   **AI-assisted backend generation:** Ask the Gemini-powered assistant
    to generate Express.js backend code from your requirements.
-   **Real-time chat:** Communicate with collaborators using Socket.io.
-   **In-browser development:** Use Web Containers to work with code in
    the browser.
-   **Full-stack application:** Built with React, Node.js, Express, and
    MongoDB.

## Tech Stack

  Technology          How it is used
  ------------------- ---------------------------------------
  React.js            Frontend
  Node.js             Backend runtime
  Express.js          Backend framework
  MongoDB             Database
  Socket.io           Real-time communication
  Google Gemini API   AI-assisted code generation
  Web Containers      Browser-based development environment

## Getting Started

Follow these steps to run the project locally. The commands and
environment variable names below are a starting point; check the scripts
and configuration in the repository and adjust them if needed.

### Prerequisites

-   [Node.js](https://nodejs.org/)
-   npm
-   A MongoDB connection (local MongoDB or MongoDB Atlas)
-   A Google Gemini API key

### 1. Clone the repository

``` bash
git clone https://github.com/VivekSoni2006/GemCode.git
cd GemCode
```

### 2. Install backend dependencies

``` bash
cd backend
npm install
```

Create a `.env` file in the backend directory. Add the variables your
backend expects. For example:

``` env
PORT=3000
MONGODB_URI=your_mongodb_connection_string
GEMINI_API_KEY=your_gemini_api_key
```

Start the backend using the development script configured in
`backend/package.json`:

``` bash
npm run dev
```

### 3. Install and start the frontend

Open a second terminal, move to the frontend directory, and install its
dependencies:

``` bash
cd frontend
npm install
npm run dev
```

Open the local URL printed by the frontend development server.

> **Note:** This setup assumes the repository has `frontend` and
> `backend` directories and that the backend provides a `dev` script. If
> your folder names, scripts, ports, or environment variable names
> differ, use the values from your project files.

## Environment Variables

The backend may need environment variables such as:

  Variable           Purpose
  ------------------ --------------------------------------
  `PORT`             Port used by the backend server
  `MONGODB_URI`      MongoDB connection string
  `GEMINI_API_KEY`   API key used to access Google Gemini

Keep your real credentials in your local `.env` file. Do not commit API
keys, database passwords, or other secrets to GitHub.

## How the AI Assistant Fits In

GemCode uses the Gemini API to help turn written requirements into
Express.js backend code. Prompt engineering is used to guide the
assistant toward generating a complete backend implementation, rather
than just offering general coding suggestions.

## Future Improvements

Some areas that could be expanded as the project develops:

-   Add support for more backend frameworks.
-   Improve generated-code validation and error handling.
-   Expand the collaboration and project-management features.
-   Add more debugging and development tools.

## Author

**Vivek Soni**

-   GitHub: [VivekSoni2006](https://github.com/VivekSoni2006)

------------------------------------------------------------------------

If you try GemCode, feedback and suggestions are welcome!
