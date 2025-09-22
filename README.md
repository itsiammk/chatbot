# SaaS Chatbot Platform

A lightweight SaaS platform that enables businesses to create website-embedded chatbots powered by their own knowledge base. The platform uses retrieval-augmented generation with Google's Gemini API as a fallback for AI-powered customer support.

## Features

- 🤖 **AI-Powered Chatbots**: Create intelligent chatbots for your website
- 📚 **Knowledge Base Management**: Upload and manage FAQ content easily
- 🎨 **Customizable Branding**: Match your brand colors and style
- 🔒 **Secure Embedding**: Origin validation and security controls
- 📊 **Analytics Dashboard**: Monitor chatbot performance and usage
- 🚀 **Easy Integration**: One-line embed script for any website

## Tech Stack

- **Frontend**: Next.js 15, React 19, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes, MongoDB, Mongoose
- **Authentication**: Firebase Auth
- **AI**: Google Gemini API
- **Security**: Rate limiting, CORS, input sanitization

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- MongoDB database (local or Atlas)
- Firebase project
- Google AI Studio API key

### Installation

1. **Clone and install dependencies**:
```bash
git clone <repository-url>
cd saas-chatbot-platform
npm install
```

2. **Set up environment variables**:
```bash
cp .env.example .env.local
```

Edit `.env.local` with your actual configuration:
- MongoDB connection string
- Firebase project credentials
- Gemini API key
- Other security settings

3. **Validate setup**:
```bash
npm run validate-setup
```

4. **Start development server**:
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to see the application.

### Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `MONGODB_URI` | MongoDB connection string | Yes |
| `FIREBASE_PROJECT_ID` | Firebase project ID | Yes |
| `FIREBASE_PRIVATE_KEY` | Firebase service account private key | Yes |
| `FIREBASE_CLIENT_EMAIL` | Firebase service account email | Yes |
| `GEMINI_API_KEY` | Google AI Studio API key | Yes |
| `NEXTAUTH_SECRET` | Secret for session encryption | Yes |
| `ALLOWED_ORIGINS` | Comma-separated list of allowed origins | No |

### Project Structure

```
├── app/                    # Next.js app directory
├── lib/                    # Utility functions and configuration
│   ├── config.ts          # Environment configuration
│   ├── constants.ts       # Application constants
│   └── utils.ts           # Helper functions
├── types/                  # TypeScript type definitions
├── scripts/               # Utility scripts
├── middleware.ts          # Next.js middleware for auth/CORS
├── .env.example          # Environment variables template
└── README.md             # This file
```

## Development

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint
- `npm run validate-setup` - Validate project setup

### API Routes

The application provides several API endpoints:

- `POST /api/chat` - Process chat messages
- `GET /api/embed/config/[chatbotId]` - Get embed configuration
- `POST /api/chatbot` - Create/manage chatbots
- `POST /api/knowledge/import` - Import knowledge base content

## Deployment

### Environment Setup

1. Set up production MongoDB database
2. Configure Firebase for production
3. Set up environment variables in your hosting platform
4. Configure CDN for embed script distribution

### Security Considerations

- Enable origin validation for embed scripts
- Set up rate limiting with Redis
- Configure proper CORS headers
- Use secure session management
- Implement input sanitization

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Support

For support and questions:
- Check the documentation in `/docs`
- Open an issue on GitHub
- Contact support team

---

Built with ❤️ using Next.js and modern web technologies.# chatbot
