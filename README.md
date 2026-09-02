# Crop & Resize Video

[![Deploy to Cloudflare Workers](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Lumi-Script/Video-Resize)

Browser-based video cropping and resizing utilizing FFmpeg.wasm for client-side processing.

## Features

*   **Client-side Processing**: Uses `ffmpeg.wasm` to process videos entirely in the browser, ensuring user privacy and reducing server load.
*   **Video Cropping**: Select and crop specific areas of a video.
*   **Video Resizing**: Adjust the dimensions of the video.

## Tech Stack

*   **Frontend**: React, Vite, Tailwind CSS, Framer Motion
*   **Processing**: FFmpeg.wasm (`@ffmpeg/ffmpeg`)

## Getting Started

1.  **Install Dependencies**:
    ```bash
    npm install
    ```

2.  **Run Development Server**:
    ```bash
    npm run dev
    ```

3.  **Build for Production**:
    ```bash
    npm run build
    ```
