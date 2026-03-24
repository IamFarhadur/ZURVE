# Zurve | Best AI Fitness App

**Zurve** is a cutting-edge, AI-powered home fitness application designed to help you **Be Fit and Be Strong**. It leverages artificial intelligence to provide personalized bodyweight workouts, real-time coaching, and exercise explanations in Bangla, making professional fitness guidance accessible to everyone, anywhere.

---

## 📂 App Structure

The project follows a modern full-stack architecture using React, Vite, and Firebase, with Capacitor for mobile integration.

### 1. Frontend (`/src`)
- **`App.tsx`**: The main application hub. It handles routing, state management (user profile, workouts, running sessions), and the primary UI components.
- **`services/gemini.ts`**: Integration with Google's Gemini AI to generate personalized workout plans and provide real-time fitness advice.
- **`firebase.ts`**: Configuration and initialization for Firebase Authentication and Firestore.
- **`types.ts`**: TypeScript interfaces and enums for consistent data structures across the app.
- **`index.css`**: Global styles powered by Tailwind CSS for a sleek, dark-themed UI.

### 2. Backend & Data (`/`)
- **`firebase-blueprint.json`**: Defines the data entities (User Profiles, Workouts, History, Leaderboard) for Firestore.
- **`firestore.rules`**: Secure, role-based access control rules for your data.
- **`firebase-applet-config.json`**: Contains your unique Firebase project credentials.

### 3. Mobile Integration (`/android`)
- **`capacitor.config.ts`**: Configuration for the Capacitor bridge, enabling the web app to run as a native Android/iOS application.
- **`android/`**: The native Android project folder, ready to be built into an `.apk` or `.aab`.

---

## 🚀 Key Features

- **Personalized AI Coaching**: Get custom workout plans based on your fitness level, goals, and daily energy.
- **Real-time Running Tracker**: Track your runs with live GPS mapping, distance, and pace monitoring.
- **Bangla Exercise Explanations**: AI-generated guidance in Bangla to ensure perfect form and safety.
- **Global Leaderboard**: Compete with users worldwide and earn Achievement Points (AP).
- **Progress Tracking**: Detailed history of your workouts and runs to visualize your transformation.
- **PWA Support**: Install Zurve directly from your browser for a native-app experience.

---

## 🛠️ Installation & Setup

### 1. Local Development
To run the project locally on your machine:

```bash
# Clone the repository
git clone <your-repo-url>
cd zurve

# Install dependencies
npm install

# Start the development server
npm run dev
```
The app will be available at `http://localhost:3000`.

### 2. Building for Android (.apk)
To generate an Android package:

```bash
# 1. Build the web assets
npm run build

# 2. Sync with the Android project
npx cap sync android

# 3. Open in Android Studio
npx cap open android
```
In Android Studio, select **Build > Build APK(s)** to generate your file.

---

## 📖 How to Use

### 1. Onboarding
When you first sign in with Google, you'll be prompted to set up your profile. Enter your age, weight, and fitness goals. This data helps the AI tailor your experience.

### 2. Starting a Workout
On the dashboard, select your current energy level (Low, Normal, or High). Tap **"Generate AI Workout"** to receive a plan specifically designed for you.

### 3. Using the AI Coach
Tap the **MessageSquare** icon to chat with your AI coach. You can ask for diet tips, exercise alternatives, or even request an explanation of a specific move in Bangla.

### 4. Tracking a Run
Go to the **Running** tab, allow GPS permissions, and tap **"Start Run"**. Your path will be mapped in real-time.

---

## 💻 Tech Stack

- **Framework**: React 19 with Vite
- **Styling**: Tailwind CSS
- **AI Engine**: Google Gemini AI (`@google/genai`)
- **Database & Auth**: Firebase (Firestore & Auth)
- **Mobile Bridge**: Capacitor 8
- **Maps**: React Leaflet (OpenStreetMap)
- **Animations**: Motion (Framer Motion)
- **Icons**: Lucide React

---

## 📈 SEO & Branding
Zurve is optimized for search engines with:
- **Canonical URLs**: Pointing to `https://zurve.farhadurrahman.top/`
- **Meta Tags**: Optimized titles and descriptions for Google, Facebook (OG), and Twitter.
- **Structured Data**: JSON-LD for better visibility in search results.
- **PWA Manifest**: Fully configured for "Add to Home Screen" functionality.

---

**Be Fit. Be Strong. Zurve.**
